import {
  getCable,
  getCooler,
  getCpu,
  getGpu,
  getMonitor,
  getMotherboard,
  getPsu,
  getRam,
  getStorage,
} from '../catalog';
import type {
  AdvancedBuildState,
  BenchmarkResult,
  BottleneckInsight,
  GraphicsQuality,
  GraphicsSceneId,
  GraphicsTestConfig,
  GraphicsTestMetrics,
} from '../types';
import { evaluatePower } from './powerEngine';
import { evaluateThermals } from './thermalEngine';

export interface SceneProfile {
  id: GraphicsSceneId;
  name: string;
  subtitle: string;
  description: string;
  gpuWeight: number;
  cpuWeight: number;
  vramBaseGb: number;
  rtImpact: number;
}

export const GRAPHICS_SCENES: Record<GraphicsSceneId, SceneProfile> = {
  forest: {
    id: 'forest',
    name: 'Floresta Densa',
    subtitle: 'Vegetação, sombras dinâmicas e oclusão ambiental',
    description: 'Avalia shaders de folhagem, iluminação solar volumétrica e grande quantidade de geometria.',
    gpuWeight: 1.0,
    cpuWeight: 0.92,
    vramBaseGb: 5.2,
    rtImpact: 0.72,
  },
  cybercity: {
    id: 'cybercity',
    name: 'Metrópole Futurista',
    subtitle: 'Reflexos neon, chuva e iluminação global',
    description: 'Estressa largura de banda de VRAM, reflexos em superfícies molhadas e Ray Tracing.',
    gpuWeight: 1.24,
    cpuWeight: 1.06,
    vramBaseGb: 6.8,
    rtImpact: 0.62,
  },
  architecture: {
    id: 'architecture',
    name: 'Galeria Arquitetônica',
    subtitle: 'Texturas 4K, vidro e iluminação realista',
    description: 'Foca em texturas de alta resolução, transparências e estabilidade de frametime.',
    gpuWeight: 0.96,
    cpuWeight: 0.78,
    vramBaseGb: 6.2,
    rtImpact: 0.68,
  },
  space: {
    id: 'space',
    name: 'Estação Orbital',
    subtitle: 'Distância de visão extrema e contraste HDR',
    description: 'Testa renderização de longa distância, iluminação especular metálica e fluidez em altos Hz.',
    gpuWeight: 0.84,
    cpuWeight: 0.82,
    vramBaseGb: 4.5,
    rtImpact: 0.78,
  },
  particles: {
    id: 'particles',
    name: 'Laboratório de Partículas',
    subtitle: 'Física de fluidos, colisões e geometria massiva',
    description: 'Pressiona simultaneamente CPU (simulação de física) e GPU (draw calls e partículas).',
    gpuWeight: 1.08,
    cpuWeight: 1.32,
    vramBaseGb: 5.4,
    rtImpact: 0.76,
  },
};

const RESOLUTION_GPU_MULT: Record<GraphicsTestConfig['resolution'], number> = {
  '720p': 0.56,
  '1080p': 1.0,
  '1440p': 1.56,
  '4k': 2.68,
};

const RESOLUTION_VRAM_MULT: Record<GraphicsTestConfig['resolution'], number> = {
  '720p': 0.72,
  '1080p': 1.0,
  '1440p': 1.24,
  '4k': 1.62,
};

const QUALITY_GPU_MULT: Record<GraphicsQuality, number> = {
  low: 0.52,
  medium: 0.76,
  high: 1.0,
  ultra: 1.32,
};

const QUALITY_CPU_MULT: Record<GraphicsQuality, number> = {
  low: 0.84,
  medium: 0.92,
  high: 1.0,
  ultra: 1.12,
};

const QUALITY_VRAM_MULT: Record<GraphicsQuality, number> = {
  low: 0.62,
  medium: 0.82,
  high: 1.0,
  ultra: 1.34,
};

function getRamPerformanceMultiplier(build: AdvancedBuildState): {
  totalGb: number;
  modules: number;
  effectiveMt: number;
  perfMult: number;
} {
  const mb = getMotherboard(build.motherboardId);
  const rams = build.ramIds.map((id) => getRam(id)).filter((r): r is NonNullable<typeof r> => Boolean(r));
  if (rams.length === 0) {
    return { totalGb: 0, modules: 0, effectiveMt: 0, perfMult: 0.5 };
  }
  const totalGb = rams.reduce((s, r) => s + r.totalCapacityGb, 0);
  const modules = rams.reduce((s, r) => s + r.modules, 0);
  const rawMt = build.bios.xmpExpoEnabled
    ? Math.min(...rams.map((r) => r.speedMt))
    : Math.min(...rams.map((r) => r.jedecSpeedMt));
  const effectiveMt = mb ? Math.min(rawMt, mb.maxMemorySpeedMt) : rawMt;

  let mult = 1.0;
  if (modules === 1) mult *= 0.86; // Single-channel penalty
  if (rams[0].memoryType === 'DDR5') {
    mult *= 1.0 + Math.min(0.08, Math.max(-0.04, (effectiveMt - 5200) / 14000));
  } else {
    mult *= 0.97 + Math.min(0.05, Math.max(-0.05, (effectiveMt - 2666) / 11000));
  }
  if (totalGb < 16) mult *= 0.9;
  return { totalGb, modules, effectiveMt, perfMult: mult };
}

export function getEffectiveCableMaxHz(
  resolution: GraphicsTestConfig['resolution'] | { widthPx: number },
  cableId: string | null
): number {
  const cable = getCable(cableId);
  if (!cable) return 60;
  const width =
    typeof resolution === 'string'
      ? resolution === '4k'
        ? 3840
        : resolution === '1440p'
          ? 2560
          : resolution === '1080p'
            ? 1920
            : 1280
      : resolution.widthPx;

  if (width >= 3840) return cable.maxHzAt4k;
  if (width >= 2560) return cable.maxHzAt1440p;
  return cable.maxHzAt1080p;
}

export function evaluateGraphicsTest(
  build: AdvancedBuildState,
  config: GraphicsTestConfig
): GraphicsTestMetrics {
  const cpu = getCpu(build.cpuId);
  const gpu = getGpu(build.gpuId);
  const mb = getMotherboard(build.motherboardId);
  const monitor = getMonitor(build.monitorId);
  const scene = GRAPHICS_SCENES[config.sceneId];

  const thermal = evaluateThermals({ ...build, loadProfile: 'gaming' });
  const ramInfo = getRamPerformanceMultiplier(build);

  const cpuThrottleMult = 1 - thermal.cpuThrottlePct / 100;
  const gpuThrottleMult = 1 - thermal.gpuThrottlePct / 100;
  const ecoMult = build.bios.ecoPowerLimit ? 0.91 : 1.0;
  const vrmPenalty = mb?.vrmTier === 'entry' && (cpu?.maxTurboWatts ?? 0) >= 160 ? 0.92 : 1.0;

  // 1. CPU-bound FPS ceiling (calibrated: Ryzen 5 5600 [index 100] ~ 150 FPS at High)
  const cpuIndex = cpu?.gamingIndex ?? 20;
  const cpuCeilingFps =
    (cpuIndex * 1.52 * ramInfo.perfMult * cpuThrottleMult * ecoMult * vrmPenalty) /
    (scene.cpuWeight * QUALITY_CPU_MULT[config.quality]);

  // 2. GPU-bound FPS ceiling (calibrated: RTX 3060 [index 100] ~ 78 FPS at 1080p High)
  const hasDedicatedGpu = Boolean(gpu);
  const baseGpuRaster = gpu ? gpu.rasterPerfIndex : cpu?.hasIntegratedGraphics ? 21 : 4;
  const rtAvailable = Boolean(gpu?.supportsRayTracing);
  const rtActive = config.rayTracing && rtAvailable;

  let effectiveGpuPower = baseGpuRaster;
  if (rtActive && gpu) {
    effectiveGpuPower = gpu.rasterPerfIndex * 0.45 + gpu.rtPerfIndex * 0.55;
    effectiveGpuPower *= scene.rtImpact;
  }

  // PCIe generation minor penalty if GPU is newer PCIe than MB
  if (gpu && mb && gpu.pcieVersion > mb.pcieX16Version) {
    effectiveGpuPower *= 0.96;
  }

  const upscalingLabel = gpu ? gpu.upscalingTech : 'FSR';
  const upscalingBoost = config.upscaling
    ? config.resolution === '4k'
      ? 1.48
      : config.resolution === '1440p'
        ? 1.34
        : 1.2
    : 1.0;

  const gpuRawFps =
    ((effectiveGpuPower * 0.78 * gpuThrottleMult * upscalingBoost) /
      (RESOLUTION_GPU_MULT[config.resolution] * QUALITY_GPU_MULT[config.quality] * scene.gpuWeight));

  // 3. VRAM Calculation & Spillover Penalty
  const vramTotalGb = gpu ? gpu.vramGb : Math.min(4, Math.round(ramInfo.totalGb * 0.25));
  const vramUsedGb =
    Math.round(
      (scene.vramBaseGb *
        RESOLUTION_VRAM_MULT[config.resolution] *
        QUALITY_VRAM_MULT[config.quality] *
        (rtActive ? 1.24 : 1.0) *
        (config.upscaling ? 0.92 : 1.0)) *
        10
    ) / 10;

  const vramOverflowGb = Math.max(0, vramUsedGb - vramTotalGb);
  const vramSpillPenalty = vramOverflowGb > 0.35;
  const vramFpsMult = vramSpillPenalty ? Math.max(0.42, 1 - vramOverflowGb * 0.14) : 1.0;
  const vramLowMult = vramSpillPenalty ? Math.max(0.28, 1 - vramOverflowGb * 0.22) : 1.0;

  // Combine CPU and GPU pipelines smoothly (smooth minimum)
  const gpuAdjustedFps = gpuRawFps * vramFpsMult;
  let renderedFps = 1 / Math.pow(Math.pow(1 / Math.max(1, cpuCeilingFps), 3) + Math.pow(1 / Math.max(1, gpuAdjustedFps), 3), 1 / 3);

  // Frame Generation (only if supported by GPU and enabled)
  const frameGenAvailable = Boolean(gpu?.supportsFrameGen);
  const frameGenActive = config.frameGen && frameGenAvailable;
  if (frameGenActive) {
    renderedFps *= 1.62;
  }

  // Monitor Hz & Cable Bandwidth Cap (NEVER caps GPU FPS unless V-Sync or FPS cap is enabled!)
  const monitorNativeHz = monitor?.refreshRateHz ?? 60;
  const cableMaxHz = getEffectiveCableMaxHz(config.resolution, build.videoCableId);
  const displayedHzCap = Math.min(monitorNativeHz, cableMaxHz);

  let finalAvgFps = renderedFps;
  if (config.vsync) {
    finalAvgFps = Math.min(finalAvgFps, displayedHzCap);
  }
  if (config.fpsCap > 0) {
    finalAvgFps = Math.min(finalAvgFps, config.fpsCap);
  }

  finalAvgFps = Math.max(5, Math.round(finalAvgFps));

  // 1% Low FPS depends on CPU stability, RAM Dual-Channel, VRAM spillover & thermal throttling
  const lowStability =
    0.72 *
    (ramInfo.modules === 1 ? 0.84 : 1.0) *
    vramLowMult *
    (thermal.cpuThrottlePct > 0 ? 0.82 : 1.0) *
    (frameGenActive ? 0.92 : 1.0);
  const onePercentLowFps = Math.max(3, Math.min(finalAvgFps - 1, Math.round(finalAvgFps * lowStability)));
  const frameTimeMs = Math.round((1000 / finalAvgFps) * 10) / 10;

  // Utilization percentages
  const gpuUtilPct = Math.min(
    99,
    Math.max(12, Math.round((finalAvgFps / Math.max(1, gpuAdjustedFps * (frameGenActive ? 1.62 : 1))) * 96))
  );
  const cpuUtilPct = Math.min(
    99,
    Math.max(10, Math.round((finalAvgFps / Math.max(1, cpuCeilingFps * (frameGenActive ? 1.62 : 1))) * 92))
  );

  // RAM Usage Estimate
  const ramUsedGb = Math.min(
    ramInfo.totalGb || 8,
    Math.round((6.4 + vramUsedGb * 0.65 + (vramSpillPenalty ? vramOverflowGb * 1.1 : 0)) * 10) / 10
  );

  // Screen tearing occurs when V-Sync is OFF and Adaptive Sync isn't covering the FPS range
  const adaptiveSyncActive = Boolean(
    build.display.adaptiveSyncEnabled &&
      monitor &&
      monitor.adaptiveSync !== 'Nenhum' &&
      finalAvgFps <= displayedHzCap
  );
  const tearingRisk = !config.vsync && !adaptiveSyncActive;

  // Identify contextual primary limiter
  let limitingFactor = 'Sistema equilibrado nesta carga';
  if (!hasDedicatedGpu) {
    limitingFactor = 'Gráficos Integrados (ausência de GPU dedicada)';
  } else if (vramSpillPenalty) {
    limitingFactor = `Memória de vídeo (VRAM ${vramTotalGb} GB excedida)`;
  } else if (config.vsync && renderedFps > displayedHzCap + 4) {
    limitingFactor = `V-Sync travado na taxa do monitor (${displayedHzCap} Hz)`;
  } else if (config.fpsCap > 0 && renderedFps > config.fpsCap + 4) {
    limitingFactor = `Limitador manual de FPS (${config.fpsCap} FPS)`;
  } else if (gpuAdjustedFps < cpuCeilingFps * 0.88) {
    limitingFactor = `Placa de Vídeo (${gpu?.name})`;
  } else if (cpuCeilingFps < gpuAdjustedFps * 0.88) {
    limitingFactor = `Processador (${cpu?.name})`;
  }

  const notes: string[] = [];
  if (finalAvgFps > displayedHzCap && !config.vsync) {
    notes.push(
      `A GPU gera ${finalAvgFps} FPS, acima dos ${displayedHzCap} Hz exibidos pelo monitor/cabo — latência de entrada menor, mas com risco de screen tearing.`
    );
  }
  if (cableMaxHz < monitorNativeHz) {
    notes.push(
      `Cabo de vídeo atual limita este monitor de ${monitorNativeHz} Hz para ${cableMaxHz} Hz em ${config.resolution}.`
    );
  }
  if (vramSpillPenalty) {
    notes.push(
      `Demanda estimada de VRAM (${vramUsedGb} GB) ultrapassa os ${vramTotalGb} GB da GPU, causando quedas bruscas no 1% Low.`
    );
  }
  if (!build.bios.xmpExpoEnabled && ramInfo.modules > 0) {
    notes.push('XMP/EXPO desativado na BIOS: memória operando em velocidade JEDEC padrão.');
  }
  if (thermal.cpuThrottlePct > 0 || thermal.gpuThrottlePct > 0) {
    notes.push('Thermal throttling ativo está reduzindo os quadros por segundo durante a cena.');
  }

  return {
    avgFps: finalAvgFps,
    onePercentLowFps,
    frameTimeMs,
    displayedHzCap,
    monitorNativeHz,
    cableMaxHz,
    tearingRisk,
    cpuUtilPct,
    gpuUtilPct,
    ramUsedGb,
    ramTotalGb: ramInfo.totalGb,
    vramUsedGb,
    vramTotalGb,
    vramSpillPenalty,
    limitingFactor,
    rtAvailable,
    upscalingLabel,
    frameGenAvailable,
    notes,
  };
}

export function evaluateBenchmark(build: AdvancedBuildState): BenchmarkResult {
  const cpu = getCpu(build.cpuId);
  const gpu = getGpu(build.gpuId);
  const mb = getMotherboard(build.motherboardId);
  const cooler = getCooler(build.coolerId);
  const psu = getPsu(build.psuId);
  const monitor = getMonitor(build.monitorId);
  const storages = build.storageIds.map((id) => getStorage(id)).filter((s): s is NonNullable<typeof s> => Boolean(s));

  const power = evaluatePower({ ...build, loadProfile: 'gaming' });
  const thermalGame = evaluateThermals({ ...build, loadProfile: 'gaming' });
  const thermalPro = evaluateThermals({ ...build, loadProfile: 'productivity' });
  const ramInfo = getRamPerformanceMultiplier(build);

  const clamp100 = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

  // Individual Subsystem Scores (0..1000 scale for rich granularity, or 0..100?) -> Let's use 0..100 for subsystem bars & 0..10000 for Overall Score!
  const cpuRaw = cpu
    ? (cpu.singleCoreIndex * 0.35 + cpu.multiCoreIndex * 0.35 + cpu.gamingIndex * 0.3) *
      (1 - thermalPro.cpuThrottlePct / 100) *
      (build.bios.ecoPowerLimit ? 0.9 : 1.0)
    : 0;
  const cpuScore = clamp100((cpuRaw / 195) * 100);

  const gpuRaw = gpu
    ? (gpu.rasterPerfIndex * 0.72 + gpu.rtPerfIndex * 0.28) * (1 - thermalGame.gpuThrottlePct / 100)
    : cpu?.hasIntegratedGraphics
      ? 18
      : 0;
  const gpuScore = clamp100((gpuRaw / 270) * 100);

  const ramCapScore = Math.min(45, (ramInfo.totalGb / 32) * 38);
  const ramSpeedScore = Math.min(35, (ramInfo.effectiveMt / 6000) * 32);
  const ramChannelScore = ramInfo.modules >= 2 ? 20 : ramInfo.modules === 1 ? 8 : 0;
  const ramScore = clamp100(ramCapScore + ramSpeedScore + ramChannelScore);

  const bestStorage = storages.reduce<typeof storages[number] | null>(
    (best, cur) => (!best || cur.bootSpeedScore > best.bootSpeedScore ? cur : best),
    null
  );
  const storageScore = bestStorage ? clamp100(bestStorage.bootSpeedScore) : 0;

  const tempMarginCpu = Math.max(0, thermalGame.cpuTjMaxC - thermalGame.cpuTempC);
  const coolingScore = cooler
    ? clamp100(
        thermalGame.thermalShutdown
          ? 8
          : thermalGame.airflowScore * 0.45 + Math.min(55, tempMarginCpu * 1.8) - thermalGame.cpuThrottlePct
      )
    : 0;

  const efficiencyScore = psu
    ? clamp100(
        (power.status === 'insufficient' ? 25 : power.status === 'tight' ? 62 : 76) +
          Math.max(0, (power.efficiencyPct - 82) * 2.1) +
          Math.min(10, power.perfPerWatt * 8)
      )
    : 0;

  // Activity-Contextual Scores (0..100)
  const testComp1080 = evaluateGraphicsTest(build, {
    sceneId: 'space',
    resolution: '1080p',
    quality: 'medium',
    rayTracing: false,
    upscaling: false,
    frameGen: false,
    vsync: false,
    fpsCap: 0,
  });

  const testAaa1440 = evaluateGraphicsTest(build, {
    sceneId: 'cybercity',
    resolution: monitor && monitor.widthPx >= 3840 ? '4k' : '1440p',
    quality: 'high',
    rayTracing: Boolean(gpu?.supportsRayTracing),
    upscaling: true,
    frameGen: false,
    vsync: false,
    fpsCap: 0,
  });

  const competitive1080p = clamp100((testComp1080.avgFps / 260) * 82 + (testComp1080.onePercentLowFps / 190) * 18);
  const aaaHighQuality = clamp100((testAaa1440.avgFps / 135) * 80 + (testAaa1440.vramSpillPenalty ? -14 : 18));
  const productivityEditing = clamp100(
    cpuScore * 0.46 + ramScore * 0.24 + storageScore * 0.16 + gpuScore * 0.14
  );
  const studyGeneral = clamp100(
    Math.min(100, cpuScore * 0.35 + ramScore * 0.25 + storageScore * 0.3 + coolingScore * 0.1 + 18)
  );

  // Balance score evaluates harmony between CPU, GPU, RAM, PSU and Cooling
  const diffCpuGpu = Math.abs(cpuScore - gpuScore);
  const balanceScore = clamp100(
    100 -
      diffCpuGpu * 0.65 -
      (ramInfo.modules === 1 ? 14 : 0) -
      (power.status === 'insufficient' ? 30 : power.status === 'tight' ? 10 : 0) -
      (thermalGame.cpuThrottlePct > 0 ? 18 : 0)
  );

  const overallScore = Math.round(
    (cpuScore * 0.24 +
      gpuScore * 0.28 +
      ramScore * 0.12 +
      storageScore * 0.1 +
      coolingScore * 0.12 +
      efficiencyScore * 0.07 +
      balanceScore * 0.07) *
      100
  );

  // Contextual Bottleneck Analysis (NO fake single-number % bottleneck!)
  const bottlenecks: BottleneckInsight[] = [];

  // 1. Competitive 1080p context
  if (!gpu) {
    bottlenecks.push({
      workload: 'Jogos Competitivos (1080p · Altos FPS)',
      primaryLimiter: 'Ausência de GPU dedicada',
      severity: 'strong',
      explanation: 'Gráficos integrados limitam fortemente a taxa de quadros mesmo em qualidade baixa/média.',
      upgradeAdvice: 'Adicionar uma GPU dedicada de entrada (RX 6600 ou RTX 4060) multiplica o FPS por 4x a 6x.',
    });
  } else if (cpuScore + 16 < gpuScore) {
    bottlenecks.push({
      workload: 'Jogos Competitivos (1080p · Altos FPS)',
      primaryLimiter: `Processador (${cpu?.name})`,
      severity: cpuScore + 30 < gpuScore ? 'strong' : 'moderate',
      explanation: `Em 1080p competitivo a GPU (${gpu.name}) sobra, enquanto o processador dita o teto de FPS e a estabilidade do 1% Low.`,
      upgradeAdvice: 'Um processador com maior cache L3 ou IPC (como Ryzen 7 7800X3D/9800X3D ou Core Ultra 5/i7) eleva o teto de quadros.',
    });
  } else {
    bottlenecks.push({
      workload: 'Jogos Competitivos (1080p · Altos FPS)',
      primaryLimiter: 'Equilibrado',
      severity: 'balanced',
      explanation: `CPU e GPU trabalham em boa harmonia para atingir ~${testComp1080.avgFps} FPS estimados em 1080p.`,
      upgradeAdvice: monitor && monitor.refreshRateHz < 144 ? 'Um monitor de 144Hz ou 240Hz permitiria visualizar melhor esses quadros.' : 'Conjunto bem ajustado para eSports.',
    });
  }

  // 2. AAA High Quality / 1440p / 4K context
  if (gpu && (gpu.vramGb <= 8 || testAaa1440.vramSpillPenalty)) {
    bottlenecks.push({
      workload: `Jogos AAA Alta Qualidade (${monitor && monitor.widthPx >= 3840 ? '4K' : '1440p'})`,
      primaryLimiter: `GPU e VRAM (${gpu.vramGb} GB)`,
      severity: testAaa1440.vramSpillPenalty ? 'strong' : 'moderate',
      explanation: `Em resoluções altas e texturas Ultra, placas de ${gpu.vramGb} GB de VRAM ficam saturadas rapidamente, derrubando o 1% Low.`,
      upgradeAdvice: 'Para 1440p/4K Ultra com longevidade, prefira GPUs de 12 GB ou 16 GB (RTX 5070, RX 9060 XT 16G, RX 9070 XT ou RTX 5080).',
    });
  } else if (gpu && gpuScore + 14 < cpuScore) {
    bottlenecks.push({
      workload: 'Jogos AAA Alta Qualidade (1440p / 4K)',
      primaryLimiter: `Placa de Vídeo (${gpu.name})`,
      severity: 'moderate',
      explanation: 'Em altas resoluções a carga recai principalmente sobre a GPU, enquanto o processador permanece com folga.',
      upgradeAdvice: 'Um upgrade de placa de vídeo trará o maior ganho direto em qualidade gráfica e FPS.',
    });
  } else if (gpu) {
    bottlenecks.push({
      workload: 'Jogos AAA Alta Qualidade (1440p / 4K)',
      primaryLimiter: 'Equilibrado',
      severity: 'balanced',
      explanation: `A ${gpu.name} com ${gpu.vramGb} GB de VRAM acompanha bem o processador em cenas pesadas.`,
      upgradeAdvice: 'Ative upscaling (DLSS/FSR/XeSS) em 4K com Ray Tracing para manter fluidez acima de 60–100 FPS.',
    });
  }

  // 3. Productivity / Multitasking context
  if (ramInfo.totalGb < 32 || (cpu && cpu.cores < 8)) {
    bottlenecks.push({
      workload: 'Produtividade, Edição e Multitarefa',
      primaryLimiter: ramInfo.totalGb < 32 ? `Capacidade de RAM (${ramInfo.totalGb} GB)` : `Núcleos de CPU (${cpu?.cores} núcleos)`,
      severity: ramInfo.totalGb <= 8 ? 'strong' : 'moderate',
      explanation: 'Edição de vídeo 4K, compilação e máquinas virtuais se beneficiam fortemente de 32 GB+ de RAM e 8 a 20 núcleos.',
      upgradeAdvice: ramInfo.totalGb < 32 ? 'Expandir para 32 GB (2×16 GB) em Dual-Channel traz fluidez imediata.' : 'CPUs com mais núcleos (i7-14700K / Core Ultra 7 265K) aceleram renderização.',
    });
  } else {
    bottlenecks.push({
      workload: 'Produtividade, Edição e Multitarefa',
      primaryLimiter: 'Equilibrado',
      severity: 'balanced',
      explanation: `Combinação robusta de ${cpu?.cores ?? 0} núcleos e ${ramInfo.totalGb} GB de RAM para cargas profissionais.`,
      upgradeAdvice: bestStorage?.interfaceType !== 'M.2 NVMe' ? 'Um SSD NVMe PCIe 4.0 acelera drasticamente a leitura de projetos grandes.' : 'Excelente plataforma de trabalho.',
    });
  }

  // Strengths, Limitations & Upgrades
  const strengths: string[] = [];
  const limitations: string[] = [];
  const upgradeSuggestions: string[] = [];

  if (cpuScore >= 75) strengths.push(`Processador de alto desempenho (${cpu?.name}).`);
  if (gpuScore >= 75) strengths.push(`Excelente poder gráfico (${gpu?.name}, ${gpu?.vramGb} GB VRAM).`);
  if (ramInfo.modules >= 2 && build.bios.xmpExpoEnabled) strengths.push(`Memória em Dual-Channel com XMP/EXPO ativo (${ramInfo.effectiveMt} MT/s).`);
  if (bestStorage?.interfaceType === 'M.2 NVMe') strengths.push(`Armazenamento NVMe veloz (${bestStorage.readSpeedMbs} MB/s de leitura).`);
  if (coolingScore >= 75) strengths.push(`Refrigeração eficiente (${thermalGame.cpuTempC} °C em jogos · fluxo ${thermalGame.airflowScore}/100).`);
  if (power.status === 'optimal') strengths.push(`Fonte bem dimensionada (${power.headroomPct}% de folga · eficiência ${power.efficiencyPct}%).`);

  if (!build.bios.xmpExpoEnabled && ramInfo.modules > 0) {
    limitations.push('Perfil XMP/EXPO desativado na BIOS reduz a largura de banda real da memória.');
    upgradeSuggestions.push('Ative XMP/EXPO gratuitamente na aba BIOS para liberar a velocidade nominal da RAM.');
  }
  if (ramInfo.modules === 1) {
    limitations.push('Operação em Single-Channel reduz estabilidade de FPS mínimos.');
    upgradeSuggestions.push('Substitua por um kit Dual-Channel (2 módulos) para dobrar a largura de banda.');
  }
  if (thermalGame.cpuThrottlePct > 0) {
    limitations.push(`Thermal throttling na CPU (-${thermalGame.cpuThrottlePct}%) reduz o desempenho sob carga.`);
    upgradeSuggestions.push('Verifique pasta térmica, adicione ventoinhas frontais/traseiras ou instale um Air/Water Cooler superior.');
  }
  if (bestStorage?.interfaceType === 'SATA HDD') {
    limitations.push('Sistema instalado em HD mecânico resulta em boot e carregamento lentos.');
    upgradeSuggestions.push('Adicione um SSD M.2 NVMe como disco principal na ordem de boot da BIOS.');
  }
  if (power.status === 'insufficient' || power.status === 'tight') {
    limitations.push(`Margem energética ${power.status === 'insufficient' ? 'insuficiente' : 'apertada'} na fonte.`);
    upgradeSuggestions.push('Instale uma fonte 80+ Gold/Platinum com pelo menos 25% de folga sobre o pico.');
  }
  if (mb?.vrmTier === 'entry' && (cpu?.maxTurboWatts ?? 0) >= 160) {
    limitations.push('VRM de entrada da placa-mãe pode limitar o boost sustentado em renderização.');
    upgradeSuggestions.push('Considere uma placa-mãe chipset intermediário/avançado (B650/B850/B760/Z790/Z890).');
  }
  if (upgradeSuggestions.length === 0) {
    upgradeSuggestions.push('Configuração muito equilibrada! Experimente testar diferentes resoluções e monitores de altos Hz no OS Virtual.');
  }

  return {
    timestamp: new Date().toISOString(),
    cpuScore,
    gpuScore,
    ramScore,
    storageScore,
    coolingScore,
    efficiencyScore,
    balanceScore,
    overallScore,
    activityScores: {
      competitive1080p,
      aaaHighQuality,
      productivityEditing,
      studyGeneral,
    },
    strengths,
    limitations,
    upgradeSuggestions,
    bottlenecks,
  };
}
