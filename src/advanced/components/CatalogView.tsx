import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Filter,
  Info,
  Search,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  ALL_CATALOG_PARTS,
  CATEGORY_LABELS,
  calculateBuildPriceBrl,
} from '../catalog';
import { evaluateCompatibility } from '../engines/compatibilityEngine';
import { installPart } from '../engines/assemblyEngine';
import type {
  AdvancedBuildState,
  AnyHardwarePart,
  CompatibilitySeverity,
  HardwareCategory,
} from '../types';

interface CatalogViewProps {
  build: AdvancedBuildState;
  activeCategory: HardwareCategory;
  onSelectCategory: (cat: HardwareCategory) => void;
  onInstallPart: (partId: string, force?: boolean) => void;
  onUpdateBudget: (budget: number | null) => void;
}

const ORDERED_CATEGORIES: HardwareCategory[] = [
  'case',
  'motherboard',
  'cpu',
  'cooler',
  'thermal_paste',
  'ram',
  'gpu',
  'storage',
  'psu',
  'fan',
  'monitor',
  'cable',
  'peripheral',
];

function getPartSpecsList(part: AnyHardwarePart): { label: string; value: string }[] {
  switch (part.category) {
    case 'cpu':
      return [
        { label: 'Soquete', value: part.socket },
        { label: 'Arquitetura', value: part.architecture },
        { label: 'Núcleos / Threads', value: `${part.cores}C / ${part.threads}T` },
        { label: 'Clock Base / Boost', value: `${part.baseClockGhz} / ${part.boostClockGhz} GHz` },
        { label: 'Cache L3', value: `${part.l3CacheMb} MB` },
        { label: 'TDP / Turbo Máx.', value: `${part.tdpWatts}W / ${part.maxTurboWatts}W` },
        { label: 'Limite Térmico (TjMax)', value: `${part.tjMaxC} °C` },
        { label: 'Memória Suportada', value: `${part.supportedMemory.join(' / ')} (${part.maxMemorySpeedMt} MT/s)` },
        { label: 'Vídeo Integrado', value: part.hasIntegratedGraphics ? part.igpuName ?? 'Sim' : 'Não possui' },
      ];
    case 'motherboard':
      return [
        { label: 'Soquete / Chipset', value: `${part.socket} · ${part.chipset}` },
        { label: 'Formato', value: part.formFactor },
        { label: 'Memória', value: `${part.memoryType} · ${part.memorySlots} slots · até ${part.maxMemoryGb} GB` },
        { label: 'Velocidade Máx. RAM', value: `${part.maxMemorySpeedMt} MT/s` },
        { label: 'Slot Principal PCIe', value: `PCIe ${part.pcieX16Version}.0 x16` },
        { label: 'Armazenamento', value: `${part.m2Slots}× M.2 (PCIe ${part.m2PcieVersion}.0) · ${part.sataPorts}× SATA` },
        { label: 'VRM / Overclock', value: `${part.vrmTier.toUpperCase()} · ${part.supportsOverclock ? 'Sim' : 'Bloqueado'}` },
        { label: 'Saídas Vídeo / Fan Headers', value: `${part.rearVideoOutputs.join(', ')} · ${part.fanHeaders} fans` },
      ];
    case 'gpu':
      return [
        { label: 'Arquitetura', value: `${part.vendor} · ${part.architecture}` },
        { label: 'VRAM / Barramento', value: `${part.vramGb} GB · ${part.memoryBusBits}-bit` },
        { label: 'Consumo (TGP)', value: `${part.tgpWatts}W (Fonte rec. ${part.recommendedPsuWatts}W)` },
        { label: 'Conector de Energia', value: part.powerConnector },
        { label: 'Comprimento / Espessura', value: `${part.lengthMm} mm · ${part.thicknessSlots} slots` },
        { label: 'Interface', value: part.pcieInterface },
        { label: 'Recursos', value: `RT: ${part.supportsRayTracing ? 'Sim' : 'Não'} · ${part.upscalingTech}${part.supportsFrameGen ? ' + Frame Gen' : ''}` },
        { label: 'Saídas de Vídeo', value: part.videoOutputs.join(', ') },
      ];
    case 'ram':
      return [
        { label: 'Geração', value: part.memoryType },
        { label: 'Capacidade', value: `${part.totalCapacityGb} GB (${part.modules}× ${part.totalCapacityGb / part.modules} GB)` },
        { label: 'Velocidade XMP/EXPO', value: `${part.speedMt} MT/s (JEDEC ${part.jedecSpeedMt} MT/s)` },
        { label: 'Latência / Tensão', value: `CL${part.casLatency} · ${part.voltageV}V` },
        { label: 'Perfil de Overclock', value: part.profileSupport },
      ];
    case 'storage':
      return [
        { label: 'Interface', value: part.pcieGen ? `${part.interfaceType} PCIe ${part.pcieGen}.0` : part.interfaceType },
        { label: 'Capacidade', value: part.capacityGb >= 1000 ? `${part.capacityGb / 1000} TB` : `${part.capacityGb} GB` },
        { label: 'Leitura / Gravação', value: `${part.readSpeedMbs} / ${part.writeSpeedMbs} MB/s` },
        { label: 'Consumo Estimado', value: `${part.powerWatts}W` },
      ];
    case 'psu':
      return [
        { label: 'Potência Nominal', value: `${part.wattage}W (${part.formFactor})` },
        { label: 'Certificação', value: `${part.efficiencyRating} (até ${Math.round(part.efficiencyAt50 * 100)}% em 50%)` },
        { label: 'Modularidade', value: part.modular },
        { label: 'Conectores GPU', value: `${part.pcie8PinCount}× PCIe 8-pin · 12V-2x6: ${part.has12V2x6 ? 'Nativo' : 'Não'}` },
        { label: 'Conectores CPU / SATA', value: `${part.eps8PinCount}× EPS 8-pin · ${part.sataPowerCount}× SATA` },
      ];
    case 'cooler':
      return [
        { label: 'Tipo', value: part.radiatorSizeMm > 0 ? `Water Cooler AIO ${part.radiatorSizeMm} mm` : `Air Cooler (${part.heightMm} mm)` },
        { label: 'Soquetes', value: part.supportedSockets.join(', ') },
        { label: 'Capacidade Térmica', value: `Até ${part.maxTdpWatts}W` },
        { label: 'Rotação / Ruído Máx.', value: `${part.maxRpm} RPM · ${part.noiseMaxDba} dBA` },
      ];
    case 'case':
      return [
        { label: 'Classe', value: `${part.sizeClass} (${part.internalVolumeLiters} L)` },
        { label: 'Placas Suportadas', value: part.supportedMotherboards.join(' / ') },
        { label: 'Limite GPU / Cooler', value: `${part.maxGpuLengthMm} mm · ${part.maxCoolerHeightMm} mm` },
        { label: 'Radiadores / Fans', value: `${part.supportedRadiatorsMm.join('/')} mm · até ${part.maxFans} fans` },
        { label: 'Índice de Fluxo de Ar', value: `${Math.round(part.airflowIndex * 100)}/100` },
      ];
    case 'fan':
      return [
        { label: 'Tamanho / Rotação', value: `${part.sizeMm} mm · até ${part.maxRpm} RPM` },
        { label: 'Fluxo de Ar / Pressão', value: `${part.airflowCfm} CFM · ${part.staticPressureMmH2O} mmH₂O` },
        { label: 'Ruído Máximo', value: `${part.noiseMaxDba} dBA` },
      ];
    case 'thermal_paste':
      return [
        { label: 'Condutividade Térmica', value: `${part.thermalConductivityWmK} W/m·K` },
        { label: 'Ganho Térmico Relativo', value: `${part.tempBonusC <= 0 ? part.tempBonusC : `+${part.tempBonusC}`} °C` },
      ];
    case 'monitor':
      return [
        { label: 'Resolução / Tamanho', value: `${part.resolutionLabel} · ${part.sizeInches}"` },
        { label: 'Taxa de Atualização', value: `${part.refreshRateHz} Hz` },
        { label: 'Painel / Sincronização', value: `${part.panelType} · ${part.adaptiveSync}` },
        { label: 'Entradas', value: part.ports.join(' / ') },
      ];
    case 'cable':
      return [
        { label: 'Padrão / Banda', value: `${part.videoPortType} · ${part.maxBandwidthGbps} Gbps` },
        { label: 'Limite 1080p / 1440p / 4K', value: `${part.maxHzAt1080p}Hz / ${part.maxHzAt1440p}Hz / ${part.maxHzAt4k}Hz` },
      ];
    case 'peripheral':
      return [
        { label: 'Polling Rate', value: `${part.pollingRateHz} Hz` },
        { label: 'Conexão', value: part.connection },
      ];
  }
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  build,
  activeCategory,
  onSelectCategory,
  onInstallPart,
  onUpdateBudget,
}) => {
  const [search, setSearch] = useState('');
  const [onlyCompatible, setOnlyCompatible] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const totalPrice = calculateBuildPriceBrl(build);
  const overBudget = build.budgetLimitBrl !== null && totalPrice > build.budgetLimitBrl;

  const partEvaluationMap = useMemo(() => {
    const map = new Map<string, { severity: CompatibilitySeverity; reason: string; isInstalled: boolean; blocksPhysical: boolean }>();
    const categoryParts = ALL_CATALOG_PARTS.filter((p) => p.category === activeCategory);

    for (const part of categoryParts) {
      const isInstalled =
        build.caseId === part.id ||
        build.motherboardId === part.id ||
        build.cpuId === part.id ||
        build.coolerId === part.id ||
        build.thermalPasteId === part.id ||
        build.gpuId === part.id ||
        build.psuId === part.id ||
        build.monitorId === part.id ||
        build.videoCableId === part.id ||
        build.peripheralId === part.id ||
        build.ramIds.includes(part.id) ||
        build.storageIds.includes(part.id) ||
        build.fans.some((f) => f.partId === part.id);

      // Evaluate technical compatibility cleanly (ignoring temporary removal order of an already-mounted cooler/motherboard)
      const evalBase: AdvancedBuildState =
        part.category === 'cpu'
          ? { ...build, coolerId: null }
          : part.category === 'motherboard'
            ? { ...build, cpuId: null, coolerId: null, ramIds: [], gpuId: null, storageIds: [] }
            : build;

      const techAttempt = installPart(evalBase, part.id);
      const liveAttempt = installPart(build, part.id);

      if (!techAttempt.ok) {
        map.set(part.id, {
          severity: 'red',
          reason: techAttempt.message,
          isInstalled,
          blocksPhysical: true,
        });
        continue;
      }

      const simCompat = evaluateCompatibility(techAttempt.build);
      const redIssue = simCompat.issues.find((i) => i.severity === 'red');
      const yellowIssue = simCompat.issues.find((i) => i.severity === 'yellow');
      const needsRemovalFirst = !liveAttempt.ok && !isInstalled;

      if (redIssue) {
        map.set(part.id, { severity: 'red', reason: redIssue.title, isInstalled, blocksPhysical: redIssue.blocksAssembly });
      } else if (yellowIssue) {
        map.set(part.id, { severity: 'yellow', reason: yellowIssue.title, isInstalled, blocksPhysical: false });
      } else {
        map.set(part.id, {
          severity: 'green',
          reason: needsRemovalFirst
            ? 'Compatível · remova o componente acoplado na Oficina antes de trocar'
            : 'Compatível com sua montagem atual',
          isInstalled,
          blocksPhysical: false,
        });
      }
    }
    return map;
  }, [build, activeCategory]);

  const filteredParts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_CATALOG_PARTS.filter((part) => {
      if (part.category !== activeCategory) return false;
      if (q && !`${part.name} ${part.brand} ${part.modelCode} ${part.summary}`.toLowerCase().includes(q)) {
        return false;
      }
      if (onlyCompatible) {
        const ev = partEvaluationMap.get(part.id);
        if (ev?.severity === 'red') return false;
      }
      return true;
    });
  }, [activeCategory, search, onlyCompatible, partEvaluationMap]);

  return (
    <div className="flex flex-col gap-4">
      {/* Top Category Ribbon */}
      <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-2.5 flex flex-wrap gap-1.5">
        {ORDERED_CATEGORIES.map((cat) => {
          const count = ALL_CATALOG_PARTS.filter((p) => p.category === cat).length;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                onSelectCategory(cat);
                setSearch('');
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                activeCategory === cat
                  ? 'bg-sky-500 text-slate-950 font-bold'
                  : 'bg-slate-900/70 text-slate-300 hover:bg-slate-800 border border-slate-800'
              }`}
            >
              {CATEGORY_LABELS[cat]} <span className="opacity-70 font-mono text-[10px]">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Search, Compatibility Filter & Optional Simulated Budget Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 bg-[#0F172A] border border-slate-800 rounded-xl p-3.5 items-center">
        <div className="lg:col-span-5 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Buscar em ${CATEGORY_LABELS[activeCategory]} (ex.: RTX 5070, AM5, DDR5)...`}
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="lg:col-span-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOnlyCompatible((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
              onlyCompatible
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            {onlyCompatible ? 'Somente compatíveis' : 'Mostrar todas as peças'}
          </button>
        </div>

        <div className="lg:col-span-4 flex flex-wrap items-center justify-end gap-2 text-xs">
          <Wallet className={`w-4 h-4 shrink-0 ${overBudget ? 'text-amber-400' : 'text-sky-400'}`} />
          <div className="text-slate-300 font-mono">
            Total ref.: <strong className={overBudget ? 'text-amber-300' : 'text-slate-100'}>R$ {totalPrice.toLocaleString('pt-BR')}</strong>
          </div>
          <span className="text-slate-600">|</span>
          <label className="text-slate-400 flex items-center gap-1.5">
            Teto:
            <input
              type="number"
              min={1500}
              max={60000}
              step={500}
              value={build.budgetLimitBrl ?? ''}
              onChange={(e) => onUpdateBudget(e.target.value ? Number(e.target.value) : null)}
              placeholder="Livre"
              className="w-24 px-2 py-1 rounded bg-slate-950 border border-slate-800 text-slate-100 font-mono text-xs"
            />
          </label>
        </div>
      </div>

      {/* Honest Educational Market Price Disclaimer */}
      <div className="text-[11px] text-slate-400 px-1 flex items-center gap-1.5">
        <Info className="w-3.5 h-3.5 text-sky-400 shrink-0" />
        Catálogo com {ALL_CATALOG_PARTS.length} modelos comerciais reais verificados. Os valores em reais (R$) são referências simuladas para fins didáticos de planejamento de orçamento.
      </div>

      {/* Parts Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {filteredParts.map((part) => {
          const ev = partEvaluationMap.get(part.id);
          const expanded = expandedId === part.id;
          const specs = getPartSpecsList(part);
          return (
            <div
              key={part.id}
              className={`flex flex-col justify-between bg-[#0F172A] border rounded-xl p-4 transition ${
                ev?.isInstalled
                  ? 'border-sky-500/60 shadow-[0_0_0_1px_rgba(56,189,248,0.2)]'
                  : 'border-slate-800 hover:border-slate-700'
              }`}
            >
              <div>
                <div className="flex items-start gap-3">
                  <div className="w-16 h-16 rounded-lg bg-slate-950 border border-slate-800 p-1.5 flex items-center justify-center shrink-0">
                    <img
                      src={part.catalogImage}
                      alt={part.name}
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 font-mono">
                      <span>{part.brand} · {part.modelCode}</span>
                      <span className="text-slate-200 font-semibold">
                        {part.priceRefBrl > 0 ? `R$ ${part.priceRefBrl.toLocaleString('pt-BR')}` : 'Incluso'}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-100 leading-snug mt-0.5">{part.name}</h3>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2">{part.summary}</p>
                  </div>
                </div>

                {/* Key Quick Specs (3 rows) */}
                <div className="mt-3 pt-2.5 border-t border-slate-800/80 space-y-1 text-xs">
                  {specs.slice(0, expanded ? specs.length : 3).map((s) => (
                    <div key={s.label} className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">{s.label}</span>
                      <span className="text-slate-200 font-mono text-[11px] text-right">{s.value}</span>
                    </div>
                  ))}
                  {expanded && (
                    <div className="pt-2 text-[11px] text-slate-500 border-t border-slate-800/60">
                      Fonte técnica: {part.sourceRef}
                    </div>
                  )}
                </div>

                {/* Compatibility Indicator (Icon + explicit text) */}
                {ev && (
                  <div
                    className={`mt-3 px-2.5 py-1.5 rounded-lg text-[11px] flex items-start gap-1.5 border ${
                      ev.severity === 'green'
                        ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                        : ev.severity === 'yellow'
                          ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                          : 'bg-red-500/10 border-red-500/30 text-red-300'
                    }`}
                  >
                    {ev.severity === 'green' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    ) : ev.severity === 'yellow' ? (
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    )}
                    <span>{ev.reason}</span>
                  </div>
                )}
              </div>

              {/* Card Footer Actions */}
              <div className="mt-3.5 pt-2.5 border-t border-slate-800/70 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : part.id)}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  {expanded ? 'Ocultar ficha' : 'Ficha técnica'}
                </button>

                <button
                  type="button"
                  onClick={() => onInstallPart(part.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    ev?.isInstalled
                      ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                      : ev?.blocksPhysical
                        ? 'bg-slate-800 hover:bg-red-950/60 text-red-200 border border-red-500/40'
                        : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                  }`}
                >
                  {ev?.isInstalled
                    ? part.category === 'fan' || part.category === 'storage' || part.category === 'ram'
                      ? 'Adicionar outro'
                      : 'Instalado'
                    : ev?.blocksPhysical
                      ? 'Testar Encaixe'
                      : 'Instalar na Oficina'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
