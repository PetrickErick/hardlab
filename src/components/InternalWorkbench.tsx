import { Check, Info, Power, X } from 'lucide-react';
import { COMPONENT_DEFINITIONS, SLOT_DEFINITIONS } from '../game/componentsData';
import type { AssemblyState, ComponentId, InspectableId, SlotId } from '../game/types';
import {
  INTERNAL_CONNECTORS,
  INTERNAL_OCCLUSION_MASKS,
  INTERNAL_PARTS,
  INTERNAL_SLOTS,
  INTERNAL_STORAGE_SUBSLOTS,
  STAGE_H,
  STAGE_W,
  toPctPoint,
  toPctStyle,
  type SlotSpec,
  type StageRect,
} from '../game/workbenchLayout';

interface InternalWorkbenchProps {
  state: AssemblyState;
  activeComponentId: ComponentId | null;
  hoveredSlotId: SlotId | null;
  errorSlotId: SlotId | null;
  hintSlotId: SlotId | null;
  onSlotClick: (slotId: SlotId) => void;
  onInspect: (id: InspectableId) => void;
  onPowerButtonClick: () => void;
}

export function InternalWorkbench({
  state,
  activeComponentId,
  hoveredSlotId,
  errorSlotId,
  hintSlotId,
  onSlotClick,
  onInspect,
  onPowerButtonClick,
}: InternalWorkbenchProps) {
  const isPowered = state.powerStatus !== 'off';
  const inst = state.installed;

  const isSlotInteractive = (slotId: SlotId): boolean => {
    if (slotId === 'slot_motherboard') return !inst.motherboard;
    if (slotId === 'slot_cpu') return !inst.cpu;
    if (slotId === 'slot_cooler') {
      return !inst.cooler && (inst.cpu || activeComponentId === 'cooler' || hintSlotId === 'slot_cooler');
    }
    if (slotId === 'slot_ram') return !inst.ram;
    if (slotId === 'slot_gpu') return !inst.gpu;
    if (slotId === 'slot_psu') return !inst.psu;
    if (slotId === 'slot_storage') {
      if (!inst.ssd && !inst.hdd) return true;
      if (inst.ssd && !inst.hdd) return activeComponentId === 'hdd';
      if (inst.hdd && !inst.ssd) return activeComponentId === 'ssd';
      return false;
    }
    if (slotId === 'slot_internal_power') return !inst.internal_power_cable;
    if (slotId === 'slot_internal_data') return !inst.internal_data_cable;
    return true;
  };

  // Dynamic storage bay positioning so optional 2nd drive never overlaps the installed drive
  const getSlotRect = (slot: SlotSpec): StageRect => {
    if (slot.id === 'slot_storage') {
      if (inst.ssd && !inst.hdd) return INTERNAL_STORAGE_SUBSLOTS.hddBay;
      if (inst.hdd && !inst.ssd) return INTERNAL_STORAGE_SUBSLOTS.ssdBay;
    }
    return slot.rect;
  };

  const c = INTERNAL_CONNECTORS;

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-between rounded-2xl bg-[#0B1220] p-2.5 sm:p-4 border border-slate-800 overflow-hidden shadow-lg">
      {/* Subtle overhead studio ambiance */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 35%, rgba(56, 189, 248, 0.08) 0%, rgba(11, 18, 32, 0) 70%)',
        }}
      />

      {/* Workbench top bar */}
      <div className="relative z-10 flex w-full max-w-[740px] items-center justify-between gap-2 text-xs text-slate-300">
        <span className="font-semibold text-[#F1F5F9] truncate">
          Etapa 1 · Interior do gabinete aberto
        </span>
        <button
          type="button"
          onClick={() => onInspect('case')}
          onMouseEnter={() => onInspect('case')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-[#38BDF8]/60 hover:text-white focus-visible:outline-2 focus-visible:outline-[#38BDF8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Info className="h-3.5 w-3.5 text-[#38BDF8]" />
          <span>Sobre o Gabinete</span>
        </button>
      </div>

      {/* Main Unified 1200x750 Orthographic Open PC Case Stage */}
      <div
        data-testid="internal-workbench-stage"
        className="relative my-auto w-full max-w-[720px] aspect-[16/10] select-none rounded-xl overflow-hidden shadow-[inset_0_0_0_1px_rgba(148,163,184,0.16)]"
      >
        {/* Base Layer: Open PC Case Chassis (1200x750) */}
        <img
          src="/assets/hardware/open_case.webp"
          alt="Interior do gabinete aberto na bancada de montagem"
          draggable={false}
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-fill pointer-events-none"
        />

        {/* Subtle Powered Interior Ambience when PC is Running */}
        {isPowered && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-opacity duration-500"
            style={{
              background:
                'radial-gradient(circle at 42% 42%, rgba(56, 189, 248, 0.14) 0%, rgba(16, 185, 129, 0.05) 36%, transparent 64%)',
            }}
          />
        )}

        {/* === LAYER 1: INSTALLED MOTHERBOARD (flush over brass standoffs & rear I/O) === */}
        {inst.motherboard && (
          <div
            role="presentation"
            data-installed-part="motherboard"
            onClick={() => onInspect('motherboard')}
            onMouseEnter={() => onInspect('motherboard')}
            style={toPctStyle(INTERNAL_PARTS.motherboard.rect, INTERNAL_PARTS.motherboard.zIndex)}
            className="animate-snap-pop absolute cursor-pointer"
          >
            <img
              src={INTERNAL_PARTS.motherboard.src}
              alt={INTERNAL_PARTS.motherboard.alt}
              draggable={false}
              referrerPolicy="no-referrer"
              className="h-full w-full object-fill drop-shadow-[0_2px_4px_rgba(0,0,0,0.72)]"
            />
          </div>
        )}

        {/* === LAYER 2: INSTALLED CPU (seated flush inside LGA socket opening) === */}
        {inst.cpu && (
          <div
            role="presentation"
            data-installed-part="cpu"
            onClick={() => onInspect('cpu')}
            onMouseEnter={() => onInspect('cpu')}
            style={toPctStyle(INTERNAL_PARTS.cpu.rect, INTERNAL_PARTS.cpu.zIndex)}
            className="animate-snap-pop absolute cursor-pointer"
          >
            <img
              src={INTERNAL_PARTS.cpu.src}
              alt={INTERNAL_PARTS.cpu.alt}
              draggable={false}
              referrerPolicy="no-referrer"
              className="h-full w-full object-fill drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
            />
          </div>
        )}

        {/* === LAYER 3: INSTALLED RAM (orthographic vertical edge spines seated in DIMM channels) === */}
        {inst.ram && (
          <div
            role="presentation"
            data-installed-part="ram"
            onClick={() => onInspect('ram')}
            onMouseEnter={() => onInspect('ram')}
            style={toPctStyle(INTERNAL_PARTS.ram.rect, INTERNAL_PARTS.ram.zIndex)}
            className="animate-snap-pop absolute cursor-pointer"
          >
            <img
              src={INTERNAL_PARTS.ram.src}
              alt={INTERNAL_PARTS.ram.alt}
              draggable={false}
              referrerPolicy="no-referrer"
              className={[
                'h-full w-full object-fill drop-shadow-[1px_2px_3px_rgba(0,0,0,0.82)]',
                isPowered ? 'brightness-115' : '',
              ].join(' ')}
            />
            {isPowered && (
              <>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-[6%] left-[19%] w-[2px] rounded-full bg-[#38BDF8] opacity-75 shadow-[0_0_6px_#38BDF8]"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-[6%] right-[19%] w-[2px] rounded-full bg-[#38BDF8] opacity-75 shadow-[0_0_6px_#38BDF8]"
                />
              </>
            )}
          </div>
        )}

        {/* === LAYER 4: INSTALLED COOLER (centered directly over CPU & 4 mounting holes) === */}
        {inst.cooler && (
          <div
            role="presentation"
            data-installed-part="cooler"
            onClick={() => onInspect('cooler')}
            onMouseEnter={() => onInspect('cooler')}
            style={toPctStyle(INTERNAL_PARTS.cooler.rect, INTERNAL_PARTS.cooler.zIndex)}
            className="animate-snap-pop absolute cursor-pointer"
          >
            <img
              src={INTERNAL_PARTS.cooler.src}
              alt={INTERNAL_PARTS.cooler.alt}
              draggable={false}
              referrerPolicy="no-referrer"
              className="h-full w-full object-fill drop-shadow-[0_3px_5px_rgba(0,0,0,0.82)]"
            />
            {isPowered && (
              <svg
                viewBox="0 0 100 100"
                aria-hidden="true"
                className="pointer-events-none absolute left-[12%] top-[14%] h-[72%] w-[76%]"
              >
                <g className="animate-fan-spin" style={{ transformOrigin: '50px 50px' }}>
                  {[0, 51.4, 102.8, 154.2, 205.6, 257, 308.4].map((deg) => (
                    <path
                      key={deg}
                      d="M50 50 C55 34, 68 32, 72 42 C65 50, 57 52, 50 50 Z"
                      fill="#38BDF8"
                      fillOpacity="0.34"
                      transform={`rotate(${deg} 50 50)`}
                    />
                  ))}
                  <circle cx="50" cy="50" r="10" fill="#0B1220" fillOpacity="0.55" stroke="#38BDF8" strokeWidth="1.2" strokeOpacity="0.6" />
                  <circle cx="50" cy="50" r="3.5" fill="#38BDF8" />
                </g>
              </svg>
            )}
          </div>
        )}

        {/* === LAYER 5: INSTALLED GPU (horizontal side-edge profile plugged into PCIe x16 & rear bracket) === */}
        {inst.gpu && (
          <div
            role="presentation"
            data-installed-part="gpu"
            onClick={() => onInspect('gpu')}
            onMouseEnter={() => onInspect('gpu')}
            style={toPctStyle(INTERNAL_PARTS.gpu.rect, INTERNAL_PARTS.gpu.zIndex)}
            className="animate-snap-pop absolute cursor-pointer"
          >
            <img
              src={INTERNAL_PARTS.gpu.src}
              alt={INTERNAL_PARTS.gpu.alt}
              draggable={false}
              referrerPolicy="no-referrer"
              className="h-full w-full object-fill drop-shadow-[0_4px_6px_rgba(0,0,0,0.88)]"
            />
            {isPowered && (
              <span
                aria-hidden="true"
                style={{ left: '14%', right: '11%', bottom: '18%' }}
                className="pointer-events-none absolute h-[2px] rounded-full bg-[#38BDF8]/80 shadow-[0_0_8px_2px_rgba(56,189,248,0.65)]"
              />
            )}
          </div>
        )}

        {/* === LAYER 6: INSTALLED PSU (flat orthographic side profile seated BEHIND PSU shroud mask) === */}
        {inst.psu && (
          <div
            role="presentation"
            data-installed-part="psu"
            onClick={() => onInspect('psu')}
            onMouseEnter={() => onInspect('psu')}
            style={toPctStyle(INTERNAL_PARTS.psu.rect, INTERNAL_PARTS.psu.zIndex)}
            className="animate-snap-pop absolute cursor-pointer"
          >
            <img
              src={INTERNAL_PARTS.psu.src}
              alt={INTERNAL_PARTS.psu.alt}
              draggable={false}
              referrerPolicy="no-referrer"
              className="h-full w-full object-fill brightness-95"
            />
            {/* Inner PSU shroud cutout depth AO shadow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 shadow-[inset_0_4px_10px_rgba(0,0,0,0.8)]"
            />
            <span
              aria-hidden="true"
              style={{ right: '11%', top: '26%' }}
              className={[
                'pointer-events-none absolute h-2 w-2 rounded-full transition-all duration-300',
                isPowered
                  ? 'bg-[#10B981] shadow-[0_0_8px_2px_rgba(16,185,129,0.8)]'
                  : 'bg-slate-600/80',
              ].join(' ')}
            />
          </div>
        )}

        {/* === FOREGROUND OCCLUSION MASK 1: REAL STEEL PSU SHROUD OVERLAY === */}
        <img
          src={INTERNAL_OCCLUSION_MASKS.psuShroud.src}
          alt=""
          aria-hidden="true"
          draggable={false}
          referrerPolicy="no-referrer"
          style={toPctStyle(INTERNAL_OCCLUSION_MASKS.psuShroud.rect, INTERNAL_OCCLUSION_MASKS.psuShroud.zIndex)}
          className="pointer-events-none absolute object-fill"
        />

        {/* === LAYER 7: INSTALLED SSD (flat 0° orthographic 2.5" drive bolted flush onto upper SSD tray) === */}
        {inst.ssd && (
          <div
            role="presentation"
            data-installed-part="ssd"
            onClick={() => onInspect('ssd')}
            onMouseEnter={() => onInspect('ssd')}
            style={toPctStyle(INTERNAL_PARTS.ssd.rect, INTERNAL_PARTS.ssd.zIndex)}
            className="animate-snap-pop absolute cursor-pointer"
          >
            <img
              src={INTERNAL_PARTS.ssd.src}
              alt={INTERNAL_PARTS.ssd.alt}
              draggable={false}
              referrerPolicy="no-referrer"
              className="h-full w-full object-fill drop-shadow-[0_2px_3px_rgba(0,0,0,0.82)]"
            />
            {isPowered && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-[10%] bottom-[16%] h-1.5 w-1.5 rounded-full bg-[#38BDF8] shadow-[0_0_7px_#38BDF8]"
              />
            )}
          </div>
        )}

        {/* === LAYER 8: INSTALLED HDD (horizontal 3.5" drive sled seated INSIDE steel drive cage) === */}
        {inst.hdd && (
          <div
            role="presentation"
            data-installed-part="hdd"
            onClick={() => onInspect('hdd')}
            onMouseEnter={() => onInspect('hdd')}
            style={toPctStyle(INTERNAL_PARTS.hdd.rect, INTERNAL_PARTS.hdd.zIndex)}
            className="animate-snap-pop absolute cursor-pointer"
          >
            <img
              src={INTERNAL_PARTS.hdd.src}
              alt={INTERNAL_PARTS.hdd.alt}
              draggable={false}
              referrerPolicy="no-referrer"
              className="h-full w-full object-fill drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]"
            />
          </div>
        )}

        {/* === FOREGROUND OCCLUSION MASK 2: REAL 3.5" DRIVE CAGE VERTICAL STEEL RAILS === */}
        <img
          src={INTERNAL_OCCLUSION_MASKS.hddCage.src}
          alt=""
          aria-hidden="true"
          draggable={false}
          referrerPolicy="no-referrer"
          style={toPctStyle(INTERNAL_OCCLUSION_MASKS.hddCage.rect, INTERNAL_OCCLUSION_MASKS.hddCage.zIndex)}
          className="pointer-events-none absolute object-fill"
        />

        {/* === LAYER 9: PRECISION UNIFIED 1200x750 CABLES & STATUS LED OVERLAY === */}
        <svg
          viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
          className="pointer-events-none absolute inset-0 h-full w-full"
          style={{ zIndex: 25 }}
        >
          <defs>
            <filter id="cableContactShadow" x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="1" dy="3" stdDeviation="2.5" floodColor="#020617" floodOpacity="0.82" />
            </filter>
            <linearGradient id="atxPlugBody" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="50%" stopColor="#0F172A" />
              <stop offset="100%" stopColor="#020617" />
            </linearGradient>
            <linearGradient id="sataRibbon" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="55%" stopColor="#0284C7" />
              <stop offset="100%" stopColor="#0369A1" />
            </linearGradient>
          </defs>

          {/* Motherboard Chipset Power Status LED */}
          {inst.motherboard && (
            <g>
              <circle
                cx={c.mbChipsetLed.x}
                cy={c.mbChipsetLed.y}
                r="3.2"
                fill={isPowered ? '#10B981' : '#334155'}
              />
              {isPowered && (
                <circle cx={c.mbChipsetLed.x} cy={c.mbChipsetLed.y} r="7.5" fill="#10B981" opacity="0.28" />
              )}
            </g>
          )}

          {/* Front-Top Chassis Power LED */}
          <circle
            cx={c.caseFrontLed.x}
            cy={c.caseFrontLed.y}
            r="4.5"
            fill={isPowered ? '#10B981' : '#334155'}
            className={isPowered ? 'animate-led-breathe' : ''}
          />
          {isPowered && <circle cx={c.caseFrontLed.x} cy={c.caseFrontLed.y} r="11" fill="#10B981" opacity="0.28" />}

          {/* === INSTALLED 24-PIN ATX INTERNAL POWER CABLE === */}
          {inst.internal_power_cable && (
            <g
              filter="url(#cableContactShadow)"
              className="pointer-events-auto cursor-pointer"
              onClick={() => onInspect('internal_power_cable')}
              onMouseEnter={() => onInspect('internal_power_cable')}
            >
              {/* Main braided 24-pin ATX bundle: PSU shroud pass-through -> mid rubber grommet -> exact 24-pin header */}
              <path
                d={`M${c.psuShroudPassThrough.x} ${c.psuShroudPassThrough.y} C648 514, 658 386, ${c.caseMidGrommet.x} ${c.caseMidGrommet.y} C642 292, 634 281, ${c.mbAtx24Header.x} ${c.mbAtx24Header.y}`}
                fill="none"
                stroke="#050911"
                strokeWidth="20"
                strokeLinecap="round"
                className="animate-cable-draw"
              />
              <path
                d={`M${c.psuShroudPassThrough.x} ${c.psuShroudPassThrough.y} C648 514, 658 386, ${c.caseMidGrommet.x} ${c.caseMidGrommet.y} C642 292, 634 281, ${c.mbAtx24Header.x} ${c.mbAtx24Header.y}`}
                fill="none"
                stroke="#1E293B"
                strokeWidth="14"
                strokeLinecap="round"
                className="animate-cable-draw"
              />
              <path
                d={`M${c.psuShroudPassThrough.x} ${c.psuShroudPassThrough.y} C648 514, 658 386, ${c.caseMidGrommet.x} ${c.caseMidGrommet.y} C642 292, 634 281, ${c.mbAtx24Header.x} ${c.mbAtx24Header.y}`}
                fill="none"
                stroke="#475569"
                strokeWidth="6.5"
                strokeDasharray="4 5"
                strokeLinecap="round"
                opacity="0.7"
                className="animate-cable-draw"
              />
              <path
                d={`M${c.psuShroudPassThrough.x} ${c.psuShroudPassThrough.y} C648 514, 658 386, ${c.caseMidGrommet.x} ${c.caseMidGrommet.y} C642 292, 634 281, ${c.mbAtx24Header.x} ${c.mbAtx24Header.y}`}
                fill="none"
                stroke="#F59E0B"
                strokeWidth="2.8"
                strokeDasharray="11 13"
                strokeLinecap="round"
                opacity="0.9"
                className="animate-cable-draw"
              />
              {/* Molded 24-pin ATX Plug Housing seated flush onto Motherboard 24-pin Header */}
              <rect
                x={c.mbAtx24Header.x - 10}
                y={c.mbAtx24Header.y - 31}
                width="20"
                height="62"
                rx="3"
                fill="url(#atxPlugBody)"
                stroke="#475569"
                strokeWidth="1.5"
              />
              <rect
                x={c.mbAtx24Header.x - 6}
                y={c.mbAtx24Header.y - 25}
                width="3.5"
                height="50"
                rx="1"
                fill="#F59E0B"
                opacity="0.9"
              />
              <line
                x1={c.mbAtx24Header.x + 3}
                y1={c.mbAtx24Header.y - 24}
                x2={c.mbAtx24Header.x + 3}
                y2={c.mbAtx24Header.y + 24}
                stroke="#334155"
                strokeWidth="1.8"
                strokeDasharray="4 4"
              />

              {/* Dedicated 8-pin PCIe GPU Power Lead plugged directly into the GPU's 8-pin socket */}
              {inst.gpu && (
                <g>
                  <path
                    d={`M${c.gpuPower8Pin.x} ${c.gpuPower8Pin.y} C544 438, 566 492, ${c.psuShroudPassThrough.x - 18} ${c.psuShroudPassThrough.y}`}
                    fill="none"
                    stroke="#050911"
                    strokeWidth="11"
                    strokeLinecap="round"
                    className="animate-cable-draw"
                  />
                  <path
                    d={`M${c.gpuPower8Pin.x} ${c.gpuPower8Pin.y} C544 438, 566 492, ${c.psuShroudPassThrough.x - 18} ${c.psuShroudPassThrough.y}`}
                    fill="none"
                    stroke="#1E293B"
                    strokeWidth="7.2"
                    strokeLinecap="round"
                    className="animate-cable-draw"
                  />
                  <path
                    d={`M${c.gpuPower8Pin.x} ${c.gpuPower8Pin.y} C544 438, 566 492, ${c.psuShroudPassThrough.x - 18} ${c.psuShroudPassThrough.y}`}
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth="1.8"
                    strokeDasharray="8 10"
                    strokeLinecap="round"
                    opacity="0.82"
                    className="animate-cable-draw"
                  />
                  {/* Molded 8-pin PCIe Plug seated directly onto GPU power socket */}
                  <rect
                    x={c.gpuPower8Pin.x - 12}
                    y={c.gpuPower8Pin.y - 6}
                    width="24"
                    height="13"
                    rx="2"
                    fill="#0F172A"
                    stroke="#475569"
                    strokeWidth="1.2"
                  />
                  <rect
                    x={c.gpuPower8Pin.x - 7}
                    y={c.gpuPower8Pin.y - 2}
                    width="14"
                    height="3"
                    rx="1"
                    fill="#F59E0B"
                    opacity="0.85"
                  />
                </g>
              )}

              {/* Subtle PSU Shroud Pass-Through Grommet Collar */}
              <ellipse
                cx={c.psuShroudPassThrough.x - 6}
                cy={c.psuShroudPassThrough.y + 1}
                rx="22"
                ry="5"
                fill="#020617"
                opacity="0.72"
              />
            </g>
          )}

          {/* === INSTALLED SATA INTERNAL DATA CABLE(S) — SUPPORTS SSD, HDD, AND BOTH === */}
          {inst.internal_data_cable && (
            <g
              filter="url(#cableContactShadow)"
              className="pointer-events-auto cursor-pointer"
              onClick={() => onInspect('internal_data_cable')}
              onMouseEnter={() => onInspect('internal_data_cable')}
            >
              {/* SATA Lead 1: Motherboard SATA Port 1 -> Installed SSD */}
              {inst.ssd && (
                <g>
                  <path
                    d={`M${c.mbSataPort1.x} ${c.mbSataPort1.y} C654 412, 666 364, ${c.ssdSataPort.x} ${c.ssdSataPort.y}`}
                    fill="none"
                    stroke="#072235"
                    strokeWidth="12"
                    strokeLinecap="round"
                    className="animate-cable-draw"
                  />
                  <path
                    d={`M${c.mbSataPort1.x} ${c.mbSataPort1.y} C654 412, 666 364, ${c.ssdSataPort.x} ${c.ssdSataPort.y}`}
                    fill="none"
                    stroke="url(#sataRibbon)"
                    strokeWidth="7.8"
                    strokeLinecap="round"
                    className="animate-cable-draw"
                  />
                  <path
                    d={`M${c.mbSataPort1.x} ${c.mbSataPort1.y} C654 412, 666 364, ${c.ssdSataPort.x} ${c.ssdSataPort.y}`}
                    fill="none"
                    stroke="#BAE6FD"
                    strokeWidth="1.8"
                    strokeOpacity="0.6"
                    strokeLinecap="round"
                    className="animate-cable-draw"
                  />
                  {/* Motherboard SATA Plug 1 */}
                  <rect
                    x={c.mbSataPort1.x - 10}
                    y={c.mbSataPort1.y - 9}
                    width="18"
                    height="18"
                    rx="2.5"
                    fill="#0F172A"
                    stroke="#64748B"
                    strokeWidth="1.2"
                  />
                  <rect
                    x={c.mbSataPort1.x - 5}
                    y={c.mbSataPort1.y - 4.5}
                    width="7"
                    height="9"
                    rx="1"
                    fill="#CBD5E1"
                  />
                  {/* SSD SATA Plug */}
                  <rect
                    x={c.ssdSataPort.x - 9}
                    y={c.ssdSataPort.y - 9}
                    width="18"
                    height="18"
                    rx="2.5"
                    fill="#0F172A"
                    stroke="#64748B"
                    strokeWidth="1.2"
                  />
                  <rect
                    x={c.ssdSataPort.x - 4}
                    y={c.ssdSataPort.y - 4.5}
                    width="8"
                    height="9"
                    rx="1"
                    fill="#CBD5E1"
                  />
                </g>
              )}

              {/* SATA Lead 2: Motherboard SATA Port -> Installed HDD */}
              {inst.hdd && (
                <g>
                  <path
                    d={`M${c.mbSataPort2.x} ${c.mbSataPort2.y} C666 434, 654 586, ${c.hddSataPort.x} ${c.hddSataPort.y}`}
                    fill="none"
                    stroke="#072235"
                    strokeWidth="12"
                    strokeLinecap="round"
                    className="animate-cable-draw"
                  />
                  <path
                    d={`M${c.mbSataPort2.x} ${c.mbSataPort2.y} C666 434, 654 586, ${c.hddSataPort.x} ${c.hddSataPort.y}`}
                    fill="none"
                    stroke="url(#sataRibbon)"
                    strokeWidth="7.8"
                    strokeLinecap="round"
                    className="animate-cable-draw"
                  />
                  <path
                    d={`M${c.mbSataPort2.x} ${c.mbSataPort2.y} C666 434, 654 586, ${c.hddSataPort.x} ${c.hddSataPort.y}`}
                    fill="none"
                    stroke="#BAE6FD"
                    strokeWidth="1.8"
                    strokeOpacity="0.6"
                    strokeLinecap="round"
                    className="animate-cable-draw"
                  />
                  {/* Motherboard SATA Plug 2 */}
                  <rect
                    x={c.mbSataPort2.x - 10}
                    y={c.mbSataPort2.y - 8}
                    width="18"
                    height="17"
                    rx="2.5"
                    fill="#0F172A"
                    stroke="#64748B"
                    strokeWidth="1.2"
                  />
                  <rect
                    x={c.mbSataPort2.x - 5}
                    y={c.mbSataPort2.y - 4}
                    width="7"
                    height="8"
                    rx="1"
                    fill="#CBD5E1"
                  />
                  {/* HDD SATA Plug seated right on HDD left-side SATA port */}
                  <rect
                    x={c.hddSataPort.x - 9}
                    y={c.hddSataPort.y - 8}
                    width="18"
                    height="16"
                    rx="2.5"
                    fill="#0F172A"
                    stroke="#64748B"
                    strokeWidth="1.2"
                  />
                  <rect
                    x={c.hddSataPort.x - 4}
                    y={c.hddSataPort.y - 4}
                    width="8"
                    height="8"
                    rx="1"
                    fill="#CBD5E1"
                  />
                </g>
              )}
            </g>
          )}
        </svg>

        {/* Interactive Drop Zone Overlay Buttons — Locked 1:1 to Canonical 1200x750 Rects */}
        {INTERNAL_SLOTS.map((slot) => {
          const def = SLOT_DEFINITIONS[slot.id];
          if (!isSlotInteractive(slot.id)) return null;

          const isMatchingActive = activeComponentId !== null && def.accepts.includes(activeComponentId);
          const isHovered = hoveredSlotId === slot.id;
          const isError = errorSlotId === slot.id;
          const isHint = hintSlotId === slot.id;

          const isSubSlot =
            slot.id === 'slot_cpu' ||
            slot.id === 'slot_ram' ||
            slot.id === 'slot_cooler' ||
            slot.id === 'slot_gpu' ||
            slot.id === 'slot_internal_power' ||
            slot.id === 'slot_internal_data';

          const showSubtleOutline =
            !isSubSlot || inst.motherboard || isMatchingActive || isError || isHint;

          if (!showSubtleOutline) return null;

          const rect = getSlotRect(slot);

          return (
            <button
              key={slot.id}
              type="button"
              data-slot-id={slot.id}
              aria-label={`Encaixe: ${def.label}`}
              onClick={() => onSlotClick(slot.id)}
              style={toPctStyle(rect, slot.zIndex)}
              className={[
                'absolute flex flex-col items-center rounded-xl border-2 border-dashed transition-all duration-150 focus-visible:outline-2 focus-visible:outline-white cursor-pointer',
                slot.alignClass ?? 'justify-center',
                isError
                  ? 'border-red-400 bg-red-500/30 text-red-100'
                  : isHovered && isMatchingActive
                    ? 'border-[#10B981] bg-[#10B981]/30 text-emerald-50 scale-[1.02]'
                    : isHint
                      ? 'border-amber-400 bg-amber-400/20 text-amber-100 animate-slot-pulse'
                      : isMatchingActive
                        ? 'border-[#10B981]/85 bg-[#10B981]/18 text-emerald-100'
                        : isHovered
                          ? 'border-slate-300 bg-slate-700/35 text-white'
                          : 'border-slate-400/50 bg-[#0B1220]/25 text-slate-200 hover:border-[#38BDF8]/80 hover:bg-slate-800/35',
              ].join(' ')}
            >
              <span className="pointer-events-none inline-flex items-center gap-1 rounded bg-[#0B1220]/90 px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[11px] font-semibold tracking-tight whitespace-nowrap shadow">
                {isError ? (
                  <>
                    <X className="h-3 w-3 text-red-400" />
                    <span>Local incorreto</span>
                  </>
                ) : isHovered && isMatchingActive ? (
                  <>
                    <Check className="h-3 w-3 text-[#10B981]" />
                    <span>Solte aqui</span>
                  </>
                ) : (
                  <span>{slot.shortLabel}</span>
                )}
              </span>
            </button>
          );
        })}

        {/* Tactile Case Power Button aligned to Top-Right I/O Panel */}
        <button
          type="button"
          onClick={onPowerButtonClick}
          aria-label="Botão de energia do gabinete"
          title="Ligar computador"
          style={toPctPoint(c.casePowerButton, 40)}
          className={[
            'absolute flex h-8 w-8 items-center justify-center rounded-full border shadow-md transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-white',
            isPowered
              ? 'border-[#10B981] bg-[#10B981]/30 text-[#10B981] shadow-[0_0_12px_rgba(16,185,129,0.5)]'
              : 'border-slate-500 bg-[#0B1220]/90 text-slate-200 hover:border-[#38BDF8] hover:text-white',
          ].join(' ')}
        >
          <Power className="h-4 w-4" />
        </button>
      </div>

      {/* Bottom status caption */}
      <div className="relative z-10 flex w-full max-w-[740px] flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-400">
        <span className="truncate">
          {activeComponentId
            ? `Peça selecionada: ${COMPONENT_DEFINITIONS[activeComponentId].name} — solte ou toque no ponto verde.`
            : 'Arraste as peças ou toque para encaixar. Clique em peças instaladas para revisar sua função.'}
        </span>
        {isPowered && (
          <span className="font-semibold text-[#10B981] whitespace-nowrap">
            Ventiladores girando · Energia ativa
          </span>
        )}
      </div>
    </div>
  );
}
