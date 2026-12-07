import type { CSSProperties } from 'react';
import type { SlotId } from './types';

/**
 * Canonical coordinate space for both Stage 1 (open_case.webp) and
 * Stage 2 (desk_bench.webp). Every installed component, occlusion mask,
 * interactive drop zone, and cable endpoint is defined in this single
 * 1200x750 reference plane and projected deterministically to percentages
 * so interactive slots and artwork remain pixel-locked at any screen size.
 */
export const STAGE_W = 1200;
export const STAGE_H = 750;

export interface StageRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface StagePoint {
  x: number;
  y: number;
}

export interface InstalledPartSpec {
  src: string;
  alt: string;
  rect: StageRect;
  zIndex: number;
  anchor: 'top-left' | 'center' | 'bottom-center';
  orientation: 'orthographic-front' | 'orthographic-side' | 'desk-front-22deg';
}

export interface SlotSpec {
  id: SlotId;
  rect: StageRect;
  shortLabel: string;
  alignClass?: string;
  zIndex: number;
}

/**
 * Converts a canonical 1200x750 StageRect into exact CSS percentage rules.
 * Eliminates approximate object-contain drift across viewport resolutions.
 */
export function toPctStyle(rect: StageRect, zIndex?: number): CSSProperties {
  return {
    left: `${((rect.x / STAGE_W) * 100).toFixed(4)}%`,
    top: `${((rect.y / STAGE_H) * 100).toFixed(4)}%`,
    width: `${((rect.w / STAGE_W) * 100).toFixed(4)}%`,
    height: `${((rect.h / STAGE_H) * 100).toFixed(4)}%`,
    ...(zIndex !== undefined ? { zIndex } : {}),
  };
}

/**
 * Converts a canonical 1200x750 StagePoint into exact CSS percentage coordinates.
 */
export function toPctPoint(pt: StagePoint, zIndex?: number): CSSProperties {
  return {
    left: `${((pt.x / STAGE_W) * 100).toFixed(4)}%`,
    top: `${((pt.y / STAGE_H) * 100).toFixed(4)}%`,
    ...(zIndex !== undefined ? { zIndex } : {}),
  };
}

/**
 * Stage 1 — Open PC Case (open_case.webp, 1200x750, 0° orthographic side cutaway)
 */
export const INTERNAL_PARTS = {
  motherboard: {
    src: '/assets/hardware/motherboard.webp',
    alt: 'Placa-mãe instalada',
    rect: { x: 282, y: 134, w: 342, h: 334 },
    zIndex: 12,
    anchor: 'top-left',
    orientation: 'orthographic-front',
  },
  cpu: {
    src: '/assets/hardware/cpu.webp',
    alt: 'Processador instalado',
    rect: { x: 453, y: 226, w: 58, h: 58 },
    zIndex: 15,
    anchor: 'center',
    orientation: 'orthographic-front',
  },
  cooler: {
    src: '/assets/hardware/cooler.webp',
    alt: 'Cooler instalado',
    rect: { x: 425, y: 190, w: 116, h: 132 },
    zIndex: 22,
    anchor: 'center',
    orientation: 'orthographic-front',
  },
  ram: {
    src: '/assets/hardware/ram_installed.webp',
    alt: 'Memória RAM instalada',
    rect: { x: 552, y: 151, w: 34, h: 196 },
    zIndex: 18,
    anchor: 'top-left',
    orientation: 'orthographic-front',
  },
  gpu: {
    src: '/assets/hardware/gpu_installed.webp',
    alt: 'Placa de vídeo instalada',
    rect: { x: 288, y: 354, w: 322, h: 55 },
    zIndex: 23,
    anchor: 'top-left',
    orientation: 'orthographic-side',
  },
  psu: {
    src: '/assets/hardware/psu_installed.webp',
    alt: 'Fonte de alimentação instalada',
    rect: { x: 298, y: 548, w: 176, h: 106 },
    zIndex: 14,
    anchor: 'top-left',
    orientation: 'orthographic-side',
  },
  ssd: {
    src: '/assets/hardware/ssd_installed.webp',
    alt: 'SSD instalado',
    rect: { x: 708, y: 302, w: 120, h: 84 },
    zIndex: 15,
    anchor: 'top-left',
    orientation: 'orthographic-front',
  },
  hdd: {
    src: '/assets/hardware/hdd_installed.webp',
    alt: 'HD instalado',
    rect: { x: 693, y: 571, w: 148, h: 34 },
    zIndex: 14,
    anchor: 'top-left',
    orientation: 'orthographic-side',
  },
} as const satisfies Record<string, InstalledPartSpec>;

/**
 * Foreground metallic occlusion masks cropped directly from open_case.webp
 * so installed PSU and HDD sit physically inside the chassis bays.
 */
export const INTERNAL_OCCLUSION_MASKS = {
  psuShroud: {
    src: '/assets/hardware/open_case_psu_shroud_mask.webp',
    rect: { x: 280, y: 500, w: 400, h: 168 } satisfies StageRect,
    zIndex: 16,
  },
  hddCage: {
    src: '/assets/hardware/open_case_hdd_cage_mask.webp',
    rect: { x: 684, y: 504, w: 164, h: 162 } satisfies StageRect,
    zIndex: 16,
  },
} as const;

/**
 * Exact electrical & data connector coordinates in 1200x750 space.
 */
export const INTERNAL_CONNECTORS = {
  mbAtx24Header: { x: 612, y: 281 } satisfies StagePoint,
  caseMidGrommet: { x: 646, y: 318 } satisfies StagePoint,
  psuShroudPassThrough: { x: 614, y: 534 } satisfies StagePoint,
  gpuPower8Pin: { x: 544, y: 363 } satisfies StagePoint,
  mbSataPort1: { x: 604, y: 412 } satisfies StagePoint,
  mbSataPort2: { x: 604, y: 428 } satisfies StagePoint,
  ssdSataPort: { x: 710, y: 358 } satisfies StagePoint,
  hddSataPort: { x: 701, y: 591 } satisfies StagePoint,
  mbChipsetLed: { x: 544, y: 416 } satisfies StagePoint,
  caseFrontLed: { x: 861, y: 58 } satisfies StagePoint,
  casePowerButton: { x: 832, y: 36 } satisfies StagePoint,
} as const;

/**
 * Interactive drop zones for Stage 1 aligned 1:1 to INTERNAL_PARTS rects.
 */
export const INTERNAL_SLOTS: SlotSpec[] = [
  { id: 'slot_motherboard', rect: INTERNAL_PARTS.motherboard.rect, shortLabel: 'Placa-mãe', zIndex: 10 },
  { id: 'slot_cpu', rect: { x: 438, y: 210, w: 88, h: 90 }, shortLabel: 'CPU', zIndex: 24 },
  { id: 'slot_cooler', rect: INTERNAL_PARTS.cooler.rect, shortLabel: 'Cooler', zIndex: 32 },
  { id: 'slot_ram', rect: { x: 542, y: 146, w: 54, h: 206 }, shortLabel: 'RAM', alignClass: 'justify-start pt-1', zIndex: 26 },
  { id: 'slot_gpu', rect: { x: 286, y: 344, w: 328, h: 76 }, shortLabel: 'Placa de Vídeo', zIndex: 28 },
  { id: 'slot_psu', rect: { x: 294, y: 542, w: 184, h: 118 }, shortLabel: 'Fonte', zIndex: 20 },
  { id: 'slot_storage', rect: { x: 690, y: 296, w: 152, h: 360 }, shortLabel: 'SSD / HD', zIndex: 20 },
  { id: 'slot_internal_power', rect: { x: 590, y: 236, w: 68, h: 104 }, shortLabel: 'Energia', alignClass: 'justify-end pb-1', zIndex: 36 },
  { id: 'slot_internal_data', rect: { x: 588, y: 392, w: 86, h: 70 }, shortLabel: 'Dados', zIndex: 36 },
];

export const INTERNAL_STORAGE_SUBSLOTS = {
  ssdBay: { x: 696, y: 294, w: 144, h: 102 } satisfies StageRect,
  hddBay: { x: 688, y: 512, w: 156, h: 148 } satisfies StageRect,
} as const;

/**
 * Stage 2 — External Desk Workbench (desk_bench.webp, 1200x750, horizon y = 438, tabletop y = 438..642)
 */
export const EXTERNAL_PARTS = {
  pcTower: {
    src: '/assets/hardware/case_installed.webp',
    alt: 'Gabinete montado na bancada',
    rect: { x: 720, y: 178, w: 264, h: 296 },
    zIndex: 16,
    anchor: 'bottom-center',
    orientation: 'desk-front-22deg',
  },
  monitor: {
    src: '/assets/hardware/monitor.webp',
    alt: 'Monitor instalado na bancada',
    rect: { x: 136, y: 78, w: 486, h: 407 },
    zIndex: 18,
    anchor: 'bottom-center',
    orientation: 'desk-front-22deg',
  },
  keyboard: {
    src: '/assets/hardware/keyboard_installed.webp',
    alt: 'Teclado conectado na bancada',
    rect: { x: 166, y: 516, w: 426, h: 105 },
    zIndex: 22,
    anchor: 'bottom-center',
    orientation: 'desk-front-22deg',
  },
  mouse: {
    src: '/assets/hardware/mouse_installed.webp',
    alt: 'Mouse conectado na bancada',
    rect: { x: 654, y: 530, w: 64, h: 86 },
    zIndex: 22,
    anchor: 'bottom-center',
    orientation: 'desk-front-22deg',
  },
} as const satisfies Record<string, InstalledPartSpec>;

/**
 * Exact monitor bezel inner screen viewport relative to EXTERNAL_PARTS.monitor.rect
 */
export const MONITOR_SCREEN_INSET = {
  leftPct: '1.65%',
  topPct: '1.95%',
  widthPct: '96.7%',
  heightPct: '69.6%',
} as const;

/**
 * Exact external connector points on the desk & wall in 1200x750 space.
 */
export const EXTERNAL_CONNECTORS = {
  monitorVideoRear: { x: 528, y: 364 } satisfies StagePoint,
  pcVideoRear: { x: 734, y: 378 } satisfies StagePoint,
  keyboardCableExit: { x: 379, y: 518 } satisfies StagePoint,
  pcUsbKeyboardRear: { x: 734, y: 414 } satisfies StagePoint,
  mouseCableExit: { x: 686, y: 532 } satisfies StagePoint,
  pcUsbMouseRear: { x: 734, y: 432 } satisfies StagePoint,
  pcPowerInlet: { x: 966, y: 440 } satisfies StagePoint,
  wallOutletCenter: { x: 1071, y: 305 } satisfies StagePoint,
  deskPowerButton: { x: 892, y: 184 } satisfies StagePoint,
} as const;

/**
 * Interactive drop zones for Stage 2 aligned 1:1 to EXTERNAL_PARTS rects & cable spans.
 */
export const EXTERNAL_SLOTS: SlotSpec[] = [
  { id: 'slot_monitor', rect: EXTERNAL_PARTS.monitor.rect, shortLabel: 'Monitor', zIndex: 20 },
  { id: 'slot_video_cable', rect: { x: 604, y: 318, w: 138, h: 112 }, shortLabel: 'Cabo de Vídeo', zIndex: 32 },
  { id: 'slot_keyboard', rect: { x: 158, y: 506, w: 442, h: 124 }, shortLabel: 'Teclado', zIndex: 24 },
  { id: 'slot_mouse', rect: { x: 620, y: 512, w: 134, h: 118 }, shortLabel: 'Mouse', zIndex: 24 },
  { id: 'slot_ac_power', rect: { x: 966, y: 242, w: 162, h: 214 }, shortLabel: 'Cabo da Tomada', zIndex: 32 },
];
