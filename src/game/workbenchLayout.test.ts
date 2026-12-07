import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EXTERNAL_CONNECTORS,
  EXTERNAL_PARTS,
  EXTERNAL_SLOTS,
  INTERNAL_CONNECTORS,
  INTERNAL_OCCLUSION_MASKS,
  INTERNAL_PARTS,
  INTERNAL_SLOTS,
  STAGE_H,
  STAGE_W,
  toPctStyle,
  type StageRect,
} from './workbenchLayout';

function assertInsideStage(rect: StageRect, label: string) {
  assert.ok(rect.x >= 0 && rect.y >= 0, `${label} must have non-negative origin`);
  assert.ok(rect.w > 0 && rect.h > 0, `${label} must have positive dimensions`);
  assert.ok(rect.x + rect.w <= STAGE_W, `${label} right edge exceeds STAGE_W`);
  assert.ok(rect.y + rect.h <= STAGE_H, `${label} bottom edge exceeds STAGE_H`);
}

function assertRectContains(outer: StageRect, inner: StageRect, label: string) {
  assert.ok(inner.x >= outer.x, `${label} left edge outside parent`);
  assert.ok(inner.y >= outer.y, `${label} top edge outside parent`);
  assert.ok(inner.x + inner.w <= outer.x + outer.w, `${label} right edge outside parent`);
  assert.ok(inner.y + inner.h <= outer.y + outer.h, `${label} bottom edge outside parent`);
}

test('all internal and external parts, masks, and slots fit strictly within 1200x750', () => {
  for (const [key, part] of Object.entries(INTERNAL_PARTS)) {
    assertInsideStage(part.rect, `INTERNAL_PARTS.${key}`);
  }
  for (const [key, mask] of Object.entries(INTERNAL_OCCLUSION_MASKS)) {
    assertInsideStage(mask.rect, `INTERNAL_OCCLUSION_MASKS.${key}`);
  }
  for (const slot of INTERNAL_SLOTS) {
    assertInsideStage(slot.rect, `INTERNAL_SLOTS.${slot.id}`);
  }
  for (const [key, part] of Object.entries(EXTERNAL_PARTS)) {
    assertInsideStage(part.rect, `EXTERNAL_PARTS.${key}`);
  }
  for (const slot of EXTERNAL_SLOTS) {
    assertInsideStage(slot.rect, `EXTERNAL_SLOTS.${slot.id}`);
  }
});

test('CPU, Cooler, RAM, and GPU sit cleanly anchored on the installed Motherboard', () => {
  const mb = INTERNAL_PARTS.motherboard.rect;
  assertRectContains(mb, INTERNAL_PARTS.cpu.rect, 'CPU inside Motherboard');
  assertRectContains(mb, INTERNAL_PARTS.cooler.rect, 'Cooler inside Motherboard');
  assertRectContains(mb, INTERNAL_PARTS.ram.rect, 'RAM inside Motherboard');
  // GPU sits horizontally across the PCIe slot within the motherboard bounds
  assertRectContains(mb, INTERNAL_PARTS.gpu.rect, 'GPU inside Motherboard');
  // Cooler sits directly centered over CPU socket (within 4px tolerance)
  const cpuCx = INTERNAL_PARTS.cpu.rect.x + INTERNAL_PARTS.cpu.rect.w / 2;
  const cpuCy = INTERNAL_PARTS.cpu.rect.y + INTERNAL_PARTS.cpu.rect.h / 2;
  const coolerCx = INTERNAL_PARTS.cooler.rect.x + INTERNAL_PARTS.cooler.rect.w / 2;
  const coolerCy = INTERNAL_PARTS.cooler.rect.y + INTERNAL_PARTS.cooler.rect.h / 2;
  assert.ok(Math.abs(cpuCx - coolerCx) <= 4, 'Cooler X centered on CPU socket');
  assert.ok(Math.abs(cpuCy - coolerCy) <= 4, 'Cooler Y centered on CPU socket');
});

test('PSU and HDD sit behind their foreground chassis occlusion masks', () => {
  assert.ok(
    INTERNAL_PARTS.psu.zIndex < INTERNAL_OCCLUSION_MASKS.psuShroud.zIndex,
    'PSU must render behind PSU shroud occlusion mask',
  );
  assert.ok(
    INTERNAL_PARTS.hdd.zIndex < INTERNAL_OCCLUSION_MASKS.hddCage.zIndex,
    'HDD must render behind HDD cage occlusion mask',
  );
  assertRectContains(INTERNAL_OCCLUSION_MASKS.psuShroud.rect, INTERNAL_PARTS.psu.rect, 'PSU inside shroud');
  assertRectContains(INTERNAL_OCCLUSION_MASKS.hddCage.rect, INTERNAL_PARTS.hdd.rect, 'HDD inside cage');
});

test('external bench items rest grounded on the desk tabletop plane (y = 438..642)', () => {
  const DESK_HORIZON = 438;
  const DESK_FRONT_EDGE = 642;
  for (const [key, part] of Object.entries(EXTERNAL_PARTS)) {
    const bottomY = part.rect.y + part.rect.h;
    assert.ok(
      bottomY >= DESK_HORIZON && bottomY <= DESK_FRONT_EDGE,
      `${key} bottom (${bottomY}) must rest on desk tabletop (${DESK_HORIZON}..${DESK_FRONT_EDGE})`,
    );
  }
  assert.equal(EXTERNAL_CONNECTORS.wallOutletCenter.x, 1071);
  assert.equal(EXTERNAL_CONNECTORS.wallOutletCenter.y, 305);
  assert.ok(INTERNAL_CONNECTORS.mbAtx24Header.x > INTERNAL_PARTS.ram.rect.x + INTERNAL_PARTS.ram.rect.w);
});

test('toPctStyle produces deterministic percentage CSS coordinates', () => {
  const css = toPctStyle({ x: 300, y: 150, w: 600, h: 375 }, 20);
  assert.equal(css.left, '25.0000%');
  assert.equal(css.top, '20.0000%');
  assert.equal(css.width, '50.0000%');
  assert.equal(css.height, '50.0000%');
  assert.equal(css.zIndex, 20);
});
