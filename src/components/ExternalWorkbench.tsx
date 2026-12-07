import { Check, Maximize2, Power, X } from 'lucide-react';
import { COMPONENT_DEFINITIONS, SLOT_DEFINITIONS } from '../game/componentsData';
import type { AssemblyState, ComponentId, InspectableId, SlotId } from '../game/types';
import {
  EXTERNAL_CONNECTORS,
  EXTERNAL_PARTS,
  EXTERNAL_SLOTS,
  MONITOR_SCREEN_INSET,
  STAGE_H,
  STAGE_W,
  toPctPoint,
  toPctStyle,
} from '../game/workbenchLayout';

interface ExternalWorkbenchProps {
  state: AssemblyState;
  activeComponentId: ComponentId | null;
  hoveredSlotId: SlotId | null;
  errorSlotId: SlotId | null;
  hintSlotId: SlotId | null;
  bootProgress: number;
  onSlotClick: (slotId: SlotId) => void;
  onInspect: (id: InspectableId) => void;
  onPowerButtonClick: () => void;
  onOpenDesktop: () => void;
}

export function ExternalWorkbench({
  state,
  activeComponentId,
  hoveredSlotId,
  errorSlotId,
  hintSlotId,
  bootProgress,
  onSlotClick,
  onInspect,
  onPowerButtonClick,
  onOpenDesktop,
}: ExternalWorkbenchProps) {
  const inst = state.installed;
  const isPowered = state.powerStatus !== 'off';
  const isRunning = state.powerStatus === 'running';

  const isSlotInteractive = (slotId: SlotId): boolean => {
    if (slotId === 'slot_monitor') return !inst.monitor;
    if (slotId === 'slot_video_cable') return !inst.video_cable;
    if (slotId === 'slot_keyboard') return !inst.keyboard;
    if (slotId === 'slot_mouse') return !inst.mouse;
    if (slotId === 'slot_ac_power') return !inst.ac_power_cable;
    return true;
  };

  const c = EXTERNAL_CONNECTORS;

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-between rounded-2xl bg-[#0B1220] p-2.5 sm:p-4 border border-slate-800 overflow-hidden shadow-lg">
      {/* Subtle overhead studio ambiance */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 48% 28%, rgba(56, 189, 248, 0.08) 0%, rgba(11, 18, 32, 0) 70%)',
        }}
      />

      <div className="relative z-10 flex w-full max-w-[740px] items-center justify-between gap-2 text-xs text-slate-300">
        <span className="font-semibold text-[#F1F5F9] truncate">
          Etapa 2 · Bancada completa e conexões externas
        </span>
        {isRunning && (
          <button
            type="button"
            onClick={onOpenDesktop}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-3 py-1 text-xs font-bold text-[#0B1220] hover:bg-sky-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span>Usar tela do PC</span>
          </button>
        )}
      </div>

      {/* Main Unified 1200x750 Studio Desk Setup Stage */}
      <div
        data-testid="external-workbench-stage"
        className="relative my-auto w-full max-w-[720px] aspect-[16/10] select-none rounded-xl overflow-hidden shadow-[inset_0_0_0_1px_rgba(148,163,184,0.16)]"
      >
        {/* Base Layer: Hardware Laboratory Desk + Architectural Wall + Brazilian 3-Pin Outlet (1200x750) */}
        <img
          src="/assets/hardware/desk_bench.webp"
          alt="Bancada de montagem com tomada elétrica na parede"
          draggable={false}
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-fill pointer-events-none"
        />

        {/* Subtle Outlet Caption centered directly above the white wall plate */}
        <span
          aria-hidden="true"
          style={{ left: '89.25%', top: '26.5%', transform: 'translateX(-50%)' }}
          className="pointer-events-none absolute z-10 rounded bg-[#0B1220]/75 px-1.5 py-0.5 font-mono text-[9px] sm:text-[10px] font-semibold text-slate-200 backdrop-blur-[2px]"
        >
          Tomada
        </span>

        {/* === UNIFIED 1200x750 GROUNDED CONTACT SHADOWS, PERSPECTIVE ESD MAT & CABLES === */}
        <svg
          viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
          className="pointer-events-none absolute inset-0 h-full w-full"
          style={{ zIndex: 14 }}
        >
          <defs>
            <filter id="deskContactBlur" x="-20%" y="-40%" width="140%" height="180%">
              <feGaussianBlur stdDeviation="4.5" />
            </filter>
            <filter id="extCableShadow" x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="1" dy="4" stdDeviation="3" floodColor="#020617" floodOpacity="0.72" />
            </filter>
            <linearGradient id="esdMatGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#141E30" />
              <stop offset="100%" stopColor="#09101D" />
            </linearGradient>
          </defs>

          {/* Tight Grounded Contact Shadows hugging the exact desk-contact baseline of each item */}
          <ellipse
            cx="852"
            cy="474"
            rx="126"
            ry="10"
            fill="#020617"
            opacity="0.72"
            filter="url(#deskContactBlur)"
          />
          {inst.monitor && (
            <ellipse
              cx="379"
              cy="484"
              rx="108"
              ry="9"
              fill="#020617"
              opacity="0.68"
              filter="url(#deskContactBlur)"
            />
          )}
          {inst.keyboard && (
            <ellipse
              cx="379"
              cy="621"
              rx="208"
              ry="9"
              fill="#020617"
              opacity="0.64"
              filter="url(#deskContactBlur)"
            />
          )}

          {/* Perspective-Foreshortened ESD Mousepad Trapezoid aligned with the Desk Surface */}
          {inst.mouse && (
            <g>
              <polygon
                points="624,515 748,515 762,625 612,625"
                fill="url(#esdMatGrad)"
                fillOpacity="0.88"
                stroke="#334155"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <ellipse
                cx="686"
                cy="616"
                rx="32"
                ry="7"
                fill="#020617"
                opacity="0.68"
                filter="url(#deskContactBlur)"
              />
            </g>
          )}

          {/* HDMI Video Cable (Monitor Rear -> PC GPU Rear Port) */}
          {inst.video_cable && (
            <g
              filter="url(#extCableShadow)"
              className="pointer-events-auto cursor-pointer"
              onClick={() => onInspect('video_cable')}
              onMouseEnter={() => onInspect('video_cable')}
            >
              <path
                d={`M${c.monitorVideoRear.x} ${c.monitorVideoRear.y} C616 364, 640 446, 688 446 C714 446, 718 378, ${c.pcVideoRear.x} ${c.pcVideoRear.y}`}
                fill="none"
                stroke="#050911"
                strokeWidth="12"
                strokeLinecap="round"
                className="animate-cable-draw"
              />
              <path
                d={`M${c.monitorVideoRear.x} ${c.monitorVideoRear.y} C616 364, 640 446, 688 446 C714 446, 718 378, ${c.pcVideoRear.x} ${c.pcVideoRear.y}`}
                fill="none"
                stroke="#1E293B"
                strokeWidth="8"
                strokeLinecap="round"
                className="animate-cable-draw"
              />
              <path
                d={`M${c.monitorVideoRear.x} ${c.monitorVideoRear.y} C616 364, 640 446, 688 446 C714 446, 718 378, ${c.pcVideoRear.x} ${c.pcVideoRear.y}`}
                fill="none"
                stroke="#38BDF8"
                strokeWidth="2.6"
                strokeLinecap="round"
                opacity="0.9"
                className="animate-cable-draw"
              />
              {/* Molded HDMI Connector seated flush at PC rear */}
              <rect
                x={c.pcVideoRear.x - 16}
                y={c.pcVideoRear.y - 8}
                width="18"
                height="16"
                rx="2.5"
                fill="#334155"
                stroke="#94A3B8"
                strokeWidth="1.2"
              />
              <line
                x1={c.pcVideoRear.x - 10}
                y1={c.pcVideoRear.y - 8}
                x2={c.pcVideoRear.x - 10}
                y2={c.pcVideoRear.y + 8}
                stroke="#38BDF8"
                strokeWidth="2.4"
              />
            </g>
          )}

          {/* Keyboard USB Cable resting naturally along tabletop (Keyboard -> PC Rear USB) */}
          {inst.keyboard && (
            <g filter="url(#extCableShadow)">
              <path
                d={`M${c.keyboardCableExit.x} ${c.keyboardCableExit.y} C379 472, 622 462, 676 462 C706 462, 712 414, ${c.pcUsbKeyboardRear.x} ${c.pcUsbKeyboardRear.y}`}
                fill="none"
                stroke="#090F1B"
                strokeWidth="7.5"
                strokeLinecap="round"
                className="animate-cable-draw"
              />
              <path
                d={`M${c.keyboardCableExit.x} ${c.keyboardCableExit.y} C379 472, 622 462, 676 462 C706 462, 712 414, ${c.pcUsbKeyboardRear.x} ${c.pcUsbKeyboardRear.y}`}
                fill="none"
                stroke="#475569"
                strokeWidth="2.6"
                strokeLinecap="round"
                className="animate-cable-draw"
              />
            </g>
          )}

          {/* Mouse USB Cable resting naturally along tabletop (Mouse -> PC Rear USB) */}
          {inst.mouse && (
            <g filter="url(#extCableShadow)">
              <path
                d={`M${c.mouseCableExit.x} ${c.mouseCableExit.y} C686 484, 698 468, 714 456 C722 448, 726 434, ${c.pcUsbMouseRear.x} ${c.pcUsbMouseRear.y}`}
                fill="none"
                stroke="#090F1B"
                strokeWidth="7"
                strokeLinecap="round"
                className="animate-cable-draw"
              />
              <path
                d={`M${c.mouseCableExit.x} ${c.mouseCableExit.y} C686 484, 698 468, 714 456 C722 448, 726 434, ${c.pcUsbMouseRear.x} ${c.pcUsbMouseRear.y}`}
                fill="none"
                stroke="#475569"
                strokeWidth="2.4"
                strokeLinecap="round"
                className="animate-cable-draw"
              />
            </g>
          )}

          {/* AC Mains Power Cable (PC Lower Rear PSU Inlet -> Exact Brazilian 3-Pin Wall Outlet Center) */}
          {inst.ac_power_cable && (
            <g
              filter="url(#extCableShadow)"
              className="pointer-events-auto cursor-pointer"
              onClick={() => onInspect('ac_power_cable')}
              onMouseEnter={() => onInspect('ac_power_cable')}
            >
              <path
                d={`M${c.pcPowerInlet.x} ${c.pcPowerInlet.y} C1028 446, 1071 428, ${c.wallOutletCenter.x} ${c.wallOutletCenter.y + 18}`}
                fill="none"
                stroke="#050911"
                strokeWidth="15"
                strokeLinecap="round"
                className="animate-cable-draw"
              />
              <path
                d={`M${c.pcPowerInlet.x} ${c.pcPowerInlet.y} C1028 446, 1071 428, ${c.wallOutletCenter.x} ${c.wallOutletCenter.y + 18}`}
                fill="none"
                stroke="#1E293B"
                strokeWidth="10"
                strokeLinecap="round"
                className="animate-cable-draw"
              />
              <path
                d={`M${c.pcPowerInlet.x} ${c.pcPowerInlet.y} C1028 446, 1071 428, ${c.wallOutletCenter.x} ${c.wallOutletCenter.y + 18}`}
                fill="none"
                stroke="#F59E0B"
                strokeWidth="3"
                strokeDasharray="11 11"
                strokeLinecap="round"
                opacity="0.92"
                className="animate-cable-draw"
              />
              {/* Molded 3-Pin Brazilian Plug seated dead-center on the wall socket (1071, 305) */}
              <rect
                x={c.wallOutletCenter.x - 19}
                y={c.wallOutletCenter.y - 19}
                width="38"
                height="38"
                rx="9"
                fill="#0F172A"
                stroke="#475569"
                strokeWidth="2"
              />
              <rect
                x={c.wallOutletCenter.x - 10}
                y={c.wallOutletCenter.y + 15}
                width="20"
                height="7"
                rx="2"
                fill="#F59E0B"
              />
              <circle
                cx={c.wallOutletCenter.x}
                cy={c.wallOutletCenter.y}
                r="4.2"
                fill={isPowered ? '#10B981' : '#475569'}
              />
            </g>
          )}
        </svg>

        {/* === LAYER: ASSEMBLED DESK-PERSPECTIVE PC TOWER (grounded flat on tabletop y = 474) === */}
        <div
          role="presentation"
          data-installed-part="case"
          onClick={() => onInspect('case')}
          onMouseEnter={() => onInspect('case')}
          style={toPctStyle(EXTERNAL_PARTS.pcTower.rect, EXTERNAL_PARTS.pcTower.zIndex)}
          className="absolute cursor-pointer"
        >
          <img
            src={EXTERNAL_PARTS.pcTower.src}
            alt={EXTERNAL_PARTS.pcTower.alt}
            draggable={false}
            referrerPolicy="no-referrer"
            className="h-full w-full object-fill drop-shadow-[0_3px_5px_rgba(0,0,0,0.68)]"
          />

          {/* Subtle Live Internal Power Glow clipped strictly inside the Tempered Glass Window */}
          {isPowered && (
            <div
              aria-hidden="true"
              style={{
                inset: 0,
                clipPath: 'polygon(11% 17%, 54% 11%, 54% 75%, 11% 77%)',
              }}
              className="pointer-events-none absolute bg-gradient-to-br from-[#38BDF8]/25 via-[#10B981]/10 to-transparent"
            />
          )}

          {/* Front Chassis Vertical Power LED aligned to case front bar */}
          <span
            aria-hidden="true"
            style={{ left: '72.4%', top: '61.5%' }}
            className={[
              'pointer-events-none absolute h-2.5 w-1 rounded-full transition-all duration-300',
              isPowered
                ? 'bg-[#10B981] shadow-[0_0_8px_2px_rgba(16,185,129,0.85)] animate-led-breathe'
                : 'bg-slate-600/80',
            ].join(' ')}
          />
        </div>

        {/* === LAYER: INSTALLED MONITOR + EXACT BEZEL-ALIGNED LIVE SCREEN VIEWPORT === */}
        {inst.monitor && (
          <div
            role="presentation"
            data-installed-part="monitor"
            onClick={() => onInspect('monitor')}
            onMouseEnter={() => onInspect('monitor')}
            style={toPctStyle(EXTERNAL_PARTS.monitor.rect, EXTERNAL_PARTS.monitor.zIndex)}
            className="animate-snap-pop absolute cursor-pointer"
          >
            <img
              src={EXTERNAL_PARTS.monitor.src}
              alt={EXTERNAL_PARTS.monitor.alt}
              draggable={false}
              referrerPolicy="no-referrer"
              className="h-full w-full object-fill drop-shadow-[0_4px_7px_rgba(0,0,0,0.65)]"
            />

            {/* Live Screen Overlay Precisely Aligned inside the Monitor Bezel */}
            <div
              style={{
                left: MONITOR_SCREEN_INSET.leftPct,
                top: MONITOR_SCREEN_INSET.topPct,
                width: MONITOR_SCREEN_INSET.widthPct,
                height: MONITOR_SCREEN_INSET.heightPct,
              }}
              className="pointer-events-none absolute overflow-hidden rounded-[2px] flex flex-col items-center justify-center"
            >
              {!isPowered && (
                <div className="flex h-full w-full items-center justify-center bg-transparent">
                  <span className="rounded bg-[#0B1220]/70 px-2.5 py-1 font-mono text-[10px] sm:text-xs text-slate-400">
                    {inst.video_cable ? 'Aguardando ligar o PC' : 'Sem cabo de vídeo'}
                  </span>
                </div>
              )}

              {state.powerStatus === 'booting' && (
                <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-[#0B1220] px-4 text-center">
                  <span className="text-xs sm:text-sm font-bold text-[#38BDF8]">
                    Iniciando Sistema...
                  </span>
                  <span className="font-mono text-[9px] sm:text-[10px] text-slate-400">
                    CPU OK · RAM OK · {inst.ssd ? 'SSD OK' : 'HD OK'}
                  </span>
                  <div className="mt-1 h-2 w-4/5 max-w-[180px] overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-[#38BDF8] transition-all duration-150"
                      style={{ width: `${Math.max(8, bootProgress)}%` }}
                    />
                  </div>
                </div>
              )}

              {isRunning && (
                <div className="relative flex h-full w-full flex-col justify-between bg-gradient-to-br from-[#0284C7] via-[#1D4ED8] to-[#0B1220] p-2.5 sm:p-3.5">
                  <div className="mx-auto my-auto w-[78%] rounded-md bg-[#F1F5F9] shadow-lg overflow-hidden">
                    <div className="flex items-center gap-1 bg-slate-300 px-2 py-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    </div>
                    <div className="px-2.5 py-2 text-left">
                      <div className="text-[10px] sm:text-xs font-extrabold text-[#0B1220]">
                        Computador ligado!
                      </div>
                      <div className="text-[9px] sm:text-[10px] text-slate-600">
                        Clique para abrir a tela
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between rounded-b bg-[#0B1220]/90 px-2 py-1">
                    <span className="h-2 w-2 rounded-full bg-[#38BDF8]" />
                    <span className="font-mono text-[8px] text-emerald-400">ONLINE</span>
                  </div>
                </div>
              )}
            </div>

            {/* Clickable Screen Trigger Sharing Exact Bezel Coordinates (zero double-border halo) */}
            {isRunning && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenDesktop();
                }}
                aria-label="Abrir área de trabalho interativa do monitor"
                style={{
                  left: MONITOR_SCREEN_INSET.leftPct,
                  top: MONITOR_SCREEN_INSET.topPct,
                  width: MONITOR_SCREEN_INSET.widthPct,
                  height: MONITOR_SCREEN_INSET.heightPct,
                }}
                className="absolute z-30 rounded-[2px] bg-transparent hover:bg-[#38BDF8]/12 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
              />
            )}

            {/* Monitor Chin Power LED */}
            <span
              aria-hidden="true"
              style={{ right: '3.5%', top: '74.5%' }}
              className={[
                'pointer-events-none absolute h-1.5 w-1.5 rounded-full',
                isPowered ? 'bg-[#10B981] shadow-[0_0_6px_#10B981]' : 'bg-slate-600',
              ].join(' ')}
            />
          </div>
        )}

        {/* === LAYER: INSTALLED DESK-PERSPECTIVE KEYBOARD === */}
        {inst.keyboard && (
          <div
            role="presentation"
            data-installed-part="keyboard"
            onClick={() => onInspect('keyboard')}
            onMouseEnter={() => onInspect('keyboard')}
            style={toPctStyle(EXTERNAL_PARTS.keyboard.rect, EXTERNAL_PARTS.keyboard.zIndex)}
            className="animate-snap-pop absolute cursor-pointer"
          >
            <img
              src={EXTERNAL_PARTS.keyboard.src}
              alt={EXTERNAL_PARTS.keyboard.alt}
              draggable={false}
              referrerPolicy="no-referrer"
              className="h-full w-full object-fill drop-shadow-[0_3px_4px_rgba(0,0,0,0.72)]"
            />
          </div>
        )}

        {/* === LAYER: INSTALLED DESK-PERSPECTIVE MOUSE === */}
        {inst.mouse && (
          <div
            role="presentation"
            data-installed-part="mouse"
            onClick={() => onInspect('mouse')}
            onMouseEnter={() => onInspect('mouse')}
            style={toPctStyle(EXTERNAL_PARTS.mouse.rect, EXTERNAL_PARTS.mouse.zIndex)}
            className="animate-snap-pop absolute cursor-pointer"
          >
            <img
              src={EXTERNAL_PARTS.mouse.src}
              alt={EXTERNAL_PARTS.mouse.alt}
              draggable={false}
              referrerPolicy="no-referrer"
              className="h-full w-full object-fill drop-shadow-[0_3px_4px_rgba(0,0,0,0.74)]"
            />
          </div>
        )}

        {/* Interactive Drop Zones — Locked 1:1 to Canonical 1200x750 Rects */}
        {EXTERNAL_SLOTS.map((slot) => {
          const def = SLOT_DEFINITIONS[slot.id];
          if (!isSlotInteractive(slot.id)) return null;

          const isMatchingActive = activeComponentId !== null && def.accepts.includes(activeComponentId);
          const isHovered = hoveredSlotId === slot.id;
          const isError = errorSlotId === slot.id;
          const isHint = hintSlotId === slot.id;

          return (
            <button
              key={slot.id}
              type="button"
              data-slot-id={slot.id}
              aria-label={`Encaixe: ${def.label}`}
              onClick={() => onSlotClick(slot.id)}
              style={toPctStyle(slot.rect, slot.zIndex)}
              className={[
                'absolute flex flex-col items-center justify-center rounded-xl border-2 border-dashed transition-all duration-150 focus-visible:outline-2 focus-visible:outline-white cursor-pointer',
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
                          : 'border-slate-400/50 bg-[#0B1220]/30 text-slate-200 hover:border-[#38BDF8]/80 hover:bg-slate-800/35',
              ].join(' ')}
            >
              <span className="pointer-events-none inline-flex items-center gap-1 rounded bg-[#0B1220]/90 px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold tracking-tight whitespace-nowrap shadow">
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

        {/* Tactile Power Button on Desk PC */}
        <button
          type="button"
          onClick={onPowerButtonClick}
          aria-label="Botão de energia do computador"
          title="Ligar computador"
          style={toPctPoint(c.deskPowerButton, 40)}
          className={[
            'absolute flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full border shadow-md transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-white',
            isPowered
              ? 'border-[#10B981] bg-[#10B981]/30 text-[#10B981] shadow-[0_0_10px_rgba(16,185,129,0.55)]'
              : 'border-slate-500 bg-[#0B1220]/90 text-slate-200 hover:border-[#38BDF8] hover:text-white',
          ].join(' ')}
        >
          <Power className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
        </button>
      </div>

      <div className="relative z-10 flex w-full max-w-[740px] flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-400">
        <span className="truncate">
          {activeComponentId
            ? `Peça selecionada: ${COMPONENT_DEFINITIONS[activeComponentId].name} — solte ou toque no ponto verde.`
            : 'Conecte monitor, cabo de vídeo, teclado, mouse e cabo de força na tomada.'}
        </span>
        {isPowered && (
          <span className="font-semibold text-[#10B981] whitespace-nowrap">
            {isRunning ? 'Sistema operacional pronto' : 'Inicializando hardware...'}
          </span>
        )}
      </div>
    </div>
  );
}
