import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Cpu,
  DownloadCloud,
  Fan,
  HardDrive,
  MemoryStick,
  Power,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Thermometer,
  Zap,
} from 'lucide-react';
import { getCpu, getGpu, getMotherboard, getRam, getStorage } from '../catalog';
import type {
  AdvancedBuildState,
  BiosConfig,
  CompatibilityReport,
  FanCurvePreset,
  ThermalReport,
} from '../types';

interface BiosViewProps {
  build: AdvancedBuildState;
  compat: CompatibilityReport;
  thermal: ThermalReport;
  onUpdateBios: (patch: Partial<BiosConfig>) => void;
  onRestoreBiosDefaults: () => void;
  onOpenOs: () => void;
}

export const BiosView: React.FC<BiosViewProps> = ({
  build,
  compat,
  thermal,
  onUpdateBios,
  onRestoreBiosDefaults,
  onOpenOs,
}) => {
  const mb = getMotherboard(build.motherboardId);
  const cpu = getCpu(build.cpuId);
  const gpu = getGpu(build.gpuId);
  const rams = build.ramIds.map((id) => getRam(id)).filter((r): r is NonNullable<typeof r> => Boolean(r));
  const storages = build.storageIds.map((id) => getStorage(id)).filter((s): s is NonNullable<typeof s> => Boolean(s));

  const needsBiosUpdate = compat.issues.some((i) => i.id === 'mb_bios_update_needed');

  const totalRamGb = rams.reduce((s, r) => s + r.totalCapacityGb, 0);
  const effectiveRamMt =
    rams.length > 0
      ? Math.min(
          mb?.maxMemorySpeedMt ?? 9999,
          build.bios.xmpExpoEnabled
            ? Math.min(...rams.map((r) => r.speedMt))
            : Math.min(...rams.map((r) => r.jedecSpeedMt))
        )
      : 0;

  const orderedStorageIds = [
    ...build.bios.bootOrder.filter((id) => build.storageIds.includes(id)),
    ...build.storageIds.filter((id) => !build.bios.bootOrder.includes(id)),
  ];

  const moveBootItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= orderedStorageIds.length) return;
    const next = [...orderedStorageIds];
    [next[idx], next[target]] = [next[target], next[idx]];
    onUpdateBios({ bootOrder: next });
  };

  return (
    <div className="bg-[#070D19] border border-sky-500/30 rounded-2xl overflow-hidden shadow-2xl">
      {/* UEFI Top Bar */}
      <div className="bg-[#0B162B] border-b border-sky-500/25 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-mono text-sky-400 uppercase tracking-widest">
            HardLab UEFI Firmware Utility · v2.40
          </div>
          <div className="text-sm font-bold text-slate-100 mt-0.5">
            {mb ? `${mb.name} (${mb.chipset} · ${mb.socket})` : 'Nenhuma placa-mãe instalada'}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRestoreBiosDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar Padrões (F9)
          </button>
          <button
            type="button"
            onClick={onOpenOs}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold cursor-pointer"
          >
            <Power className="w-3.5 h-3.5" />
            Salvar & Iniciar OS (F10)
          </button>
        </div>
      </div>

      {/* UEFI Body Grid */}
      <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Hardware Inventory & Live Sensors */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#0C1526] border border-slate-800 rounded-xl p-4 space-y-2.5">
            <h3 className="text-xs font-mono font-bold text-sky-300 uppercase tracking-wider flex items-center gap-2">
              <Cpu className="w-4 h-4" />
              Hardware Detectado no POST
            </h3>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between gap-2 py-1 border-b border-slate-800/80">
                <span className="text-slate-400">Processador</span>
                <span className="font-mono text-slate-100 text-right">{cpu?.name ?? 'Ausente'}</span>
              </div>
              <div className="flex justify-between gap-2 py-1 border-b border-slate-800/80">
                <span className="text-slate-400">Memória RAM</span>
                <span className="font-mono text-sky-300 text-right">
                  {totalRamGb > 0 ? `${totalRamGb} GB @ ${effectiveRamMt} MT/s` : 'Ausente'}
                </span>
              </div>
              <div className="flex justify-between gap-2 py-1 border-b border-slate-800/80">
                <span className="text-slate-400">Adaptador Gráfico</span>
                <span className="font-mono text-slate-100 text-right">
                  {gpu?.name ?? (cpu?.hasIntegratedGraphics ? cpu.igpuName : 'Nenhum')}
                </span>
              </div>
              <div className="flex justify-between gap-2 py-1">
                <span className="text-slate-400">Firmware BIOS</span>
                <span className={`font-mono font-semibold ${build.bios.biosUpdated ? 'text-emerald-300' : 'text-amber-300'}`}>
                  {build.bios.biosUpdated ? 'Atualizado (Rev. 2025.12)' : 'Versão de Fábrica'}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-[#0C1526] border border-slate-800 rounded-xl p-4 space-y-3">
            <h3 className="text-xs font-mono font-bold text-sky-300 uppercase tracking-wider flex items-center gap-2">
              <Thermometer className="w-4 h-4" />
              Monitor de Sensores em Tempo Real
            </h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs font-mono">
              <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5">
                <div className="text-slate-400 text-[10px]">CPU TEMP / TJMAX</div>
                <div className="text-base font-bold text-sky-300 mt-0.5">
                  {thermal.cpuTempC}°C <span className="text-slate-500 text-xs">/ {thermal.cpuTjMaxC}°</span>
                </div>
              </div>
              <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5">
                <div className="text-slate-400 text-[10px]">VRM / PLACA-MÃE</div>
                <div className="text-base font-bold text-emerald-300 mt-0.5">
                  {thermal.vrmTempC}°C <span className="text-slate-500 text-xs">/ {thermal.caseInternalC}°</span>
                </div>
              </div>
              <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5">
                <div className="text-slate-400 text-[10px]">ROTAÇÃO MÉDIA</div>
                <div className="text-base font-bold text-slate-100 mt-0.5">{thermal.avgFanRpm} RPM</div>
              </div>
              <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5">
                <div className="text-slate-400 text-[10px]">ACÚSTICA EST.</div>
                <div className="text-base font-bold text-slate-100 mt-0.5">{thermal.estimatedNoiseDba} dBA</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Interactive UEFI Configuration Controls */}
        <div className="lg:col-span-7 space-y-4">
          {/* BIOS Update (Flashback) Banner */}
          <div
            className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
              needsBiosUpdate
                ? 'bg-amber-950/35 border-amber-500/45'
                : 'bg-[#0C1526] border-slate-800'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {build.bios.biosUpdated ? (
                <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <DownloadCloud className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="text-sm font-bold text-slate-100">
                  Atualização de Firmware (BIOS Flashback)
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  {needsBiosUpdate
                    ? 'Atenção: o chipset atual exige atualização de BIOS para reconhecer o processador instalado e concluir o POST.'
                    : build.bios.biosUpdated
                      ? 'Microcódigo mais recente aplicado com suporte estendido às gerações recentes de CPUs.'
                      : 'Atualize o firmware quando combinar chipsets anteriores (ex.: B650 / H610) com processadores mais novos.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={build.bios.biosUpdated}
              onClick={() => onUpdateBios({ biosUpdated: true })}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition shrink-0 cursor-pointer disabled:cursor-default ${
                build.bios.biosUpdated
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              }`}
            >
              {build.bios.biosUpdated ? 'BIOS Atualizada' : 'Executar Flash BIOS'}
            </button>
          </div>

          {/* Memory XMP/EXPO & Eco Power Limit */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-[#0C1526] border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-sky-300 uppercase flex items-center gap-1.5">
                    <MemoryStick className="w-4 h-4" />
                    Perfil XMP / EXPO
                  </span>
                  <span className="font-mono text-xs text-slate-300">
                    {effectiveRamMt > 0 ? `${effectiveRamMt} MT/s` : '—'}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1.5">
                  Sem XMP/EXPO, memórias DDR4/DDR5 operam na velocidade JEDEC conservadora. Ativar libera a frequência nominal e melhora FPS mínimos (1% low).
                </p>
              </div>
              <button
                type="button"
                disabled={rams.length === 0}
                onClick={() => onUpdateBios({ xmpExpoEnabled: !build.bios.xmpExpoEnabled })}
                className={`w-full py-2 rounded-lg text-xs font-bold border transition cursor-pointer disabled:opacity-45 ${
                  build.bios.xmpExpoEnabled
                    ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-sky-500'
                }`}
              >
                {build.bios.xmpExpoEnabled ? 'XMP / EXPO: ATIVADO' : 'XMP / EXPO: DESATIVADO (JEDEC)'}
              </button>
            </div>

            <div className="bg-[#0C1526] border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-sky-300 uppercase flex items-center gap-1.5">
                    <Zap className="w-4 h-4" />
                    Modo Eco (Limite TDP)
                  </span>
                  <span className="font-mono text-xs text-slate-300">
                    {build.bios.ecoPowerLimit ? '82% PPT' : '100% PPT'}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1.5">
                  Reduz o limite de potência da CPU em 18%, diminuindo consumo elétrico e temperatura com pequena perda de desempenho em multitarefa.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onUpdateBios({ ecoPowerLimit: !build.bios.ecoPowerLimit })}
                className={`w-full py-2 rounded-lg text-xs font-bold border transition cursor-pointer ${
                  build.bios.ecoPowerLimit
                    ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-sky-500'
                }`}
              >
                {build.bios.ecoPowerLimit ? 'MODO ECO: ATIVADO' : 'MODO ECO: DESATIVADO'}
              </button>
            </div>
          </div>

          {/* Fan Curve Selector */}
          <div className="bg-[#0C1526] border border-slate-800 rounded-xl p-4">
            <h3 className="text-xs font-mono font-bold text-sky-300 uppercase tracking-wider flex items-center gap-2 mb-2.5">
              <Fan className="w-4 h-4" />
              Controle PWM de Ventoinhas (Smart Fan)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['silent', 'balanced', 'performance', 'full'] as FanCurvePreset[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onUpdateBios({ fanCurve: preset })}
                  className={`py-2 px-2.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                    build.bios.fanCurve === preset
                      ? 'bg-sky-500 text-slate-950 border-sky-400'
                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {preset === 'silent'
                    ? 'Silencioso'
                    : preset === 'balanced'
                      ? 'Equilibrado'
                      : preset === 'performance'
                        ? 'Desempenho'
                        : '100% Máximo'}
                </button>
              ))}
            </div>
          </div>

          {/* Boot Priority Order */}
          <div className="bg-[#0C1526] border border-slate-800 rounded-xl p-4">
            <h3 className="text-xs font-mono font-bold text-sky-300 uppercase tracking-wider flex items-center gap-2 mb-2.5">
              <HardDrive className="w-4 h-4" />
              Ordem de Inicialização (Boot Priority)
            </h3>
            {orderedStorageIds.length === 0 ? (
              <div className="text-xs text-amber-300 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5" />
                Nenhuma unidade de armazenamento detectada. Instale um SSD ou HD para definir o boot.
              </div>
            ) : (
              <div className="space-y-1.5">
                {orderedStorageIds.map((id, idx) => {
                  const s = storages.find((item) => item.id === id) ?? getStorage(id);
                  if (!s) return null;
                  return (
                    <div
                      key={`${id}_${idx}`}
                      className="flex items-center justify-between gap-2 bg-slate-950/70 border border-slate-800 rounded-lg px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-bold text-sky-400">#{idx + 1}</span>
                        <span className="text-slate-100 font-medium truncate">{s.name}</span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {s.interfaceType} · {s.readSpeedMbs} MB/s
                        </span>
                        {idx === 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-300">
                            <CheckCircle2 className="w-3 h-3" />
                            Boot OS
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveBootItem(idx, -1)}
                          className="p-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 disabled:opacity-35 cursor-pointer"
                          title="Subir prioridade"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === orderedStorageIds.length - 1}
                          onClick={() => moveBootItem(idx, 1)}
                          className="p-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 disabled:opacity-35 cursor-pointer"
                          title="Descer prioridade"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
