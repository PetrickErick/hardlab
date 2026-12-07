import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Edit3,
  FolderOpen,
  History,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { getCpu, getGpu, getMotherboard, getPsu } from '../catalog';
import { evaluateBenchmark } from '../engines/performanceEngine';
import type { SavedBuildRecord } from '../types';

interface SavedBuildsViewProps {
  records: SavedBuildRecord[];
  activeBuildName: string;
  activeRecordId: string | null;
  onSaveNew: (name: string) => void;
  onUpdateExisting: (id: string, name: string) => void;
  onLoadRecord: (record: SavedBuildRecord) => void;
  onRenameRecord: (id: string, name: string) => void;
  onDeleteRecord: (id: string) => void;
}

export const SavedBuildsView: React.FC<SavedBuildsViewProps> = ({
  records,
  activeBuildName,
  activeRecordId,
  onSaveNew,
  onUpdateExisting,
  onLoadRecord,
  onRenameRecord,
  onDeleteRecord,
}) => {
  const [nameInput, setNameInput] = useState(activeBuildName);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [compareA, setCompareA] = useState<string>(records[0]?.id ?? '');
  const [compareB, setCompareB] = useState<string>(records[1]?.id ?? '');

  const recA = records.find((r) => r.id === compareA) ?? records[0] ?? null;
  const recB = records.find((r) => r.id === compareB) ?? records[1] ?? null;
  const benchA = recA ? recA.lastBenchmark ?? evaluateBenchmark(recA.build) : null;
  const benchB = recB ? recB.lastBenchmark ?? evaluateBenchmark(recB.build) : null;

  return (
    <div className="flex flex-col gap-4">
      {/* Save Current Configuration Bar */}
      <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1 min-w-[220px]">
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Nome da Montagem Atual
          </label>
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="Ex.: PC Gamer 1440p AM5"
            className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-slate-100 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-4 sm:pt-5">
          {activeRecordId && (
            <button
              type="button"
              onClick={() => onUpdateExisting(activeRecordId, nameInput)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Atualizar Montagem Salva
            </button>
          )}
          <button
            type="button"
            onClick={() => onSaveNew(nameInput)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            Salvar Como Nova
          </button>
        </div>
      </div>

      {/* Saved Builds List */}
      <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-4 space-y-3">
        <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
          <FolderOpen className="w-4 h-4 text-sky-400" />
          Minhas Configurações Salvas ({records.length})
        </h2>

        {records.length === 0 ? (
          <div className="text-xs text-slate-400 py-6 text-center border border-dashed border-slate-800 rounded-xl">
            Nenhuma configuração salva ainda. Clique em <strong>Salvar Como Nova</strong> acima para guardar e comparar seus PCs ao longo de upgrades.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {records.map((rec) => {
              const cpu = getCpu(rec.build.cpuId);
              const gpu = getGpu(rec.build.gpuId);
              const mb = getMotherboard(rec.build.motherboardId);
              const bench = rec.lastBenchmark ?? evaluateBenchmark(rec.build);
              const isEditing = editingId === rec.id;

              return (
                <div
                  key={rec.id}
                  className={`bg-slate-950/75 border rounded-xl p-4 flex flex-col justify-between gap-3 ${
                    activeRecordId === rec.id ? 'border-sky-500/60' : 'border-slate-800'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5 flex-1">
                          <input
                            type="text"
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            className="flex-1 px-2 py-1 rounded bg-slate-900 border border-sky-500 text-xs text-slate-100"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              onRenameRecord(rec.id, editingName);
                              setEditingId(null);
                            }}
                            className="p-1 rounded bg-emerald-500/20 text-emerald-300 cursor-pointer"
                            title="Confirmar"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="p-1 rounded bg-slate-800 text-slate-300 cursor-pointer"
                            title="Cancelar"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div>
                          <h3 className="text-sm font-bold text-slate-100">{rec.name}</h3>
                          <div className="text-[11px] text-slate-400 font-mono">
                            Score {bench.overallScore.toLocaleString('pt-BR')} pts · Ref. R$ {rec.totalPriceRefBrl.toLocaleString('pt-BR')}
                          </div>
                        </div>
                      )}

                      {!isEditing && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(rec.id);
                              setEditingName(rec.name);
                            }}
                            className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-100 cursor-pointer"
                            title="Renomear"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteRecord(rec.id)}
                            className="p-1.5 rounded bg-slate-900 hover:bg-red-500/20 text-slate-400 hover:text-red-300 cursor-pointer"
                            title="Excluir"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="mt-2 text-xs text-slate-300 space-y-0.5">
                      <div>CPU: {cpu?.name ?? '—'} · Placa: {mb?.chipset ?? '—'}</div>
                      <div>GPU: {gpu?.name ?? 'Vídeo integrado / nenhuma'}</div>
                    </div>

                    {rec.upgradeHistory.length > 0 && (
                      <div className="mt-2.5 pt-2 border-t border-slate-800/80 space-y-1">
                        <div className="text-[10px] font-mono uppercase text-slate-500 flex items-center gap-1">
                          <History className="w-3 h-3" />
                          Histórico de Evolução
                        </div>
                        {rec.upgradeHistory.slice(0, 2).map((h, i) => (
                          <div key={i} className="text-[11px] text-slate-400 truncate">
                            • {h.summary}
                            {typeof h.scoreDelta === 'number' && h.scoreDelta !== 0 && (
                              <span className={h.scoreDelta > 0 ? 'text-emerald-300 font-mono ml-1' : 'text-red-300 font-mono ml-1'}>
                                ({h.scoreDelta > 0 ? `+${h.scoreDelta}` : h.scoreDelta} pts)
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onLoadRecord(rec)}
                    className="w-full py-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/35 text-xs font-bold cursor-pointer"
                  >
                    Reabrir na Oficina
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Side-by-Side Comparison Panel (when 2+ builds exist) */}
      {records.length >= 2 && recA && recB && benchA && benchB && (
        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <ArrowLeftRight className="w-4 h-4 text-sky-400" />
              Comparação Lado a Lado
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={recA.id}
                onChange={(e) => setCompareA(e.target.value)}
                aria-label="Configuração A"
                className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100"
              >
                {records.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
              <span className="text-slate-500 font-mono">vs</span>
              <select
                value={recB.id}
                onChange={(e) => setCompareB(e.target.value)}
                aria-label="Configuração B"
                className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100"
              >
                {records.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3">Métrica / Componente</th>
                  <th className="py-2 px-3 text-sky-300">{recA.name}</th>
                  <th className="py-2 pl-3 text-emerald-300">{recB.name}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono">
                <tr>
                  <td className="py-2 pr-3 font-sans text-slate-300">Score Geral HardLab</td>
                  <td className="py-2 px-3 text-slate-100 font-bold">{benchA.overallScore.toLocaleString('pt-BR')} pts</td>
                  <td className="py-2 pl-3 text-slate-100 font-bold">
                    {benchB.overallScore.toLocaleString('pt-BR')} pts{' '}
                    <span className={benchB.overallScore >= benchA.overallScore ? 'text-emerald-400' : 'text-amber-400'}>
                      ({benchB.overallScore >= benchA.overallScore ? '+' : ''}{benchB.overallScore - benchA.overallScore})
                    </span>
                  </td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-sans text-slate-300">Jogos 1080p / AAA / Produtividade</td>
                  <td className="py-2 px-3 text-slate-200">
                    {benchA.activityScores.competitive1080p} / {benchA.activityScores.aaaHighQuality} / {benchA.activityScores.productivityEditing}
                  </td>
                  <td className="py-2 pl-3 text-slate-200">
                    {benchB.activityScores.competitive1080p} / {benchB.activityScores.aaaHighQuality} / {benchB.activityScores.productivityEditing}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-sans text-slate-300">Processador</td>
                  <td className="py-2 px-3 font-sans text-slate-200">{getCpu(recA.build.cpuId)?.name ?? '—'}</td>
                  <td className="py-2 pl-3 font-sans text-slate-200">{getCpu(recB.build.cpuId)?.name ?? '—'}</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-sans text-slate-300">Placa de Vídeo</td>
                  <td className="py-2 px-3 font-sans text-slate-200">{getGpu(recA.build.gpuId)?.name ?? 'iGPU'}</td>
                  <td className="py-2 pl-3 font-sans text-slate-200">{getGpu(recB.build.gpuId)?.name ?? 'iGPU'}</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-sans text-slate-300">Fonte (PSU)</td>
                  <td className="py-2 px-3 font-sans text-slate-200">{getPsu(recA.build.psuId)?.name ?? '—'}</td>
                  <td className="py-2 pl-3 font-sans text-slate-200">{getPsu(recB.build.psuId)?.name ?? '—'}</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-sans text-slate-300">Orçamento Simulado (Ref. BRL)</td>
                  <td className="py-2 px-3 text-slate-200">R$ {recA.totalPriceRefBrl.toLocaleString('pt-BR')}</td>
                  <td className="py-2 pl-3 text-slate-200">R$ {recB.totalPriceRefBrl.toLocaleString('pt-BR')}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
