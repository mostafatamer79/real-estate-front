import test from "node:test";
import assert from "node:assert/strict";
import {
  computeWireGeometry,
  computeWireSag,
  computeAutoScrollPosition,
  computeWireColor,
  computeColumnRise,
  computeHeroGeometry,
  computeHeroPixelRatio,
  computeIntroState,
  computePieceMetrics,
  computeRelativeScrollProgress,
  computeScrollVisuals,
  stepScrollSpring,
} from "./noche-motion.ts";

test("hero limits mobile GPU pixels without exceeding the screen density", () => {
  assert.equal(computeHeroPixelRatio(390, 3), 1.5);
  assert.equal(computeHeroPixelRatio(1440, 3), 2);
  assert.equal(computeHeroPixelRatio(390, 1), 1);
  assert.equal(computeHeroPixelRatio(390, Number.NaN), 1);
});

test("hero geometry maintains street coverage, exact 50% facade seam, at small and large viewports", () => {
  const viewports = [
    [320, 568],
    [390, 844],
    [844, 390],
    [1440, 900],
    [2560, 1440],
  ];

  for (const [w, h] of viewports) {
    const g = computeHeroGeometry(w, h);
    assert.ok(g.plate.width >= w, `plate width covers ${w}`);
    const portrait = w <= 820 && h > w;
    assert.ok(g.plate.height >= (portrait ? 1.08 : 1.26) * h - 1e-6, `plate covers its full scroll at ${w}x${h}`);
    assert.ok(Math.abs(g.plate.width / g.plate.height - (portrait ? 2 / 3 : 1.506)) < 1e-3);
    if (portrait) {
      // The Arabic labels occupy the central 60% of the portrait artwork.
      assert.ok(g.plate.left + g.plate.width * 0.2 >= -2, "left label stays on screen");
      assert.ok(g.plate.left + g.plate.width * 0.8 <= w + 2, "right label stays on screen");
    }

    // Left half right-edge and right half left-edge must both meet at fw / 2 (exact 50% seam)
    const halfWidth = w / 2 - g.facade.gap;
    assert.ok(Math.abs(g.facade.leftImgLeft + g.facade.width / 2 - halfWidth) < 1e-6);
    assert.ok(Math.abs(g.facade.rightImgLeft + g.facade.width / 2) < 1e-6);


  }
});

test("eight street pieces partition [0,1] cleanly with mirrored outer flaps and inner-first draw order", () => {
  const pieces = computePieceMetrics(1440, 900);
  assert.equal(pieces.length, 8);

  const byId = Object.fromEntries(pieces.map((p) => [p.id, p]));
  assert.equal(byId.A.u0, 0);
  assert.equal(byId.H.u1, 1);
  assert.ok(byId.A.meshU0 < 0, "outer left piece extends mirrored flap");
  assert.ok(byId.H.meshU1 > 1, "outer right piece extends mirrored flap");

  // Contiguous [u0, u1] across A..H
  const ordered = ["A", "B", "C", "D", "E", "F", "G", "H"].map((id) => byId[id]);
  for (let i = 0; i < ordered.length - 1; i++) {
    assert.ok(Math.abs(ordered[i].u1 - ordered[i + 1].u0) < 1e-9);
  }

  // Center piece E never slides; outer pieces slide toward center
  assert.equal(byId.E.travel, 0);
  assert.equal(byId.E.dir, 0);
  assert.ok(byId.A.travel > 0 && byId.A.dir === 1);
  assert.ok(byId.H.travel > 0 && byId.H.dir === -1);

  // Inner pieces lead outer pieces
  assert.ok(byId.D.leadSec > byId.A.leadSec);
  assert.ok(byId.A.leadSec >= 0 && byId.A.leadSec < 0.01);

  // Draw order puts E before A and H
  const eIdx = pieces.findIndex((p) => p.id === "E");
  const aIdx = pieces.findIndex((p) => p.id === "A");
  const hIdx = pieces.findIndex((p) => p.id === "H");
  assert.ok(eIdx < aIdx && eIdx < hIdx);
});

test("intro state holds for 0.40s, parts facade by ~0.95s, and lands all pieces by ~1.20s", () => {
  const pieces = computePieceMetrics(1440, 900);

  const holdState = computeIntroState(0.2, 1440, pieces);
  assert.equal(holdState.facadeShiftPx, 0);
  assert.equal(holdState.blocksGone, false);
  assert.equal(holdState.introDone, false);
  assert.ok(holdState.clipInsetPx > 700);

  const midState = computeIntroState(0.4 + 0.6, 1440, pieces);
  assert.ok(midState.facadeShiftPx > 0);
  assert.ok(midState.clipInsetPx < holdState.clipInsetPx);

  const afterBlocksExit = computeIntroState(0.4 + 0.95, 1440, pieces);
  assert.equal(afterBlocksExit.blocksGone, true);
  assert.equal(afterBlocksExit.clipInsetPx, 0);

  const landed = computeIntroState(0.4 + 1.2, 1440, pieces);
  assert.equal(landed.introDone, true);
  for (const offset of landed.pieceOffsets) {
    assert.equal(offset, 0);
  }
});

test("relative scroll progress clamps to hero track bounds", () => {
  assert.equal(computeRelativeScrollProgress(120, 2340, 900), 0);
  assert.equal(computeRelativeScrollProgress(0, 2340, 900), 0);
  assert.ok(Math.abs(computeRelativeScrollProgress(-720, 2340, 900) - 0.5) < 1e-6);
  assert.equal(computeRelativeScrollProgress(-1440, 2340, 900), 1);
  assert.equal(computeRelativeScrollProgress(-2200, 2340, 900), 1);
  assert.equal(computeRelativeScrollProgress(-50, 900, 900), 0);
});

test("scroll visuals and critically damped spring match endpoints without overshoot", () => {
  const start = computeScrollVisuals(0);
  assert.equal(start.frameK, 113);
  assert.equal(start.nightAmount, 0);
  assert.equal(start.pan, 0);

  const mid = computeScrollVisuals(0.5);
  assert.ok(mid.nightAmount > 0 && mid.nightAmount < 1);
  assert.ok(mid.pan > 0 && mid.pan < 1);

  const end = computeScrollVisuals(1);
  assert.equal(end.frameK, 148);
  assert.equal(end.nightAmount, 1);
  assert.equal(end.pan, 1);

  // Column rise increases toward edges and caps at 0.32
  const centerRise = computeColumnRise(720, 1440);
  const edgeRise = computeColumnRise(0, 1440);
  assert.ok(Math.abs(centerRise - 0.022) < 1e-6);
  assert.ok(edgeRise > centerRise && edgeRise <= 0.32);

  // Critically damped spring converges monotonically to 1.0 without overshooting
  let spring = { value: 0, velocity: 0, settled: false };
  for (let i = 0; i < 200; i++) {
    spring = stepScrollSpring(spring, 1, 1 / 60);
    assert.ok(spring.value >= 0 && spring.value <= 1.0001, `no overshoot: ${spring.value}`);
  }
  assert.equal(spring.value, 1);
  assert.equal(spring.velocity, 0);
  assert.equal(spring.settled, true);
});


test("wire tracks both sign anchors and keeps the street covering the frame without a ledge", () => {
  for (const [w,h] of [[320,568],[390,844],[1440,900],[2560,1440]]) {
    const geometry=computeHeroGeometry(w,h);
    const day=computeWireGeometry(geometry,0);
    const night=computeWireGeometry(geometry,1);
    assert.ok(day.width>0);
    assert.ok(day.x<w/2 && day.x+Math.cos(day.angle)*day.width>w/2);
    assert.ok(night.y<day.y, "wire rises with the street");
    assert.ok(Math.abs((night.x-day.x))<1e-6, "sign horizontal positions stay fixed");
    const maxRise = w <= 820 ? 0.08 : 0.32;
    assert.ok(geometry.plate.height-maxRise*h>=h, "no uncovered strip after removing the stone ledge");
  }
});


test("wire text changes from dark daylight to white night without invalid color values", () => {
  assert.equal(computeWireColor(0), "rgb(16, 16, 16)");
  assert.equal(computeWireColor(1), "rgb(255, 255, 255)");
  assert.equal(computeWireColor(-1), computeWireColor(0));
  assert.equal(computeWireColor(2), computeWireColor(1));
  assert.equal(computeWireColor(0.5), "rgb(136, 136, 136)");
});


test("automatic scroll advances by elapsed time and stops exactly at the next content", () => {
  assert.equal(computeAutoScrollPosition(100,2100,0,20000),100);
  assert.equal(computeAutoScrollPosition(100,2100,10000,20000),1100);
  assert.equal(computeAutoScrollPosition(100,2100,20000,20000),2100);
  assert.equal(computeAutoScrollPosition(100,2100,30000,20000),2100);
  assert.equal(computeAutoScrollPosition(100,2100,-1,20000),100);
  assert.equal(computeAutoScrollPosition(2100,2100,10000,20000),2100);
});


test("scroll lowers the text at the center while the wire endpoints remain attached", () => {
  for (const [w,h] of [[320,568],[390,844],[1440,900],[2560,1440]]) {
    const geometry=computeHeroGeometry(w,h);
    const start=computeWireGeometry(geometry,0);
    const end=computeWireGeometry(geometry,1);
    assert.equal(computeWireSag(geometry,0),0);
    assert.ok(end.y+computeWireSag(geometry,1)>start.y, "title moves downward on every viewport");
    assert.ok(end.y+computeWireSag(geometry,1)-start.y <= h*0.041, "downward travel stays gentle");
    assert.ok(computeWireSag(geometry,0.5)<computeWireSag(geometry,1));
    assert.equal(computeWireSag(geometry,2),computeWireSag(geometry,1));
  }
});

test("mobile street keeps every column aligned throughout the scroll", () => {
  for (const width of [320, 390, 430, 768, 820]) {
    const height = 844;
    const geometry = computeHeroGeometry(width, height);
    const columns = [geometry.plate.left, 0, width / 2, width, geometry.plate.left + geometry.plate.width];
    for (const pan of [0, 0.25, 0.75, 1]) {
      const offsets = columns.map(x => computeColumnRise(x, width) * height * pan);
      assert.ok(offsets.every(value => Math.abs(value - offsets[0]) < 1e-6), `no bending at ${width}px, pan=${pan}`);
      assert.ok(geometry.plate.height - offsets[0] >= height, "image still covers the stage");
    }
    const pieces = computePieceMetrics(width, height);
    assert.ok(pieces.every(piece => piece.rCenter === pieces[0].rCenter), "DOM fallback matches uniform GPU pan");
  }
  assert.ok(computeColumnRise(0, 1440) > computeColumnRise(720, 1440), "desktop retains depth motion");
});

test("dark mode fades from night to day without changing the camera movement", () => {
  assert.equal(computeScrollVisuals(0, true).nightAmount, 1);
  assert.equal(computeScrollVisuals(1, true).nightAmount, 0);
  for (const progress of [0, 0.25, 0.5, 0.75, 1]) {
    const light = computeScrollVisuals(progress);
    assert.deepEqual(computeScrollVisuals(progress, true), {
      ...light,
      nightAmount: 1 - light.nightAmount,
    });
  }
});
