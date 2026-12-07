import React from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Cpu,
  Gauge,
  Save,
  TrendingUp,
} from 'lucide-react';
import type { BenchmarkResult } from '../types';

interface BenchmarkViewProps {
  benchmark: BenchmarkResult;
  buildName: string;
  onSaveBenchmarkSnapshot: () => void;
}

export const BenchmarkView: React.FC<BenchmarkViewProps> = ({
  benchmark,
  buildName,
  onSaveBenchmarkSnapshot,
}) => {
  const subsystems = [
    { label: 'Processamento (CPU)', score: benchmark.cpuScore },
    { label: 'Desempenho Gráfico (GPU)', score: benchmark.gpuScore },
    { label: 'Memória RAM & Banda', score: benchmark.ramScore },
    { label: 'Velocidade de Armazenamento', score: benchmark.storageScore },
    { label: 'Eficiência Térmica', score: benchmark.coolingScore },
    { label: 'Eficiência Energética', score: benchmark.efficiencyScore },
    { label: 'Equilíbrio do Conjunto', score: benchmark.balanceScore },
  ];

  const activities = [
    { label: 'Jogos Competitivos (1080p)', score: benchmark.activityScores.competitive1080p, desc: 'Altas taxas de quadros e 1% Low' },
    { label: 'Jogos AAA Alta Qualidade', score: benchmark.activityScores.aaaHighQuality, desc: '1440p / 4K com recursos avançados' },
    { label: 'Produtividade & Edição', score: benchmark.activityScores.productivityEditing, desc: 'Renderização, compilação e multitarefa' },
    { label: 'Estudo & Uso Geral', score: benchmark.activityScores.studyGeneral, desc: 'Agilidade no boot, navegador e escritório' },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Header Overall Score Banner */}
      <div className="bg-[#0F172A] border border-sky-500/30 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-sky-500/15 border border-sky-400/40 flex items-center justify-center shrink-0">
            <Award className="w-8 h-8 text-sky-400" />
          </div>
          <div>
            <div className="text-xs font-mono text-sky-300 uppercase tracking-wider">
              HardLab Benchmark · Índice Sintético Calibrado
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold font-mono text-slate-100 mt-0.5">
              {benchmark.overallScore.toLocaleString('pt-BR')} <span className="text-sm font-normal text-slate-400">/ 10.000 pts</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">Configuração avaliada: {buildName}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSaveBenchmarkSnapshot}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold transition cursor-pointer"
        >
          <Save className="w-4 h-4" />
          Salvar Configuração & Benchmark
        </button>
      </div>

      {/* Activity-Contextual Scores */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {activities.map((a) => (
          <div key={a.label} className="bg-[#0F172A] border border-slate-800 rounded-xl p-4">
            <div className="text-xs font-semibold text-slate-200">{a.label}</div>
            <div className="text-2xl font-extrabold font-mono text-sky-300 mt-1">{a.score}/100</div>
            <div className="h-2 rounded bg-slate-950 overflow-hidden mt-2">
              <div
                className={`h-full rounded ${
                  a.score >= 75 ? 'bg-emerald-400' : a.score >= 48 ? 'bg-sky-400' : 'bg-amber-400'
                }`}
                style={{ width: `${a.score}%` }}
              />
            </div>
            <div className="text-[11px] text-slate-400 mt-1.5">{a.desc}</div>
          </div>
        ))}
      </div>

      {/* Subsystems + Contextual Bottleneck Analysis */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-[#0F172A] border border-slate-800 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <Gauge className="w-4 h-4 text-sky-400" />
            Pontuação por Subsistema
          </h3>
          <div className="space-y-2.5">
            {subsystems.map((sub) => (
              <div key={sub.label} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">{sub.label}</span>
                  <span className="font-mono font-bold text-slate-100">{sub.score}/100</span>
                </div>
                <div className="h-2 rounded bg-slate-950 overflow-hidden">
                  <div
                    className={`h-full rounded ${
                      sub.score >= 75 ? 'bg-emerald-400' : sub.score >= 45 ? 'bg-sky-400' : 'bg-amber-400'
                    }`}
                    style={{ width: `${sub.score}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#0F172A] border border-slate-800 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <Cpu className="w-4 h-4 text-sky-400" />
            Análise Contextual de Gargalos (Por Cenário de Uso)
          </h3>
          <p className="text-xs text-slate-400">
            Um gargalo nunca é um número fixo: ele muda conforme resolução, qualidade gráfica e tipo de tarefa executada.
          </p>
          <div className="space-y-2.5">
            {benchmark.bottlenecks.map((b) => (
              <div
                key={b.workload}
                className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-100">{b.workload}</span>
                  <span
                    className={`text-[11px] font-mono font-semibold ${
                      b.severity === 'balanced'
                        ? 'text-emerald-300'
                        : b.severity === 'moderate'
                          ? 'text-amber-300'
                          : 'text-red-400'
                    }`}
                  >
                    Limitador: {b.primaryLimiter}
                  </span>
                </div>
                <p className="text-xs text-slate-300">{b.explanation}</p>
                <p className="text-xs text-sky-300">Dica de evolução: {b.upgradeAdvice}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Strengths, Limitations & Upgrades */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-4 space-y-2">
          <h3 className="text-xs font-bold text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            Pontos Fortes
          </h3>
          {benchmark.strengths.length === 0 ? (
            <p className="text-xs text-slate-400">Complete a montagem para identificar pontos fortes.</p>
          ) : (
            <ul className="space-y-1.5 text-xs text-slate-300">
              {benchmark.strengths.map((s) => (
                <li key={s}>• {s}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-4 space-y-2">
          <h3 className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" />
            Limitações Atuais
          </h3>
          {benchmark.limitations.length === 0 ? (
            <p className="text-xs text-emerald-300">Nenhuma limitação crítica encontrada nesta montagem.</p>
          ) : (
            <ul className="space-y-1.5 text-xs text-slate-300">
              {benchmark.limitations.map((l) => (
                <li key={l}>• {l}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-4 space-y-2">
          <h3 className="text-xs font-bold text-sky-300 uppercase tracking-wider flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4" />
            Sugestões de Upgrade
          </h3>
          <ul className="space-y-1.5 text-xs text-slate-300">
            {benchmark.upgradeSuggestions.map((u) => (
              <li key={u}>• {u}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
