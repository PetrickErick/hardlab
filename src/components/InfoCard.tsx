import { CheckCircle2, MapPin, HelpCircle } from 'lucide-react';
import { getInspectableInfo } from '../game/componentsData';
import { isStorageOptional } from '../game/assemblyLogic';
import type { AssemblyState, InspectableId } from '../game/types';
import { HardwareArtwork } from './HardwareArtwork';

interface InfoCardProps {
  inspectedId: InspectableId;
  state: AssemblyState;
  isDragging?: boolean;
  compact?: boolean;
}

export function InfoCard({ inspectedId, state, isDragging = false, compact = false }: InfoCardProps) {
  const info = getInspectableInfo(inspectedId);
  const isInstalled = inspectedId === 'case' ? true : state.installed[inspectedId];
  const isOptional = inspectedId !== 'case' && isStorageOptional(state, inspectedId);
  const isPowered = state.powerStatus !== 'off';

  const statusText =
    inspectedId === 'case'
      ? 'Base da montagem'
      : isInstalled
        ? 'Instalado na bancada'
        : isOptional
          ? 'Opcional (já há armazenamento)'
          : 'Aguardando instalação';

  return (
    <section
      key={inspectedId}
      aria-label={`Informações educativas sobre ${info.name}`}
      className={[
        'animate-info-reveal rounded-2xl border border-slate-200 bg-white text-[#0B1220] shadow-sm transition-opacity',
        isDragging ? 'pointer-events-none opacity-85' : '',
        compact ? 'p-3' : 'p-4',
      ].join(' ')}
    >
      {/* Component Visual Header */}
      <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
        <div
          className={[
            'flex shrink-0 items-center justify-center rounded-xl border bg-gradient-to-br from-slate-800 via-[#111A2C] to-[#0B1220] p-1.5 shadow-inner',
            isInstalled ? 'border-[#10B981]/60' : 'border-slate-700',
            compact ? 'h-14 w-14' : 'h-[72px] w-[72px]',
          ].join(' ')}
        >
          <HardwareArtwork
            id={inspectedId}
            className="h-full w-full"
            powered={isPowered && isInstalled}
            spinning={isPowered && isInstalled && (inspectedId === 'cooler' || inspectedId === 'gpu')}
          />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-[#0B1220] leading-snug">
            {info.name}
          </h2>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs font-medium">
            {isInstalled ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#10B981]" aria-hidden="true" />
                <span className="text-emerald-700 truncate">{statusText}</span>
              </>
            ) : (
              <span className="text-slate-500 truncate">{statusText}</span>
            )}
          </div>
        </div>
      </div>

      {/* Educational Fields: "Para que serve?" & "Onde conectar?" */}
      <div className={compact ? 'mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5' : 'mt-3.5 space-y-3.5'}>
        <div>
          <h3 className="flex items-center gap-1.5 text-xs font-bold text-[#0284C7]">
            <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Para que serve?</span>
          </h3>
          <p className="mt-1 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
            {info.description}
          </p>
        </div>

        <div>
          <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#10B981]" aria-hidden="true" />
            <span>Onde conectar?</span>
          </h3>
          <p className="mt-1 text-xs sm:text-[13px] text-slate-600 leading-relaxed">
            {info.whereToConnect}
          </p>
        </div>
      </div>
    </section>
  );
}
