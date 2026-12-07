import type React from 'react';
import { useState } from 'react';
import { Award, CheckCircle2, Cpu, FileText, Keyboard, Monitor, MousePointer2, X } from 'lucide-react';
import type { AssemblyState } from '../game/types';
import { soundEngine } from '../audio/soundEngine';

interface VirtualDesktopModalProps {
  state: AssemblyState;
  bootProgress: number;
  onClose: () => void;
  onFinishAndShowSummary: () => void;
}

export function VirtualDesktopModal({
  state,
  bootProgress,
  onClose,
  onFinishAndShowSummary,
}: VirtualDesktopModalProps) {
  const [activeApp, setActiveApp] = useState<'notepad' | 'system'>('notepad');
  const [notes, setNotes] = useState('');
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  const [mouseTested, setMouseTested] = useState(false);

  const isBooting = state.powerStatus === 'booting';
  const keyboardTested = notes.trim().length > 0;
  const storageLabel =
    state.installed.ssd && state.installed.hdd
      ? 'SSD + HD instalados'
      : state.installed.ssd
        ? 'SSD instalado'
        : 'HD instalado';

  const handleScreenPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
    setCursorPos({ x, y });
    if (!mouseTested) {
      setMouseTested(true);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Monitor do computador ligado"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 sm:p-6"
    >
      <div className="w-full max-w-4xl rounded-2xl border-4 border-slate-700 bg-slate-900 shadow-2xl overflow-hidden">
        {/* Monitor top bezel strip */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-4 py-2.5 text-xs text-slate-300">
          <div className="flex items-center gap-2 font-medium">
            <Monitor className="h-4 w-4 text-sky-400" />
            <span>Monitor ligado · Etapa 3 — Teste do sistema</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            <span>Voltar à bancada</span>
          </button>
        </div>

        {/* Monitor Screen Area */}
        <div
          data-testid="virtual-monitor-screen"
          onPointerMove={handleScreenPointerMove}
          onPointerLeave={() => setCursorPos(null)}
          className="relative h-[470px] sm:h-[510px] w-full overflow-hidden select-none"
        >
          {isBooting ? (
            /* === BOOT ANIMATION SCREEN === */
            <div className="flex h-full w-full flex-col items-center justify-center bg-slate-950 px-6 text-slate-100">
              <div className="w-full max-w-md space-y-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600/20 border border-blue-500/40">
                    <Cpu className="h-6 w-6 text-sky-400" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">Inicializando computador...</h2>
                    <p className="text-xs text-slate-400">Verificando os componentes instalados</p>
                  </div>
                </div>

                <ul className="space-y-2.5 font-mono text-xs sm:text-sm">
                  <li className="flex items-center justify-between text-emerald-400">
                    <span>Fonte de alimentação e energia</span>
                    <span>OK</span>
                  </li>
                  <li className={`flex items-center justify-between transition-opacity duration-300 ${bootProgress >= 25 ? 'text-emerald-400 opacity-100' : 'text-slate-600 opacity-50'}`}>
                    <span>Processador (CPU) e Cooler</span>
                    <span>{bootProgress >= 25 ? 'OK' : '...'}</span>
                  </li>
                  <li className={`flex items-center justify-between transition-opacity duration-300 ${bootProgress >= 50 ? 'text-emerald-400 opacity-100' : 'text-slate-600 opacity-50'}`}>
                    <span>Memória RAM</span>
                    <span>{bootProgress >= 50 ? 'OK' : '...'}</span>
                  </li>
                  <li className={`flex items-center justify-between transition-opacity duration-300 ${bootProgress >= 75 ? 'text-emerald-400 opacity-100' : 'text-slate-600 opacity-50'}`}>
                    <span>Armazenamento ({storageLabel})</span>
                    <span>{bootProgress >= 75 ? 'OK' : '...'}</span>
                  </li>
                  <li className={`flex items-center justify-between transition-opacity duration-300 ${bootProgress >= 90 ? 'text-emerald-400 opacity-100' : 'text-slate-600 opacity-50'}`}>
                    <span>Placa de vídeo, teclado e mouse</span>
                    <span>{bootProgress >= 90 ? 'OK' : '...'}</span>
                  </li>
                </ul>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs text-slate-400 font-mono tabular-nums">
                    <span>Carregando sistema operacional</span>
                    <span>{bootProgress}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-sky-400 transition-all duration-150"
                      style={{ width: `${bootProgress}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* === INTERACTIVE FICTIONAL DESKTOP === */
            <div
              className="relative flex h-full w-full flex-col justify-between"
              style={{
                background: 'linear-gradient(145deg, #0369A1 0%, #1D4ED8 55%, #0F172A 100%)',
              }}
            >
              {/* Desktop Workspace Area */}
              <div className="relative flex-1 p-4 sm:p-6 flex flex-col sm:flex-row gap-4 sm:gap-6 overflow-hidden">
                {/* Desktop Shortcut Icons */}
                <div className="flex sm:flex-col gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveApp('notepad')}
                    className={[
                      'flex flex-col items-center gap-1.5 rounded-xl p-2.5 w-24 text-center text-xs font-medium text-white transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-white',
                      activeApp === 'notepad' ? 'bg-white/20 ring-1 ring-white/40' : 'hover:bg-white/10',
                    ].join(' ')}
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-blue-700 shadow-sm">
                      <FileText className="h-5 w-5" />
                    </div>
                    <span className="leading-tight">Bloco de Notas</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveApp('system')}
                    className={[
                      'flex flex-col items-center gap-1.5 rounded-xl p-2.5 w-24 text-center text-xs font-medium text-white transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-white',
                      activeApp === 'system' ? 'bg-white/20 ring-1 ring-white/40' : 'hover:bg-white/10',
                    ].join(' ')}
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-sky-400 shadow-sm border border-slate-700">
                      <Cpu className="h-5 w-5" />
                    </div>
                    <span className="leading-tight">Meu PC</span>
                  </button>
                </div>

                {/* Active Desktop Window */}
                <div className="flex-1 flex flex-col rounded-xl bg-white text-slate-900 shadow-xl border border-slate-200 overflow-hidden max-w-2xl">
                  {/* Window Title Bar */}
                  <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100 px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-red-400" aria-hidden="true" />
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-400" aria-hidden="true" />
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" aria-hidden="true" />
                      <span className="ml-2 text-xs font-bold text-slate-700">
                        {activeApp === 'notepad'
                          ? 'Bloco de Notas — Teste do Teclado e Mouse'
                          : 'Meu Computador — Hardware Reconhecido'}
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-emerald-700">
                      Sistema ativo
                    </span>
                  </div>

                  {activeApp === 'notepad' ? (
                    <div className="flex flex-1 flex-col p-4 gap-3">
                      <p className="text-xs sm:text-sm text-slate-600">
                        Movimente o cursor pela tela e digite algo abaixo para confirmar que o mouse e o teclado estão funcionando:
                      </p>

                      <label htmlFor="virtual-pc-notepad" className="sr-only">
                        Campo de texto para testar o teclado
                      </label>
                      <textarea
                        id="virtual-pc-notepad"
                        value={notes}
                        onChange={(e) => {
                          setNotes(e.target.value);
                          soundEngine.playKeyClick();
                        }}
                        placeholder="Clique aqui e digite uma mensagem usando seu teclado! Ex: Meu computador funcionou!"
                        className="flex-1 min-h-[140px] w-full resize-none rounded-lg border border-slate-300 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none select-text"
                      />

                      {/* Live peripheral verification indicators */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
                        <div className="flex flex-wrap items-center gap-4">
                          <span className={`inline-flex items-center gap-1.5 font-medium ${mouseTested ? 'text-emerald-700' : 'text-slate-500'}`}>
                            {mouseTested ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            ) : (
                              <MousePointer2 className="h-4 w-4 text-slate-400" />
                            )}
                            <span>{mouseTested ? 'Mouse funcionando' : 'Movimente o mouse'}</span>
                          </span>

                          <span className={`inline-flex items-center gap-1.5 font-medium ${keyboardTested ? 'text-emerald-700' : 'text-slate-500'}`}>
                            {keyboardTested ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            ) : (
                              <Keyboard className="h-4 w-4 text-slate-400" />
                            )}
                            <span>
                              {keyboardTested
                                ? `Teclado funcionando (${notes.length} caracteres)`
                                : 'Digite no campo acima'}
                            </span>
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={onFinishAndShowSummary}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Award className="h-4 w-4" />
                          <span>Concluir e ver resumo</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex-1 overflow-y-auto p-4 space-y-3">
                      <p className="text-xs sm:text-sm text-slate-600">
                        Todos os componentes essenciais da sua montagem foram detectados corretamente:
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        {[
                          { label: 'Placa-mãe', value: 'Conectada e ativa' },
                          { label: 'Processador (CPU)', value: 'Refrigerado pelo Cooler' },
                          { label: 'Memória RAM', value: 'Ativa e disponível' },
                          { label: 'Armazenamento', value: storageLabel },
                          { label: 'Placa de vídeo', value: 'Enviando sinal ao monitor' },
                          { label: 'Fonte de alimentação', value: 'Energia estável' },
                        ].map((item) => (
                          <div key={item.label} className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                            <div className="font-bold text-slate-900">{item.label}</div>
                            <div className="text-slate-600 mt-0.5">{item.value}</div>
                          </div>
                        ))}
                      </div>
                      <div className="pt-2 flex justify-end">
                        <button
                          type="button"
                          onClick={onFinishAndShowSummary}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
                        >
                          <Award className="h-4 w-4" />
                          <span>Concluir e ver resumo</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Desktop Bottom Taskbar */}
              <div className="flex items-center justify-between bg-slate-950/90 px-4 py-2 text-xs text-slate-200 border-t border-white/10">
                <div className="flex items-center gap-3">
                  <span className="font-bold text-sky-400">Sistema Educacional</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="text-slate-300">
                    {activeApp === 'notepad' ? 'Bloco de Notas' : 'Meu Computador'}
                  </span>
                </div>
                <div className="flex items-center gap-3 font-mono text-[11px] text-slate-400 tabular-nums">
                  {cursorPos && (
                    <span>
                      Cursor: {Math.round(cursorPos.x)}, {Math.round(cursorPos.y)}
                    </span>
                  )}
                  <span className="text-emerald-400 font-semibold">PC Ligado</span>
                </div>
              </div>

              {/* Visual Virtual Cursor Pointer inside monitor */}
              {cursorPos && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 top-0 z-50 drop-shadow"
                  style={{
                    transform: `translate3d(${cursorPos.x + 2}px, ${cursorPos.y + 2}px, 0)`,
                  }}
                >
                  <svg width="20" height="22" viewBox="0 0 20 22" fill="none">
                    <path
                      d="M2 2L17 11.5L10.2 13L7.2 19.5L2 2Z"
                      fill="#FFFFFF"
                      stroke="#0F172A"
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Monitor Bottom Chin with lit green power LED */}
        <div className="flex items-center justify-between bg-slate-900 px-5 py-2 border-t border-slate-800">
          <span className="text-[11px] text-slate-500 font-medium">Monitor Educacional</span>
          <div className="flex items-center gap-2 text-[11px] text-emerald-400">
            <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
            <span>Ligado</span>
          </div>
        </div>
      </div>
    </div>
  );
}
