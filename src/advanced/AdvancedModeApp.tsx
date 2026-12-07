import React, { useCallback, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Cpu,
  FolderOpen,
  Layers,
  Monitor,
  Settings,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { BrandLogo } from '../components/BrandLogo';
import {
  STARTER_PRESETS,
  createEmptyAdvancedBuild,
} from './catalog';
import {
  addCaseFan,
  applyThermalPastePattern,
  connectAllRequiredCables,
  installPart,
  removeCaseFan,
  removePart,
  toggleFanDirection,
} from './engines/assemblyEngine';
import { evaluateBootDiagnostics } from './engines/bootBiosEngine';
import { evaluateCompatibility } from './engines/compatibilityEngine';
import { evaluateBenchmark } from './engines/performanceEngine';
import { evaluatePower } from './engines/powerEngine';
import { evaluateThermals } from './engines/thermalEngine';
import {
  deleteSavedBuild,
  loadSavedBuilds,
  renameSavedBuild,
  saveBuildRecord,
} from './storage/savedBuilds';
import type {
  AdvancedBuildState,
  AdvancedWorkspaceTab,
  BiosConfig,
  DisplaySettings,
  HardwareCategory,
  SavedBuildRecord,
  ThermalPastePattern,
} from './types';
import { AdvancedWorkbenchView } from './components/AdvancedWorkbenchView';
import { BenchmarkView } from './components/BenchmarkView';
import { BiosView } from './components/BiosView';
import { CatalogView } from './components/CatalogView';
import { CompatibilityView } from './components/CompatibilityView';
import { PowerView } from './components/PowerView';
import { SavedBuildsView } from './components/SavedBuildsView';
import { ThermalView } from './components/ThermalView';
import { VirtualOsView } from './components/VirtualOsView';

interface AdvancedModeAppProps {
  muted: boolean;
  onToggleMute: () => void;
  onExitToMenu: () => void;
}

const TABS: { id: AdvancedWorkspaceTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'workshop', label: 'Oficina', icon: Wrench },
  { id: 'catalog', label: 'Catálogo', icon: Layers },
  { id: 'compatibility', label: 'Compatibilidade', icon: ShieldCheck },
  { id: 'cooling', label: 'Refrigeração', icon: Wind },
  { id: 'power', label: 'Energia', icon: Zap },
  { id: 'bios', label: 'BIOS', icon: Settings },
  { id: 'os', label: 'OS & FPS', icon: Monitor },
  { id: 'benchmark', label: 'Benchmark', icon: Award },
  { id: 'saved', label: 'Salvos', icon: FolderOpen },
];

export const AdvancedModeApp: React.FC<AdvancedModeAppProps> = ({
  muted,
  onToggleMute,
  onExitToMenu,
}) => {
  // Start with the Balanced 1440p AM5 preset so students immediately see a real, high-fidelity PC ready to inspect, modify, tear down, or test!
  const [build, setBuild] = useState<AdvancedBuildState>(() =>
    JSON.parse(JSON.stringify(STARTER_PRESETS[1].build))
  );
  const [activeTab, setActiveTab] = useState<AdvancedWorkspaceTab>('workshop');
  const [catalogCategory, setCatalogCategory] = useState<HardwareCategory>('cpu');
  const [lowFxMode, setLowFxMode] = useState(false);
  const [savedRecords, setSavedRecords] = useState<SavedBuildRecord[]>(() => loadSavedBuilds());
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ severity: 'success' | 'warning' | 'error'; text: string } | null>(null);

  const showToast = useCallback((severity: 'success' | 'warning' | 'error', text: string) => {
    setToast({ severity, text });
  }, []);

  const compat = useMemo(() => evaluateCompatibility(build), [build]);
  const power = useMemo(() => evaluatePower(build), [build]);
  const thermal = useMemo(() => evaluateThermals(build), [build]);
  const boot = useMemo(() => evaluateBootDiagnostics(build), [build]);
  const benchmark = useMemo(() => evaluateBenchmark(build), [build]);

  const handleInstallPart = useCallback(
    (partId: string, force?: boolean) => {
      const res = installPart(build, partId, { force });
      if (res.ok) {
        soundEngine.playSnapSuccess(false);
        setBuild(res.build);
        showToast(res.severity, res.message);
      } else {
        soundEngine.playError();
        showToast('error', res.message);
      }
    },
    [build, showToast]
  );

  const handleRemovePart = useCallback(
    (category: HardwareCategory, indexOrUid?: number | string) => {
      const res = removePart(build, category, indexOrUid);
      if (res.ok) {
        soundEngine.playPickup();
        setBuild(res.build);
        showToast('success', res.message);
      } else {
        soundEngine.playError();
        showToast('error', res.message);
      }
    },
    [build, showToast]
  );

  const handleOpenCatalogFor = useCallback((category: HardwareCategory) => {
    setCatalogCategory(category);
    setActiveTab('catalog');
  }, []);

  const handleApplyPaste = useCallback(
    (pattern: ThermalPastePattern, pasteId?: string) => {
      soundEngine.playSnapSuccess(false);
      setBuild((prev) => applyThermalPastePattern(prev, pattern, pasteId));
      showToast(
        pattern === 'none' ? 'warning' : 'success',
        pattern === 'none'
          ? 'Pasta térmica removida: monitore o impacto na temperatura da CPU.'
          : `Pasta térmica aplicada (${pattern === 'pea' ? 'gota central' : pattern === 'cross' ? 'padrão X' : 'excesso'}).`
      );
    },
    [showToast]
  );

  const handleToggleCable = useCallback((key: keyof AdvancedBuildState['cablesConnected']) => {
    soundEngine.playSnapSuccess(true);
    setBuild((prev) => ({
      ...prev,
      cablesConnected: {
        ...prev.cablesConnected,
        [key]: !prev.cablesConnected[key],
      },
    }));
  }, []);

  const handleConnectAllCables = useCallback(() => {
    soundEngine.playSnapSuccess(true);
    setBuild((prev) => connectAllRequiredCables(prev));
    showToast('success', 'Todos os cabos internos, de vídeo e alimentação AC foram conectados.');
  }, [showToast]);

  const handleAddFan = useCallback(
    (fanPartId: string) => {
      const res = addCaseFan(build, fanPartId);
      if (res.ok) {
        soundEngine.playSnapSuccess(false);
        setBuild(res.build);
        showToast('success', res.message);
      } else {
        soundEngine.playError();
        showToast('error', res.message);
      }
    },
    [build, showToast]
  );

  const handleRemoveFan = useCallback((uid: string) => {
    soundEngine.playPickup();
    setBuild((prev) => removeCaseFan(prev, uid).build);
  }, []);

  const handleToggleFanDirection = useCallback((uid: string) => {
    soundEngine.playPickup();
    setBuild((prev) => toggleFanDirection(prev, uid));
  }, []);

  const handleLoadPreset = useCallback(
    (presetId: string) => {
      const preset = STARTER_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      soundEngine.playSnapSuccess(false);
      setBuild(JSON.parse(JSON.stringify(preset.build)));
      setActiveRecordId(null);
      showToast('success', `Preset carregado: ${preset.label}.`);
    },
    [showToast]
  );

  const handleResetBuild = useCallback(() => {
    soundEngine.playPickup();
    setBuild(createEmptyAdvancedBuild());
    setActiveRecordId(null);
    showToast('warning', 'Bancada limpa! Comece instalando uma placa-mãe no Catálogo.');
  }, [showToast]);

  const handleUpdateBios = useCallback(
    (patch: Partial<BiosConfig>) => {
      soundEngine.playPickup();
      setBuild((prev) => ({ ...prev, bios: { ...prev.bios, ...patch } }));
      if (patch.biosUpdated) {
        showToast('success', 'BIOS atualizada com sucesso (BIOS Flashback concluído).');
      }
    },
    [showToast]
  );

  const handleRestoreBiosDefaults = useCallback(() => {
    soundEngine.playPickup();
    setBuild((prev) => ({
      ...prev,
      bios: {
        ...prev.bios,
        xmpExpoEnabled: false,
        fanCurve: 'balanced',
        ecoPowerLimit: false,
      },
    }));
    showToast('warning', 'Configurações padrão da UEFI restauradas.');
  }, [showToast]);

  const handleUpdateDisplay = useCallback((patch: Partial<DisplaySettings>) => {
    setBuild((prev) => ({ ...prev, display: { ...prev.display, ...patch } }));
  }, []);

  const handleSaveNewBuild = useCallback(
    (name: string) => {
      const updated = saveBuildRecord(savedRecords, build, name, benchmark);
      setSavedRecords(updated);
      setActiveRecordId(updated[0]?.id ?? null);
      setBuild((prev) => ({ ...prev, buildName: name.trim() || prev.buildName }));
      showToast('success', `Configuração "${name.trim() || build.buildName}" salva com sucesso.`);
    },
    [savedRecords, build, benchmark, showToast]
  );

  const handleUpdateExistingBuild = useCallback(
    (id: string, name: string) => {
      const updated = saveBuildRecord(savedRecords, build, name, benchmark, id);
      setSavedRecords(updated);
      showToast('success', 'Montagem salva atualizada com novo histórico de upgrades.');
    },
    [savedRecords, build, benchmark, showToast]
  );

  const handleLoadSaved = useCallback(
    (record: SavedBuildRecord) => {
      setBuild(JSON.parse(JSON.stringify(record.build)));
      setActiveRecordId(record.id);
      setActiveTab('workshop');
      showToast('success', `Configuração "${record.name}" carregada na Oficina.`);
    },
    [showToast]
  );

  return (
    <div className="min-h-screen bg-[#070B14] text-[#F1F5F9] flex flex-col">
      {/* Unified Single-Row Top Header */}
      <header className="sticky top-0 z-40 border-b border-slate-800/90 bg-[#0B1220]/95 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onExitToMenu}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700/80 text-xs font-semibold transition cursor-pointer"
              title="Voltar à seleção de modos"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Modos
            </button>
            <BrandLogo variant="header" theme="dark" />
            <span className="hidden sm:inline-block text-xs font-mono text-sky-400 border-l border-slate-700 pl-3">
              MODO AVANÇADO 2.0
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* School PC Low-FX Toggle */}
            <button
              type="button"
              onClick={() => setLowFxMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                lowFxMode
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                  : 'bg-slate-900 border-slate-700/80 text-slate-300 hover:bg-slate-800'
              }`}
              title="Reduz animações pesadas para melhor fluidez em computadores escolares"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{lowFxMode ? 'Modo Leve: ON' : 'Modo Leve'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Ativar áudio' : 'Silenciar áudio'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-slate-500" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Workspace Navigation Tabs */}
        <div className="border-t border-slate-800/70 bg-[#090F1D]">
          <nav
            aria-label="Áreas do Modo Avançado"
            className="max-w-[1440px] mx-auto px-3 sm:px-5 py-1.5 flex items-center gap-1 overflow-x-auto"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              const badgeCount =
                tab.id === 'compatibility' && compat.issues.length > 0 ? compat.issues.length : null;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-adv-tab={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                    isActive
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {badgeCount !== null && (
                    <span
                      className={`px-1.5 py-0.2 rounded font-mono text-[10px] font-bold ${
                        compat.status === 'red'
                          ? 'bg-red-500 text-white'
                          : 'bg-amber-400 text-slate-950'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Live Feedback Toast Strip */}
      {toast && (
        <div className="max-w-[1440px] w-full mx-auto px-3 sm:px-5 pt-3">
          <div
            role="status"
            className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border text-xs sm:text-sm ${
              toast.severity === 'error'
                ? 'bg-red-950/50 border-red-500/45 text-red-200'
                : toast.severity === 'warning'
                  ? 'bg-amber-950/50 border-amber-500/45 text-amber-200'
                  : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {toast.severity === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              ) : (
                <AlertCircle
                  className={`w-4 h-4 shrink-0 ${
                    toast.severity === 'error' ? 'text-red-400' : 'text-amber-400'
                  }`}
                />
              )}
              <span>{toast.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-xs opacity-75 hover:opacity-100 shrink-0 cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {/* Active Workspace Main Content */}
      <main className="max-w-[1440px] w-full mx-auto px-3 sm:px-5 py-4 flex-1">
        {activeTab === 'workshop' && (
          <AdvancedWorkbenchView
            build={build}
            compat={compat}
            power={power}
            thermal={thermal}
            boot={boot}
            lowFxMode={lowFxMode}
            onRemovePart={handleRemovePart}
            onOpenCatalogFor={handleOpenCatalogFor}
            onApplyPaste={handleApplyPaste}
            onToggleCable={handleToggleCable}
            onConnectAllCables={handleConnectAllCables}
            onToggleFanDirection={handleToggleFanDirection}
            onRemoveFan={handleRemoveFan}
            onAddDefaultFan={() => handleAddFan('fan_arctic_p12')}
            onLoadPreset={handleLoadPreset}
            onResetBuild={handleResetBuild}
            onSetGuidance={(lvl) => setBuild((prev) => ({ ...prev, guidanceLevel: lvl }))}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'catalog' && (
          <CatalogView
            build={build}
            activeCategory={catalogCategory}
            onSelectCategory={setCatalogCategory}
            onInstallPart={handleInstallPart}
            onUpdateBudget={(budgetLimitBrl) => setBuild((prev) => ({ ...prev, budgetLimitBrl }))}
          />
        )}

        {activeTab === 'compatibility' && (
          <CompatibilityView
            report={compat}
            onNavigateTab={setActiveTab}
            onOpenCatalogFor={handleOpenCatalogFor}
          />
        )}

        {activeTab === 'cooling' && (
          <ThermalView
            build={build}
            thermal={thermal}
            lowFxMode={lowFxMode}
            onSetLoadProfile={(loadProfile) => setBuild((prev) => ({ ...prev, loadProfile }))}
            onSetAmbientTemp={(ambientTempC) => setBuild((prev) => ({ ...prev, ambientTempC }))}
            onSetFanCurve={(fanCurve) => handleUpdateBios({ fanCurve })}
            onAddFan={handleAddFan}
            onRemoveFan={handleRemoveFan}
            onToggleFanDirection={handleToggleFanDirection}
          />
        )}

        {activeTab === 'power' && (
          <PowerView
            build={build}
            power={power}
            onSetLoadProfile={(loadProfile) => setBuild((prev) => ({ ...prev, loadProfile }))}
            onOpenPsuCatalog={() => handleOpenCatalogFor('psu')}
          />
        )}

        {activeTab === 'bios' && (
          <BiosView
            build={build}
            compat={compat}
            thermal={thermal}
            onUpdateBios={handleUpdateBios}
            onRestoreBiosDefaults={handleRestoreBiosDefaults}
            onOpenOs={() => setActiveTab('os')}
          />
        )}

        {activeTab === 'os' && (
          <VirtualOsView
            build={build}
            boot={boot}
            thermal={thermal}
            power={power}
            benchmark={benchmark}
            lowFxMode={lowFxMode}
            onUpdateDisplay={handleUpdateDisplay}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'benchmark' && (
          <BenchmarkView
            benchmark={benchmark}
            buildName={build.buildName}
            onSaveBenchmarkSnapshot={() => {
              handleSaveNewBuild(build.buildName);
              setActiveTab('saved');
            }}
          />
        )}

        {activeTab === 'saved' && (
          <SavedBuildsView
            records={savedRecords}
            activeBuildName={build.buildName}
            activeRecordId={activeRecordId}
            onSaveNew={handleSaveNewBuild}
            onUpdateExisting={handleUpdateExistingBuild}
            onLoadRecord={handleLoadSaved}
            onRenameRecord={(id, name) => setSavedRecords((prev) => renameSavedBuild(prev, id, name))}
            onDeleteRecord={(id) => {
              setSavedRecords((prev) => deleteSavedBuild(prev, id));
              if (activeRecordId === id) setActiveRecordId(null);
            }}
          />
        )}
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-slate-900 bg-[#060A12] py-2.5 px-4 text-center text-[11px] text-slate-500 font-mono">
        <span className="inline-flex items-center gap-1.5">
          <Cpu className="w-3.5 h-3.5 text-sky-500/70" />
          HardLab — Laboratório Virtual de Hardware · Aprenda. Conecte. Monte.
        </span>
      </footer>
    </div>
  );
};
