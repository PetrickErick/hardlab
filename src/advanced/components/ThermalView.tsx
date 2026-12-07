import React, { useEffect, useRef } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Fan,
  Flame,
  Gauge,
  Plus,
  Thermometer,
  Trash2,
  Volume2,
  Wind,
} from 'lucide-react';
import { FAN_CATALOG, getCase, getCooler, getCpu, getFan, getGpu } from '../catalog';
import type {
  AdvancedBuildState,
  FanCurvePreset,
  LoadProfile,
  ThermalReport,
} from '../types';

interface ThermalViewProps {
  build: AdvancedBuildState;
  thermal: ThermalReport;
  lowFxMode: boolean;
  onSetLoadProfile: (profile: LoadProfile) => void;
  onSetAmbientTemp: (tempC: number) => void;
  onSetFanCurve: (curve: FanCurvePreset) => void;
  onAddFan: (fanPartId: string) => void;
  onRemoveFan: (uid: string) => void;
  onToggleFanDirection: (uid: string) => void;
}

const LOAD_LABELS: { id: LoadProfile; label: string }[] = [
  { id: 'idle', label: 'Repouso' },
  { id: 'gaming', label: 'Jogos' },
  { id: 'productivity', label: 'Produtividade' },
  { id: 'stress', label: 'Estresse Máx.' },
];

export const ThermalView: React.FC<ThermalViewProps> = ({
  build,
  thermal,
  lowFxMode,
  onSetLoadProfile,
  onSetAmbientTemp,
  onSetFanCurve,
  onAddFan,
  onRemoveFan,
  onToggleFanDirection,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pcCase = getCase(build.caseId);
  const cpu = getCpu(build.cpuId);
  const gpu = getGpu(build.gpuId);
  const cooler = getCooler(build.coolerId);

  // Live animated Airflow & Heat Zones Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;

    interface Particle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      heat: number; // 0 = cold blue, 1 = hot red
      life: number;
    }

    // Chassis interior bounds mapped to 720x450 canvas (1200x750 * 0.6)
    const minX = 172;
    const maxX = 502;
    const minY = 66;
    const maxY = 308;
    const cpuCx = 289;
    const cpuCy = 153;
    const gpuCx = 268;
    const gpuCy = 228;

    const particles: Particle[] = Array.from({ length: lowFxMode ? 24 : 68 }, () => ({
      x: minX + Math.random() * (maxX - minX),
      y: minY + 14 + Math.random() * (maxY - minY - 24),
      vx: -1.5,
      vy: 0,
      heat: Math.random() * 0.35,
      life: Math.random(),
    }));

    const hasIntake = thermal.intakeCfm > 0;
    const hasExhaust = thermal.exhaustCfm > 0;
    const flowSpeed = Math.max(0.45, (thermal.airflowScore / 100) * 2.4);

    let rafId = 0;

    const drawFrame = () => {
      ctx.clearRect(0, 0, w, h);

      // Heat accumulation radial glow centered over exact CPU & GPU positions
      const cpuHeatIntensity = Math.min(0.68, Math.max(0.14, (thermal.cpuTempC - 32) / 68));
      const cpuGrad = ctx.createRadialGradient(cpuCx, cpuCy, 8, cpuCx, cpuCy, 78);
      cpuGrad.addColorStop(0, `rgba(239, 68, 68, ${cpuHeatIntensity})`);
      cpuGrad.addColorStop(0.55, `rgba(249, 115, 22, ${cpuHeatIntensity * 0.5})`);
      cpuGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = cpuGrad;
      ctx.fillRect(minX, minY, maxX - minX, maxY - minY);

      if (gpu) {
        const gpuHeatIntensity = Math.min(0.58, Math.max(0.12, (thermal.gpuTempC - 32) / 58));
        const gpuGrad = ctx.createRadialGradient(gpuCx, gpuCy, 10, gpuCx, gpuCy, 95);
        gpuGrad.addColorStop(0, `rgba(245, 158, 11, ${gpuHeatIntensity})`);
        gpuGrad.addColorStop(0.6, `rgba(239, 68, 68, ${gpuHeatIntensity * 0.35})`);
        gpuGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = gpuGrad;
        ctx.fillRect(minX, minY, maxX - minX, maxY - minY);
      }

      // Draw directional airflow streamlines strictly inside chassis chamber
      for (const p of particles) {
        if (!lowFxMode) {
          if (hasIntake) {
            p.vx = -(1.15 + flowSpeed * 0.95);
            p.vy = p.x < 330 ? -0.52 * (hasExhaust ? 1.2 : 0.35) : Math.sin(p.life * 8) * 0.22;
          } else if (hasExhaust) {
            p.vx = -0.85;
            p.vy = -0.45 + Math.sin(p.life * 10) * 0.5;
          } else {
            p.vx = Math.cos(p.life * 6) * 0.45;
            p.vy = -0.3 + Math.sin(p.life * 6) * 0.45;
          }

          p.x += p.vx;
          p.y += p.vy;
          p.life += 0.015;

          const distCpu = Math.hypot(p.x - cpuCx, p.y - cpuCy);
          const distGpu = Math.hypot(p.x - gpuCx, p.y - gpuCy);
          if (distCpu < 72 || distGpu < 82) {
            p.heat = Math.min(1, p.heat + 0.05);
          }
          if (!hasIntake || !hasExhaust) {
            p.heat = Math.min(1, p.heat + 0.012);
          }

          if (p.x < minX + 4 || p.y < minY + 4 || p.y > maxY - 4 || p.x > maxX + 4) {
            p.x = maxX - 6 - Math.random() * 14;
            p.y = minY + 20 + Math.random() * (maxY - minY - 36);
            p.heat = hasIntake ? 0.05 : 0.45;
          }
        }

        const r = Math.round(56 + (239 - 56) * p.heat);
        const g = Math.round(189 - (189 - 68) * p.heat);
        const b = Math.round(248 - (248 - 68) * p.heat);

        ctx.beginPath();
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.88)`;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 6, p.y - p.vy * 6);
        ctx.stroke();

        ctx.beginPath();
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.95)`;
        ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!lowFxMode) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [thermal, lowFxMode, gpu]);

  const tempColor = (temp: number, limit: number) =>
    temp >= limit - 4 ? 'text-red-400' : temp >= limit - 16 ? 'text-amber-300' : 'text-emerald-300';

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
      {/* LEFT: LIVE AIRFLOW & THERMAL VISUALIZER */}
      <div className="xl:col-span-8 flex flex-col gap-3">
        {/* Load & Ambient Controls */}
        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-400 mr-1">Perfil de Carga:</span>
            {LOAD_LABELS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSetLoadProfile(item.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  build.loadProfile === item.id
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-300">
            <Thermometer className="w-4 h-4 text-sky-400" />
            Ambiente:
            <input
              type="range"
              min={18}
              max={35}
              value={build.ambientTempC}
              onChange={(e) => onSetAmbientTemp(Number(e.target.value))}
              className="w-24 accent-sky-400"
            />
            <span className="font-mono font-bold text-sky-300 w-9">{build.ambientTempC}°C</span>
          </label>
        </div>

        {/* Visual Airflow Card (Unobstructed 1200x750 Stage + Legend Footer) */}
        <div className="bg-[#080E1A] border border-slate-800 rounded-2xl overflow-hidden">
          <div className="relative w-full aspect-[16/10] bg-[#141A24] overflow-hidden">
            <img
              src="/assets/hardware/open_case.webp"
              alt="Visualizador de fluxo de ar"
              draggable={false}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-fill opacity-75"
            />
            {build.motherboardId && (
              <img
                src="/assets/hardware/motherboard.webp"
                alt=""
                draggable={false}
                referrerPolicy="no-referrer"
                style={{ left: '23.5%', top: '17.87%', width: '28.5%', height: '44.53%' }}
                className="absolute object-fill opacity-80"
              />
            )}
            {gpu && (
              <img
                src="/assets/hardware/gpu_installed.webp"
                alt=""
                draggable={false}
                referrerPolicy="no-referrer"
                style={{ left: '24%', top: '47.2%', width: '26.83%', height: '7.33%' }}
                className="absolute object-fill opacity-90"
              />
            )}

            {/* Animated Airflow & Heat Zones Canvas */}
            <canvas
              ref={canvasRef}
              width={720}
              height={450}
              className="absolute inset-0 w-full h-full pointer-events-none"
            />

            {/* Floating Component Temp Callouts aligned to 1200x750 */}
            <div className="absolute left-[34%] top-[24%] bg-slate-950/90 border border-slate-700/80 rounded-lg px-2.5 py-1 text-xs font-mono shadow-lg">
              <div className="text-[10px] text-slate-400">CPU (TjMax {thermal.cpuTjMaxC}°C)</div>
              <div className={`font-bold text-sm ${tempColor(thermal.cpuTempC, thermal.cpuTjMaxC)}`}>
                {thermal.cpuTempC} °C
              </div>
            </div>

            <div className="absolute left-[26%] top-[56%] bg-slate-950/90 border border-slate-700/80 rounded-lg px-2.5 py-1 text-xs font-mono shadow-lg">
              <div className="text-[10px] text-slate-400">GPU (Limite {thermal.gpuTjMaxC}°C)</div>
              <div className={`font-bold text-sm ${tempColor(thermal.gpuTempC, thermal.gpuTjMaxC)}`}>
                {gpu ? `${thermal.gpuTempC} °C` : 'iGPU'}
              </div>
            </div>

            <div className="hidden sm:block absolute left-[24%] top-[13%] bg-slate-950/85 border border-slate-800 rounded-lg px-2 py-1 text-[11px] font-mono">
              VRM: <strong className={tempColor(thermal.vrmTempC, 105)}>{thermal.vrmTempC}°C</strong>
            </div>

            <div className="hidden sm:block absolute left-[52%] top-[22%] bg-slate-950/85 border border-slate-800 rounded-lg px-2 py-1 text-[11px] font-mono">
              RAM: <strong className="text-sky-300">{thermal.ramTempC}°C</strong> · SSD: <strong className="text-sky-300">{thermal.storageTempC}°C</strong>
            </div>
          </div>

          {/* Airflow Legend Footer */}
          <div className="px-3.5 py-2.5 border-t border-slate-800 bg-[#0C1425] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 text-sky-300">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                Entrada de ar frio ({thermal.intakeCfm} CFM)
              </span>
              <span className="inline-flex items-center gap-1.5 text-orange-300">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                Exaustão de ar quente ({thermal.exhaustCfm} CFM)
              </span>
            </div>
            <span className="font-mono text-slate-300">
              Pressão:{' '}
              <strong className="text-sky-300">
                {thermal.pressureType === 'positive'
                  ? 'Positiva (ideal anti-poeira)'
                  : thermal.pressureType === 'neutral'
                    ? 'Neutra (equilibrada)'
                    : 'Negativa'}
              </strong>
            </span>
          </div>
        </div>

        {/* Thermal Warnings */}
        {thermal.warnings.length > 0 && (
          <div className="bg-amber-950/30 border border-amber-500/35 rounded-xl p-3.5 space-y-1.5">
            {thermal.warnings.map((w) => (
              <div key={w} className="flex items-start gap-2 text-xs text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* RIGHT: THERMAL METRICS & FAN MANAGEMENT */}
      <div className="xl:col-span-4 flex flex-col gap-3">
        {/* Core Thermal KPI Grid */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-3.5">
            <div className="text-xs text-slate-400 flex items-center gap-1.5">
              <Wind className="w-3.5 h-3.5 text-sky-400" />
              Eficiência de Fluxo
            </div>
            <div className="text-2xl font-bold font-mono text-sky-300 mt-1">{thermal.airflowScore}/100</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Interno: {thermal.caseInternalC}°C</div>
          </div>

          <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-3.5">
            <div className="text-xs text-slate-400 flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 text-sky-400" />
              Ruído & Rotação
            </div>
            <div className="text-2xl font-bold font-mono text-slate-100 mt-1">{thermal.estimatedNoiseDba} dBA</div>
            <div className="text-[11px] text-slate-400 mt-0.5">{thermal.avgFanRpm} RPM médio</div>
          </div>

          <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-3.5">
            <div className="text-xs text-slate-400 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              Throttling CPU
            </div>
            <div
              className={`text-2xl font-bold font-mono mt-1 ${
                thermal.cpuThrottlePct > 0 ? 'text-red-400' : 'text-emerald-300'
              }`}
            >
              {thermal.thermalShutdown ? 'DESLIGOU' : `-${thermal.cpuThrottlePct}%`}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">{cpu?.name.split(' ').slice(-2).join(' ') ?? 'Sem CPU'}</div>
          </div>

          <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-3.5">
            <div className="text-xs text-slate-400 flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5 text-emerald-400" />
              Cooler Instalado
            </div>
            <div className="text-sm font-bold text-slate-100 mt-1 truncate">{cooler?.name ?? 'Ausente'}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {cooler ? `Até ${cooler.maxTdpWatts}W · ${cooler.noiseMaxDba} dBA máx.` : 'Obrigatório'}
            </div>
          </div>
        </div>

        {/* Fan Curve Preset Control */}
        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-3.5">
          <h3 className="text-xs font-bold text-slate-100 uppercase tracking-wider mb-2">
            Curva de Ventoinhas (BIOS PWM)
          </h3>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'silent', label: 'Silenciosa', desc: 'Menos ruído, mais calor' },
                { id: 'balanced', label: 'Equilibrada', desc: 'Uso diário ideal' },
                { id: 'performance', label: 'Desempenho', desc: 'Mais CFM em jogos' },
                { id: 'full', label: 'Máxima (100%)', desc: 'Menor temp., mais dBA' },
              ] as const
            ).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onSetFanCurve(c.id)}
                className={`text-left px-2.5 py-2 rounded-lg border text-xs transition cursor-pointer ${
                  build.bios.fanCurve === c.id
                    ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                    : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="font-semibold">{c.label}</div>
                <div className="text-[10px] text-slate-400">{c.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Fan Orientation & Installation Manager */}
        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-3.5">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
              <Fan className="w-3.5 h-3.5 text-sky-400" />
              Configuração das Ventoinhas ({build.fans.length}/{pcCase?.maxFans ?? 6})
            </h3>
          </div>

          <div className="flex flex-wrap gap-1.5 mb-3">
            {FAN_CATALOG.map((fan) => (
              <button
                key={fan.id}
                type="button"
                onClick={() => onAddFan(fan.id)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 hover:bg-sky-500/20 text-sky-300 border border-slate-700 text-[11px] font-medium cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                {fan.brand} ({fan.airflowCfm} CFM)
              </button>
            ))}
          </div>

          <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
            {build.fans.map((f) => {
              const part = getFan(f.partId);
              return (
                <div
                  key={f.uid}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-900/75 border border-slate-800 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-200 truncate">{part?.name ?? 'Ventoinha'}</div>
                    <div className="text-[10px] text-slate-400">
                      Posição:{' '}
                      {{
                        front_top: 'Frontal Superior',
                        front_mid: 'Frontal Média',
                        front_bot: 'Frontal Inferior',
                        rear: 'Traseira',
                        top_rear: 'Topo Traseiro',
                        top_front: 'Topo Frontal',
                      }[f.position]}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleFanDirection(f.uid)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono border cursor-pointer ${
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
                      title="Remover"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
