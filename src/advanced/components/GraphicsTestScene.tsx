import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Info, MonitorPlay, Pause, Play, Sparkles } from 'lucide-react';
import {
  GRAPHICS_SCENES,
  evaluateGraphicsTest,
} from '../engines/performanceEngine';
import { evaluatePower } from '../engines/powerEngine';
import { evaluateThermals } from '../engines/thermalEngine';
import type {
  AdvancedBuildState,
  GraphicsQuality,
  GraphicsSceneId,
  GraphicsTestConfig,
} from '../types';

interface GraphicsTestSceneProps {
  build: AdvancedBuildState;
  lowFxMode: boolean;
}

const SCENE_IDS: GraphicsSceneId[] = ['forest', 'cybercity', 'architecture', 'space', 'particles'];
const RESOLUTIONS: GraphicsTestConfig['resolution'][] = ['720p', '1080p', '1440p', '4k'];
const QUALITIES: { id: GraphicsQuality; label: string }[] = [
  { id: 'low', label: 'Baixo' },
  { id: 'medium', label: 'Médio' },
  { id: 'high', label: 'Alto' },
  { id: 'ultra', label: 'Ultra' },
];
const FPS_CAPS: GraphicsTestConfig['fpsCap'][] = [0, 60, 120, 144, 240];

export const GraphicsTestScene: React.FC<GraphicsTestSceneProps> = ({ build, lowFxMode }) => {
  const [config, setConfig] = useState<GraphicsTestConfig>({
    sceneId: 'cybercity',
    resolution: build.display.resolutionWidth >= 3840 ? '4k' : build.display.resolutionWidth >= 2560 ? '1440p' : '1080p',
    quality: 'high',
    rayTracing: false,
    upscaling: false,
    frameGen: false,
    vsync: build.display.vsyncEnabled,
    fpsCap: 0,
  });
  const [paused, setPaused] = useState(false);
  const [liveFpsJitter, setLiveFpsJitter] = useState(0);
  const [frameHistory, setFrameHistory] = useState<number[]>(() => Array(32).fill(16.6));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const metrics = useMemo(() => evaluateGraphicsTest(build, config), [build, config]);
  const thermal = useMemo(() => evaluateThermals({ ...build, loadProfile: 'gaming' }), [build]);
  const power = useMemo(() => evaluatePower({ ...build, loadProfile: 'gaming' }), [build]);

  // Subtle realistic frame-to-frame oscillation around calibrated average FPS
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      const spread = metrics.vramSpillPenalty ? 7 : 3;
      const delta = Math.round((Math.random() - 0.48) * spread);
      setLiveFpsJitter(delta);
      const curFps = Math.max(4, metrics.avgFps + delta);
      const ft = Math.round((1000 / curFps) * 10) / 10;
      setFrameHistory((prev) => [...prev.slice(1), ft]);
    }, 350);
    return () => window.clearInterval(id);
  }, [paused, metrics.avgFps, metrics.vramSpillPenalty]);

  // Procedural 5-Scene Canvas Renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let t = 0;
    let lastDraw = 0;

    const qualityDensity =
      config.quality === 'low' ? 0.45 : config.quality === 'medium' ? 0.72 : config.quality === 'high' ? 1.0 : 1.3;
    const effectiveSimFps = Math.min(60, Math.max(6, metrics.avgFps));
    const minFrameMs = 1000 / effectiveSimFps;

    const drawScene = (now: number) => {
      if (!paused && !lowFxMode) {
        rafId = requestAnimationFrame(drawScene);
      }
      if (!lowFxMode && now - lastDraw < minFrameMs) return;
      lastDraw = now;
      t += 0.025 * (metrics.avgFps > 45 ? 1 : 0.75);

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (config.sceneId === 'forest') {
        // Dense sunlit forest with layered parallax trees & sunbeams
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#0C2D3E');
        sky.addColorStop(0.55, '#1D5B57');
        sky.addColorStop(1, '#0F2A1D');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        // Sun glow & volumetric shafts
        const sunX = w * 0.72 + Math.sin(t * 0.4) * 20;
        const sunGrad = ctx.createRadialGradient(sunX, 72, 10, sunX, 72, 170);
        sunGrad.addColorStop(0, 'rgba(253, 224, 71, 0.85)');
        sunGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = sunGrad;
        ctx.fillRect(0, 0, w, h);

        const layers = config.quality === 'low' ? 2 : 4;
        for (let l = 0; l < layers; l++) {
          const baseY = h * (0.58 + l * 0.11);
          const count = Math.round((9 + l * 4) * qualityDensity);
          ctx.fillStyle = `hsl(${152 - l * 6}, ${34 + l * 6}%, ${16 - l * 2.5}%)`;
          for (let i = 0; i < count; i++) {
            const x = (((i * (w / count) - t * (16 + l * 14)) % (w + 80)) + (w + 80)) % (w + 80) - 40;
            const treeH = 55 + l * 28 + Math.sin(i * 2.1) * 14;
            ctx.beginPath();
            ctx.moveTo(x, baseY - treeH);
            ctx.lineTo(x - (22 + l * 6), baseY + 12);
            ctx.lineTo(x + (22 + l * 6), baseY + 12);
            ctx.closePath();
            ctx.fill();
          }
        }
        if (config.rayTracing && metrics.rtAvailable) {
          ctx.fillStyle = 'rgba(186, 230, 253, 0.12)';
          ctx.fillRect(0, h * 0.8, w, h * 0.2);
        }
      } else if (config.sceneId === 'cybercity') {
        // Futuristic neon metropolis with wet street reflections
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#070B19');
        bg.addColorStop(0.65, '#131636');
        bg.addColorStop(1, '#080C18');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        const horizon = h * 0.66;
        const bCount = Math.round(18 * qualityDensity);
        for (let i = 0; i < bCount; i++) {
          const bw = 34 + (i % 4) * 14;
          const bh = 85 + ((i * 47) % 130);
          const bx = (((i * 48 - t * 28) % (w + 80)) + (w + 80)) % (w + 80) - 40;
          ctx.fillStyle = i % 2 === 0 ? '#0F172A' : '#1E1B4B';
          ctx.fillRect(bx, horizon - bh, bw, bh);
          const neonColor = i % 3 === 0 ? '#38BDF8' : i % 3 === 1 ? '#F43F5E' : '#A855F7';
          ctx.fillStyle = neonColor;
          ctx.fillRect(bx + 4, horizon - bh + 8, bw - 8, 3);
          for (let wy = horizon - bh + 20; wy < horizon - 12; wy += 16) {
            ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
            ctx.fillRect(bx + 6, wy, bw - 12, 4);
          }
          // Ray traced wet road reflection
          if (config.rayTracing && metrics.rtAvailable) {
            ctx.fillStyle = neonColor;
            ctx.globalAlpha = 0.22;
            ctx.fillRect(bx + 6, horizon + 6, bw - 12, Math.min(85, bh * 0.45));
            ctx.globalAlpha = 1;
          }
        }
        // Perspective road grid
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.lineWidth = 1;
        for (let g = -6; g <= 6; g++) {
          ctx.beginPath();
          ctx.moveTo(w / 2 + g * 24, horizon);
          ctx.lineTo(w / 2 + g * 120, h);
          ctx.stroke();
        }
      } else if (config.sceneId === 'architecture') {
        // Architectural glass gallery with dynamic sunlight & reflections
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 0, w, h);
        // Perspective ceiling & floor
        const floorGrad = ctx.createLinearGradient(0, h * 0.62, 0, h);
        floorGrad.addColorStop(0, '#1E293B');
        floorGrad.addColorStop(1, '#334155');
        ctx.fillStyle = floorGrad;
        ctx.fillRect(0, h * 0.62, w, h * 0.38);

        const shift = Math.sin(t * 0.7) * 45;
        for (let p = 0; p < 5; p++) {
          const px = 85 + p * 128 + shift * 0.35;
          ctx.fillStyle = '#CBD5E1';
          ctx.fillRect(px, 46, 22, h * 0.6);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
          ctx.fillRect(px + 22, 46, 84, h * 0.56);
          if (config.rayTracing && metrics.rtAvailable) {
            ctx.fillStyle = 'rgba(226, 232, 240, 0.18)';
            ctx.fillRect(px, h * 0.63, 22, 85);
          }
        }
        // Rotating sculpture centerpiece
        const cx = w * 0.5 + shift * 0.4;
        const cy = h * 0.52;
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 48 * Math.abs(Math.cos(t)), 48, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (config.sceneId === 'space') {
        // Orbital Space Station over curved planet horizon
        ctx.fillStyle = '#030712';
        ctx.fillRect(0, 0, w, h);
        const stars = Math.round(90 * qualityDensity);
        ctx.fillStyle = '#E2E8F0';
        for (let i = 0; i < stars; i++) {
          const sx = (i * 97 + t * 8) % w;
          const sy = (i * 53) % (h * 0.72);
          ctx.fillRect(sx, sy, (i % 3 === 0 ? 2 : 1), (i % 3 === 0 ? 2 : 1));
        }
        // Planet curvature glow
        const planetGrad = ctx.createRadialGradient(w * 0.5, h * 1.48, h * 0.72, w * 0.5, h * 1.48, h * 0.96);
        planetGrad.addColorStop(0, '#0C4A6E');
        planetGrad.addColorStop(0.86, '#38BDF8');
        planetGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = planetGrad;
        ctx.fillRect(0, 0, w, h);

        // Orbiting station silhouette
        const sx = w * 0.5 + Math.cos(t * 0.7) * 95;
        const sy = h * 0.36 + Math.sin(t * 0.9) * 18;
        ctx.fillStyle = '#94A3B8';
        ctx.fillRect(sx - 68, sy - 6, 136, 12);
        ctx.fillStyle = '#0284C7';
        ctx.fillRect(sx - 56, sy - 34, 24, 68);
        ctx.fillRect(sx + 32, sy - 34, 24, 68);
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.arc(sx, sy, 13, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Particle Physics & Geometry Lab
        ctx.fillStyle = '#070B14';
        ctx.fillRect(0, 0, w, h);
        const count = Math.round(130 * qualityDensity);
        for (let i = 0; i < count; i++) {
          const angle = t * (0.8 + (i % 7) * 0.14) + i * 0.42;
          const radius = 30 + ((i * 7.5) % 165) + Math.sin(t * 2 + i) * 14;
          const px = w * 0.5 + Math.cos(angle) * radius * 1.45;
          const py = h * 0.5 + Math.sin(angle) * radius * 0.72;
          const hue = (195 + (i * 4) + t * 25) % 360;
          ctx.fillStyle = `hsla(${hue}, 85%, 62%, 0.88)`;
          ctx.beginPath();
          ctx.arc(px, py, config.quality === 'ultra' ? 3.5 : 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Visual Screen Tearing indicator line when tearingRisk is true
      if (metrics.tearingRisk && !paused) {
        const tearY = ((t * 140) % (h - 60)) + 30;
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, tearY);
        ctx.lineTo(w, tearY);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    };

    drawScene(performance.now());
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [config, paused, lowFxMode, metrics.avgFps, metrics.rtAvailable, metrics.tearingRisk]);

  const currentFps = Math.max(4, metrics.avgFps + liveFpsJitter);

  return (
    <div className="flex flex-col gap-3.5">
      {/* Honest Calibration Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/90 border border-sky-500/25 rounded-xl px-3.5 py-2 text-xs text-slate-300">
        <div className="flex items-center gap-2">
          <Info className="w-4 h-4 text-sky-400 shrink-0" />
          <span>
            Simulação calibrada com base nas especificações técnicas reais do PC montado (não mede o desempenho do dispositivo físico do usuário).
          </span>
        </div>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold cursor-pointer"
        >
          {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          {paused ? 'Retomar' : 'Pausar'}
        </button>
      </div>

      {/* Scene Picker */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {SCENE_IDS.map((id) => {
          const s = GRAPHICS_SCENES[id];
          return (
            <button
              key={id}
              type="button"
              onClick={() => setConfig((c) => ({ ...c, sceneId: id }))}
              className={`text-left px-3 py-2 rounded-xl border transition cursor-pointer ${
                config.sceneId === id
                  ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                  : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div className="text-xs font-bold truncate">{s.name}</div>
              <div className="text-[10px] text-slate-400 truncate mt-0.5">{s.subtitle}</div>
            </button>
          );
        })}
      </div>

      {/* Main Viewport + Live Telemetry HUD */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <div className="lg:col-span-8 relative rounded-2xl overflow-hidden border border-slate-800 bg-slate-950">
          <canvas
            ref={canvasRef}
            width={680}
            height={360}
            className="w-full aspect-[17/9] block"
          />

          {/* Compact Telemetry Overlay Top-Left */}
          <div className="absolute top-3 left-3 bg-slate-950/88 backdrop-blur-sm border border-slate-700/80 rounded-xl px-3 py-2 font-mono text-xs space-y-0.5">
            <div className="flex items-baseline gap-2.5">
              <span className="text-xl font-extrabold text-emerald-300">{currentFps} FPS</span>
              <span className="text-[11px] text-slate-300">Média {metrics.avgFps} · 1% Low {metrics.onePercentLowFps}</span>
            </div>
            <div className="text-[11px] text-slate-400">
              Frametime: <strong className="text-sky-300">{metrics.frameTimeMs} ms</strong> · Monitor/Cabo: <strong className="text-slate-200">{metrics.displayedHzCap} Hz</strong>
            </div>
            <div className="text-[11px] text-slate-400">
              GPU {metrics.gpuUtilPct}% ({thermal.gpuTempC}°C) · CPU {metrics.cpuUtilPct}% ({thermal.cpuTempC}°C) · {power.gamingWatts}W
            </div>
          </div>

          {/* Tearing / VRAM Alert Top-Right */}
          <div className="absolute top-3 right-3 flex flex-col items-end gap-1.5">
            {metrics.tearingRisk && (
              <div className="bg-amber-950/90 border border-amber-500/50 text-amber-200 rounded-lg px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                Risco de Screen Tearing (V-Sync OFF)
              </div>
            )}
            {metrics.vramSpillPenalty && (
              <div className="bg-red-950/90 border border-red-500/50 text-red-200 rounded-lg px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                VRAM saturada ({metrics.vramUsedGb}/{metrics.vramTotalGb} GB)
              </div>
            )}
          </div>

          {/* Frametime Sparkline Bottom Bar */}
          <div className="bg-slate-950/95 border-t border-slate-800 px-3.5 py-2 flex items-center justify-between gap-3">
            <div className="text-[11px] text-slate-300">
              Limitador nesta cena: <strong className="text-sky-300">{metrics.limitingFactor}</strong>
            </div>
            <div className="flex items-end gap-0.5 h-6" aria-label="Gráfico de frametime">
              {frameHistory.map((ft, idx) => (
                <div
                  key={idx}
                  className={`w-1.5 rounded-t ${ft > 33 ? 'bg-red-400' : ft > 17 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                  style={{ height: `${Math.min(100, Math.max(15, (ft / 45) * 100))}%` }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Right Controls Column */}
        <div className="lg:col-span-4 bg-[#0C1526] border border-slate-800 rounded-2xl p-3.5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-100 uppercase tracking-wider">
            <MonitorPlay className="w-4 h-4 text-sky-400" />
            Ajustes Gráficos da Cena
          </div>

          {/* Resolution */}
          <div>
            <div className="text-[11px] text-slate-400 mb-1">Resolução de Renderização</div>
            <div className="grid grid-cols-4 gap-1.5">
              {RESOLUTIONS.map((res) => (
                <button
                  key={res}
                  type="button"
                  onClick={() => setConfig((c) => ({ ...c, resolution: res }))}
                  className={`py-1.5 rounded-lg text-xs font-mono font-semibold border cursor-pointer ${
                    config.resolution === res
                      ? 'bg-sky-500 text-slate-950 border-sky-400'
                      : 'bg-slate-900 text-slate-300 border-slate-800'
                  }`}
                >
                  {res.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {/* Quality Preset */}
          <div>
            <div className="text-[11px] text-slate-400 mb-1">Qualidade Gráfica</div>
            <div className="grid grid-cols-4 gap-1.5">
              {QUALITIES.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setConfig((c) => ({ ...c, quality: q.id }))}
                  className={`py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    config.quality === q.id
                      ? 'bg-sky-500 text-slate-950 border-sky-400'
                      : 'bg-slate-900 text-slate-300 border-slate-800'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          {/* Feature Toggles */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!metrics.rtAvailable}
              onClick={() => setConfig((c) => ({ ...c, rayTracing: !c.rayTracing }))}
              className={`px-2.5 py-2 rounded-lg border text-xs font-semibold transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                config.rayTracing && metrics.rtAvailable
                  ? 'bg-purple-500/20 border-purple-400 text-purple-200'
                  : 'bg-slate-900 border-slate-800 text-slate-300'
              }`}
            >
              Ray Tracing: {config.rayTracing && metrics.rtAvailable ? 'ON' : 'OFF'}
            </button>

            <button
              type="button"
              onClick={() => setConfig((c) => ({ ...c, upscaling: !c.upscaling }))}
              className={`px-2.5 py-2 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                config.upscaling
                  ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                  : 'bg-slate-900 border-slate-800 text-slate-300'
              }`}
            >
              <Sparkles className="w-3 h-3 inline mr-1" />
              {metrics.upscalingLabel}: {config.upscaling ? 'ON' : 'OFF'}
            </button>

            <button
              type="button"
              disabled={!metrics.frameGenAvailable}
              onClick={() => setConfig((c) => ({ ...c, frameGen: !c.frameGen }))}
              className={`px-2.5 py-2 rounded-lg border text-xs font-semibold transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                config.frameGen && metrics.frameGenAvailable
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                  : 'bg-slate-900 border-slate-800 text-slate-300'
              }`}
            >
              Frame Gen: {config.frameGen && metrics.frameGenAvailable ? 'ON' : 'OFF'}
            </button>

            <button
              type="button"
              onClick={() => setConfig((c) => ({ ...c, vsync: !c.vsync }))}
              className={`px-2.5 py-2 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                config.vsync
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                  : 'bg-slate-900 border-slate-800 text-slate-300'
              }`}
            >
              V-Sync: {config.vsync ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* FPS Cap */}
          <div>
            <div className="text-[11px] text-slate-400 mb-1">Limitador de FPS</div>
            <div className="grid grid-cols-5 gap-1">
              {FPS_CAPS.map((cap) => (
                <button
                  key={cap}
                  type="button"
                  onClick={() => setConfig((c) => ({ ...c, fpsCap: cap }))}
                  className={`py-1 rounded text-[11px] font-mono border cursor-pointer ${
                    config.fpsCap === cap
                      ? 'bg-sky-500 text-slate-950 border-sky-400 font-bold'
                      : 'bg-slate-900 text-slate-300 border-slate-800'
                  }`}
                >
                  {cap === 0 ? 'Livre' : cap}
                </button>
              ))}
            </div>
          </div>

          {/* Resource Utilization Bars */}
          <div className="space-y-1.5 pt-2 border-t border-slate-800 text-xs">
            <div className="flex justify-between font-mono">
              <span className="text-slate-400">VRAM Estimada</span>
              <span className={metrics.vramSpillPenalty ? 'text-red-400 font-bold' : 'text-slate-200'}>
                {metrics.vramUsedGb} / {metrics.vramTotalGb} GB
              </span>
            </div>
            <div className="h-2 rounded bg-slate-950 overflow-hidden">
              <div
                className={`h-full rounded ${metrics.vramSpillPenalty ? 'bg-red-500' : 'bg-sky-400'}`}
                style={{ width: `${Math.min(100, (metrics.vramUsedGb / Math.max(1, metrics.vramTotalGb)) * 100)}%` }}
              />
            </div>

            <div className="flex justify-between font-mono pt-1">
              <span className="text-slate-400">RAM do Sistema</span>
              <span className="text-slate-200">
                {metrics.ramUsedGb} / {metrics.ramTotalGb} GB
              </span>
            </div>
            <div className="h-2 rounded bg-slate-950 overflow-hidden">
              <div
                className="h-full bg-emerald-400 rounded"
                style={{ width: `${Math.min(100, (metrics.ramUsedGb / Math.max(1, metrics.ramTotalGb)) * 100)}%` }}
              />
            </div>
          </div>

          {metrics.notes.length > 0 && (
            <div className="space-y-1 pt-1 text-[11px] text-amber-200/90">
              {metrics.notes.map((n) => (
                <div key={n} className="leading-snug">• {n}</div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
