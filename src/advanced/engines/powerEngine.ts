import {
  getCooler,
  getCpu,
  getFan,
  getGpu,
  getMotherboard,
  getPsu,
  getRam,
  getStorage,
} from '../catalog';
import type { AdvancedBuildState, PowerReport } from '../types';

function interpolatePsuEfficiency(
  loadRatio: number,
  eff20: number,
  eff50: number,
  eff100: number
): number {
  const clamped = Math.max(0.05, Math.min(1.1, loadRatio));
  if (clamped <= 0.2) {
    // Low load drop-off below 20%
    return Math.max(0.72, eff20 - (0.2 - clamped) * 0.45);
  }
  if (clamped <= 0.5) {
    const t = (clamped - 0.2) / 0.3;
    return eff20 + (eff50 - eff20) * t;
  }
  const t = Math.min(1, (clamped - 0.5) / 0.5);
  return eff50 + (eff100 - eff50) * t;
}

export function evaluatePower(build: AdvancedBuildState): PowerReport {
  const cpu = getCpu(build.cpuId);
  const mb = getMotherboard(build.motherboardId);
  const gpu = getGpu(build.gpuId);
  const psu = getPsu(build.psuId);
  const cooler = getCooler(build.coolerId);
  const rams = build.ramIds.map((id) => getRam(id)).filter((r): r is NonNullable<typeof r> => Boolean(r));
  const storages = build.storageIds.map((id) => getStorage(id)).filter((s): s is NonNullable<typeof s> => Boolean(s));

  const ecoMult = build.bios.ecoPowerLimit ? 0.82 : 1.0;

  // Component base wattage profiles (DC)
  const cpuIdle = cpu ? Math.round(12 + cpu.tdpWatts * 0.14) : 0;
  const cpuGame = cpu ? Math.round((cpu.tdpWatts * 0.72 + cpu.maxTurboWatts * 0.28) * ecoMult) : 0;
  const cpuPro = cpu ? Math.round((cpu.tdpWatts * 0.45 + cpu.maxTurboWatts * 0.55) * ecoMult) : 0;
  const cpuPeak = cpu ? Math.round(cpu.maxTurboWatts * ecoMult) : 0;

  const gpuIdle = gpu ? Math.round(10 + gpu.tgpWatts * 0.05) : cpu?.hasIntegratedGraphics ? 6 : 0;
  const gpuGame = gpu ? Math.round(gpu.tgpWatts * 0.94) : cpu?.hasIntegratedGraphics ? 18 : 0;
  const gpuPro = gpu ? Math.round(gpu.tgpWatts * 0.68) : cpu?.hasIntegratedGraphics ? 14 : 0;
  const gpuPeak = gpu ? Math.round(gpu.tgpWatts * 1.05) : cpu?.hasIntegratedGraphics ? 22 : 0;

  const mbBase = mb ? (mb.vrmTier === 'high' ? 42 : mb.vrmTier === 'mid' ? 32 : 24) : 0;
  const ramModules = rams.reduce((sum, r) => sum + r.modules, 0);
  const ramWatts = ramModules * (build.bios.xmpExpoEnabled ? 4.2 : 3.2);
  const storageWatts = storages.reduce((sum, s) => sum + s.powerWatts, 0);
  const coolerWatts = cooler
    ? cooler.coolerType === 'aio_360'
      ? 14
      : cooler.coolerType === 'aio_240'
        ? 11
        : cooler.coolerType === 'air_dual_tower'
          ? 5
          : 3.5
    : 0;
  const fansWatts = build.fans.reduce((sum, f) => {
    const part = getFan(f.partId);
    return sum + (part?.powerWatts ?? 1.5);
  }, 0);

  const platformIdle = Math.round(mbBase * 0.65 + ramWatts * 0.6 + storageWatts * 0.45 + coolerWatts * 0.5 + fansWatts * 0.45);
  const platformActive = Math.round(mbBase + ramWatts + storageWatts + coolerWatts + fansWatts);

  const idleWatts = Math.round(cpuIdle + gpuIdle + platformIdle);
  const gamingWatts = Math.round(cpuGame + gpuGame + platformActive);
  const productivityWatts = Math.round(cpuPro + gpuPro + platformActive);
  const peakWatts = Math.round(cpuPeak + gpuPeak + platformActive + 15);

  const activeLoadWatts =
    build.loadProfile === 'idle'
      ? idleWatts
      : build.loadProfile === 'gaming'
        ? gamingWatts
        : build.loadProfile === 'productivity'
          ? productivityWatts
          : peakWatts;

  const psuNominalWatts = psu?.wattage ?? 0;
  const loadRatio = psuNominalWatts > 0 ? activeLoadWatts / psuNominalWatts : 0;

  const efficiencyRatio = psu
    ? interpolatePsuEfficiency(loadRatio, psu.efficiencyAt20, psu.efficiencyAt50, psu.efficiencyAt100)
    : 0.85;
  const efficiencyPct = Math.round(efficiencyRatio * 1000) / 10;
  const wallDrawWatts = activeLoadWatts > 0 ? Math.round(activeLoadWatts / efficiencyRatio) : 0;

  const headroomWatts = psuNominalWatts - peakWatts;
  const headroomPct = psuNominalWatts > 0 ? Math.round((headroomWatts / psuNominalWatts) * 100) : 0;

  // Calibrated synthetic perf-per-watt metric
  const combinedPerf = (cpu?.gamingIndex ?? 0) * 0.35 + (gpu?.rasterPerfIndex ?? (cpu?.hasIntegratedGraphics ? 18 : 0)) * 0.65;
  const perfPerWatt = gamingWatts > 0 ? Math.round((combinedPerf / gamingWatts) * 100) / 100 : 0;

  let status: PowerReport['status'] = 'optimal';
  const notes: string[] = [];

  if (!psu) {
    status = 'missing';
    notes.push('Nenhuma fonte de alimentação instalada na configuração.');
  } else if (peakWatts > psuNominalWatts * 0.98) {
    status = 'insufficient';
    notes.push(
      `Consumo de pico (${peakWatts}W) excede a capacidade nominal segura da fonte (${psuNominalWatts}W). Risco de desligamento por proteção OPP.`
    );
  } else if (headroomPct < 18) {
    status = 'tight';
    notes.push(
      `Fonte adequada para ligar, mas com pouca folga (${headroomPct}% livre em carga máxima). Fontes trabalham com melhor eficiência perto de 50% de carga.`
    );
  } else {
    notes.push(
      `Boa margem energética (${headroomPct}% livre em pico). A certificação ${psu.efficiencyRating} reduz perdas em calor na tomada (${wallDrawWatts}W AC para ${activeLoadWatts}W DC).`
    );
  }

  if (psu) {
    notes.push(
      'Lembrete técnico: potência nominal (W) indica quanto a fonte entrega aos componentes; eficiência (%) indica quanto da energia puxada da tomada é aproveitada sem virar calor.'
    );
  }

  const activeCpuW =
    build.loadProfile === 'idle'
      ? cpuIdle
      : build.loadProfile === 'gaming'
        ? cpuGame
        : build.loadProfile === 'productivity'
          ? cpuPro
          : cpuPeak;
  const activeGpuW =
    build.loadProfile === 'idle'
      ? gpuIdle
      : build.loadProfile === 'gaming'
        ? gpuGame
        : build.loadProfile === 'productivity'
          ? gpuPro
          : gpuPeak;

  return {
    idleWatts,
    gamingWatts,
    productivityWatts,
    peakWatts,
    activeLoadWatts,
    psuNominalWatts,
    efficiencyPct,
    wallDrawWatts,
    headroomWatts,
    headroomPct,
    perfPerWatt,
    status,
    breakdown: [
      { label: 'Processador (CPU)', watts: activeCpuW },
      { label: 'Placa de Vídeo (GPU)', watts: activeGpuW },
      { label: 'Placa-mãe e VRM', watts: Math.round(mbBase * (build.loadProfile === 'idle' ? 0.65 : 1)) },
      { label: 'Memória RAM e SSD/HD', watts: Math.round(ramWatts + storageWatts) },
      { label: 'Refrigeração e Ventoinhas', watts: Math.round(coolerWatts + fansWatts) },
    ],
    notes,
  };
}
