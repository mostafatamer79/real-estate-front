export const NOCHE_STAGE_COLOR = "#ebe1d7";
export const NOCHE_HOLD_SEC = 0.4;
export const NOCHE_MAX_DT_SEC = 0.05;
export const NOCHE_FALLBACK_TIMEOUT_MS = 9000;
export const NOCHE_RESIZE_DEBOUNCE_MS = 120;
export const NOCHE_MOBILE_MAX_WIDTH = 820;
export const NOCHE_MOBILE_PAN_RISE = 0.08;

export function computeHeroPixelRatio(width: number, density: number): number {
  const safeDensity = Number.isFinite(density) && density > 0 ? density : 1;
  return Math.min(safeDensity, width <= NOCHE_MOBILE_MAX_WIDTH ? 1.5 : 2);
}

export const NOCHE_LOCAL_ASSETS = {
  day: "/artworks/noche/riyadh-cool-day.webp",
  night: "/artworks/noche/riyadh-cool-night.webp",
  facade: "/artworks/noche/saudi-facade.webp",
} as const;

export const NOCHE_MOBILE_ASSETS = {
  day: "/artworks/noche/riyadh-cool-mobile-day.webp",
  night: "/artworks/noche/riyadh-cool-mobile-night.webp",
  facade: NOCHE_LOCAL_ASSETS.facade,
} as const;

/**
 * 30 fps lookup tables measured from the reference reel.
 */
export const FACADE_SLIDE_CURVE = [
  0, 0, 1, 2, 3, 6, 10, 15, 22, 30, 40, 51, 64, 79, 95, 112, 129, 148, 166.5, 185,
  203.5, 222, 240.5, 259, 277.5, 296, 314.5, 333, 351.5,
] as const;

export const PIECE_FAN_CURVE = [
  0, 0.005, 0.012, 0.019, 0.021, 0.03, 0.043, 0.061, 0.082, 0.109, 0.141, 0.176,
  0.216, 0.261, 0.308, 0.358, 0.41, 0.464, 0.518, 0.573, 0.626, 0.678, 0.727, 0.773,
  0.814, 0.852, 0.885, 0.915, 0.938, 0.958, 0.972, 0.983, 0.992, 0.996, 0.999, 1,
] as const;

export const NIGHT_CURVE = [
  0, 0.02, 0.04, 0.05, 0.07, 0.09, 0.11, 0.14, 0.18, 0.21, 0.26, 0.3, 0.36, 0.41,
  0.48, 0.54, 0.6, 0.67, 0.74, 0.79, 0.85, 0.91, 0.98, 1,
] as const;

export const PAN_RAW_CURVE = [
  0, 0.25, 0.5, 1.25, 2.5, 4.25, 6.5, 9.5, 13.25, 17.5, 22.5, 28.25, 34.25, 40.75,
  47.75, 55.25, 62.75, 70.5, 78.5, 86.5, 94.25, 101.5, 108.5, 114.75, 120.75,
  125.75, 130.25, 133.75, 136.5, 138.5, 139.5, 139.75,
] as const;

export const PAN_CURVE_MAX = 139.75;

export const INTRO_DURATION_SEC = (PIECE_FAN_CURVE.length - 1) / 30;

export interface HeroGeometry {
  width: number;
  height: number;
  unit: number;
  plate: {
    width: number;
    height: number;
    left: number;
    top: number;
  };
  facade: {
    width: number;
    height: number;
    gap: number;
    halfWidth: number;
    leftImgLeft: number;
    rightImgLeft: number;
    top: number;
  };

}

export interface StreetPieceMetric {
  id: "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H";
  u0: number;
  u1: number;
  meshU0: number;
  meshU1: number;
  travel: number;
  dir: -1 | 0 | 1;
  leadSec: number;
  centerFraction: number;
  rCenter: number;
  drawOrder: number;
}

export interface IntroState {
  tAfterHold: number;
  facadeShiftPx: number;
  blocksGone: boolean;
  clipInsetPx: number;
  pieceOffsets: number[];
  introDone: boolean;
}

export interface SpringState {
  value: number;
  velocity: number;
  settled: boolean;
}

export interface ScrollVisuals {
  frameK: number;
  nightAmount: number;
  pan: number;
}

const RAW_PIECES: ReadonlyArray<{
  id: StreetPieceMetric["id"];
  u0: number;
  u1: number;
  mirrorLeft: number;
  mirrorRight: number;
  drawOrder: number;
}> = [
  { id: "E", u0: 0.372, u1: 0.628, mirrorLeft: 0, mirrorRight: 0, drawOrder: 0 },
  { id: "D", u0: 0.35, u1: 0.372, mirrorLeft: 0, mirrorRight: 0, drawOrder: 1 },
  { id: "F", u0: 0.628, u1: 0.76, mirrorLeft: 0, mirrorRight: 0, drawOrder: 1 },
  { id: "C", u0: 0.325, u1: 0.35, mirrorLeft: 0, mirrorRight: 0, drawOrder: 2 },
  { id: "G", u0: 0.76, u1: 0.805, mirrorLeft: 0, mirrorRight: 0, drawOrder: 2 },
  { id: "B", u0: 0.2045, u1: 0.325, mirrorLeft: 0, mirrorRight: 0, drawOrder: 3 },
  { id: "A", u0: 0, u1: 0.2045, mirrorLeft: 0.09, mirrorRight: 0, drawOrder: 4 },
  { id: "H", u0: 0.805, u1: 1, mirrorLeft: 0, mirrorRight: 0.09, drawOrder: 4 },
];

export function clamp(val: number, min: number, max: number): number {
  const clamped = val < min ? min : val > max ? max : val;
  return clamped === 0 ? 0 : clamped;
}

export function sampleCurve(curve: ReadonlyArray<number>, indexFloat: number): number {
  if (curve.length === 0) return 0;
  if (indexFloat <= 0) return curve[0];
  const last = curve.length - 1;
  if (indexFloat >= last) return curve[last];
  const i0 = Math.floor(indexFloat);
  const frac = indexFloat - i0;
  return curve[i0] + (curve[i0 + 1] - curve[i0]) * frac;
}

export function computeColumnRise(xf: number, width: number): number {
  const safeW = Math.max(1, width);
  // Tall touch viewports need a rigid image, rather than bending its outer buildings.
  if (safeW <= NOCHE_MOBILE_MAX_WIDTH) return NOCHE_MOBILE_PAN_RISE;
  const d = (xf - safeW / 2) / safeW;
  return Math.min(0.32, 0.022 + 1.02 * Math.pow(Math.abs(d), 1.5));
}

export function computeHeroGeometry(width: number, height: number): HeroGeometry {
  const w = Math.max(1, width);
  const h = Math.max(1, height);

  const portrait = w <= NOCHE_MOBILE_MAX_WIDTH && h > w;
  const plateRatio = portrait ? 2 / 3 : 1.506;
  const ph = Math.max(w / plateRatio, (portrait ? 1.12 : 1.34) * h);
  const pw = Math.max(w, plateRatio * ph);
  const px = (w - pw) / 2;

  const fh = Math.max(h, w / 1.5);
  const fw = 1.5 * fh;
  const gap = (8.5 / 664) * w;
  const halfWidth = Math.max(0, w / 2 - gap);
  const facadeTop = (h - fh) / 2;

  return {
    width: w,
    height: h,
    unit: w / 1440,
    plate: {
      width: pw,
      height: ph,
      left: px,
      top: 0,
    },
    facade: {
      width: fw,
      height: fh,
      gap,
      halfWidth,
      leftImgLeft: halfWidth - fw / 2,
      rightImgLeft: -fw / 2,
      top: facadeTop,
    },
  };
}

export function computePieceMetrics(width: number, height: number): StreetPieceMetric[] {
  const geom = computeHeroGeometry(width, height);
  const w = geom.width;
  const { left: px, width: pw } = geom.plate;

  return RAW_PIECES.map((raw) => {
    const x0 = px + raw.u0 * pw;
    const x1 = px + raw.u1 * pw;
    const xfCenter = px + ((raw.u0 + raw.u1) * 0.5) * pw;
    const rCenter = computeColumnRise(xfCenter, w);

    const isCenter = raw.u0 <= 0.5 && raw.u1 >= 0.5;
    if (isCenter) {
      return {
        id: raw.id,
        u0: raw.u0,
        u1: raw.u1,
        meshU0: raw.u0 - raw.mirrorLeft,
        meshU1: raw.u1 + raw.mirrorRight,
        travel: 0,
        dir: 0,
        leadSec: 0,
        centerFraction: 0.5,
        rCenter,
        drawOrder: raw.drawOrder,
      };
    }

    const vis0 = clamp(x0, 0, w);
    const vis1 = clamp(x1, 0, w);
    const centerFraction =
      vis1 > vis0 ? ((vis0 + vis1) * 0.5) / w : x1 <= 0 ? 0 : 1;
    const dir: -1 | 1 = centerFraction < 0.5 ? 1 : -1;
    const travel = 0.93 * Math.abs(centerFraction - 0.5) * w;
    const leadSec = Math.max(0, 0.25 * (0.41 - travel / w));

    return {
      id: raw.id,
      u0: raw.u0,
      u1: raw.u1,
      meshU0: raw.u0 - raw.mirrorLeft,
      meshU1: raw.u1 + raw.mirrorRight,
      travel,
      dir,
      leadSec,
      centerFraction,
      rCenter,
      drawOrder: raw.drawOrder,
    };
  });
}

export function computeIntroState(
  elapsedSec: number,
  width: number,
  pieces: ReadonlyArray<StreetPieceMetric>,
): IntroState {
  const w = Math.max(1, width);
  const tAfterHold = elapsedSec - NOCHE_HOLD_SEC;

  if (tAfterHold <= 0) {
    const halfWindow = (0.5 / 664) * w;
    return {
      tAfterHold,
      facadeShiftPx: 0,
      blocksGone: false,
      clipInsetPx: Math.max(0, w / 2 - halfWindow),
      pieceOffsets: pieces.map((p) => p.dir * p.travel),
      introDone: false,
    };
  }

  const s = sampleCurve(FACADE_SLIDE_CURVE, tAfterHold * 30) / 664;
  const facadeShiftPx = s * w;
  const blocksGone = facadeShiftPx > w / 2 + 2;
  const halfWindow = (8.5 / 664 + s - 8 / 664) * w;
  const clipInsetPx = blocksGone ? 0 : Math.max(0, w / 2 - halfWindow);

  const pieceOffsets = pieces.map((p) => {
    if (p.dir === 0 || p.travel === 0) return 0;
    const prog = sampleCurve(PIECE_FAN_CURVE, (tAfterHold + p.leadSec) * 30);
    const offset = p.dir * (1 - prog) * p.travel;
    return offset === 0 ? 0 : offset;
  });

  const introDone = blocksGone && tAfterHold >= INTRO_DURATION_SEC;

  return {
    tAfterHold,
    facadeShiftPx,
    blocksGone,
    clipInsetPx,
    pieceOffsets,
    introDone,
  };
}

export function computeRelativeScrollProgress(
  trackTop: number,
  trackHeight: number,
  stageHeight: number,
): number {
  const scrollable = trackHeight - stageHeight;
  if (scrollable <= 1) return 0;
  return clamp(-trackTop / scrollable, 0, 1);
}

export function stepScrollSpring(
  state: SpringState,
  targetSp: number,
  dtSec: number,
): SpringState {
  const dt = Math.min(NOCHE_MAX_DT_SEC, Math.max(0, dtSec));
  if (dt === 0) return state;

  const omega = 9;
  const accel = omega * omega * (targetSp - state.value) - 2 * omega * state.velocity;
  const nextVel = state.velocity + accel * dt;
  const nextVal = state.value + nextVel * dt;

  if (Math.abs(targetSp - nextVal) < 1e-4 && Math.abs(nextVel) < 1e-4) {
    return {
      value: targetSp,
      velocity: 0,
      settled: true,
    };
  }

  return {
    value: nextVal,
    velocity: nextVel,
    settled: false,
  };
}

export function computeScrollVisuals(sCur: number, isDark = false): ScrollVisuals {
  const clamped = clamp(sCur, 0, 1);
  const frameK = 113 + clamped * 35;
  const nightAmount = sampleCurve(NIGHT_CURVE, frameK - 113);
  const pan = sampleCurve(PAN_RAW_CURVE, frameK - 116) / PAN_CURVE_MAX;

  return {
    frameK,
    nightAmount: isDark ? 1 - nightAmount : nightAmount,
    pan,
  };
}

export function computeWireGeometry(geometry: HeroGeometry, pan: number) {
  // Attach the title to the Saudi street facades in each composition.
  const portrait = geometry.plate.width < geometry.plate.height;
  const leftX = geometry.plate.left + geometry.plate.width * (portrait ? 0.26 : 0.354);
  const rightX = geometry.plate.left + geometry.plate.width * (portrait ? 0.76 : 0.671);
  const progress = clamp(pan, 0, 1);
  const anchorY = portrait ? 0.4 : 0.49;
  const leftY = geometry.plate.height * anchorY - progress * computeColumnRise(leftX, geometry.width) * geometry.height;
  const rightY = geometry.plate.height * anchorY - progress * computeColumnRise(rightX, geometry.width) * geometry.height;
  return {
    x: leftX,
    y: leftY,
    width: Math.hypot(rightX - leftX, rightY - leftY),
    angle: Math.atan2(rightY - leftY, rightX - leftX),
  };
}

export function computeWireColor(nightAmount: number): string {
  const value = Math.round(16 + 239 * clamp(nightAmount, 0, 1));
  return `rgb(${value}, ${value}, ${value})`;
}

export function computeAutoScrollPosition(start: number, end: number, elapsed: number, duration: number): number {
  return start + (end - start) * clamp(elapsed / Math.max(1, duration), 0, 1);
}

export function computeWireSag(geometry: HeroGeometry, progress: number): number {
  const amount = clamp(progress, 0, 1);
  const initial = computeWireGeometry(geometry, 0);
  const current = computeWireGeometry(geometry, amount);
  // Offset the rising anchors, then lower the title only slightly.
  return Math.max(0, initial.y - current.y) + geometry.height * 0.04 * amount;
}
