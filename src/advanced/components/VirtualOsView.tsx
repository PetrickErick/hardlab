import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Cpu,
  HardDrive,
  Info,
  Monitor,
  MonitorPlay,
  Power,
  Settings,
  Thermometer,
  XCircle,
} from 'lucide-react';
import {
  getCable,
  getCpu,
  getGpu,
  getMonitor,
  getMotherboard,
  getPsu,
  getRam,
  getStorage,
} from '../catalog';
import { getEffectiveCableMaxHz } from '../engines/performanceEngine';
import type {
  AdvancedBuildState,
  AdvancedWorkspaceTab,
  BenchmarkResult,
  BootDiagnosticReport,
  DisplaySettings,
  PowerReport,
  ThermalReport,
} from '../types';
import { GraphicsTestScene } from './GraphicsTestScene';

interface VirtualOsViewProps {
  build: AdvancedBuildState;
  boot: BootDiagnosticReport;
  thermal: ThermalReport;
  power: PowerReport;
  benchmark: BenchmarkResult;
  lowFxMode: boolean;
  onUpdateDisplay: (patch: Partial<DisplaySettings>) => void;
  onNavigateTab: (tab: AdvancedWorkspaceTab) => void;
}

type OsAppId = 'sysinfo' | 'taskmgr' | 'thermal_power' | 'display' | 'storage' | 'graphics' | 'benchmark';

const REFRESH_OPTIONS = [60, 75, 120, 144, 165, 240, 360] as const;

export const VirtualOsView: React.FC<VirtualOsViewProps> = ({
  build,
  boot,
  thermal,
  power,
  benchmark,
  lowFxMode,
  onUpdateDisplay,
  onNavigateTab,
}) => {
  const [activeApp, setActiveApp] = useState<OsAppId>('graphics');
  const [demoPhase, setDemoPhase] = useState(0);

  // Motion strip animation for FPS vs Hz educational comparison in Display Settings
  useEffect(() => {
    if (activeApp !== 'display' || lowFxMode) return;
    let raf = 0;
    const step = (ts: number) => {
      setDemoPhase(ts / 1000);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [activeApp, lowFxMode]);

  const cpu = getCpu(build.cpuId);
  const mb = getMotherboard(build.motherboardId);
  const gpu = getGpu(build.gpuId);
  const psu = getPsu(build.psuId);
  const monitor = getMonitor(build.monitorId);
  const cable = getCable(build.videoCableId);
  const rams = build.ramIds.map((id) => getRam(id)).filter((r): r is NonNullable<typeof r> => Boolean(r));
  const storages = build.storageIds.map((id) => getStorage(id)).filter((s): s is NonNullable<typeof s> => Boolean(s));

  const cableCapHz = monitor
    ? getEffectiveCableMaxHz({ widthPx: monitor.widthPx }, build.videoCableId)
    : 60;
  const maxSelectableHz = monitor ? Math.min(monitor.refreshRateHz, cableCapHz) : 60;
  const effectiveHz = Math.min(build.display.targetRefreshHz, maxSelectableHz);

  // If POST / Boot failed, render the 4-Stage Hardware POST Diagnostic Screen!
  if (!boot.canBootOs) {
    return (
      <div className="bg-[#080E1B] border border-red-500/35 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <Power className="w-7 h-7 text-red-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-mono text-red-300 uppercase tracking-wider">
                Diagnóstico de Inicialização (POST) · Código {boot.failureCode}
              </div>
              <h2 className="text-xl font-bold text-slate-100 mt-0.5">{boot.headline}</h2>
              <p className="text-sm text-slate-300 mt-1">{boot.explanation}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {boot.failureCode === 'ERR_BIOS_MISMATCH' && (
              <button
                type="button"
                onClick={() => onNavigateTab('bios')}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Abrir BIOS e Atualizar
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigateTab('workshop')}
              className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold cursor-pointer"
            >
              Corrigir na Oficina
            </button>
          </div>
        </div>

        {/* Motherboard EZ-Debug LEDs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {boot.steps.map((st) => (
            <div
              key={st.led}
              className={`rounded-xl border p-3.5 ${
                st.passed
                  ? 'bg-emerald-950/20 border-emerald-500/35'
                  : 'bg-red-950/30 border-red-500/50'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-mono text-xs font-bold text-slate-200">LED {st.led}</span>
                {st.passed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-400" />
                )}
              </div>
              <div className="text-xs font-semibold text-slate-100">{st.label}</div>
              <div className="text-[11px] text-slate-300 mt-1">{st.detail}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // BOOT PASSED -> RENDER HARDLAB OS VIRTUAL DESKTOP
  const apps: { id: OsAppId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'graphics', label: 'Testes Gráficos & FPS', icon: MonitorPlay },
    { id: 'display', label: 'Monitor & Hz', icon: Monitor },
    { id: 'sysinfo', label: 'Sistema', icon: Cpu },
    { id: 'taskmgr', label: 'Gerenciador', icon: Activity },
    { id: 'thermal_power', label: 'Térmico & Energia', icon: Thermometer },
    { id: 'storage', label: 'Armazenamento', icon: HardDrive },
    { id: 'benchmark', label: 'Benchmark', icon: BarChart3 },
  ];

  // Visual FPS vs Hz discrete stepped positions for educational comparison
  const pos60 = Math.floor(demoPhase * 10) % 20;
  const posHigh = Math.floor(demoPhase * (effectiveHz >= 144 ? 30 : 18)) % 60;

  return (
    <div className="bg-[#08101E] border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
      {/* HardLab OS Window Chrome & EZ-Debug Passed Strip */}
      <div className="bg-[#0E182B] border-b border-slate-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
          <span className="text-xs font-bold text-slate-100">HardLab OS 2.0</span>
          <span className="text-xs text-slate-400 font-mono">
            · {monitor?.resolutionLabel ?? 'Full HD'} @ {effectiveHz} Hz · POST OK
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => onNavigateTab('bios')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-sky-400" />
            Reiniciar para BIOS
          </button>
        </div>
      </div>

      {/* App Dock Strip */}
      <div className="bg-[#0B1424] border-b border-slate-800/80 px-3 py-2 flex flex-wrap gap-1.5">
        {apps.map((app) => {
          const Icon = app.icon;
          return (
            <button
              key={app.id}
              type="button"
              onClick={() => setActiveApp(app.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeApp === app.id
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-slate-900/80 text-slate-300 hover:bg-slate-800 border border-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {app.label}
            </button>
          );
        })}
      </div>

      {/* Active OS App Workspace */}
      <div className="p-4">
        {activeApp === 'graphics' && <GraphicsTestScene build={build} lowFxMode={lowFxMode} />}

        {activeApp === 'display' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-6 bg-[#0E1729] border border-slate-800 rounded-xl p-4 space-y-3">
                <h3 className="text-sm font-bold text-slate-100">Monitor e Taxa de Atualização (Hz)</h3>
                <div className="text-xs text-slate-300 space-y-1">
                  <div>
                    Monitor: <strong className="text-sky-300">{monitor?.name ?? 'Não conectado'}</strong>
                  </div>
                  <div>
                    Cabo: <strong className="text-slate-100">{cable?.name ?? 'Ausente'}</strong>{' '}
                    <span className="font-mono text-slate-400">(máx. {cableCapHz} Hz nesta resolução)</span>
                  </div>
                  <div>
                    Sincronização Adaptativa: <strong className="text-emerald-300">{monitor?.adaptiveSync ?? 'Nenhum'}</strong>
                  </div>
                </div>

                <div>
                  <div className="text-xs text-slate-400 mb-1.5">Taxa de Atualização Ativa do Monitor</div>
                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                    {REFRESH_OPTIONS.map((hz) => {
                      const supported = hz <= maxSelectableHz;
                      return (
                        <button
                          key={hz}
                          type="button"
                          disabled={!supported}
                          onClick={() => onUpdateDisplay({ targetRefreshHz: hz })}
                          className={`py-1.5 rounded-lg text-xs font-mono font-bold border transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                            effectiveHz === hz
                              ? 'bg-sky-500 text-slate-950 border-sky-400'
                              : 'bg-slate-900 text-slate-200 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          {hz}Hz
                        </button>
                      );
                    })}
                  </div>
                  {monitor && cableCapHz < monitor.refreshRateHz && (
                    <div className="mt-2 text-xs text-amber-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      Seu monitor suporta {monitor.refreshRateHz} Hz, mas o cabo {cable?.videoPortType} limita o sinal a {cableCapHz} Hz.
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onUpdateDisplay({ vsyncEnabled: !build.display.vsyncEnabled })}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
                      build.display.vsyncEnabled
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-slate-900 border-slate-800 text-slate-300'
                    }`}
                  >
                    V-Sync Global: {build.display.vsyncEnabled ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    disabled={!monitor || monitor.adaptiveSync === 'Nenhum'}
                    onClick={() => onUpdateDisplay({ adaptiveSyncEnabled: !build.display.adaptiveSyncEnabled })}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border cursor-pointer disabled:opacity-40 ${
                      build.display.adaptiveSyncEnabled && monitor?.adaptiveSync !== 'Nenhum'
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                        : 'bg-slate-900 border-slate-800 text-slate-300'
                    }`}
                  >
                    Adaptive Sync: {build.display.adaptiveSyncEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>

              {/* Educational Visual Comparison: FPS vs Monitor Hz */}
              <div className="lg:col-span-6 bg-[#0E1729] border border-slate-800 rounded-xl p-4 space-y-3">
                <h3 className="text-sm font-bold text-slate-100">Demonstração Educativa: FPS da GPU vs Hz do Monitor</h3>
                <p className="text-xs text-slate-300">
                  <strong>FPS</strong> é quantos quadros por segundo o PC gera; <strong>Hz</strong> é quantas vezes por segundo a tela consegue atualizar a imagem.
                </p>

                {/* Motion comparison bars */}
                <div className="space-y-2.5 bg-slate-950/80 border border-slate-800 rounded-xl p-3">
                  <div>
                    <div className="flex justify-between text-[11px] font-mono text-slate-400 mb-1">
                      <span>Referência 60 Hz (16,7 ms/quadro)</span>
                      <span>Passos maiores</span>
                    </div>
                    <div className="relative h-6 rounded bg-slate-900 overflow-hidden">
                      <div
                        className="absolute top-1 bottom-1 w-8 rounded bg-amber-400"
                        style={{ left: `${(pos60 / 20) * 88}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-mono text-sky-300 mb-1">
                      <span>Seu Monitor Ativo ({effectiveHz} Hz · {(1000 / effectiveHz).toFixed(1)} ms)</span>
                      <span>{effectiveHz >= 144 ? 'Movimento mais fluido' : 'Padrão'}</span>
                    </div>
                    <div className="relative h-6 rounded bg-slate-900 overflow-hidden">
                      <div
                        className="absolute top-1 bottom-1 w-8 rounded bg-sky-400"
                        style={{ left: `${(posHigh / 60) * 88}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Explicit Honest Physical Display Notice */}
                <div className="bg-sky-950/30 border border-sky-500/30 rounded-lg p-3 text-[11px] text-sky-200 flex items-start gap-2">
                  <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                  <span>
                    Aviso transparente: a fluidez física percebida nos seus olhos depende da taxa de atualização real da tela que você está usando agora; o simulador modela matematicamente e ilustra o comportamento de 60 Hz até 360 Hz.
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeApp === 'sysinfo' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {[
              { label: 'Processador', val: cpu ? `${cpu.name} (${cpu.cores}C/${cpu.threads}T · ${cpu.boostClockGhz} GHz)` : '—' },
              { label: 'Placa-mãe', val: mb ? `${mb.name} (${mb.chipset} · ${mb.formFactor})` : '—' },
              { label: 'Placa de Vídeo', val: gpu ? `${gpu.name} (${gpu.vramGb} GB VRAM)` : cpu?.igpuName ?? '—' },
              {
                label: 'Memória RAM',
                val: `${rams.reduce((s, r) => s + r.totalCapacityGb, 0)} GB ${rams[0]?.memoryType ?? ''} (${build.bios.xmpExpoEnabled ? 'XMP/EXPO Ativo' : 'JEDEC'})`,
              },
              { label: 'Fonte de Alimentação', val: psu ? `${psu.name} (${psu.efficiencyRating})` : '—' },
              { label: 'Monitor & Cabo', val: `${monitor?.name ?? '—'} via ${cable?.videoPortType ?? '—'}` },
            ].map((row) => (
              <div key={row.label} className="bg-[#0E1729] border border-slate-800 rounded-xl p-3.5">
                <div className="text-slate-400">{row.label}</div>
                <div className="text-sm font-semibold text-slate-100 mt-1">{row.val}</div>
              </div>
            ))}
          </div>
        )}

        {activeApp === 'taskmgr' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { title: 'CPU', metric: `${build.loadProfile === 'idle' ? 6 : 68}%`, sub: `${cpu?.cores ?? 0} núcleos · ${thermal.cpuTempC} °C`, pct: build.loadProfile === 'idle' ? 8 : 68 },
              { title: 'GPU', metric: gpu ? `${build.loadProfile === 'idle' ? 4 : 92}%` : 'iGPU', sub: `${gpu ? `${gpu.vramGb} GB VRAM · ${thermal.gpuTempC} °C` : 'Integrada'}`, pct: build.loadProfile === 'idle' ? 5 : 92 },
              { title: 'Memória RAM', metric: `${rams.reduce((s, r) => s + r.totalCapacityGb, 0)} GB`, sub: build.bios.xmpExpoEnabled ? 'Perfil XMP/EXPO ativo' : 'JEDEC padrão', pct: 46 },
              { title: 'Armazenamento', metric: `${storages.length} disco(s)`, sub: `${storages[0]?.readSpeedMbs ?? 0} MB/s leitura`, pct: 22 },
            ].map((c) => (
              <div key={c.title} className="bg-[#0E1729] border border-slate-800 rounded-xl p-4">
                <div className="text-xs text-slate-400">{c.title}</div>
                <div className="text-2xl font-mono font-bold text-sky-300 mt-1">{c.metric}</div>
                <div className="h-2 rounded bg-slate-950 overflow-hidden mt-2.5">
                  <div className="h-full bg-sky-400 rounded" style={{ width: `${c.pct}%` }} />
                </div>
                <div className="text-[11px] text-slate-400 mt-1.5">{c.sub}</div>
              </div>
            ))}
          </div>
        )}

        {activeApp === 'thermal_power' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="bg-[#0E1729] border border-slate-800 rounded-xl p-4 space-y-2">
              <div className="font-bold text-slate-100 text-sm">Sensores Térmicos</div>
              <div className="font-mono space-y-1 text-slate-300">
                <div>CPU: <strong className="text-sky-300">{thermal.cpuTempC} °C</strong> (TjMax {thermal.cpuTjMaxC} °C)</div>
                <div>GPU: <strong className="text-emerald-300">{thermal.gpuTempC} °C</strong></div>
                <div>VRM: <strong>{thermal.vrmTempC} °C</strong> · Interno: <strong>{thermal.caseInternalC} °C</strong></div>
                <div>Fluxo: <strong>{thermal.airflowScore}/100</strong> · Ruído: <strong>{thermal.estimatedNoiseDba} dBA</strong></div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('cooling')}
                className="mt-2 px-3 py-1.5 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-500/35 font-semibold cursor-pointer"
              >
                Abrir Visualizador de Fluxo de Ar
              </button>
            </div>

            <div className="bg-[#0E1729] border border-slate-800 rounded-xl p-4 space-y-2">
              <div className="font-bold text-slate-100 text-sm">Consumo & Eficiência</div>
              <div className="font-mono space-y-1 text-slate-300">
                <div>Carga DC Ativa: <strong className="text-sky-300">{power.activeLoadWatts} W</strong></div>
                <div>Tomada AC: <strong className="text-amber-300">{power.wallDrawWatts} W</strong> ({power.efficiencyPct}% efic.)</div>
                <div>Pico Máximo: <strong>{power.peakWatts} W</strong> / Fonte <strong>{power.psuNominalWatts} W</strong></div>
                <div>Folga: <strong className="text-emerald-300">{power.headroomPct}%</strong></div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('power')}
                className="mt-2 px-3 py-1.5 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-500/35 font-semibold cursor-pointer"
              >
                Abrir Painel de Energia
              </button>
            </div>
          </div>
        )}

        {activeApp === 'storage' && (
          <div className="space-y-2.5">
            {storages.map((s, idx) => (
              <div
                key={`${s.id}_${idx}`}
                className="bg-[#0E1729] border border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-bold text-slate-100">
                    {idx === 0 ? 'Disco C: (HardLab OS) · ' : `Disco ${String.fromCharCode(68 + idx)}: · `}
                    {s.name}
                  </div>
                  <div className="text-slate-400 font-mono mt-0.5">
                    {s.interfaceType} · {s.capacityGb >= 1000 ? `${s.capacityGb / 1000} TB` : `${s.capacityGb} GB`} · Leitura {s.readSpeedMbs} MB/s · Gravação {s.writeSpeedMbs} MB/s
                  </div>
                </div>
                <span className="font-mono text-sky-300 font-semibold">Índice Boot {s.bootSpeedScore}/100</span>
              </div>
            ))}
          </div>
        )}

        {activeApp === 'benchmark' && (
          <div className="bg-[#0E1729] border border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs text-slate-400 uppercase font-mono">HardLab Benchmark Score</div>
              <div className="text-3xl font-extrabold font-mono text-sky-300 mt-1">
                {benchmark.overallScore.toLocaleString('pt-BR')} pts
              </div>
              <div className="text-xs text-slate-300 mt-1">
                1080p Comp: {benchmark.activityScores.competitive1080p} · AAA Alta Qualidade: {benchmark.activityScores.aaaHighQuality} · Produtividade: {benchmark.activityScores.productivityEditing}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('benchmark')}
              className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold cursor-pointer"
            >
              Ver Relatório Completo & Gargalos
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
