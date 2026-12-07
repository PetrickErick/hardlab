import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  AdvancedWorkspaceTab,
  CompatibilityIssue,
  CompatibilityReport,
  HardwareCategory,
} from '../types';

interface CompatibilityViewProps {
  report: CompatibilityReport;
  onNavigateTab: (tab: AdvancedWorkspaceTab) => void;
  onOpenCatalogFor: (cat: HardwareCategory) => void;
}

function getFixAction(issue: CompatibilityIssue): { label: string; tab?: AdvancedWorkspaceTab; cat?: HardwareCategory } {
  switch (issue.category) {
    case 'bios':
      return { label: 'Atualizar BIOS', tab: 'bios' };
    case 'socket':
      return { label: 'Trocar CPU / Placa', cat: 'cpu' };
    case 'memory':
      return { label: 'Ver Memórias RAM', cat: 'ram' };
    case 'cooling':
      return { label: 'Ajustar Refrigeração', tab: 'cooling' };
    case 'storage':
      return { label: 'Ver Armazenamento', cat: 'storage' };
    case 'power':
      return { label: 'Ver Fontes (PSU)', cat: 'psu' };
    case 'video':
      return { label: 'Ver GPU / Cabos', cat: issue.id.includes('cable') ? 'cable' : 'gpu' };
    default:
      return { label: 'Abrir Catálogo', tab: 'catalog' };
  }
}

export const CompatibilityView: React.FC<CompatibilityViewProps> = ({
  report,
  onNavigateTab,
  onOpenCatalogFor,
}) => {
  const redIssues = report.issues.filter((i) => i.severity === 'red');
  const yellowIssues = report.issues.filter((i) => i.severity === 'yellow');

  return (
    <div className="flex flex-col gap-4">
      {/* Status Banner */}
      <div
        className={`rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4 ${
          report.status === 'red'
            ? 'bg-red-950/25 border-red-500/35'
            : report.status === 'yellow'
              ? 'bg-amber-950/25 border-amber-500/35'
              : 'bg-emerald-950/25 border-emerald-500/35'
        }`}
      >
        <div className="flex items-start gap-3">
          {report.status === 'green' ? (
            <ShieldCheck className="w-7 h-7 text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <ShieldAlert
              className={`w-7 h-7 shrink-0 mt-0.5 ${
                report.status === 'red' ? 'text-red-400' : 'text-amber-400'
              }`}
            />
          )}
          <div>
            <h2 className="text-lg font-bold text-slate-100">
              {report.status === 'green'
                ? 'Verde · Totalmente Compatível'
                : report.status === 'yellow'
                  ? 'Amarelo · Compatível com Ressalvas'
                  : 'Vermelho · Incompatibilidade Crítica Detectada'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
              {report.status === 'green'
                ? 'Todas as verificações físicas, elétricas, de barramento e de vídeo passaram sem bloqueios.'
                : report.status === 'yellow'
                  ? 'O computador pode ser montado, porém há limitações de desempenho, BIOS ou largura de banda que merecem atenção.'
                  : 'Há bloqueios físicos, elétricos ou de inicialização que impedem a montagem ou o boot normal.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono">
          <div className="text-center px-3 py-2 rounded-lg bg-slate-950/70 border border-slate-800">
            <div className="text-red-400 text-lg font-bold">{redIssues.length}</div>
            <div className="text-slate-400">Críticos</div>
          </div>
          <div className="text-center px-3 py-2 rounded-lg bg-slate-950/70 border border-slate-800">
            <div className="text-amber-300 text-lg font-bold">{yellowIssues.length}</div>
            <div className="text-slate-400">Ressalvas</div>
          </div>
          <div className="text-center px-3 py-2 rounded-lg bg-slate-950/70 border border-slate-800">
            <div className="text-emerald-400 text-lg font-bold">{report.passedChecks.length}</div>
            <div className="text-slate-400">Aprovados</div>
          </div>
        </div>
      </div>

      {/* Critical Blockers */}
      {redIssues.length > 0 && (
        <section className="bg-[#0F172A] border border-red-500/30 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-red-300 flex items-center gap-2">
            <XCircle className="w-4 h-4" />
            Incompatibilidades Críticas (Vermelho)
          </h3>
          <div className="space-y-2.5">
            {redIssues.map((issue) => {
              const fix = getFixAction(issue);
              return (
                <div
                  key={issue.id}
                  className="bg-slate-950/75 border border-red-500/25 rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-red-200">{issue.title}</div>
                    <p className="text-xs text-slate-300">{issue.explanation}</p>
                    <p className="text-xs text-sky-300">Solução recomendada: {issue.suggestion}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => (fix.tab ? onNavigateTab(fix.tab) : onOpenCatalogFor(fix.cat!))}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-200 border border-red-500/40 text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    {fix.label}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Warnings / Performance Limitations */}
      {yellowIssues.length > 0 && (
        <section className="bg-[#0F172A] border border-amber-500/30 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-amber-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Compatível com Ressalvas (Amarelo)
          </h3>
          <div className="space-y-2.5">
            {yellowIssues.map((issue) => {
              const fix = getFixAction(issue);
              return (
                <div
                  key={issue.id}
                  className="bg-slate-950/75 border border-amber-500/25 rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-amber-200">{issue.title}</div>
                    <p className="text-xs text-slate-300">{issue.explanation}</p>
                    <p className="text-xs text-sky-300">Recomendação: {issue.suggestion}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => (fix.tab ? onNavigateTab(fix.tab) : onOpenCatalogFor(fix.cat!))}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    {fix.label}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Passed Checks */}
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl p-4">
        <h3 className="text-sm font-bold text-emerald-300 flex items-center gap-2 mb-3">
          <CheckCircle2 className="w-4 h-4" />
          Verificações Aprovadas (Verde)
        </h3>
        {report.passedChecks.length === 0 ? (
          <p className="text-xs text-slate-400">
            Instale mais componentes na Oficina ou no Catálogo para validar a compatibilidade completa.
          </p>
        ) : (
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {report.passedChecks.map((check) => (
              <li
                key={check}
                className="flex items-start gap-2 text-xs text-slate-300 bg-slate-950/60 border border-slate-800 rounded-lg px-3 py-2"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span>{check}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
