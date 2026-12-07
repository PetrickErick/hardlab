import { Award, CheckCircle2, RotateCcw, X } from 'lucide-react';
import { getInstalledSummaryList } from '../game/assemblyLogic';
import type { AssemblyState } from '../game/types';

interface VictoryModalProps {
  state: AssemblyState;
  onRestart: () => void;
  onClose: () => void;
}

export function VictoryModal({ state, onRestart, onClose }: VictoryModalProps) {
  const installedItems = getInstalledSummaryList(state);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="victory-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 sm:p-6"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-emerald-50/70 px-6 py-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <Award className="h-6 w-6" />
            </div>
            <div>
              <h2 id="victory-modal-title" className="text-xl font-bold text-slate-900">
                Parabéns! Você montou seu computador!
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Todas as peças internas, cabos e periféricos foram conectados corretamente e o sistema ligou com sucesso.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar resumo"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-slate-900 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Summary of installed components */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          <div className="mb-3 flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Resumo dos componentes instalados ({installedItems.length} itens)</span>
            <span>O que cada peça faz</span>
          </div>

          <ul className="divide-y divide-slate-200 border-y border-slate-200">
            {installedItems.map((item) => (
              <li key={item.name} className="flex items-start gap-3 py-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <div className="text-sm leading-relaxed">
                  <span className="font-bold text-slate-900">{item.name}: </span>
                  <span className="text-slate-600">{item.description}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Continuar explorando o PC
          </button>

          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Montar novamente</span>
          </button>
        </div>
      </div>
    </div>
  );
}
