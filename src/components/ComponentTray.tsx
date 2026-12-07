import type React from 'react';
import { CheckCircle2, Info, Sparkles } from 'lucide-react';
import { COMPONENT_DEFINITIONS, COMPONENT_LIST_ORDER } from '../game/componentsData';
import { isStorageOptional } from '../game/assemblyLogic';
import type { AssemblyState, ComponentId, InspectableId, StageId } from '../game/types';
import { HardwareArtwork } from './HardwareArtwork';

interface ComponentTrayProps {
  state: AssemblyState;
  activeStage: StageId;
  selectedComponentId: ComponentId | null;
  draggingComponentId: ComponentId | null;
  hintComponentId: ComponentId | null;
  layout: 'vertical' | 'horizontal';
  onStartDrag: (id: ComponentId, e: React.PointerEvent<HTMLButtonElement>, isHorizontalRail: boolean) => void;
  onSelectComponent: (id: ComponentId) => void;
  onInspect: (id: InspectableId) => void;
}

export function ComponentTray({
  state,
  activeStage,
  selectedComponentId,
  draggingComponentId,
  hintComponentId,
  layout,
  onStartDrag,
  onSelectComponent,
  onInspect,
}: ComponentTrayProps) {
  const stageComponents = COMPONENT_LIST_ORDER.filter(
    (id) => COMPONENT_DEFINITIONS[id].stage === activeStage
  );

  const isHorizontal = layout === 'horizontal';

  return (
    <aside
      aria-label="Painel de componentes disponíveis"
      className={[
        'flex flex-col rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm',
        isHorizontal ? 'w-full' : 'h-full',
      ].join(' ')}
    >
      {/* Tray Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3.5 py-2.5">
        <div className="min-w-0">
          <h2 className="text-xs sm:text-sm font-bold text-[#0B1220] truncate">
            {activeStage === 'internal' ? 'Peças internas' : 'Periféricos e cabos'}
          </h2>
          {activeStage === 'internal' && (
            <p className="text-[11px] text-slate-500 leading-tight truncate">
              Escolha SSD ou HD (não precisa dos dois)
            </p>
          )}
        </div>
        <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap shrink-0">
          {isHorizontal ? 'Toque ou arraste para cima' : 'Arraste ou clique'}
        </span>
      </div>

      {/* Items container: Vertical sidebar on desktop, Horizontal scrollable rail on mobile/tablet */}
      <div
        className={
          isHorizontal
            ? 'flex flex-row gap-2 overflow-x-auto p-2.5 snap-x snap-mandatory touch-pan-x'
            : 'flex-1 overflow-y-auto p-2 space-y-1'
        }
      >
        {stageComponents.map((id) => {
          const def = COMPONENT_DEFINITIONS[id];
          const isInstalled = state.installed[id];
          const isSelected = selectedComponentId === id;
          const isDragging = draggingComponentId === id;
          const isHinted = hintComponentId === id;
          const optionalStorage = isStorageOptional(state, id);

          return (
            <button
              key={id}
              type="button"
              data-component-id={id}
              aria-label={`${def.name}${isInstalled ? ' (Instalado)' : optionalStorage ? ' (Opcional)' : ''}`}
              aria-pressed={isSelected}
              onPointerDown={(e) => {
                onInspect(id);
                if (!isInstalled) {
                  onStartDrag(id, e, isHorizontal);
                }
              }}
              onClick={() => {
                onInspect(id);
                if (!isInstalled) {
                  onSelectComponent(id);
                }
              }}
              onMouseEnter={() => onInspect(id)}
              onFocus={() => onInspect(id)}
              className={[
                'group relative flex items-center text-left rounded-xl border transition-all duration-150 select-none focus-visible:outline-2 focus-visible:outline-[#38BDF8]',
                isHorizontal
                  ? 'w-[144px] shrink-0 snap-start flex-col gap-1.5 p-2 text-center touch-pan-x'
                  : 'w-full gap-2.5 px-2 py-1.5 touch-none',
                isInstalled
                  ? 'border-emerald-200 bg-emerald-50/60 cursor-pointer hover:border-emerald-300'
                  : isDragging
                    ? 'border-[#38BDF8] bg-sky-50 opacity-50'
                    : isSelected
                      ? 'border-[#0284C7] bg-sky-50/90 ring-2 ring-[#38BDF8]/60 cursor-grab'
                      : isHinted
                        ? 'border-amber-500 bg-amber-50/80 ring-2 ring-amber-400/70 cursor-grab'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 cursor-grab active:cursor-grabbing',
              ].join(' ')}
            >
              <div
                className={[
                  'relative flex shrink-0 items-center justify-center rounded-lg border p-1',
                  isHorizontal ? 'h-12 w-12' : 'h-10 w-10',
                  isInstalled
                    ? 'border-emerald-300/70 bg-gradient-to-br from-slate-800 to-[#0B1220]'
                    : 'border-slate-700/80 bg-gradient-to-br from-slate-800 to-[#0B1220]',
                ].join(' ')}
              >
                <HardwareArtwork id={id} className="h-full w-full" />
                {isHorizontal && isInstalled && (
                  <CheckCircle2
                    className="absolute -right-1.5 -top-1.5 h-4 w-4 rounded-full bg-white text-[#10B981]"
                    aria-hidden="true"
                  />
                )}
              </div>

              <div className={isHorizontal ? 'w-full min-w-0' : 'min-w-0 flex-1'}>
                <div className={isHorizontal ? 'flex items-center justify-center gap-1' : 'flex items-center justify-between gap-1.5'}>
                  <span
                    className={[
                      'truncate font-semibold',
                      isHorizontal ? 'text-xs' : 'text-[13px]',
                      isInstalled ? 'text-emerald-900' : 'text-[#0B1220]',
                    ].join(' ')}
                  >
                    {isHorizontal ? def.shortName : def.name}
                  </span>
                  {!isHorizontal && (
                    isInstalled ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
                    ) : isHinted ? (
                      <Sparkles className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
                    ) : (
                      <Info className="h-3.5 w-3.5 shrink-0 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity" aria-hidden="true" />
                    )
                  )}
                </div>

                <div className={`mt-0.5 text-[11px] truncate ${isSelected ? 'font-semibold text-[#0284C7]' : 'text-slate-500'}`}>
                  {isInstalled
                    ? 'Instalado'
                    : isSelected
                      ? 'Toque no encaixe'
                      : isHinted
                        ? 'Passo sugerido'
                        : optionalStorage
                          ? 'Opcional'
                          : def.category === 'cable'
                            ? 'Cabo'
                            : 'Disponível'}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
