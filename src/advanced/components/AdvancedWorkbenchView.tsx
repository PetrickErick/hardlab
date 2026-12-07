import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Cable,
  CheckCircle2,
  Cpu,
  Droplets,
  Fan,
  HardDrive,
  Lightbulb,
  MemoryStick,
  Monitor,
  Play,
  Plus,
  Power,
  RotateCcw,
  Settings,
  Trash2,
  Wind,
  Wrench,
} from 'lucide-react';
import {
  INTERNAL_CONNECTORS,
  INTERNAL_OCCLUSION_MASKS,
  INTERNAL_PARTS,
  STAGE_H,
  STAGE_W,
  toPctStyle,
  type StageRect,
} from '../../game/workbenchLayout';
import {
  STARTER_PRESETS,
  THERMAL_PASTE_CATALOG,
  calculateBuildPriceBrl,
  getCable,
  getCase,
  getCooler,
  getCpu,
  getFan,
  getGpu,
  getMonitor,
  getMotherboard,
  getPeripheral,
  getPsu,
  getRam,
  getStorage,
  getThermalPaste,
} from '../catalog';
import { getNextAdvancedHint } from '../engines/assemblyEngine';
import type {
  AdvancedBuildState,
  AdvancedWorkspaceTab,
  BootDiagnosticReport,
  CompatibilityReport,
  FanPosition,
  GuidanceLevel,
  HardwareCategory,
  PowerReport,
  ThermalPastePattern,
  ThermalReport,
} from '../types';

interface AdvancedWorkbenchViewProps {
  build: AdvancedBuildState;
  compat: CompatibilityReport;
  power: PowerReport;
  thermal: ThermalReport;
  boot: BootDiagnosticReport;
  lowFxMode: boolean;
  onRemovePart: (category: HardwareCategory, indexOrUid?: number | string) => void;
  onOpenCatalogFor: (category: HardwareCategory) => void;
  onApplyPaste: (pattern: ThermalPastePattern, pasteId?: string) => void;
  onToggleCable: (key: keyof AdvancedBuildState['cablesConnected']) => void;
  onConnectAllCables: () => void;
  onToggleFanDirection: (uid: string) => void;
  onRemoveFan: (uid: string) => void;
  onAddDefaultFan: () => void;
  onLoadPreset: (presetId: string) => void;
  onResetBuild: () => void;
  onSetGuidance: (level: GuidanceLevel) => void;
  onNavigateTab: (tab: AdvancedWorkspaceTab) => void;
}

const FAN_STAGE_RECTS: Record<FanPosition, { rect: StageRect; label: string }> = {
  rear: { rect: { x: 288, y: 152, w: 72, h: 72 }, label: 'Traseira' },
  front_top: { rect: { x: 760, y: 132, w: 76, h: 76 }, label: 'Frontal Sup.' },
  front_mid: { rect: { x: 760, y: 222, w: 76, h: 76 }, label: 'Frontal Méd.' },
  front_bot: { rect: { x: 760, y: 398, w: 76, h: 76 }, label: 'Frontal Inf.' },
  top_rear: { rect: { x: 368, y: 92, w: 76, h: 42 }, label: 'Topo Tras.' },
  top_front: { rect: { x: 492, y: 92, w: 76, h: 42 }, label: 'Topo Front.' },
};

const PASTE_PATTERNS: { id: ThermalPastePattern; label: string; hint: string }[] = [
  { id: 'none', label: 'Sem Pasta', hint: '+28 °C (risco crítico)' },
  { id: 'pea', label: 'Gota Central', hint: 'Ideal · cobertura uniforme' },
  { id: 'cross', label: 'Padrão X', hint: 'Ótimo para IHS grande' },
  { id: 'excess', label: 'Excesso', hint: 'Isola levemente (+3,5 °C)' },
];

export const AdvancedWorkbenchView: React.FC<AdvancedWorkbenchViewProps> = ({
  build,
  compat,
  power,
  thermal,
  boot,
  lowFxMode,
  onRemovePart,
  onOpenCatalogFor,
  onApplyPaste,
  onToggleCable,
  onConnectAllCables,
  onToggleFanDirection,
  onRemoveFan,
  onAddDefaultFan,
  onLoadPreset,
  onResetBuild,
  onSetGuidance,
  onNavigateTab,
}) => {
  const [selectedSlot, setSelectedSlot] = useState<HardwareCategory>('motherboard');

  const pcCase = getCase(build.caseId);
  const mb = getMotherboard(build.motherboardId);
  const cpu = getCpu(build.cpuId);
  const cooler = getCooler(build.coolerId);
  const paste = getThermalPaste(build.thermalPasteId);
  const gpu = getGpu(build.gpuId);
  const psu = getPsu(build.psuId);
  const monitor = getMonitor(build.monitorId);
  const cable = getCable(build.videoCableId);
  const peripheral = getPeripheral(build.peripheralId);
  const rams = build.ramIds.map((id) => getRam(id)).filter((r): r is NonNullable<typeof r> => Boolean(r));
  const storages = build.storageIds.map((id) => getStorage(id)).filter((s): s is NonNullable<typeof s> => Boolean(s));

  const nvmeDrives = storages.filter((s) => s.interfaceType === 'M.2 NVMe');
  const sataSsdDrives = storages.filter((s) => s.interfaceType === 'SATA SSD');
  const hddDrives = storages.filter((s) => s.interfaceType === 'SATA HDD');

  const hint = getNextAdvancedHint(build);
  const totalPriceBrl = calculateBuildPriceBrl(build);

  // Calibrated 1200x750 rectangles locked to open_case.webp
  const mbRect: StageRect =
    mb?.visualStyle === 'itx'
      ? { x: 282, y: 134, w: 266, h: 256 }
      : mb?.visualStyle === 'matx'
        ? { x: 282, y: 134, w: 342, h: 300 }
        : INTERNAL_PARTS.motherboard.rect;

  // GPU proportional physical sizing anchored to exact PCIe rear bracket (x=288, y=354)
  const gpuRect: StageRect = gpu
    ? {
        x: 288,
        y: mb?.visualStyle === 'itx' ? 330 : 354,
        w: Math.round(Math.min(410, Math.max(238, 232 + ((gpu.lengthMm - 220) / 130) * 160))),
        h: Math.round(Math.min(72, Math.max(48, 48 + ((gpu.thicknessSlots - 2.0) / 1.5) * 22))),
      }
    : INTERNAL_PARTS.gpu.rect;

  const coolerRect: StageRect =
    cooler?.coolerType === 'air_dual_tower'
      ? { x: 412, y: 176, w: 142, h: 152 }
      : cooler?.coolerType === 'air_tower'
        ? { x: 420, y: 184, w: 126, h: 142 }
        : INTERNAL_PARTS.cooler.rect;

  const aioPumpRect: StageRect = { x: 446, y: 219, w: 72, h: 72 };
  const aioRadiatorRect: StageRect =
    cooler?.radiatorSizeMm === 360
      ? { x: 312, y: 88, w: 422, h: 32 }
      : { x: 348, y: 88, w: 306, h: 32 };

  const nvmeRect: StageRect = { x: 420, y: 312, w: 112, h: 26 };

  const statusTone =
    compat.status === 'red'
      ? 'text-red-400 border-red-500/35 bg-red-500/10'
      : compat.status === 'yellow'
        ? 'text-amber-300 border-amber-500/35 bg-amber-500/10'
        : 'text-emerald-300 border-emerald-500/35 bg-emerald-500/10';

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
      {/* LEFT + CENTER: INTERACTIVE 2.5D WORKBENCH STAGE */}
      <div className="xl:col-span-8 flex flex-col gap-3">
        {/* Top Control Strip: Presets & Guidance */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0F172A] border border-slate-800 rounded-xl px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Base rápida:</span>
            {STARTER_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onLoadPreset(preset.id)}
                className="text-xs px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700/80 transition cursor-pointer"
                title={preset.subtitle}
              >
                {preset.label.split(' (')[0]}
              </button>
            ))}
            <button
              type="button"
              onClick={onResetBuild}
              className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700/70 transition cursor-pointer"
              title="Limpar bancada e montar do zero"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Limpar
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-400 mr-1">Ajuda:</span>
            {(['guided', 'moderate', 'free'] as GuidanceLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => onSetGuidance(lvl)}
                className={`text-xs px-2 py-1 rounded-md border transition cursor-pointer ${
                  build.guidanceLevel === lvl
                    ? 'bg-sky-500/20 text-sky-300 border-sky-400/50 font-semibold'
                    : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                {lvl === 'guided' ? 'Guiado' : lvl === 'moderate' ? 'Moderado' : 'Livre'}
              </button>
            ))}
          </div>
        </div>

        {/* Guided Hint Banner */}
        {build.guidanceLevel !== 'free' && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0E1A2B] border border-sky-500/25 rounded-xl px-4 py-2.5">
            <div className="flex items-start gap-2.5 min-w-0">
              <Lightbulb className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm">
                <span className="font-semibold text-sky-200">{hint.title}</span>
                {build.guidanceLevel === 'guided' && (
                  <span className="text-slate-300"> — {hint.detail}</span>
                )}
              </div>
            </div>
            {hint.targetCategory && (
              <button
                type="button"
                onClick={() => onOpenCatalogFor(hint.targetCategory!)}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 transition shrink-0 cursor-pointer"
              >
                Abrir Catálogo
              </button>
            )}
          </div>
        )}

        {/* UNIFIED WORKBENCH CARD (Header + Unobstructed 1200x750 Stage + Telemetry Footer) */}
        <div className="bg-[#090F1B] border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
          {/* Card Header (outside the 2.5D stage so it never overlaps on mobile or desktop) */}
          <div className="px-3.5 py-2.5 border-b border-slate-800/90 bg-[#0C1425] flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs sm:text-sm font-bold text-slate-100">
                {pcCase?.name ?? 'Sem gabinete'}
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                {pcCase
                  ? `${pcCase.sizeClass} · GPU ≤ ${pcCase.maxGpuLengthMm}mm · Cooler ≤ ${pcCase.maxCoolerHeightMm}mm · Rad. ${pcCase.supportedRadiatorsMm.join('/')}mm`
                  : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('compatibility')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${statusTone}`}
            >
              {compat.status === 'green' ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5" />
              )}
              {compat.status === 'green'
                ? 'Compatível'
                : compat.status === 'yellow'
                  ? `${compat.issues.length} Ressalva(s)`
                  : `${compat.issues.filter((i) => i.severity === 'red').length} Incompatibilidade(s)`}
            </button>
          </div>

          {/* PIXEL-LOCKED 1200x750 ORTHOGRAPHIC 2.5D STAGE */}
          <div className="relative w-full aspect-[16/10] bg-[#141A24] overflow-hidden select-none">
            {/* Base Open Case Chassis (exact 1200x750) */}
            <img
              src="/assets/hardware/open_case.webp"
              alt="Gabinete aberto HardLab"
              draggable={false}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-fill"
            />

            {/* Layer 12: Motherboard */}
            {mb ? (
              <button
                type="button"
                onClick={() => setSelectedSlot('motherboard')}
                style={toPctStyle(mbRect, 12)}
                className={`absolute group cursor-pointer rounded-sm transition ${
                  selectedSlot === 'motherboard' ? 'ring-2 ring-sky-400/75' : ''
                }`}
                title={`Placa-mãe: ${mb.name} (${mb.formFactor})`}
              >
                <img
                  src={mb.installedImage}
                  alt={mb.name}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-fill drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]"
                />
                <span className="hidden sm:inline-block absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-950/90 text-[10px] font-mono text-sky-300 border border-slate-700/80">
                  {mb.chipset} · {mb.formFactor}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenCatalogFor('motherboard')}
                style={toPctStyle(INTERNAL_PARTS.motherboard.rect, 12)}
                className="absolute border-2 border-dashed border-sky-400/50 bg-sky-500/8 hover:bg-sky-500/15 rounded-lg flex flex-col items-center justify-center gap-1.5 text-sky-200 transition cursor-pointer"
              >
                <Plus className="w-5 h-5" />
                <span className="text-xs font-semibold">Instalar Placa-mãe</span>
              </button>
            )}

            {/* Layer 14: PSU behind PSU Shroud Occlusion Mask */}
            {psu && (
              <button
                type="button"
                onClick={() => setSelectedSlot('psu')}
                style={toPctStyle(INTERNAL_PARTS.psu.rect, 14)}
                className="absolute cursor-pointer"
                title={`Fonte: ${psu.name}`}
              >
                <img
                  src={psu.installedImage}
                  alt={psu.name}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-fill"
                />
              </button>
            )}
            <img
              src={INTERNAL_OCCLUSION_MASKS.psuShroud.src}
              alt=""
              aria-hidden="true"
              draggable={false}
              referrerPolicy="no-referrer"
              style={toPctStyle(INTERNAL_OCCLUSION_MASKS.psuShroud.rect, INTERNAL_OCCLUSION_MASKS.psuShroud.zIndex)}
              className="absolute object-fill pointer-events-none"
            />

            {/* Layer 14: HDD behind HDD Cage Occlusion Mask */}
            {hddDrives.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedSlot('storage')}
                style={toPctStyle(INTERNAL_PARTS.hdd.rect, 14)}
                className="absolute cursor-pointer"
                title={`HD 3.5": ${hddDrives.map((d) => d.name).join(', ')}`}
              >
                <img
                  src={INTERNAL_PARTS.hdd.src}
                  alt="HD 3.5 polegadas"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-fill"
                />
              </button>
            )}
            <img
              src={INTERNAL_OCCLUSION_MASKS.hddCage.src}
              alt=""
              aria-hidden="true"
              draggable={false}
              referrerPolicy="no-referrer"
              style={toPctStyle(INTERNAL_OCCLUSION_MASKS.hddCage.rect, INTERNAL_OCCLUSION_MASKS.hddCage.zIndex)}
              className="absolute object-fill pointer-events-none"
            />

            {/* Layer 15: SATA SSD on tray */}
            {sataSsdDrives.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedSlot('storage')}
                style={toPctStyle(INTERNAL_PARTS.ssd.rect, 15)}
                className="absolute cursor-pointer"
                title={`SSD SATA: ${sataSsdDrives.map((d) => d.name).join(', ')}`}
              >
                <img
                  src={INTERNAL_PARTS.ssd.src}
                  alt="SSD SATA"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-fill drop-shadow-[0_4px_8px_rgba(0,0,0,0.7)]"
                />
              </button>
            )}

            {/* Layer 15: CPU inside exact socket */}
            {cpu && mb && (
              <button
                type="button"
                onClick={() => setSelectedSlot('cpu')}
                style={toPctStyle(INTERNAL_PARTS.cpu.rect, 15)}
                className={`absolute cursor-pointer rounded-sm transition ${
                  selectedSlot === 'cpu' ? 'ring-2 ring-sky-400' : ''
                }`}
                title={`Processador: ${cpu.name}`}
              >
                <img
                  src={cpu.installedImage}
                  alt={cpu.name}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain drop-shadow-[0_3px_5px_rgba(0,0,0,0.8)]"
                />
                {/* Thermal Paste Visual Overlay when CPU is exposed */}
                {!cooler && build.thermalPastePattern !== 'none' && (
                  <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full pointer-events-none">
                    {build.thermalPastePattern === 'pea' && (
                      <circle cx="50" cy="50" r="16" fill="#CBD5E1" stroke="#94A3B8" strokeWidth="3" />
                    )}
                    {build.thermalPastePattern === 'cross' && (
                      <g stroke="#CBD5E1" strokeWidth="11" strokeLinecap="round">
                        <line x1="25" y1="25" x2="75" y2="75" />
                        <line x1="75" y1="25" x2="25" y2="75" />
                      </g>
                    )}
                    {build.thermalPastePattern === 'excess' && (
                      <ellipse cx="50" cy="50" rx="34" ry="30" fill="#CBD5E1" opacity="0.92" />
                    )}
                  </svg>
                )}
              </button>
            )}

            {/* Layer 17: M.2 NVMe SSD mounted on the motherboard M.2 slot */}
            {nvmeDrives.length > 0 && mb && (
              <button
                type="button"
                onClick={() => setSelectedSlot('storage')}
                style={toPctStyle(nvmeRect, 17)}
                className="absolute cursor-pointer"
                title={`M.2 NVMe: ${nvmeDrives.map((d) => d.name).join(', ')}`}
              >
                <img
                  src="/assets/hardware/adv/nvme_m2.webp"
                  alt="SSD M.2 NVMe instalado"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]"
                />
              </button>
            )}

            {/* Layer 18: RAM Modules in DIMM bank */}
            {rams.length > 0 && mb && (
              <button
                type="button"
                onClick={() => setSelectedSlot('ram')}
                style={toPctStyle(
                  mb.visualStyle === 'itx'
                    ? { x: 506, y: 151, w: 30, h: 170 }
                    : INTERNAL_PARTS.ram.rect,
                  18
                )}
                className={`absolute cursor-pointer flex items-center justify-center gap-0.5 ${
                  selectedSlot === 'ram' ? 'ring-2 ring-sky-400 rounded-sm' : ''
                }`}
                title={`RAM: ${rams.map((r) => r.name).join(' + ')}`}
              >
                {Array.from({ length: Math.min(4, rams.reduce((s, r) => s + r.modules, 0)) }).map((_, idx) => (
                  <img
                    key={idx}
                    src={INTERNAL_PARTS.ram.src}
                    alt="Módulo RAM"
                    draggable={false}
                    referrerPolicy="no-referrer"
                    className="h-full w-auto object-contain drop-shadow-[0_3px_5px_rgba(0,0,0,0.75)]"
                  />
                ))}
              </button>
            )}

            {/* Layer 22: CPU Cooler (Stock vs Air Tower vs Sleek AIO Pump + Roof Radiator + Coolant Tubes) */}
            {cooler && cpu && mb && (
              cooler.radiatorSizeMm > 0 ? (
                <>
                  {/* Top Roof Radiator */}
                  <div
                    style={toPctStyle(aioRadiatorRect, 20)}
                    className="absolute pointer-events-none flex items-center justify-center rounded-sm bg-gradient-to-b from-slate-700 via-slate-800 to-slate-950 border border-slate-600/80 shadow-lg"
                  >
                    <span className="hidden sm:inline whitespace-nowrap text-[8px] md:text-[9px] font-mono text-sky-300/90 tracking-wider">
                      RADIADOR AIO {cooler.radiatorSizeMm}MM
                    </span>
                  </div>
                  {/* Sleeved Coolant Tubes in 1200x750 SVG Space */}
                  <svg
                    viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
                    className="absolute inset-0 w-full h-full pointer-events-none"
                    style={{ zIndex: 21 }}
                  >
                    <path
                      d="M 505 245 C 575 232, 608 175, 610 118"
                      fill="none"
                      stroke="#0F172A"
                      strokeWidth="12"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 505 245 C 575 232, 608 175, 610 118"
                      fill="none"
                      stroke="#334155"
                      strokeWidth="6"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 510 264 C 594 252, 628 188, 636 118"
                      fill="none"
                      stroke="#0F172A"
                      strokeWidth="12"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 510 264 C 594 252, 628 188, 636 118"
                      fill="none"
                      stroke="#475569"
                      strokeWidth="6"
                      strokeLinecap="round"
                    />
                  </svg>
                  {/* Cylindrical AIO Pump Block over CPU Socket */}
                  <button
                    type="button"
                    onClick={() => setSelectedSlot('cooler')}
                    style={toPctStyle(aioPumpRect, 22)}
                    className={`absolute rounded-full bg-gradient-to-br from-slate-700 via-slate-900 to-black border-2 border-sky-400/70 shadow-[0_8px_18px_rgba(0,0,0,0.85)] flex items-center justify-center cursor-pointer ${
                      selectedSlot === 'cooler' ? 'ring-2 ring-sky-300' : ''
                    }`}
                    title={`Water Cooler: ${cooler.name}`}
                  >
                    <div className="w-[68%] h-[68%] rounded-full border border-sky-400/80 bg-slate-950/90 flex items-center justify-center shadow-[inset_0_0_12px_rgba(56,189,248,0.45)]">
                      <span className="font-mono text-[8px] sm:text-[9px] font-bold text-sky-300">
                        {Math.round(thermal.cpuTempC)}°
                      </span>
                    </div>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setSelectedSlot('cooler')}
                  style={toPctStyle(coolerRect, 22)}
                  className={`absolute cursor-pointer transition ${
                    selectedSlot === 'cooler' ? 'ring-2 ring-sky-400 rounded-md' : ''
                  }`}
                  title={`Cooler: ${cooler.name}`}
                >
                  <img
                    src={cooler.installedImage}
                    alt={cooler.name}
                    draggable={false}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain drop-shadow-[0_8px_14px_rgba(0,0,0,0.85)]"
                  />
                </button>
              )
            )}

            {/* Layer 23: GPU anchored at exact PCIe x16 bracket, scaled by real lengthMm & slots */}
            {gpu && mb && (
              <button
                type="button"
                onClick={() => setSelectedSlot('gpu')}
                style={toPctStyle(gpuRect, 23)}
                className={`absolute cursor-pointer transition ${
                  selectedSlot === 'gpu' ? 'ring-2 ring-sky-400 rounded-sm' : ''
                }`}
                title={`GPU: ${gpu.name} (${gpu.lengthMm}mm · ${gpu.thicknessSlots} slots)`}
              >
                <img
                  src={gpu.installedImage}
                  alt={gpu.name}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-fill drop-shadow-[0_10px_16px_rgba(0,0,0,0.85)]"
                />
                <span
                  className={`hidden sm:inline-block absolute left-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-slate-950/90 font-mono text-[9px] font-semibold border ${
                    gpu.vendor === 'NVIDIA'
                      ? 'text-emerald-300 border-emerald-500/45'
                      : gpu.vendor === 'AMD'
                        ? 'text-rose-300 border-rose-500/45'
                        : 'text-sky-300 border-sky-500/45'
                  }`}
                >
                  {gpu.vendor} · {gpu.vramGb}GB
                </span>
              </button>
            )}

            {/* Layer 24: Internal Cables SVG locked to exact 1200x750 INTERNAL_CONNECTORS */}
            <svg
              viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
              className="absolute inset-0 w-full h-full pointer-events-none"
              style={{ zIndex: 24 }}
            >
              {build.cablesConnected.atx24Pin && mb && psu && (
                <path
                  d={`M ${INTERNAL_CONNECTORS.psuShroudPassThrough.x} ${INTERNAL_CONNECTORS.psuShroudPassThrough.y} C 668 470, 668 355, ${INTERNAL_CONNECTORS.mbAtx24Header.x} ${INTERNAL_CONNECTORS.mbAtx24Header.y}`}
                  fill="none"
                  stroke="#38BDF8"
                  strokeOpacity="0.85"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
              )}
              {build.cablesConnected.cpuEps && mb && psu && (
                <path
                  d="M 318 502 C 276 385, 276 198, 342 146"
                  fill="none"
                  stroke="#F59E0B"
                  strokeOpacity="0.82"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                />
              )}
              {build.cablesConnected.gpuPower && gpu && psu && (
                <path
                  d={`M ${INTERNAL_CONNECTORS.psuShroudPassThrough.x - 16} ${INTERNAL_CONNECTORS.psuShroudPassThrough.y} C 608 452, 588 418, ${INTERNAL_CONNECTORS.gpuPower8Pin.x} ${INTERNAL_CONNECTORS.gpuPower8Pin.y + 12}`}
                  fill="none"
                  stroke="#10B981"
                  strokeOpacity="0.9"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                />
              )}
              {build.cablesConnected.storageSata && (sataSsdDrives.length > 0 || hddDrives.length > 0) && mb && (
                <path
                  d={`M ${INTERNAL_CONNECTORS.mbSataPort1.x} ${INTERNAL_CONNECTORS.mbSataPort1.y} C 665 415, 675 372, ${INTERNAL_CONNECTORS.ssdSataPort.x} ${INTERNAL_CONNECTORS.ssdSataPort.y}`}
                  fill="none"
                  stroke="#A78BFA"
                  strokeOpacity="0.88"
                  strokeWidth="4.5"
                  strokeDasharray="10 6"
                />
              )}
            </svg>

            {/* Layer 25: Case Fans anchored inside exact chassis grilles */}
            {build.fans.map((f) => {
              const slot = FAN_STAGE_RECTS[f.position];
              const fanPart = getFan(f.partId);
              return (
                <button
                  key={f.uid}
                  type="button"
                  onClick={() => onToggleFanDirection(f.uid)}
                  style={toPctStyle(slot.rect, 25)}
                  className="absolute group cursor-pointer"
                  title={`${fanPart?.name ?? 'Ventoinha'} (${slot.label}) — Clique para inverter entrada/exaustão`}
                >
                  <img
                    src="/assets/hardware/adv/case_fan_120.webp"
                    alt={fanPart?.name ?? 'Ventoinha'}
                    draggable={false}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.85)] ${
                      !lowFxMode && build.cablesConnected.acPower ? 'animate-[spin_3s_linear_infinite]' : ''
                    }`}
                  />
                  <span
                    className={`hidden sm:inline-block absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-1.5 py-0.2 rounded text-[8px] font-mono font-bold border shadow ${
                      f.direction === 'intake'
                        ? 'bg-sky-950/95 text-sky-300 border-sky-500/60'
                        : 'bg-orange-950/95 text-orange-300 border-orange-500/60'
                    }`}
                  >
                    {f.direction === 'intake' ? '← Frio' : 'Quente →'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Card Footer: Live Telemetry + BIOS / Power OS CTAs (never covers the case!) */}
          <div className="px-3.5 py-2.5 border-t border-slate-800/90 bg-[#0C1425] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-300 font-mono">
              <span>
                CPU <strong className={thermal.cpuThrottlePct > 0 ? 'text-red-400' : 'text-sky-300'}>{thermal.cpuTempC}°C</strong>
              </span>
              <span>
                GPU <strong className="text-emerald-300">{gpu ? `${thermal.gpuTempC}°C` : 'iGPU'}</strong>
              </span>
              <span>
                Carga <strong className="text-amber-300">{power.activeLoadWatts}W</strong>/{power.psuNominalWatts || '—'}W
              </span>
              <span>
                Fluxo <strong className="text-sky-300">{thermal.airflowScore}/100</strong>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('bios')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 font-semibold transition cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5 text-sky-400" />
                BIOS
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('os')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                  boot.canBootOs
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                {boot.canBootOs ? 'Ligar & Abrir OS' : 'Diagnosticar Boot'}
              </button>
            </div>
          </div>
        </div>

        {/* Interactive Cable & Connections Bar */}
        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200 uppercase tracking-wider">
              <Cable className="w-4 h-4 text-sky-400" />
              Conexões de Energia, Dados e Vídeo
            </div>
            <button
              type="button"
              onClick={onConnectAllCables}
              className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/35 transition cursor-pointer"
            >
              Conectar Todos os Cabos
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {(
              [
                { key: 'atx24Pin', label: 'ATX 24 pinos', req: Boolean(mb && psu) },
                { key: 'cpuEps', label: 'EPS CPU 8 pinos', req: Boolean(mb && psu) },
                { key: 'gpuPower', label: gpu?.powerConnector ?? 'Energia GPU', req: Boolean(gpu && psu) },
                {
                  key: 'storageSata',
                  label: 'Dados SATA',
                  req: sataSsdDrives.length > 0 || hddDrives.length > 0,
                },
                { key: 'videoSignal', label: cable?.videoPortType ?? 'Cabo Vídeo', req: Boolean(monitor) },
                { key: 'acPower', label: 'Tomada AC', req: Boolean(psu) },
              ] as const
            ).map((item) => {
              const active = build.cablesConnected[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onToggleCable(item.key)}
                  className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border text-xs transition cursor-pointer ${
                    active
                      ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-200'
                      : item.req
                        ? 'bg-slate-900 border-amber-500/35 text-slate-300 hover:border-amber-400'
                        : 'bg-slate-900/60 border-slate-800 text-slate-500 hover:text-slate-300'
                  }`}
                >
                  <span className="truncate font-medium">{item.label}</span>
                  <span className={`w-2 h-2 rounded-full shrink-0 ${active ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: INSTALLED PARTS LIST, THERMAL PASTE & FANS */}
      <div className="xl:col-span-4 flex flex-col gap-3">
        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-3.5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Wrench className="w-4 h-4 text-sky-400" />
              Componentes Instalados
            </h2>
            <span className="text-xs font-mono text-slate-400" title="Valores de referência simulados para fins educativos">
              Ref. R$ {totalPriceBrl.toLocaleString('pt-BR')}
            </span>
          </div>

          <div className="space-y-1.5 max-h-[430px] overflow-y-auto pr-1">
            {(
              [
                { cat: 'case' as HardwareCategory, label: 'Gabinete', part: pcCase, icon: Wrench, canRemove: false },
                { cat: 'motherboard' as HardwareCategory, label: 'Placa-mãe', part: mb, icon: Cpu, canRemove: true },
                { cat: 'cpu' as HardwareCategory, label: 'Processador', part: cpu, icon: Cpu, canRemove: true },
                { cat: 'cooler' as HardwareCategory, label: 'Cooler', part: cooler, icon: Wind, canRemove: true },
                { cat: 'gpu' as HardwareCategory, label: 'Placa de Vídeo', part: gpu, icon: Play, canRemove: true },
                { cat: 'psu' as HardwareCategory, label: 'Fonte (PSU)', part: psu, icon: Power, canRemove: true },
                { cat: 'monitor' as HardwareCategory, label: 'Monitor', part: monitor, icon: Monitor, canRemove: true },
                { cat: 'cable' as HardwareCategory, label: 'Cabo de Vídeo', part: cable, icon: Cable, canRemove: true },
                { cat: 'peripheral' as HardwareCategory, label: 'Periféricos', part: peripheral, icon: Wrench, canRemove: true },
              ]
            ).map((row) => {
              const Icon = row.icon;
              return (
                <div
                  key={row.cat}
                  className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border transition ${
                    selectedSlot === row.cat
                      ? 'bg-slate-800/90 border-sky-500/45'
                      : 'bg-slate-900/70 border-slate-800/90 hover:border-slate-700'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedSlot(row.cat)}
                    className="flex items-center gap-2 min-w-0 text-left flex-1 cursor-pointer"
                  >
                    <Icon className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-400">{row.label}</div>
                      <div className="text-xs font-medium text-slate-100 truncate">
                        {row.part ? row.part.name : 'Não instalado'}
                      </div>
                    </div>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenCatalogFor(row.cat)}
                      className="text-[11px] font-semibold px-2 py-1 rounded bg-slate-800 hover:bg-sky-500/20 text-sky-300 border border-slate-700 transition cursor-pointer"
                    >
                      {row.part ? 'Trocar' : 'Instalar'}
                    </button>
                    {row.part && row.canRemove && (
                      <button
                        type="button"
                        onClick={() => onRemovePart(row.cat)}
                        className="p-1 rounded bg-slate-900 hover:bg-red-500/20 text-slate-400 hover:text-red-300 border border-slate-800 transition cursor-pointer"
                        title={`Remover ${row.label}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Multi-slot RAM */}
            <div className="px-2.5 py-2 rounded-lg bg-slate-900/70 border border-slate-800/90">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <MemoryStick className="w-3.5 h-3.5 text-sky-400" />
                  Memória RAM ({rams.reduce((s, r) => s + r.totalCapacityGb, 0)} GB · {rams.reduce((s, r) => s + r.modules, 0)}/{mb?.memorySlots ?? 4} slots)
                </span>
                <button
                  type="button"
                  onClick={() => onOpenCatalogFor('ram')}
                  className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-800 hover:bg-sky-500/20 text-sky-300 border border-slate-700 cursor-pointer"
                >
                  + Kit
                </button>
              </div>
              {rams.length === 0 ? (
                <div className="text-xs text-slate-500">Nenhum módulo instalado</div>
              ) : (
                <div className="space-y-1">
                  {rams.map((ram, idx) => (
                    <div key={`${ram.id}_${idx}`} className="flex items-center justify-between gap-2 text-xs text-slate-200">
                      <span className="truncate">{ram.name}</span>
                      <button
                        type="button"
                        onClick={() => onRemovePart('ram', idx)}
                        className="p-1 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-300 cursor-pointer"
                        title="Remover kit RAM"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Multi-slot Storage */}
            <div className="px-2.5 py-2 rounded-lg bg-slate-900/70 border border-slate-800/90">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <HardDrive className="w-3.5 h-3.5 text-sky-400" />
                  Armazenamento ({storages.length} unidade(s))
                </span>
                <button
                  type="button"
                  onClick={() => onOpenCatalogFor('storage')}
                  className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-800 hover:bg-sky-500/20 text-sky-300 border border-slate-700 cursor-pointer"
                >
                  + Disco
                </button>
              </div>
              {storages.length === 0 ? (
                <div className="text-xs text-slate-500">Nenhuma unidade instalada</div>
              ) : (
                <div className="space-y-1">
                  {storages.map((sto, idx) => (
                    <div key={`${sto.id}_${idx}`} className="flex items-center justify-between gap-2 text-xs text-slate-200">
                      <span className="truncate">
                        {sto.name} <span className="text-slate-400 font-mono text-[10px]">({sto.interfaceType})</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemovePart('storage', idx)}
                        className="p-1 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-300 cursor-pointer"
                        title="Remover disco"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Thermal Paste Applicator Panel */}
        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-3.5">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
              <Droplets className="w-3.5 h-3.5 text-sky-400" />
              Pasta Térmica
            </h3>
            <select
              value={build.thermalPasteId ?? ''}
              onChange={(e) =>
                onApplyPaste(
                  build.thermalPastePattern === 'none' ? 'pea' : build.thermalPastePattern,
                  e.target.value || undefined
                )
              }
              aria-label="Selecionar modelo de pasta térmica"
              className="text-xs bg-slate-900 border border-slate-700 rounded-md px-2 py-1 text-slate-200"
            >
              <option value="">Selecionar composto...</option>
              {THERMAL_PASTE_CATALOG.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.brand} ({p.thermalConductivityWmK} W/m·K)
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {PASTE_PATTERNS.map((pat) => (
              <button
                key={pat.id}
                type="button"
                disabled={!cpu}
                onClick={() => onApplyPaste(pat.id, build.thermalPasteId ?? 'paste_arctic_mx6')}
                className={`text-left px-2.5 py-1.5 rounded-lg border text-xs transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  build.thermalPastePattern === pat.id
                    ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                    : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="font-semibold">{pat.label}</div>
                <div className="text-[10px] text-slate-400">{pat.hint}</div>
              </button>
            ))}
          </div>
          {paste && build.thermalPastePattern !== 'none' && (
            <div className="mt-2 text-[11px] text-slate-400">
              Aplicada: <span className="text-slate-200">{paste.name}</span>
            </div>
          )}
        </div>

        {/* Case Fans Quick Control */}
        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-3.5">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
              <Fan className="w-3.5 h-3.5 text-sky-400" />
              Ventoinhas ({build.fans.length}/{pcCase?.maxFans ?? 6})
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onAddDefaultFan}
                className="text-[11px] font-semibold px-2 py-1 rounded bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/35 cursor-pointer"
              >
                + Adicionar
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('cooling')}
                className="text-[11px] font-semibold px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
              >
                Ver Fluxo
              </button>
            </div>
          </div>

          <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
            {build.fans.length === 0 ? (
              <div className="text-xs text-amber-300">Sem ventoinhas — alto risco de acúmulo térmico.</div>
            ) : (
              build.fans.map((f) => {
                const fanPart = getFan(f.partId);
                return (
                  <div
                    key={f.uid}
                    className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-slate-900/75 border border-slate-800 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="text-slate-200 truncate font-medium">
                        {FAN_STAGE_RECTS[f.position].label} · {fanPart?.brand ?? 'Fan'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleFanDirection(f.uid)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono border cursor-pointer ${
                          f.direction === 'intake'
                            ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                            : 'bg-orange-500/15 text-orange-300 border-orange-500/40'
                        }`}
                      >
                        <ArrowLeftRight className="w-3 h-3" />
                        {f.direction === 'intake' ? 'Entrada' : 'Exaustão'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveFan(f.uid)}
                        className="p-1 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-300 cursor-pointer"
                        title="Remover ventoinha"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
