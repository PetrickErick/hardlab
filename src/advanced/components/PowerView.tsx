import React from 'react';
import { AlertTriangle, BatteryCharging, CheckCircle2, Info, PlugZap, Zap } from 'lucide-react';
import { getPsu } from '../catalog';
import type { AdvancedBuildState, LoadProfile, PowerReport } from '../types';

interface PowerViewProps {
  build: AdvancedBuildState;
  power: PowerReport;
  onSetLoadProfile: (profile: LoadProfile) => void;
  onOpenPsuCatalog: () => void;
}

export const PowerView: React.FC<PowerViewProps> = ({
  build,
  power,
  onSetLoadProfile,
  onOpenPsuCatalog,
}) => {
  const psu = getPsu(build.psuId);
  const heatLossWatts = Math.max(0, power.wallDrawWatts - power.activeLoadWatts);
  const maxChartWatts = Math.max(power.psuNominalWatts || 600, power.peakWatts + 80);

  const profiles: { id: LoadProfile; label: string; watts: number }[] = [
    { id: 'idle', label: 'Repouso', watts: power.idleWatts },
    { id: 'gaming', label: 'Jogos', watts: power.gamingWatts },
    { id: 'productivity', label: 'Produtividade', watts: power.productivityWatts },
    { id: 'stress', label: 'Pico / Estresse', watts: power.peakWatts },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <Zap className="w-4 h-4 text-sky-400" />
            Demanda Interna (DC)
          </div>
          <div className="text-2xl font-bold font-mono text-slate-100 mt-1">{power.activeLoadWatts} W</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Pico máximo: {power.peakWatts} W</div>
        </div>

        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <PlugZap className="w-4 h-4 text-amber-400" />
            Consumo na Tomada (AC)
          </div>
          <div className="text-2xl font-bold font-mono text-amber-300 mt-1">{power.wallDrawWatts} W</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Perda em calor na fonte: {heatLossWatts} W ({power.efficiencyPct}% efic.)
          </div>
        </div>

        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <BatteryCharging className="w-4 h-4 text-emerald-400" />
            Margem da Fonte
          </div>
          <div
            className={`text-2xl font-bold font-mono mt-1 ${
              power.status === 'insufficient' || power.status === 'missing'
                ? 'text-red-400'
                : power.status === 'tight'
                  ? 'text-amber-300'
                  : 'text-emerald-300'
            }`}
          >
            {psu ? `${power.headroomPct}% (${power.headroomWatts}W)` : 'Sem fonte'}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {psu ? `${psu.wattage}W · ${psu.efficiencyRating}` : 'Instale uma PSU'}
          </div>
        </div>

        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Desempenho por Watt</div>
          <div className="text-2xl font-bold font-mono text-sky-300 mt-1">{power.perfPerWatt} pts/W</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Índice calibrado em carga de jogos</div>
        </div>
      </div>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Load Profiles vs PSU Capacity */}
        <div className="lg:col-span-7 bg-[#0F172A] border border-slate-800 rounded-xl p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-100">Consumo por Cenário de Uso vs Capacidade da PSU</h2>
              <p className="text-xs text-slate-400">Clique em um cenário para atualizar toda a simulação energética e térmica.</p>
            </div>
            <button
              type="button"
              onClick={onOpenPsuCatalog}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/35 cursor-pointer"
            >
              Trocar Fonte
            </button>
          </div>

          <div className="space-y-3 mt-1">
            {profiles.map((p) => {
              const pct = Math.min(100, (p.watts / maxChartWatts) * 100);
              const psuLinePct = power.psuNominalWatts > 0 ? Math.min(100, (power.psuNominalWatts / maxChartWatts) * 100) : 0;
              const exceeds = power.psuNominalWatts > 0 && p.watts > power.psuNominalWatts;
              const active = build.loadProfile === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSetLoadProfile(p.id)}
                  className={`w-full text-left p-2.5 rounded-lg border transition cursor-pointer ${
                    active ? 'bg-slate-800/80 border-sky-500/50' : 'bg-slate-900/50 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-slate-200">{p.label}</span>
                    <span className={`font-mono font-bold ${exceeds ? 'text-red-400' : 'text-sky-300'}`}>
                      {p.watts} W DC
                    </span>
                  </div>
                  <div className="relative h-3 rounded bg-slate-950 overflow-hidden">
                    <div
                      className={`h-full rounded transition-all ${
                        exceeds ? 'bg-red-500' : active ? 'bg-sky-400' : 'bg-sky-600/80'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                    {psuLinePct > 0 && (
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-emerald-400"
                        style={{ left: `${psuLinePct}%` }}
                        title={`Capacidade nominal da fonte: ${power.psuNominalWatts}W`}
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
          {psu && (
            <div className="text-[11px] text-emerald-300 font-mono flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-0.5 bg-emerald-400" />
              Linha verde: capacidade nominal de {psu.wattage}W ({psu.name})
            </div>
          )}
        </div>

        {/* Component Breakdown & Educational Efficiency Box */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-4">
            <h3 className="text-sm font-bold text-slate-100 mb-3">Consumo por Subsistema (Carga Ativa)</h3>
            <div className="space-y-2.5">
              {power.breakdown.map((row) => {
                const share = power.activeLoadWatts > 0 ? Math.round((row.watts / power.activeLoadWatts) * 100) : 0;
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-300">{row.label}</span>
                      <span className="font-mono text-slate-200">
                        {row.watts} W <span className="text-slate-500">({share}%)</span>
                      </span>
                    </div>
                    <div className="h-2 rounded bg-slate-950 overflow-hidden">
                      <div className="h-full bg-sky-500/80 rounded" style={{ width: `${share}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-4 space-y-2">
            <h3 className="text-xs font-bold text-sky-300 uppercase tracking-wider flex items-center gap-1.5">
              <Info className="w-4 h-4" />
              Diagnóstico Energético & Eficiência 80 PLUS
            </h3>
            {power.notes.map((note) => (
              <div key={note} className="flex items-start gap-2 text-xs text-slate-300">
                {power.status === 'insufficient' || power.status === 'missing' ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                )}
                <span>{note}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
