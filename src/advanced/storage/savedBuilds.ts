import { calculateBuildPriceBrl, getPartById } from '../catalog';
import type {
  AdvancedBuildState,
  BenchmarkResult,
  SavedBuildRecord,
  UpgradeHistoryEntry,
} from '../types';

const STORAGE_KEY = 'hardlab_v2_saved_builds';

function getStorageSafe(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadSavedBuilds(): SavedBuildRecord[] {
  const store = getStorageSafe();
  if (!store) return [];
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as SavedBuildRecord[];
  } catch {
    return [];
  }
}

export function persistSavedBuilds(records: SavedBuildRecord[]): void {
  const store = getStorageSafe();
  if (!store) return;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Quota or private mode
  }
}

export function diffBuildChanges(prev: AdvancedBuildState, next: AdvancedBuildState): string[] {
  const changes: string[] = [];
  const compareSingle = (label: string, a: string | null, b: string | null) => {
    if (a !== b) {
      const nameA = a ? (getPartById(a)?.name ?? a) : 'Nenhum';
      const nameB = b ? (getPartById(b)?.name ?? b) : 'Nenhum';
      changes.push(`${label}: ${nameA} → ${nameB}`);
    }
  };
  compareSingle('Gabinete', prev.caseId, next.caseId);
  compareSingle('Placa-mãe', prev.motherboardId, next.motherboardId);
  compareSingle('CPU', prev.cpuId, next.cpuId);
  compareSingle('Cooler', prev.coolerId, next.coolerId);
  compareSingle('GPU', prev.gpuId, next.gpuId);
  compareSingle('Fonte', prev.psuId, next.psuId);
  compareSingle('Monitor', prev.monitorId, next.monitorId);
  if (prev.ramIds.join(',') !== next.ramIds.join(',')) {
    changes.push(`Memória RAM atualizada (${next.ramIds.length} kit(s))`);
  }
  if (prev.storageIds.join(',') !== next.storageIds.join(',')) {
    changes.push(`Armazenamento atualizado (${next.storageIds.length} unidade(s))`);
  }
  if (prev.fans.length !== next.fans.length) {
    changes.push(`Ventoinhas: ${prev.fans.length} → ${next.fans.length}`);
  }
  if (prev.bios.xmpExpoEnabled !== next.bios.xmpExpoEnabled) {
    changes.push(`XMP/EXPO: ${next.bios.xmpExpoEnabled ? 'Ativado' : 'Desativado'}`);
  }
  return changes;
}

export function saveBuildRecord(
  records: SavedBuildRecord[],
  build: AdvancedBuildState,
  name: string,
  benchmark?: BenchmarkResult,
  existingId?: string
): SavedBuildRecord[] {
  const cleanName = name.trim() || build.buildName || 'Montagem HardLab';
  const totalPriceRefBrl = calculateBuildPriceBrl(build);
  const now = new Date().toISOString();
  const buildClone: AdvancedBuildState = JSON.parse(JSON.stringify({ ...build, buildName: cleanName }));

  if (existingId) {
    const updated = records.map((rec) => {
      if (rec.id !== existingId) return rec;
      const diffs = diffBuildChanges(rec.build, buildClone);
      const scoreDelta =
        benchmark && rec.lastBenchmark
          ? benchmark.overallScore - rec.lastBenchmark.overallScore
          : undefined;
      const entry: UpgradeHistoryEntry = {
        timestamp: now,
        summary: diffs.length > 0 ? diffs.slice(0, 3).join(' · ') : 'Configuração atualizada',
        scoreDelta,
      };
      return {
        ...rec,
        name: cleanName,
        savedAt: now,
        totalPriceRefBrl,
        build: buildClone,
        lastBenchmark: benchmark ?? rec.lastBenchmark,
        upgradeHistory: [entry, ...rec.upgradeHistory].slice(0, 15),
      };
    });
    persistSavedBuilds(updated);
    return updated;
  }

  const newRecord: SavedBuildRecord = {
    id: `build_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    savedAt: now,
    totalPriceRefBrl,
    build: buildClone,
    lastBenchmark: benchmark,
    upgradeHistory: [
      {
        timestamp: now,
        summary: 'Configuração inicial salva',
      },
    ],
  };
  const next = [newRecord, ...records];
  persistSavedBuilds(next);
  return next;
}

export function renameSavedBuild(records: SavedBuildRecord[], id: string, newName: string): SavedBuildRecord[] {
  const clean = newName.trim();
  if (!clean) return records;
  const next = records.map((r) => (r.id === id ? { ...r, name: clean, build: { ...r.build, buildName: clean } } : r));
  persistSavedBuilds(next);
  return next;
}

export function deleteSavedBuild(records: SavedBuildRecord[], id: string): SavedBuildRecord[] {
  const next = records.filter((r) => r.id !== id);
  persistSavedBuilds(next);
  return next;
}
