import { useEffect } from 'react';
import { ArrowRight, Cpu, Layers, Volume2, VolumeX } from 'lucide-react';
import {
  INTERNAL_CONNECTORS,
  INTERNAL_OCCLUSION_MASKS,
  INTERNAL_PARTS,
  STAGE_H,
  STAGE_W,
  toPctStyle,
} from '../game/workbenchLayout';
import { BrandLogo } from './BrandLogo';

interface TitleScreenProps {
  onStartBasic: () => void;
  onStartAdvanced: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

export function TitleScreen({
  onStartBasic,
  onStartAdvanced,
  muted,
  onToggleMute,
}: TitleScreenProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '1') {
        onStartBasic();
      } else if (e.key === '2') {
        onStartAdvanced();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onStartBasic, onStartAdvanced]);

  const c = INTERNAL_CONNECTORS;

  return (
    <main className="relative min-h-screen w-full overflow-x-hidden bg-[#F1F5F9] text-[#0B1220] flex flex-col justify-between">
      {/* Subtle architectural lab grid backdrop */}
      <div
        className="pointer-events-none absolute inset-0 opacity-65"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(148, 163, 184, 0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.16) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      {/* Minimal top bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 pt-4 sm:px-8 sm:pt-6">
        <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
          <span className="font-semibold text-[#0B1220]">HardLab</span>
          <span aria-hidden="true">·</span>
          <span>Laboratório Virtual de Hardware</span>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Ativar som' : 'Silenciar som'}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#38BDF8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {muted ? (
            <VolumeX className="h-4 w-4 text-slate-500" />
          ) : (
            <Volume2 className="h-4 w-4 text-[#0284C7]" />
          )}
          <span>{muted ? 'Som desligado' : 'Som ligado'}</span>
        </button>
      </header>

      {/* Main hero + two-mode selection */}
      <section className="relative z-10 mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-6 sm:px-8">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left Identity & Value Proposition */}
          <div className="lg:col-span-6 flex flex-col items-start gap-4 sm:gap-5">
            <div className="w-full max-w-sm rounded-2xl bg-[#0B1220] px-7 py-5 shadow-md border border-slate-800">
              <BrandLogo variant="hero" theme="dark" />
            </div>

            <div className="space-y-2 max-w-xl">
              <p className="text-xs sm:text-sm font-semibold text-[#0284C7]">
                Laboratório Virtual de Hardware
              </p>
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0B1220] leading-tight [text-wrap:balance]">
                Aprenda como um computador funciona montando, testando e avaliando cada peça.
              </h1>
            </div>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-lg">
              Escolha entre o Modo Básico guiado para iniciantes ou o novo Modo Avançado com mais de 65 componentes reais, compatibilidade, fluxo de ar, BIOS, sistema operacional virtual e benchmark.
            </p>
          </div>

          {/* Right Hero Centerpiece: Unified 1200x750 Orthographic Installed PC Preview */}
          <div className="lg:col-span-6 flex items-center justify-center">
            <div className="relative w-full max-w-xl rounded-2xl bg-[#0B1220] p-3.5 sm:p-4 shadow-xl border border-slate-800">
              <div className="relative w-full aspect-[16/10] overflow-hidden rounded-xl border border-slate-700/60 bg-[#111927] select-none">
                <img
                  src="/assets/hardware/open_case.webp"
                  alt="Prévia do gabinete aberto montado no laboratório HardLab"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-fill"
                />

                <img
                  src={INTERNAL_PARTS.motherboard.src}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  style={toPctStyle(INTERNAL_PARTS.motherboard.rect, INTERNAL_PARTS.motherboard.zIndex)}
                  className="absolute object-fill drop-shadow-[0_2px_4px_rgba(0,0,0,0.72)]"
                />
                <img
                  src={INTERNAL_PARTS.ram.src}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  style={toPctStyle(INTERNAL_PARTS.ram.rect, INTERNAL_PARTS.ram.zIndex)}
                  className="absolute object-fill drop-shadow-[1px_2px_3px_rgba(0,0,0,0.82)]"
                />
                <div
                  aria-hidden="true"
                  style={toPctStyle(INTERNAL_PARTS.cooler.rect, INTERNAL_PARTS.cooler.zIndex)}
                  className="absolute"
                >
                  <img
                    src={INTERNAL_PARTS.cooler.src}
                    alt=""
                    draggable={false}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-fill drop-shadow-[0_3px_5px_rgba(0,0,0,0.82)]"
                  />
                  <svg
                    viewBox="0 0 100 100"
                    className="pointer-events-none absolute left-[12%] top-[14%] h-[72%] w-[76%]"
                  >
                    <g className="animate-fan-spin-slow" style={{ transformOrigin: '50px 50px' }}>
                      {[0, 60, 120, 180, 240, 300].map((d) => (
                        <path
                          key={d}
                          d="M50 50 C55 34, 67 33, 71 42 C64 50, 57 52, 50 50 Z"
                          fill="#38BDF8"
                          fillOpacity="0.32"
                          transform={`rotate(${d} 50 50)`}
                        />
                      ))}
                      <circle cx="50" cy="50" r="3.5" fill="#38BDF8" />
                    </g>
                  </svg>
                </div>
                <img
                  src={INTERNAL_PARTS.gpu.src}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  style={toPctStyle(INTERNAL_PARTS.gpu.rect, INTERNAL_PARTS.gpu.zIndex)}
                  className="absolute object-fill drop-shadow-[0_4px_6px_rgba(0,0,0,0.88)]"
                />
                <img
                  src={INTERNAL_PARTS.psu.src}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  style={toPctStyle(INTERNAL_PARTS.psu.rect, INTERNAL_PARTS.psu.zIndex)}
                  className="absolute object-fill brightness-95"
                />
                <img
                  src={INTERNAL_OCCLUSION_MASKS.psuShroud.src}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  style={toPctStyle(INTERNAL_OCCLUSION_MASKS.psuShroud.rect, INTERNAL_OCCLUSION_MASKS.psuShroud.zIndex)}
                  className="pointer-events-none absolute object-fill"
                />
                <img
                  src={INTERNAL_PARTS.ssd.src}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  style={toPctStyle(INTERNAL_PARTS.ssd.rect, INTERNAL_PARTS.ssd.zIndex)}
                  className="absolute object-fill drop-shadow-[0_2px_3px_rgba(0,0,0,0.82)]"
                />
                <img
                  src={INTERNAL_PARTS.hdd.src}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  style={toPctStyle(INTERNAL_PARTS.hdd.rect, INTERNAL_PARTS.hdd.zIndex)}
                  className="absolute object-fill drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]"
                />
                <img
                  src={INTERNAL_OCCLUSION_MASKS.hddCage.src}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  style={toPctStyle(INTERNAL_OCCLUSION_MASKS.hddCage.rect, INTERNAL_OCCLUSION_MASKS.hddCage.zIndex)}
                  className="pointer-events-none absolute object-fill"
                />

                <svg
                  viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  style={{ zIndex: 28 }}
                  aria-hidden="true"
                >
                  <path
                    d={`M${c.psuShroudPassThrough.x} ${c.psuShroudPassThrough.y} C648 514, 658 386, ${c.caseMidGrommet.x} ${c.caseMidGrommet.y} C642 292, 634 281, ${c.mbAtx24Header.x} ${c.mbAtx24Header.y}`}
                    fill="none"
                    stroke="#0F172A"
                    strokeWidth="15"
                    strokeLinecap="round"
                  />
                  <path
                    d={`M${c.psuShroudPassThrough.x} ${c.psuShroudPassThrough.y} C648 514, 658 386, ${c.caseMidGrommet.x} ${c.caseMidGrommet.y} C642 292, 634 281, ${c.mbAtx24Header.x} ${c.mbAtx24Header.y}`}
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth="3"
                    strokeDasharray="11 13"
                    strokeLinecap="round"
                  />
                  <path
                    d={`M${c.mbSataPort1.x} ${c.mbSataPort1.y} C654 412, 666 364, ${c.ssdSataPort.x} ${c.ssdSataPort.y}`}
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth="7.5"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Mode Selection Cards — Clean Two-Column Choice */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Modo Básico */}
          <article className="flex flex-col justify-between gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Layers className="h-5 w-5 text-[#0284C7]" />
                  <h2 className="text-xl font-bold text-[#0B1220]">Modo Básico</h2>
                </div>
                <span className="text-xs font-medium text-slate-500">Para iniciantes</span>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">
                Experiência guiada original do HardLab com componentes essenciais, dicas interativas passo a passo, conexões internas e externas e sistema operacional educativo.
              </p>

              <p className="text-xs text-slate-500 leading-relaxed">
                Montagem simplificada · Dicas passo a passo · Peças essenciais · Conexões da bancada · Teste do sistema
              </p>
            </div>

            <button
              type="button"
              data-start="true"
              onClick={onStartBasic}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#0B1220] hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#38BDF8] transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Entrar no Modo Básico</span>
              <ArrowRight className="h-4 w-4 text-[#0284C7]" />
            </button>
          </article>

          {/* Modo Avançado — Primary Featured Mode */}
          <article className="flex flex-col justify-between gap-5 rounded-2xl border border-slate-800 bg-[#0B1220] p-6 text-[#F1F5F9] shadow-lg">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Cpu className="h-5 w-5 text-[#38BDF8]" />
                  <h2 className="text-xl font-bold text-white">Modo Avançado</h2>
                </div>
                <span className="text-xs font-medium text-[#38BDF8]">Simulador completo</span>
              </div>

              <p className="text-sm text-slate-300 leading-relaxed">
                Monte computadores com mais de 65 peças reais de mercado, valide compatibilidades físicas e elétricas, simule fluxo de ar e consumo energético, configure a BIOS e rode benchmarks e testes gráficos.
              </p>

              <p className="text-xs text-slate-400 leading-relaxed">
                Catálogo real · Compatibilidade · Refrigeração e fluxo de ar · Energia · BIOS · OS Virtual · FPS/Hz · Benchmark · Oficina salva
              </p>
            </div>

            <button
              type="button"
              data-start-advanced="true"
              onClick={onStartAdvanced}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#38BDF8] px-5 py-3 text-sm font-bold text-[#0B1220] hover:bg-sky-300 focus-visible:outline-2 focus-visible:outline-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Abrir Modo Avançado</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </article>
        </div>
      </section>

      {/* Quiet footer */}
      <footer className="relative z-10 px-6 pb-4 text-center text-xs text-slate-500">
        HardLab — Laboratório Virtual de Hardware · Tecla 1 para Modo Básico · Tecla 2 para Modo Avançado
      </footer>
    </main>
  );
}
