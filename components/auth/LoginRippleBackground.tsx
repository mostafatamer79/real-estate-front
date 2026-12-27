"use client";

import { useEffect, useRef } from "react";
import styles from "./login-ripple-background.module.css";

const RIPPLE_COUNT = 6;
const LIFETIME = 2.4;

export default function LoginRippleBackground({ src }: { src: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let disposeScene = () => {};
    let cancelled = false;

    async function start() {
      disposeScene();
      if (cancelled || motion.matches || document.hidden) return;
      let disposed = false;
      let release = () => {};
      disposeScene = () => { disposed = true; release(); };

      try {
        const THREE = await import("three");
        if (disposed) return;
        const renderer = new THREE.WebGLRenderer({ canvas: canvas!, alpha: true, antialias: false });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        const geometry = new THREE.PlaneGeometry(2, 2);
        const ripples = Array.from({ length: RIPPLE_COUNT }, () => new THREE.Vector3(-10, -10, -10));
        const uniforms = {
          image: { value: null as import("three").Texture | null },
          cover: { value: new THREE.Vector2(1, 1) },
          aspect: { value: 1 },
          time: { value: 0 },
          ripples: { value: ripples },
        };
        const material = new THREE.ShaderMaterial({
          uniforms,
          vertexShader: `varying vec2 uvPosition;
            void main() { uvPosition = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
          fragmentShader: `
            precision mediump float;
            varying vec2 uvPosition;
            uniform sampler2D image;
            uniform vec2 cover;
            uniform float aspect;
            uniform float time;
            uniform vec3 ripples[${RIPPLE_COUNT}];
            void main() {
              vec2 displacement = vec2(0.0);
              float light = 0.0;
              for (int i = 0; i < ${RIPPLE_COUNT}; i++) {
                float age = time - ripples[i].z;
                if (age >= 0.0 && age < ${LIFETIME.toFixed(1)}) {
                  vec2 delta = (uvPosition - ripples[i].xy) * vec2(aspect, 1.0);
                  float distance = length(delta);
                  float wave = distance - age * 0.22;
                  float envelope = exp(-wave * wave * 180.0) * pow(1.0 - age / ${LIFETIME.toFixed(1)}, 2.0);
                  float crest = sin(wave * 95.0) * envelope;
                  displacement += delta / max(distance, 0.001) / vec2(aspect, 1.0) * crest * 0.009;
                  light += crest * 0.025;
                }
              }
              vec2 sampleUv = (uvPosition + displacement - 0.5) * cover + 0.5;
              gl_FragColor = vec4(texture2D(image, clamp(sampleUv, 0.001, 0.999)).rgb + light, 1.0);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }`,
        });
        const scene = new THREE.Scene();
        scene.add(new THREE.Mesh(geometry, material));
        const camera = new THREE.Camera();
        let frame = 0;
        let index = 0;
        let lastPointer = -Infinity;
        let lastRipple = -Infinity;
        let texture: import("three").Texture | undefined;

        function render(now: number) {
          frame = 0;
          if (disposed || !texture) return;
          uniforms.time.value = now / 1000;
          renderer.render(scene, camera);
          canvas!.dataset.ready = "true";
          if (now - lastRipple < LIFETIME * 1000) frame = requestAnimationFrame(render);
        }
        function requestRender() {
          if (!frame && texture && !disposed) frame = requestAnimationFrame(render);
        }
        function resize() {
          const { width, height } = canvas!.getBoundingClientRect();
          if (!width || !height) return;
          renderer.setSize(width, height, false);
          uniforms.aspect.value = width / height;
          if (texture) {
            const image = texture.image as HTMLImageElement;
            const imageAspect = image.width / image.height;
            uniforms.cover.value.set(Math.min(1, uniforms.aspect.value / imageAspect), Math.min(1, imageAspect / uniforms.aspect.value));
          }
          requestRender();
        }
        function pointer(event: PointerEvent) {
          const now = performance.now();
          if (now - lastPointer < (event.type === "pointerdown" ? 40 : 100)) return;
          const bounds = canvas!.getBoundingClientRect();
          if (!bounds.width || !bounds.height) return;
          const x = (event.clientX - bounds.left) / bounds.width;
          const y = 1 - (event.clientY - bounds.top) / bounds.height;
          if (x < 0 || x > 1 || y < 0 || y > 1) return;
          ripples[index].set(x, y, now / 1000);
          index = (index + 1) % RIPPLE_COUNT;
          lastPointer = lastRipple = now;
          requestRender();
        }
        const observer = new ResizeObserver(resize);
        const contextLost = () => disposeScene();
        release = () => {
          cancelAnimationFrame(frame);
          delete canvas!.dataset.ready;
          observer.disconnect();
          window.removeEventListener("pointermove", pointer);
          window.removeEventListener("pointerdown", pointer);
          canvas!.removeEventListener("webglcontextlost", contextLost);
          geometry.dispose();
          material.dispose();
          texture?.dispose();
          renderer.dispose();
        };
        observer.observe(canvas!);
        window.addEventListener("pointermove", pointer, { passive: true });
        window.addEventListener("pointerdown", pointer, { passive: true });
        canvas!.addEventListener("webglcontextlost", contextLost);
        new THREE.TextureLoader().load(src, loaded => {
          if (disposed) { loaded.dispose(); return; }
          texture = loaded;
          texture.colorSpace = THREE.SRGBColorSpace;
          uniforms.image.value = texture;
          resize();
        }, undefined, () => disposeScene());
      } catch {
        disposeScene();
      }
    }

    const update = () => { void start(); };
    update();
    motion.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      cancelled = true;
      disposeScene();
      motion.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [src]);

  return <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />;
}
