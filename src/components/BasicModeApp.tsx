import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Lightbulb,
  Monitor,
  Music,
  Power,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  attemptInstall,
  createInitialState,
  diagnosePowerOn,
  getNextHint,
  getProgress,
} from '../game/assemblyLogic';
import { COMPONENT_DEFINITIONS } from '../game/componentsData';
import type {
  AssemblyState,
  ComponentId,
  InspectableId,
  SlotId,
  StageId,
} from '../game/types';
import { BrandLogo } from './BrandLogo';
import { ComponentTray } from './ComponentTray';
import { ExternalWorkbench } from './ExternalWorkbench';
import { HardwareArtwork } from './HardwareArtwork';
import { InfoCard } from './InfoCard';
import { InternalWorkbench } from './InternalWorkbench';
import { VictoryModal } from './VictoryModal';
import { VirtualDesktopModal } from './VirtualDesktopModal';

interface FeedbackBanner {
  tone: 'success' | 'error' | 'info' | 'hint';
  title: string;
  message: string;
  actionLabel?: string;
  actionStage?: StageId;
}

interface DragSession {
  componentId: ComponentId;
  pointerId: number;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  isDragging: boolean;
  isHorizontalRail: boolean;
  cancelledByScroll: boolean;
}

interface BasicModeAppProps {
  muted: boolean;
  musicOn: boolean;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onExitToMenu: () => void;
}

export function BasicModeApp({
  muted,
  musicOn,
  onToggleMute,
  onToggleMusic,
  onExitToMenu,
}: BasicModeAppProps) {
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const [assembly, setAssembly] = useState<AssemblyState>(() => createInitialState());
  const [selectedId, setSelectedId] = useState<ComponentId | null>(null);
  const [inspectedId, setInspectedId] = useState<InspectableId>('motherboard');
  const [dragSession, setDragSession] = useState<DragSession | null>(null);
  const [hoveredSlotId, setHoveredSlotId] = useState<SlotId | null>(null);
  const [errorSlotId, setErrorSlotId] = useState<SlotId | null>(null);
  const [hintTarget, setHintTarget] = useState<{ componentId: ComponentId | null; slotId: SlotId | null }>({
    componentId: null,
    slotId: null,
  });
  const [feedback, setFeedback] = useState<FeedbackBanner>({
    tone: 'info',
    title: 'Laboratório pronto para montagem',
    message: 'Arraste a Placa-mãe até o interior do gabinete ou toque na peça e depois no encaixe.',
  });

  const [bootProgress, setBootProgress] = useState(0);
  const [desktopModalOpen, setDesktopModalOpen] = useState(false);
  const [victoryModalOpen, setVictoryModalOpen] = useState(false);

  const errorTimeoutRef = useRef<number | null>(null);
  const bootIntervalRef = useRef<number | null>(null);
  const bootOpenTimerRef = useRef<number | null>(null);

  const progress = useMemo(() => getProgress(assembly), [assembly]);

  useEffect(() => {
    document.body.dataset.state = victoryModalOpen ? 'gameover' : 'playing';
  }, [victoryModalOpen]);

  useEffect(() => {
    return () => {
      if (errorTimeoutRef.current) window.clearTimeout(errorTimeoutRef.current);
      if (bootIntervalRef.current) window.clearInterval(bootIntervalRef.current);
      if (bootOpenTimerRef.current) window.clearTimeout(bootOpenTimerRef.current);
      soundEngine.stopFanHum();
    };
  }, []);

  const triggerErrorSlotFlash = useCallback((slotId: SlotId) => {
    setErrorSlotId(slotId);
    if (errorTimeoutRef.current) window.clearTimeout(errorTimeoutRef.current);
    errorTimeoutRef.current = window.setTimeout(() => {
      setErrorSlotId(null);
    }, 1100);
  }, []);

  const executeInstall = useCallback(
    (componentId: ComponentId, slotId: SlotId) => {
      soundEngine.unlockAndStartMusic();
      const result = attemptInstall(assembly, componentId, slotId);

      setAssembly(result.nextState);
      setSelectedId(null);
      setInspectedId(componentId);
      setHintTarget({ componentId: null, slotId: null });

      if (result.ok) {
        const isCable = COMPONENT_DEFINITIONS[componentId].category === 'cable';
        soundEngine.playSnapSuccess(isCable);

        const nextProgress = getProgress(result.nextState);
        const justFinishedStage1 =
          assembly.activeStage === 'internal' &&
          nextProgress.isStage1Ready &&
          !progress.isStage1Ready;

        setFeedback({
          tone: 'success',
          title: result.feedbackTitle,
          message: result.feedbackMessage,
          actionLabel: justFinishedStage1 ? 'Ir para Etapa 2' : undefined,
          actionStage: justFinishedStage1 ? 'external' : undefined,
        });
      } else {
        soundEngine.playError();
        triggerErrorSlotFlash(slotId);
        setFeedback({
          tone: result.feedbackTone,
          title: result.feedbackTitle,
          message: result.feedbackMessage,
          actionLabel:
            result.targetStageSuggestion && result.targetStageSuggestion !== assembly.activeStage
              ? result.targetStageSuggestion === 'internal'
                ? 'Ir para Etapa 1'
                : 'Ir para Etapa 2'
              : undefined,
          actionStage: result.targetStageSuggestion,
        });
      }
    },
    [assembly, progress.isStage1Ready, triggerErrorSlotFlash]
  );

  const findSlotUnderPointer = useCallback(
    (clientX: number, clientY: number, draggingComponentId: ComponentId): SlotId | null => {
      const slotElements = Array.from(document.querySelectorAll<HTMLElement>('[data-slot-id]'));
      const preferredSlot = COMPONENT_DEFINITIONS[draggingComponentId].targetSlot;

      let directMatch: SlotId | null = null;
      let closestAny: { id: SlotId; dist: number; area: number } | null = null;

      for (const el of slotElements) {
        const slotId = el.dataset.slotId as SlotId | undefined;
        if (!slotId) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;

        const pad = slotId === preferredSlot ? 28 : 8;
        const inside =
          clientX >= rect.left - pad &&
          clientX <= rect.right + pad &&
          clientY >= rect.top - pad &&
          clientY <= rect.bottom + pad;

        if (!inside) continue;

        if (slotId === preferredSlot) {
          directMatch = slotId;
          break;
        }

        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dist = Math.hypot(clientX - cx, clientY - cy);
        const area = rect.width * rect.height;

        if (
          !closestAny ||
          area < closestAny.area * 0.7 ||
          (Math.abs(area - closestAny.area) <= closestAny.area * 0.3 && dist < closestAny.dist)
        ) {
          closestAny = { id: slotId, dist, area };
        }
      }

      return directMatch ?? closestAny?.id ?? null;
    },
    []
  );

  useEffect(() => {
    if (!dragSession) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerId !== dragSession.pointerId || dragSession.cancelledByScroll) return;

      const dx = e.clientX - dragSession.startX;
      const dy = e.clientY - dragSession.startY;
      const dist = Math.hypot(dx, dy);

      if (!dragSession.isDragging && dragSession.isHorizontalRail && dist > 8) {
        if (Math.abs(dx) > Math.abs(dy) * 1.15) {
          setDragSession((prev) => (prev ? { ...prev, cancelledByScroll: true } : null));
          return;
        }
      }

      const startThreshold = dragSession.isHorizontalRail ? 12 : 6;
      const isDragging = dragSession.isDragging || dist > startThreshold;

      if (isDragging && !dragSession.isDragging) {
        soundEngine.playPickup();
        setSelectedId(dragSession.componentId);
      }

      setDragSession((prev) =>
        prev
          ? {
              ...prev,
              currentX: e.clientX,
              currentY: e.clientY,
              isDragging,
            }
          : null
      );

      if (isDragging) {
        const hit = findSlotUnderPointer(e.clientX, e.clientY, dragSession.componentId);
        setHoveredSlotId(hit);
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (e.pointerId !== dragSession.pointerId) return;

      if (dragSession.isDragging && !dragSession.cancelledByScroll) {
        const dropSlot = findSlotUnderPointer(e.clientX, e.clientY, dragSession.componentId);
        if (dropSlot) {
          executeInstall(dragSession.componentId, dropSlot);
        }
      }

      setDragSession(null);
      setHoveredSlotId(null);
    };

    const handleCancel = () => {
      setDragSession(null);
      setHoveredSlotId(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handleCancel);
    window.addEventListener('blur', handleCancel);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handleCancel);
      window.removeEventListener('blur', handleCancel);
    };
  }, [dragSession, executeInstall, findSlotUnderPointer]);

  const handleStartDrag = useCallback(
    (id: ComponentId, e: React.PointerEvent<HTMLButtonElement>, isHorizontalRail: boolean) => {
      soundEngine.unlockAndStartMusic();
      setDragSession({
        componentId: id,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        currentX: e.clientX,
        currentY: e.clientY,
        isDragging: false,
        isHorizontalRail,
        cancelledByScroll: false,
      });
    },
    []
  );

  const handleSelectComponent = useCallback((id: ComponentId) => {
    soundEngine.unlockAndStartMusic();
    setSelectedId((prev) => {
      const next = prev === id ? null : id;
      if (next) {
        soundEngine.playPickup();
      }
      return next;
    });
    setInspectedId(id);
  }, []);

  const handleSlotClick = useCallback(
    (slotId: SlotId) => {
      soundEngine.unlockAndStartMusic();
      if (selectedId) {
        executeInstall(selectedId, slotId);
      } else {
        setFeedback({
          tone: 'info',
          title: 'Escolha uma peça primeiro',
          message: 'Arraste um componente até este encaixe, ou toque na peça e depois toque aqui.',
        });
      }
    },
    [executeInstall, selectedId]
  );

  const handleStageSwitch = useCallback((stage: StageId) => {
    soundEngine.unlockAndStartMusic();
    setAssembly((prev) => ({ ...prev, activeStage: stage }));
    setSelectedId(null);
    setHoveredSlotId(null);
    setInspectedId(stage === 'internal' ? 'motherboard' : 'monitor');
  }, []);

  const handleRequestHint = useCallback(() => {
    soundEngine.unlockAndStartMusic();
    soundEngine.playHint();
    const hint = getNextHint(assembly);

    setAssembly((prev) => ({
      ...prev,
      activeStage: hint.stage,
      hintsUsed: prev.hintsUsed + 1,
    }));

    setHintTarget({
      componentId: hint.componentId,
      slotId: hint.slotId,
    });

    if (hint.componentId) {
      setInspectedId(hint.componentId);
    }

    setFeedback({
      tone: 'hint',
      title: hint.title,
      message: hint.message,
    });
  }, [assembly]);

  const handlePowerOn = useCallback(() => {
    soundEngine.unlockAndStartMusic();

    if (assembly.powerStatus === 'running') {
      setDesktopModalOpen(true);
      return;
    }

    const diag = diagnosePowerOn(assembly);
    if (!diag.ready) {
      soundEngine.playPowerFail();
      const firstIssue = diag.issues[0];
      setHintTarget({
        componentId: firstIssue.componentId ?? null,
        slotId: firstIssue.componentId ? COMPONENT_DEFINITIONS[firstIssue.componentId].targetSlot : null,
      });

      const extraCount = diag.issues.length > 1 ? ` (Faltam ${diag.issues.length} itens.)` : '';
      setFeedback({
        tone: 'error',
        title: 'O computador ainda não pode ligar',
        message: `${diag.headline}${extraCount}`,
        actionLabel:
          firstIssue.stage !== assembly.activeStage
            ? firstIssue.stage === 'internal'
              ? 'Ir para Etapa 1'
              : 'Ir para Etapa 2'
            : undefined,
        actionStage: firstIssue.stage,
      });
      return;
    }

    soundEngine.playPowerOn();
    setHintTarget({ componentId: null, slotId: null });
    setSelectedId(null);
    setBootProgress(5);
    setAssembly((prev) => ({
      ...prev,
      activeStage: 'external',
      powerStatus: 'booting',
    }));

    setFeedback({
      tone: 'success',
      title: 'Computador ligado!',
      message: 'Ventiladores girando, luzes acesas e sistema inicializando no monitor.',
    });

    if (bootOpenTimerRef.current) window.clearTimeout(bootOpenTimerRef.current);
    if (bootIntervalRef.current) window.clearInterval(bootIntervalRef.current);

    bootOpenTimerRef.current = window.setTimeout(() => {
      setDesktopModalOpen(true);
    }, 550);

    let currentProg = 8;
    bootIntervalRef.current = window.setInterval(() => {
      currentProg += 12;
      if (currentProg >= 100) {
        setBootProgress(100);
        if (bootIntervalRef.current) {
          window.clearInterval(bootIntervalRef.current);
          bootIntervalRef.current = null;
        }
        setAssembly((prev) => ({ ...prev, powerStatus: 'running' }));
      } else {
        setBootProgress(currentProg);
      }
    }, 240);
  }, [assembly]);

  const handleRestart = useCallback(() => {
    if (bootIntervalRef.current) window.clearInterval(bootIntervalRef.current);
    if (bootOpenTimerRef.current) window.clearTimeout(bootOpenTimerRef.current);
    if (errorTimeoutRef.current) window.clearTimeout(errorTimeoutRef.current);
    soundEngine.stopFanHum();
    soundEngine.playPickup();

    setAssembly(createInitialState());
    setSelectedId(null);
    setHoveredSlotId(null);
    setErrorSlotId(null);
    setHintTarget({ componentId: null, slotId: null });
    setInspectedId('motherboard');
    setBootProgress(0);
    setDesktopModalOpen(false);
    setVictoryModalOpen(false);
    setFeedback({
      tone: 'info',
      title: 'Montagem reiniciada',
      message: 'Bancada limpa. Comece instalando a Placa-mãe dentro do gabinete.',
    });
  }, []);

  const activeDragOrSelectId = dragSession?.isDragging ? dragSession.componentId : selectedId;

  const feedbackBlock = (
    <div
      role="status"
      aria-live="polite"
      className={[
        'rounded-2xl border px-3.5 py-3 flex flex-col gap-2.5 transition-colors shadow-sm',
        feedback.tone === 'success'
          ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
          : feedback.tone === 'error'
            ? 'border-red-200 bg-red-50 text-red-950'
            : feedback.tone === 'hint'
              ? 'border-amber-200 bg-amber-50 text-amber-950'
              : 'border-slate-200 bg-white text-[#0B1220]',
      ].join(' ')}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        {feedback.tone === 'success' ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
        ) : feedback.tone === 'error' ? (
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
        ) : feedback.tone === 'hint' ? (
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        ) : (
          <Award className="mt-0.5 h-4 w-4 shrink-0 text-[#0284C7]" />
        )}
        <div className="min-w-0">
          <h3 className="text-xs sm:text-sm font-bold leading-snug">{feedback.title}</h3>
          <p className="mt-0.5 text-xs opacity-90 leading-relaxed">{feedback.message}</p>
        </div>
      </div>

      {feedback.actionLabel && feedback.actionStage && (
        <button
          type="button"
          onClick={() => handleStageSwitch(feedback.actionStage!)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0B1220] px-3 py-2 text-xs font-semibold text-[#F1F5F9] hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{feedback.actionLabel}</span>
          <ArrowRight className="h-3.5 w-3.5 text-[#38BDF8]" />
        </button>
      )}

      {assembly.powerStatus === 'running' && !feedback.actionLabel && (
        <button
          type="button"
          onClick={() => setVictoryModalOpen(true)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#10B981] px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Award className="h-3.5 w-3.5" />
          <span>Ver resumo educativo</span>
        </button>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen lg:h-screen lg:overflow-hidden flex-col bg-[#F1F5F9] text-[#0B1220]">
      {/* Deep Lab Header Bar (#0B1220) */}
      <header className="shrink-0 border-b border-slate-800 bg-[#0B1220] px-3 py-2.5 sm:px-5">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <button
              type="button"
              onClick={onExitToMenu}
              aria-label="Voltar à seleção de modos"
              title="Voltar ao início"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span className="hidden md:inline">Modos</span>
            </button>

            <BrandLogo variant="header" theme="dark" />

            <div
              role="tablist"
              aria-label="Etapas da montagem"
              className="hidden sm:inline-flex items-center gap-1 rounded-xl bg-slate-900 p-1 border border-slate-800"
            >
              <button
                type="button"
                role="tab"
                aria-selected={assembly.activeStage === 'internal'}
                onClick={() => handleStageSwitch('internal')}
                className={[
                  'rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                  assembly.activeStage === 'internal'
                    ? 'bg-[#38BDF8] text-[#0B1220]'
                    : 'text-slate-300 hover:text-white',
                ].join(' ')}
              >
                Etapa 1 · Interno ({progress.stage1Completed}/{progress.stage1Total})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={assembly.activeStage === 'external'}
                onClick={() => handleStageSwitch('external')}
                className={[
                  'rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                  assembly.activeStage === 'external'
                    ? 'bg-[#38BDF8] text-[#0B1220]'
                    : 'text-slate-300 hover:text-white',
                ].join(' ')}
              >
                Etapa 2 · Externo ({progress.stage2Completed}/{progress.stage2Total})
              </button>
            </div>
          </div>

          <div className="hidden md:flex min-w-[130px] max-w-[200px] flex-1 flex-col gap-1">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-300">
              <span>Progresso</span>
              <span className="font-mono font-semibold text-[#F1F5F9] tabular-nums">
                {progress.percentage}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Progresso da montagem"
              aria-valuenow={progress.percentage}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2 w-full overflow-hidden rounded-full bg-slate-800"
            >
              <div
                className={[
                  'h-full rounded-full transition-all duration-300',
                  progress.isAllReady ? 'bg-[#10B981]' : 'bg-[#38BDF8]',
                ].join(' ')}
                style={{ width: `${progress.percentage}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleRequestHint}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-400/15 px-2.5 sm:px-3 text-xs font-semibold text-amber-200 hover:bg-amber-400/25 focus-visible:outline-2 focus-visible:outline-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Lightbulb className="h-4 w-4 text-amber-400" />
              <span>Dica</span>
            </button>

            <button
              type="button"
              onClick={handleRestart}
              aria-label="Reiniciar montagem"
              title="Reiniciar montagem"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 sm:px-3 text-xs font-semibold text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-[#38BDF8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4 text-slate-400" />
              <span className="hidden xl:inline">Reiniciar</span>
            </button>

            <button
              type="button"
              onClick={onToggleMusic}
              aria-label={musicOn ? 'Desligar música relaxante' : 'Ligar música relaxante'}
              title={musicOn ? 'Música relaxante ligada' : 'Música relaxante desligada'}
              className={[
                'hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#38BDF8]',
                musicOn && !muted
                  ? 'border-slate-700 bg-slate-900 text-[#38BDF8] hover:bg-slate-800'
                  : 'border-slate-800 bg-slate-900/60 text-slate-500 hover:bg-slate-800',
              ].join(' ')}
            >
              <Music className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Ativar áudio' : 'Silenciar áudio'}
              title={muted ? 'Ativar áudio (M)' : 'Silenciar áudio (M)'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-[#38BDF8] transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4 text-slate-500" /> : <Volume2 className="h-4 w-4 text-slate-200" />}
            </button>

            {assembly.powerStatus === 'running' ? (
              <button
                type="button"
                onClick={() => setDesktopModalOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#38BDF8] px-3 sm:px-3.5 text-xs font-bold text-[#0B1220] hover:bg-sky-300 focus-visible:outline-2 focus-visible:outline-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Monitor className="h-4 w-4" />
                <span>Ver tela</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePowerOn}
                className={[
                  'inline-flex h-9 items-center gap-1.5 rounded-lg px-3 sm:px-3.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white',
                  progress.isAllReady
                    ? 'bg-[#10B981] text-white hover:bg-emerald-600'
                    : 'bg-slate-800 text-[#F1F5F9] border border-slate-700 hover:bg-slate-700',
                ].join(' ')}
              >
                <Power className="h-4 w-4" />
                <span className="hidden sm:inline">Ligar computador</span>
                <span className="sm:hidden">Ligar</span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-2.5 flex sm:hidden items-center justify-between gap-2 pt-2 border-t border-slate-800">
          <div
            role="tablist"
            aria-label="Etapas da montagem mobile"
            className="inline-flex flex-1 items-center gap-1 rounded-lg bg-slate-900 p-0.5 border border-slate-800"
          >
            <button
              type="button"
              role="tab"
              aria-selected={assembly.activeStage === 'internal'}
              onClick={() => handleStageSwitch('internal')}
              className={[
                'flex-1 rounded-md px-2 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer',
                assembly.activeStage === 'internal'
                  ? 'bg-[#38BDF8] text-[#0B1220]'
                  : 'text-slate-300',
              ].join(' ')}
            >
              Interno ({progress.stage1Completed}/{progress.stage1Total})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={assembly.activeStage === 'external'}
              onClick={() => handleStageSwitch('external')}
              className={[
                'flex-1 rounded-md px-2 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer',
                assembly.activeStage === 'external'
                  ? 'bg-[#38BDF8] text-[#0B1220]'
                  : 'text-slate-300',
              ].join(' ')}
            >
              Externo ({progress.stage2Completed}/{progress.stage2Total})
            </button>
          </div>
          <span className="font-mono text-xs font-bold text-[#38BDF8] tabular-nums shrink-0">
            {progress.percentage}%
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1440px] flex-1 min-h-0 flex-col gap-3 p-3 sm:p-4">
        {isDesktop ? (
          <div className="grid grid-cols-12 gap-4 flex-1 min-h-0">
            <div className="col-span-3 flex flex-col min-h-0">
              <ComponentTray
                state={assembly}
                activeStage={assembly.activeStage}
                selectedComponentId={selectedId}
                draggingComponentId={dragSession?.isDragging ? dragSession.componentId : null}
                hintComponentId={hintTarget.componentId}
                layout="vertical"
                onStartDrag={handleStartDrag}
                onSelectComponent={handleSelectComponent}
                onInspect={setInspectedId}
              />
            </div>

            <div className="col-span-6 flex flex-col min-h-0">
              {assembly.activeStage === 'internal' ? (
                <InternalWorkbench
                  state={assembly}
                  activeComponentId={activeDragOrSelectId}
                  hoveredSlotId={hoveredSlotId}
                  errorSlotId={errorSlotId}
                  hintSlotId={hintTarget.slotId}
                  onSlotClick={handleSlotClick}
                  onInspect={setInspectedId}
                  onPowerButtonClick={handlePowerOn}
                />
              ) : (
                <ExternalWorkbench
                  state={assembly}
                  activeComponentId={activeDragOrSelectId}
                  hoveredSlotId={hoveredSlotId}
                  errorSlotId={errorSlotId}
                  hintSlotId={hintTarget.slotId}
                  bootProgress={bootProgress}
                  onSlotClick={handleSlotClick}
                  onInspect={setInspectedId}
                  onPowerButtonClick={handlePowerOn}
                  onOpenDesktop={() => setDesktopModalOpen(true)}
                />
              )}
            </div>

            <div className="col-span-3 flex flex-col gap-3 min-h-0 overflow-y-auto">
              <InfoCard
                inspectedId={inspectedId}
                state={assembly}
                isDragging={Boolean(dragSession?.isDragging)}
              />
              {feedbackBlock}
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col gap-3">
            <div className="w-full">
              {assembly.activeStage === 'internal' ? (
                <InternalWorkbench
                  state={assembly}
                  activeComponentId={activeDragOrSelectId}
                  hoveredSlotId={hoveredSlotId}
                  errorSlotId={errorSlotId}
                  hintSlotId={hintTarget.slotId}
                  onSlotClick={handleSlotClick}
                  onInspect={setInspectedId}
                  onPowerButtonClick={handlePowerOn}
                />
              ) : (
                <ExternalWorkbench
                  state={assembly}
                  activeComponentId={activeDragOrSelectId}
                  hoveredSlotId={hoveredSlotId}
                  errorSlotId={errorSlotId}
                  hintSlotId={hintTarget.slotId}
                  bootProgress={bootProgress}
                  onSlotClick={handleSlotClick}
                  onInspect={setInspectedId}
                  onPowerButtonClick={handlePowerOn}
                  onOpenDesktop={() => setDesktopModalOpen(true)}
                />
              )}
            </div>

            <div className="w-full">
              <ComponentTray
                state={assembly}
                activeStage={assembly.activeStage}
                selectedComponentId={selectedId}
                draggingComponentId={dragSession?.isDragging ? dragSession.componentId : null}
                hintComponentId={hintTarget.componentId}
                layout="horizontal"
                onStartDrag={handleStartDrag}
                onSelectComponent={handleSelectComponent}
                onInspect={setInspectedId}
              />
            </div>

            {feedbackBlock}
            <InfoCard
              inspectedId={inspectedId}
              state={assembly}
              isDragging={Boolean(dragSession?.isDragging)}
              compact
            />
          </div>
        )}
      </main>

      {dragSession?.isDragging && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed left-0 top-0 z-50 flex flex-col items-center"
          style={{
            transform: `translate3d(${dragSession.currentX - 46}px, ${dragSession.currentY - 46}px, 0)`,
          }}
        >
          <div className="flex h-24 w-24 items-center justify-center rounded-2xl border-2 border-[#38BDF8] bg-[#0B1220]/95 shadow-2xl">
            <HardwareArtwork id={dragSession.componentId} className="h-20 w-20" />
          </div>
          <span className="mt-1 rounded-md bg-[#0B1220] px-2.5 py-0.5 text-xs font-semibold text-[#F1F5F9] shadow border border-slate-700">
            {COMPONENT_DEFINITIONS[dragSession.componentId].name}
          </span>
        </div>
      )}

      {desktopModalOpen && assembly.powerStatus !== 'off' && (
        <VirtualDesktopModal
          state={assembly}
          bootProgress={bootProgress}
          onClose={() => setDesktopModalOpen(false)}
          onFinishAndShowSummary={() => {
            setDesktopModalOpen(false);
            setVictoryModalOpen(true);
          }}
        />
      )}

      {victoryModalOpen && (
        <VictoryModal
          state={assembly}
          onRestart={handleRestart}
          onClose={() => setVictoryModalOpen(false)}
        />
      )}
    </div>
  );
}
