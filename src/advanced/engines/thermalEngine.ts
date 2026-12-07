import {
  getCase,
  getCooler,
  getCpu,
  getFan,
  getGpu,
  getMotherboard,
  getStorage,
  getThermalPaste,
} from '../catalog';
import type { AdvancedBuildState, ThermalReport } from '../types';
import { evaluatePower } from './powerEngine';

export function evaluateThermals(build: AdvancedBuildState): ThermalReport {
  const pcCase = getCase(build.caseId);
  const cpu = getCpu(build.cpuId);
  const gpu = getGpu(build.gpuId);
  const mb = getMotherboard(build.motherboardId);
  const cooler = getCooler(build.coolerId);
  const paste = getThermalPaste(build.thermalPasteId);
  const storages = build.storageIds.map((id) => getStorage(id)).filter((s): s is NonNullable<typeof s> => Boolean(s));

  const power = evaluatePower(build);
  const ambientC = build.ambientTempC;

  // Fan curve multiplier from BIOS
  const curveFactor =
    build.bios.fanCurve === 'silent'
      ? 0.58
      : build.bios.fanCurve === 'balanced'
        ? 0.78
        : build.bios.fanCurve === 'performance'
          ? 0.92
          : 1.0;

  const loadScale =
    build.loadProfile === 'idle'
      ? 0.38
      : build.loadProfile === 'gaming'
        ? 0.84
        : build.loadProfile === 'productivity'
          ? 0.9
          : 1.0;

  const effectiveDuty = Math.min(1, Math.max(0.32, curveFactor * (0.45 + 0.55 * loadScale)));

  // Calculate intake & exhaust CFM across installed case fans (+ AIO radiator exhaust contribution)
  let intakeCfm = 0;
  let exhaustCfm = 0;
  let totalFanRpm = 0;
  let maxNoise = 22;

  for (const installedFan of build.fans) {
    const part = getFan(installedFan.partId);
    if (!part) continue;
    const cfm = part.airflowCfm * effectiveDuty;
    const rpm = Math.round(part.maxRpm * effectiveDuty);
    totalFanRpm += rpm;
    if (installedFan.direction === 'intake') {
      intakeCfm += cfm;
    } else {
      exhaustCfm += cfm;
    }
    maxNoise = Math.max(maxNoise, part.noiseMaxDba * (0.65 + 0.35 * effectiveDuty));
  }

  // AIO radiators mounted on top also exhaust warm air directly outside
  if (cooler && cooler.radiatorSizeMm > 0) {
    const aioExhaust = (cooler.radiatorSizeMm === 360 ? 85 : 58) * effectiveDuty;
    exhaustCfm += aioExhaust;
  }

  const avgFanRpm =
    build.fans.length > 0
      ? Math.round(totalFanRpm / build.fans.length)
      : cooler
        ? Math.round(cooler.maxRpm * effectiveDuty)
        : 0;

  const pressureDiff = intakeCfm - exhaustCfm;
  const pressureType: ThermalReport['pressureType'] =
    pressureDiff > 12 ? 'positive' : pressureDiff < -12 ? 'negative' : 'neutral';

  // Effective airflow score (0..100) depends on case airflowIndex, total exchange, AND intake/exhaust balance
  const caseAirflowIndex = pcCase?.airflowIndex ?? 0.75;
  const volumeBonus = pcCase ? Math.min(1.08, 0.88 + pcCase.internalVolumeLiters / 240) : 0.95;
  const totalExchangeCfm = intakeCfm + exhaustCfm;
  const balanceQuality =
    intakeCfm > 10 && exhaustCfm > 10
      ? 1.0 - Math.min(0.28, Math.abs(intakeCfm - exhaustCfm) / Math.max(40, totalExchangeCfm) * 0.45)
      : totalExchangeCfm > 0
        ? 0.58 // All intake or all exhaust traps pockets of hot air!
        : 0.25;

  const airflowScore = Math.round(
    Math.min(100, Math.max(8, (totalExchangeCfm / 170) * 65 * caseAirflowIndex * balanceQuality * volumeBonus + 18 * caseAirflowIndex))
  );

  // Case internal ambient temperature rises with total heat load divided by airflow quality
  const heatLoadW = power.activeLoadWatts;
  const caseDeltaC = heatLoadW * (0.048 - (airflowScore / 100) * 0.028);
  const caseInternalC = Math.round((ambientC + Math.max(2, caseDeltaC)) * 10) / 10;

  // CPU Thermal Calculation
  const cpuWatts = power.breakdown[0]?.watts ?? 0;
  const cpuTjMaxC = cpu?.tjMaxC ?? 95;
  let cpuTempC = caseInternalC + 6;
  const warnings: string[] = [];

  if (cpu) {
    if (!cooler) {
      // No cooler mounted -> rapid thermal shutdown!
      cpuTempC = Math.min(115, caseInternalC + cpuWatts * 1.45 + 32);
      warnings.push('Cooler ausente no processador! Superaquecimento crítico imediato.');
    } else {
      const noPaste = !paste || build.thermalPastePattern === 'none';
      let pasteDeltaC = 0;
      if (noPaste) {
        pasteDeltaC = 28;
        warnings.push('Sem pasta térmica aplicada: microbolhas de ar elevam drasticamente a temperatura entre CPU e dissipador.');
      } else {
        const patternAdj =
          build.thermalPastePattern === 'pea'
            ? 0
            : build.thermalPastePattern === 'cross'
              ? -0.8
              : 3.5; // excess paste slightly insulates
        pasteDeltaC = paste.tempBonusC + patternAdj;
        if (build.thermalPastePattern === 'excess') {
          warnings.push('Excesso de pasta térmica reduz levemente a eficiência da transferência de calor.');
        }
      }

      const coolerDutyBoost = 1.18 - effectiveDuty * 0.26; // Faster fan = lower thermal resistance
      const aioIntakeAdvantage = cooler.radiatorSizeMm > 0 ? -3.2 : 0;
      const effectiveR = cooler.thermalResistance * coolerDutyBoost * (noPaste ? 1.55 : 1.0);
      const overloadPenalty = cpuWatts > cooler.maxTdpWatts ? (cpuWatts - cooler.maxTdpWatts) * 0.18 : 0;

      cpuTempC =
        caseInternalC +
        cpuWatts * effectiveR +
        pasteDeltaC +
        aioIntakeAdvantage +
        overloadPenalty;
    }
  }
  cpuTempC = Math.round(Math.max(ambientC + 2, cpuTempC) * 10) / 10;

  // GPU Thermal Calculation
  const gpuWatts = power.breakdown[1]?.watts ?? 0;
  const gpuTjMaxC = 86;
  let gpuTempC = caseInternalC + 5;
  if (gpu) {
    const coolingFactor =
      gpu.coolingStyle === 'triple_flagship' ? 0.145 : gpu.coolingStyle === 'dual_standard' ? 0.175 : 0.205;
    const gpuFanBoost = 1.12 - effectiveDuty * 0.16;
    gpuTempC = caseInternalC + gpuWatts * coolingFactor * gpuFanBoost;
  }
  gpuTempC = Math.round(Math.max(ambientC + 2, gpuTempC) * 10) / 10;

  // VRM, RAM & Storage Temps
  const vrmFactor = mb?.vrmTier === 'high' ? 0.14 : mb?.vrmTier === 'mid' ? 0.21 : 0.30;
  const vrmTempC = Math.round((caseInternalC + cpuWatts * vrmFactor + 4) * 10) / 10;
  const ramTempC = Math.round((caseInternalC + (build.bios.xmpExpoEnabled ? 11 : 7)) * 10) / 10;
  const hasNvme = storages.some((s) => s.interfaceType === 'M.2 NVMe');
  const storageTempC = Math.round((caseInternalC + (hasNvme ? 16 : 8) * loadScale + 4) * 10) / 10;

  // Acoustic Noise Estimate (dBA)
  const coolerNoise = cooler ? cooler.noiseMaxDba * (0.58 + 0.42 * effectiveDuty) : 20;
  const gpuNoise = gpu ? (24 + (gpuWatts / 22)) * (0.65 + 0.35 * loadScale) : 20;
  const estimatedNoiseDba = Math.round(Math.max(22, maxNoise, coolerNoise, gpuNoise) * 10) / 10;

  // Thermal Throttling & Protection Shutdown based on REAL per-CPU TjMax
  const cpuMargin = cpuTjMaxC - cpuTempC;
  let cpuThrottlePct = 0;
  if (cpuMargin < 3) {
    cpuThrottlePct = Math.min(45, Math.round((3 - cpuMargin) * 3.2));
  }

  const gpuMargin = gpuTjMaxC - gpuTempC;
  let gpuThrottlePct = 0;
  if (gpu && gpuMargin < 3) {
    gpuThrottlePct = Math.min(35, Math.round((3 - gpuMargin) * 2.8));
  }

  const thermalShutdown = Boolean(cpu && cpuTempC >= cpuTjMaxC + 9);

  if (build.fans.length === 0) {
    warnings.push('Nenhuma ventoinha de gabinete instalada: o ar quente acumula dentro do gabinete.');
  } else if (intakeCfm === 0) {
    warnings.push('Todas as ventoinhas estão como exaustão (nenhuma entrada de ar frio frontal).');
  } else if (exhaustCfm === 0) {
    warnings.push('Nenhuma ventoinha de exaustão configurada: o ar quente tem dificuldade para sair.');
  }

  if (thermalShutdown) {
    warnings.push(
      `Desligamento térmico de proteção acionado! CPU atingiu ${cpuTempC} °C (TjMax oficial: ${cpuTjMaxC} °C).`
    );
  } else if (cpuThrottlePct > 0) {
    warnings.push(
      `Thermal throttling na CPU (-${cpuThrottlePct}% de desempenho): temperatura próxima ao TjMax de ${cpuTjMaxC} °C.`
    );
  }
  if (gpuThrottlePct > 0) {
    warnings.push(`Thermal throttling na GPU (-${gpuThrottlePct}%): melhore o fluxo de ar frontal do gabinete.`);
  }

  const status: ThermalReport['status'] = thermalShutdown
    ? 'critical'
    : cpuThrottlePct > 0 || gpuThrottlePct > 0
      ? 'throttling'
      : cpuTempC > cpuTjMaxC - 16 || gpuTempC > 77
        ? 'warm'
        : 'cool';

  return {
    ambientC,
    caseInternalC,
    cpuTempC,
    cpuTjMaxC,
    gpuTempC,
    gpuTjMaxC,
    vrmTempC,
    ramTempC,
    storageTempC,
    intakeCfm: Math.round(intakeCfm),
    exhaustCfm: Math.round(exhaustCfm),
    pressureType,
    airflowScore,
    avgFanRpm,
    estimatedNoiseDba,
    cpuThrottlePct,
    gpuThrottlePct,
    thermalShutdown,
    status,
    warnings,
  };
}
