"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  NOCHE_FALLBACK_TIMEOUT_MS,
  NOCHE_MOBILE_MAX_WIDTH,
  NOCHE_MOBILE_PAN_RISE,
  NOCHE_LOCAL_ASSETS,
  NOCHE_MOBILE_ASSETS,
  NOCHE_RESIZE_DEBOUNCE_MS,
  computeHeroGeometry,
  computeHeroPixelRatio,
  computeIntroState,
  computePieceMetrics,
  computeRelativeScrollProgress,
  computeScrollVisuals,
  stepScrollSpring,
  type HeroGeometry,
  type SpringState,
  type StreetPieceMetric,
} from "./noche-motion";
import { useSettings } from "@/context/SettingsContext";
import styles from "./noche-hero.module.css";
import StreetTitleWire from "./StreetTitleWire";
import { useHeroAutoScroll } from "./useHeroAutoScroll";

export interface NocheHeroProps {
  language: "ar" | "en";
}

type RenderMode = "loading" | "webgl" | "dom-pieces" | "plates" | "css-scene";

interface LoadedImages {
  day: HTMLImageElement | null;
  night: HTMLImageElement | null;
  facade: HTMLImageElement | null;
}

interface GlResources {
  gl: WebGL2RenderingContext;
  program: WebGLProgram;
  vao: WebGLVertexArrayObject;
  vbo: WebGLBuffer;
  dayTex: WebGLTexture;
  nightTex: WebGLTexture;
  uViewport: WebGLUniformLocation | null;
  uPlate: WebGLUniformLocation | null;
  uPieceOffset: WebGLUniformLocation | null;
  uPan: WebGLUniformLocation | null;
  uNightAmount: WebGLUniformLocation | null;
  uDayTex: WebGLUniformLocation | null;
  uNightTex: WebGLUniformLocation | null;
}

const VERTEX_SHADER_SRC = `#version 300 es
in vec2 aUv;
uniform vec2 uViewport;
uniform vec4 uPlate;
uniform float uPieceOffset;
uniform float uPan;
out vec2 vUv;

void main() {
  float xf = uPlate.x + aUv.x * uPlate.z;
  float d = (xf - uViewport.x * 0.5) / uViewport.x;
  float r = uViewport.x <= ${NOCHE_MOBILE_MAX_WIDTH.toFixed(1)}
    ? ${NOCHE_MOBILE_PAN_RISE.toFixed(3)}
    : min(0.32, 0.022 + 1.02 * pow(abs(d), 1.5));
  float x = xf + uPieceOffset;
  float y = aUv.y * uPlate.w - uPan * r * uViewport.y;
  float ndcX = (x / uViewport.x) * 2.0 - 1.0;
  float ndcY = 1.0 - (y / uViewport.y) * 2.0;
  gl_Position = vec4(ndcX, ndcY, 0.0, 1.0);
  vUv = aUv;
}
`;

const FRAGMENT_SHADER_SRC = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uDayTex;
uniform sampler2D uNightTex;
uniform float uNightAmount;
out vec4 outColor;

float mirrorCoord(float u) {
  float m = mod(u, 2.0);
  if (m < 0.0) m += 2.0;
  float mirrored = m > 1.0 ? 2.0 - m : m;
  return clamp(mirrored, 0.0005, 0.9995);
}

void main() {
  float uDay = mirrorCoord(vUv.x);
  float shift = 0.0016 * clamp((0.87 - uDay) / 0.37, 0.0, 1.0);
  float uNight = clamp(uDay + shift, 0.0005, 0.9995);
  vec4 dayCol = texture(uDayTex, vec2(uDay, vUv.y));
  vec4 nightCol = texture(uNightTex, vec2(uNight, vUv.y));
  outColor = mix(dayCol, nightCol, uNightAmount);
}
`;

const STRIP_COLS = 48;
const VERTS_PER_PIECE = (STRIP_COLS + 1) * 2;

function loadDecodedImage(
  src: string,
  signal: AbortSignal,
): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve(null);
      return;
    }

    const img = new Image();
    let settled = false;

    const finish = (result: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      img.onload = null;
      img.onerror = null;
      signal.removeEventListener("abort", onAbort);
      resolve(result);
    };

    const onAbort = () => finish(null);
    signal.addEventListener("abort", onAbort, { once: true });

    img.onload = () => {
      if (typeof img.decode === "function") {
        img
          .decode()
          .then(() => finish(img))
          .catch(() => finish(img.naturalWidth > 0 ? img : null));
      } else {
        finish(img.naturalWidth > 0 ? img : null);
      }
    };

    img.onerror = () => finish(null);

    // Must set crossOrigin before src for WebGL texture uploads
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.src = src;

    if (img.complete && img.naturalWidth > 0) {
      if (typeof img.decode === "function") {
        img
          .decode()
          .then(() => finish(img))
          .catch(() => finish(img));
      } else {
        finish(img);
      }
    }
  });
}

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createImageTexture(
  gl: WebGL2RenderingContext,
  img: HTMLImageElement,
): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

function initWebGL2(
  canvas: HTMLCanvasElement,
  dayImg: HTMLImageElement,
  nightImg: HTMLImageElement,
  pieces: ReadonlyArray<StreetPieceMetric>,
): GlResources | null {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    powerPreference: "default",
  });
  if (!gl) return null;

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  if (!vao || !vbo) {
    if (vao) gl.deleteVertexArray(vao);
    if (vbo) gl.deleteBuffer(vbo);
    gl.deleteProgram(program);
    return null;
  }

  const vertices = new Float32Array(pieces.length * VERTS_PER_PIECE * 2);
  let ptr = 0;
  for (const piece of pieces) {
    const span = piece.meshU1 - piece.meshU0;
    for (let col = 0; col <= STRIP_COLS; col++) {
      const u = piece.meshU0 + (col / STRIP_COLS) * span;
      vertices[ptr++] = u;
      vertices[ptr++] = 0;
      vertices[ptr++] = u;
      vertices[ptr++] = 1;
    }
  }

  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

  const aUv = gl.getAttribLocation(program, "aUv");
  gl.enableVertexAttribArray(aUv);
  gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);

  let dayTex: WebGLTexture | null = null;
  let nightTex: WebGLTexture | null = null;
  try {
    dayTex = createImageTexture(gl, dayImg);
    nightTex = createImageTexture(gl, nightImg);
  } catch {
    if (dayTex) gl.deleteTexture(dayTex);
    if (nightTex) gl.deleteTexture(nightTex);
    dayTex = null;
    nightTex = null;
  }

  if (!dayTex || !nightTex) {
    if (dayTex) gl.deleteTexture(dayTex);
    if (nightTex) gl.deleteTexture(nightTex);
    gl.deleteBuffer(vbo);
    gl.deleteVertexArray(vao);
    gl.deleteProgram(program);
    return null;
  }

  gl.bindVertexArray(null);

  return {
    gl,
    program,
    vao,
    vbo,
    dayTex,
    nightTex,
    uViewport: gl.getUniformLocation(program, "uViewport"),
    uPlate: gl.getUniformLocation(program, "uPlate"),
    uPieceOffset: gl.getUniformLocation(program, "uPieceOffset"),
    uPan: gl.getUniformLocation(program, "uPan"),
    uNightAmount: gl.getUniformLocation(program, "uNightAmount"),
    uDayTex: gl.getUniformLocation(program, "uDayTex"),
    uNightTex: gl.getUniformLocation(program, "uNightTex"),
  };
}

function disposeWebGL2(res: GlResources | null) {
  if (!res) return;
  const { gl } = res;
  gl.deleteTexture(res.dayTex);
  gl.deleteTexture(res.nightTex);
  gl.deleteBuffer(res.vbo);
  gl.deleteVertexArray(res.vao);
  gl.deleteProgram(res.program);
}

function drawMirroredPieceCanvas(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  piece: StreetPieceMetric,
  cssWidth: number,
  cssHeight: number,
  dpr: number,
  isNight: boolean,
) {
  const backingW = Math.max(1, Math.min(1024, Math.round(cssWidth * dpr)));
  const backingH = Math.max(1, Math.min(1536, Math.round(cssHeight * dpr)));
  if (canvas.width !== backingW) canvas.width = backingW;
  if (canvas.height !== backingH) canvas.height = backingH;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, backingW, backingH);
  const imgW = img.naturalWidth;
  const imgH = img.naturalHeight;
  if (imgW <= 0 || imgH <= 0) return;

  const totalSpan = piece.meshU1 - piece.meshU0;
  const mainLeftFrac = (piece.u0 - piece.meshU0) / totalSpan;
  const mainWidthFrac = (piece.u1 - piece.u0) / totalSpan;

  const shiftOffset = isNight
    ? 0.0016 * Math.max(0, Math.min(1, (0.87 - (piece.u0 + piece.u1) * 0.5) / 0.37))
    : 0;
  const srcU0 = Math.max(0, Math.min(1, piece.u0 + shiftOffset));
  const srcU1 = Math.max(srcU0 + 0.001, Math.min(1, piece.u1 + shiftOffset));

  // Main un-mirrored slice
  ctx.drawImage(
    img,
    srcU0 * imgW,
    0,
    (srcU1 - srcU0) * imgW,
    imgH,
    mainLeftFrac * backingW,
    0,
    mainWidthFrac * backingW,
    backingH,
  );

  // Mirrored left outer flap for piece A
  if (piece.meshU0 < piece.u0) {
    const flapU = piece.u0 - piece.meshU0;
    const flapDestW = (flapU / totalSpan) * backingW;
    ctx.save();
    ctx.translate(flapDestW, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(
      img,
      0,
      0,
      flapU * imgW,
      imgH,
      0,
      0,
      flapDestW,
      backingH,
    );
    ctx.restore();
  }

  // Mirrored right outer flap for piece H
  if (piece.meshU1 > piece.u1) {
    const flapU = piece.meshU1 - piece.u1;
    const flapDestX = ((piece.u1 - piece.meshU0) / totalSpan) * backingW;
    const flapDestW = (flapU / totalSpan) * backingW;
    ctx.save();
    ctx.translate(flapDestX + flapDestW, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(
      img,
      (1 - flapU) * imgW,
      0,
      flapU * imgW,
      imgH,
      0,
      0,
      flapDestW,
      backingH,
    );
    ctx.restore();
  }
}

export default function NocheHero({ language }: NocheHeroProps) {
  const isAr = language === "ar";
  const [introReady, setIntroReady] = useState(false);
  const { settings: { isDark } } = useSettings();
  const darkRef = useRef(isDark);
  const introReadyRef = useRef(false);
  const trackRef = useRef<HTMLElement | null>(null);
  const heroRef = useRef<HTMLDivElement | null>(null);
  const { autoScrolling, skipToAbout } = useHeroAutoScroll(trackRef, introReady);
  const layersRef = useRef<HTMLDivElement | null>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const facadeLeftRef = useRef<HTMLDivElement | null>(null);
  const facadeRightRef = useRef<HTMLDivElement | null>(null);
  const fallbackNightRef = useRef<HTMLDivElement | null>(null);
  const plateLayerRef = useRef<HTMLDivElement | null>(null);
  const plateNightRef = useRef<HTMLImageElement | null>(null);
  const domPieceRefs = useRef<Array<HTMLDivElement | null>>([]);
  const domDayCanvasRefs = useRef<Array<HTMLCanvasElement | null>>([]);
  const domNightCanvasRefs = useRef<Array<HTMLCanvasElement | null>>([]);

  const [loadedMode, setRenderMode] = useState<RenderMode>("loading");
  const [loadedAssets, setLoadedAssets] = useState<
    typeof NOCHE_LOCAL_ASSETS | typeof NOCHE_MOBILE_ASSETS | null
  >(null);
  const [facadeReady, setFacadeReady] = useState(false);
  const [viewportMeasured, setViewportMeasured] = useState(false);
  const [geometry, setGeometry] = useState<HeroGeometry>(() =>
    computeHeroGeometry(1440, 900),
  );
  const assets = geometry.plate.width < geometry.plate.height
    ? NOCHE_MOBILE_ASSETS
    : NOCHE_LOCAL_ASSETS;
  const renderMode = loadedAssets === assets ? loadedMode : "loading";

  const pieces = useMemo(
    () => computePieceMetrics(geometry.width, geometry.height),
    [geometry.width, geometry.height],
  );

  const imagesRef = useRef<LoadedImages>({
    day: null,
    night: null,
    facade: null,
  });
  const glResRef = useRef<GlResources | null>(null);
  const stateRef = useRef<{
    renderMode: RenderMode;
    reducedMotion: boolean;
    geometry: HeroGeometry;
    pieces: StreetPieceMetric[];
    elapsedIntroSec: number;
    introDone: boolean;
    spring: SpringState;
    rafId: number;
    lastTimestamp: number;
    dpr: number;
  }>({
    renderMode: "loading",
    reducedMotion: false,
    geometry: computeHeroGeometry(1440, 900),
    pieces: computePieceMetrics(1440, 900),
    elapsedIntroSec: 0,
    introDone: false,
    spring: { value: 0, velocity: 0, settled: true },
    rafId: 0,
    lastTimestamp: 0,
    dpr: 1,
  });

  const scheduleFrameRef = useRef<() => void>(() => {});

  useEffect(() => {
    darkRef.current = isDark;
    scheduleFrameRef.current();
  }, [isDark]);

  useEffect(() => {
    stateRef.current.renderMode = renderMode;
  }, [renderMode]);

  useEffect(() => {
    stateRef.current.geometry = geometry;
    stateRef.current.pieces = pieces;
  }, [geometry, pieces]);

  // Single rAF loop, resize observer, reduced motion, scroll, and visibility handlers
  useEffect(() => {
    const st = stateRef.current;
    const heroEl = heroRef.current;
    if (!heroEl) return;

    function paintScene(nowMs: number) {
      st.rafId = 0;

      if (typeof document !== "undefined" && document.hidden) {
        st.lastTimestamp = 0;
        return;
      }

      const dt =
        st.lastTimestamp > 0
          ? Math.min(0.05, Math.max(0, (nowMs - st.lastTimestamp) / 1000))
          : 1 / 60;
      st.lastTimestamp = nowMs;

      const geom = st.geometry;
      const W = geom.width;
      const H = geom.height;

      const trackEl = trackRef.current;
      let sp = 0;
      if (trackEl) {
        const rect = trackEl.getBoundingClientRect();
        if (rect.bottom <= 0 || rect.top >= window.innerHeight) {
          st.lastTimestamp = 0;
          return;
        }
        sp = computeRelativeScrollProgress(rect.top, rect.height, H);
      }

      const mode = st.renderMode;
      const isAnimatedScene = mode === "webgl" || mode === "dom-pieces";

      let facadeShiftPx = 0;
      let blocksGone = false;
      let clipInsetPx = Math.max(0, W / 2 - (0.5 / 664) * W);
      let pieceOffsets: number[] = st.pieces.map((p) => p.dir * p.travel);

      if (st.reducedMotion || mode === "plates" || mode === "css-scene") {
        blocksGone = true;
        clipInsetPx = 0;
        facadeShiftPx = W;
        pieceOffsets = st.pieces.map(() => 0);
        st.introDone = true;
      } else if (isAnimatedScene) {
        if (!st.introDone) {
          st.elapsedIntroSec += dt;
        }
        const intro = computeIntroState(st.elapsedIntroSec, W, st.pieces);
        facadeShiftPx = intro.facadeShiftPx;
        blocksGone = intro.blocksGone;
        clipInsetPx = intro.clipInsetPx;
        pieceOffsets = intro.pieceOffsets;
        st.introDone = intro.introDone;
      }

      if (st.introDone && !introReadyRef.current) {
        introReadyRef.current = true;
        setIntroReady(true);
      }

      const targetSp = st.introDone ? sp : 0;
      if (st.reducedMotion) {
        st.spring = { value: targetSp, velocity: 0, settled: true };
      } else {
        st.spring = stepScrollSpring(st.spring, targetSp, dt);
      }

      const visuals = computeScrollVisuals(st.spring.value, darkRef.current);
      const leftHalf = facadeLeftRef.current;
      const rightHalf = facadeRightRef.current;
      if (leftHalf && rightHalf) {
        if (blocksGone) {
          leftHalf.style.display = "none";
          rightHalf.style.display = "none";
        } else {
          leftHalf.style.display = "block";
          rightHalf.style.display = "block";
          leftHalf.style.transform = `translate3d(${-facadeShiftPx}px, 0, 0)`;
          rightHalf.style.transform = `translate3d(${facadeShiftPx}px, 0, 0)`;
        }
      }

      const layersEl = layersRef.current;
      if (layersEl) {
        if (blocksGone || clipInsetPx <= 0.5) {
          layersEl.style.clipPath = "none";
        } else {
          layersEl.style.clipPath = `inset(0 ${clipInsetPx.toFixed(2)}px 0 ${clipInsetPx.toFixed(2)}px)`;
        }
      }

      if (fallbackNightRef.current) {
        fallbackNightRef.current.style.opacity = String(visuals.nightAmount);
      }

      if (mode === "webgl" && glResRef.current) {
        const res = glResRef.current;
        const { gl } = res;
        const canvas = glCanvasRef.current;
        if (canvas) {
          const dpr = st.dpr;
          const targetW = Math.max(1, Math.round(W * dpr));
          const targetH = Math.max(1, Math.round(H * dpr));
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }
          gl.viewport(0, 0, targetW, targetH);
          gl.clearColor(0.922, 0.882, 0.843, 1);
          gl.clear(gl.COLOR_BUFFER_BIT);

          gl.useProgram(res.program);
          gl.bindVertexArray(res.vao);

          gl.uniform2f(res.uViewport, W, H);
          gl.uniform4f(
            res.uPlate,
            geom.plate.left,
            geom.plate.top,
            geom.plate.width,
            geom.plate.height,
          );
          gl.uniform1f(res.uPan, visuals.pan);
          gl.uniform1f(res.uNightAmount, visuals.nightAmount);

          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, res.dayTex);
          gl.uniform1i(res.uDayTex, 0);

          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, res.nightTex);
          gl.uniform1i(res.uNightTex, 1);

          for (let i = 0; i < st.pieces.length; i++) {
            gl.uniform1f(res.uPieceOffset, pieceOffsets[i] ?? 0);
            gl.drawArrays(
              gl.TRIANGLE_STRIP,
              i * VERTS_PER_PIECE,
              VERTS_PER_PIECE,
            );
          }
        }
      } else if (mode === "dom-pieces") {
        for (let i = 0; i < st.pieces.length; i++) {
          const piece = st.pieces[i];
          const pieceEl = domPieceRefs.current[i];
          if (pieceEl) {
            const offsetX = pieceOffsets[i] ?? 0;
            const riseY = -visuals.pan * piece.rCenter * H;
            pieceEl.style.transform = `translate3d(${offsetX.toFixed(2)}px, ${riseY.toFixed(2)}px, 0)`;
          }
          const nightCanvas = domNightCanvasRefs.current[i];
          if (nightCanvas) {
            nightCanvas.style.opacity = String(visuals.nightAmount);
          }
        }
      } else if (mode === "plates") {
        if (plateLayerRef.current) {
          const riseY = -(W <= NOCHE_MOBILE_MAX_WIDTH ? NOCHE_MOBILE_PAN_RISE : 0.2) * visuals.pan * H;
          plateLayerRef.current.style.transform = `translate3d(0, ${riseY.toFixed(2)}px, 0)`;
        }
        if (plateNightRef.current) {
          plateNightRef.current.style.opacity = String(visuals.nightAmount);
        }
      }

      const needsMoreFrames =
        (isAnimatedScene && !st.introDone) || !st.spring.settled;
      if (needsMoreFrames && !document.hidden) {
        st.rafId = window.requestAnimationFrame(paintScene);
      } else {
        st.lastTimestamp = 0;
      }
    }

    const scheduleFrame = () => {
      if (document.hidden || st.rafId !== 0) return;
      st.rafId = window.requestAnimationFrame(paintScene);
    };

    scheduleFrameRef.current = scheduleFrame;

    const measure = () => {
      const rect = heroEl.getBoundingClientRect();
      const w = Math.max(1, rect.width || window.innerWidth);
      const h = Math.max(1, rect.height || window.innerHeight);
      st.dpr = computeHeroPixelRatio(w, window.devicePixelRatio);

      setGeometry((prev) => {
        if (Math.abs(prev.width - w) < 0.5 && Math.abs(prev.height - h) < 0.5) {
          return prev;
        }
        return computeHeroGeometry(w, h);
      });
      setViewportMeasured(true);
      scheduleFrame();
    };

    measure();

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const onResize = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(measure, NOCHE_RESIZE_DEBOUNCE_MS);
    };

    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    st.reducedMotion = mql.matches;

    const onMotionChange = (e: MediaQueryListEvent) => {
      st.reducedMotion = e.matches;
      scheduleFrame();
    };

    const onScroll = () => {
      scheduleFrame();
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (st.rafId !== 0) {
          window.cancelAnimationFrame(st.rafId);
          st.rafId = 0;
        }
        st.lastTimestamp = 0;
      } else {
        st.lastTimestamp = performance.now();
        scheduleFrame();
      }
    };

    window.addEventListener("resize", onResize, { passive: true });
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(onResize);
      observer.observe(heroEl);
    }
    mql.addEventListener("change", onMotionChange);
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      scheduleFrameRef.current = () => {};
      window.removeEventListener("resize", onResize);
      if (debounceTimer) clearTimeout(debounceTimer);
      if (observer) observer.disconnect();
      mql.removeEventListener("change", onMotionChange);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (st.rafId !== 0) {
        window.cancelAnimationFrame(st.rafId);
        st.rafId = 0;
      }
    };
  }, []);

  // Load images with 9-second fallback, then initialize WebGL2 or DOM pieces
  useEffect(() => {
    if (!viewportMeasured) return;
    const ac = new AbortController();
    imagesRef.current = { day: null, night: null, facade: null };
    let fallbackFired = false;

    const fallbackTimer = setTimeout(() => {
      if (ac.signal.aborted) return;
      fallbackFired = true;
      setLoadedAssets(assets);
      const imgs = imagesRef.current;
      if (imgs.day && imgs.night) {
        setRenderMode("plates");
      } else {
        setRenderMode("css-scene");
      }
    }, NOCHE_FALLBACK_TIMEOUT_MS);

    // Decorative textures must never delay the street reveal.
    void loadDecodedImage(assets.facade, ac.signal).then((img) => {
      if (!ac.signal.aborted) {
        imagesRef.current.facade = img;
        setFacadeReady(Boolean(img));
      }
    });
    Promise.all([
      loadDecodedImage(assets.day, ac.signal).then((img) => {
        if (!ac.signal.aborted) imagesRef.current.day = img;
        return img;
      }),
      loadDecodedImage(assets.night, ac.signal).then((img) => {
        if (!ac.signal.aborted) imagesRef.current.night = img;
        return img;
      }),
    ]).then(([dayImg, nightImg]) => {
      if (ac.signal.aborted) return;
      setLoadedAssets(assets);
      clearTimeout(fallbackTimer);
      if (fallbackFired) {
        // Recover slow assets without replaying the entrance over visible content.
        stateRef.current.elapsedIntroSec = 2;
        stateRef.current.introDone = true;
      }

      if (!dayImg || !nightImg) {
        setRenderMode("css-scene");
        return;
      }

      const canvas = glCanvasRef.current;
      let glRes: GlResources | null = null;
      try {
        if (canvas) {
          glRes = initWebGL2(canvas, dayImg, nightImg, stateRef.current.pieces);
        }
      } catch {
        // Browsers that block GPU contexts can still render the DOM street.
      }

      if (glRes) {
        disposeWebGL2(glResRef.current);
        glResRef.current = glRes;
        setRenderMode("webgl");
      } else {
        // A continuous plate avoids seams between independently moving strips
        // on devices without WebGL.
        setRenderMode("plates");
      }
    });

    const canvasEl = glCanvasRef.current;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      disposeWebGL2(glResRef.current);
      glResRef.current = null;
      const imgs = imagesRef.current;
      if (imgs.day && imgs.night) {
        setRenderMode("plates");
      } else {
        setRenderMode("css-scene");
      }
    };

    if (canvasEl) {
      canvasEl.addEventListener("webglcontextlost", onContextLost);
    }

    return () => {
      ac.abort();
      clearTimeout(fallbackTimer);
      if (canvasEl) {
        canvasEl.removeEventListener("webglcontextlost", onContextLost);
      }
      disposeWebGL2(glResRef.current);
      glResRef.current = null;
    };
  }, [assets, viewportMeasured]);

  // Paint 8-piece DOM canvases when WebGL2 is unavailable
  useEffect(() => {
    if (renderMode !== "dom-pieces") {
      scheduleFrameRef.current();
      return;
    }

    const dayImg = imagesRef.current.day;
    const nightImg = imagesRef.current.night;
    if (!dayImg || !nightImg) {
      scheduleFrameRef.current();
      return;
    }

    const dpr = stateRef.current.dpr;
    for (let i = 0; i < pieces.length; i++) {
      const piece = pieces[i];
      const cssW = (piece.meshU1 - piece.meshU0) * geometry.plate.width;
      const cssH = geometry.plate.height;
      const dayCanvas = domDayCanvasRefs.current[i];
      const nightCanvas = domNightCanvasRefs.current[i];
      if (dayCanvas) {
        drawMirroredPieceCanvas(dayCanvas, dayImg, piece, cssW, cssH, dpr, false);
      }
      if (nightCanvas) {
        drawMirroredPieceCanvas(
          nightCanvas,
          nightImg,
          piece,
          cssW,
          cssH,
          dpr,
          true,
        );
      }
    }

    scheduleFrameRef.current();
  }, [renderMode, geometry, pieces]);

  const titleText = isAr ? "الوساطة الرقمية" : "Digital Brokerage";

  return (
    <section
      ref={trackRef}
      id="portal"
      className={styles.track}
      aria-label={titleText}
    >
      <div ref={heroRef} className={styles.hero} data-hero-stage data-render-mode={renderMode}>
        {/* Architectural fallback backdrop (never blank on slow or failed assets) */}
        <div className={styles.fallbackBackdrop} aria-hidden="true">
          <div ref={fallbackNightRef} className={styles.fallbackNightOverlay} />
          <div className={styles.fallbackPerspectiveLines} />
        </div>

        <div className={styles.loadingFacade} aria-hidden="true" />

        {/* Street visual stage */}
        <div ref={layersRef} className={styles.layers} aria-hidden="true">
          <canvas
            ref={glCanvasRef}
            className={styles.glCanvas}
            style={{
              display: renderMode === "webgl" ? "block" : "none",
            }}
          />

          {renderMode === "dom-pieces" && (
            <div className={styles.domPiecesLayer}>
              {pieces.map((piece, idx) => {
                const leftPx = geometry.plate.left + piece.meshU0 * geometry.plate.width;
                const widthPx =
                  (piece.meshU1 - piece.meshU0) * geometry.plate.width;
                return (
                  <div
                    key={piece.id}
                    ref={(el) => {
                      domPieceRefs.current[idx] = el;
                    }}
                    className={styles.domPiece}
                    style={{
                      left: `${leftPx}px`,
                      width: `${widthPx}px`,
                      height: `${geometry.plate.height}px`,
                      zIndex: piece.drawOrder,
                    }}
                  >
                    <canvas
                      ref={(el) => {
                        domDayCanvasRefs.current[idx] = el;
                      }}
                      className={styles.domPieceCanvas}
                    />
                    <canvas
                      ref={(el) => {
                        domNightCanvasRefs.current[idx] = el;
                      }}
                      className={`${styles.domPieceCanvas} ${styles.domPieceNight}`}
                    />
                  </div>
                );
              })}
            </div>
          )}

          {renderMode === "plates" && (
            <div
              ref={plateLayerRef}
              className={styles.plateFallbackLayer}
              style={{
                left: `${geometry.plate.left}px`,
                width: `${geometry.plate.width}px`,
                height: `${geometry.plate.height}px`,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={assets.day}
                alt=""
                crossOrigin="anonymous"
                draggable={false}
                className={styles.plateImg}
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={plateNightRef}
                src={assets.night}
                alt=""
                crossOrigin="anonymous"
                draggable={false}
                className={`${styles.plateImg} ${styles.plateNightImg}`}
              />
            </div>
          )}
        </div>

        {/* Split cream facade halves */}
        <div
          ref={facadeLeftRef}
          className={`${styles.facadeHalf} ${styles.facadeHalfLeft}`}
          style={{ width: `${geometry.facade.halfWidth}px` }}
          aria-hidden="true"
        >
          {facadeReady ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={assets.facade}
              alt=""
              crossOrigin="anonymous"
              draggable={false}
              className={styles.facadeImg}
              style={{
                width: `${geometry.facade.width}px`,
                height: `${geometry.facade.height}px`,
                left: `${geometry.facade.leftImgLeft}px`,
                top: `${geometry.facade.top}px`,
              }}
            />
          ) : (
            <div className={styles.facadeCssFallback} />
          )}
        </div>

        <div
          ref={facadeRightRef}
          className={`${styles.facadeHalf} ${styles.facadeHalfRight}`}
          style={{ width: `${geometry.facade.halfWidth}px` }}
          aria-hidden="true"
        >
          {facadeReady ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={assets.facade}
              alt=""
              crossOrigin="anonymous"
              draggable={false}
              className={styles.facadeImg}
              style={{
                width: `${geometry.facade.width}px`,
                height: `${geometry.facade.height}px`,
                left: `${geometry.facade.rightImgLeft}px`,
                top: `${geometry.facade.top}px`,
              }}
            />
          ) : (
            <div className={styles.facadeCssFallback} />
          )}
        </div>

        <StreetTitleWire
          language={language}
          autoScrolling={autoScrolling}
          onScrollDown={skipToAbout}
        />
      </div>
    </section>
  );
}
