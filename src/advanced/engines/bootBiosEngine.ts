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
  BootDiagnosticReport,
  BootDiagnosticStep,
} from '../types';
import { evaluateCompatibility } from './compatibilityEngine';
import { evaluatePower } from './powerEngine';
import { evaluateThermals } from './thermalEngine';

export function evaluateBootDiagnostics(build: AdvancedBuildState): BootDiagnosticReport {
  const psu = getPsu(build.psuId);
  const mb = getMotherboard(build.motherboardId);
  const cpu = getCpu(build.cpuId);
  const cooler = getCooler(build.coolerId);
  const gpu = getGpu(build.gpuId);
  const monitor = getMonitor(build.monitorId);
  const cable = getCable(build.videoCableId);
  const rams = build.ramIds.map((id) => getRam(id)).filter((r): r is NonNullable<typeof r> => Boolean(r));
  const storages = build.storageIds.map((id) => getStorage(id)).filter((s): s is NonNullable<typeof s> => Boolean(s));

  const compat = evaluateCompatibility(build);
  const power = evaluatePower(build);
  const thermal = evaluateThermals({ ...build, loadProfile: 'idle' });

  const steps: BootDiagnosticStep[] = [];

  // STAGE 1: ELECTRICAL POWER-ON
  const powerOk = Boolean(
    psu &&
      mb &&
      build.cablesConnected.acPower &&
      build.cablesConnected.atx24Pin &&
      build.cablesConnected.cpuEps &&
      (!gpu || build.cablesConnected.gpuPower)
  );

  let powerDetail = 'Alimentação elétrica primária ativa (ATX 24-pin, EPS CPU e tomada).';
  if (!psu) powerDetail = 'Fonte de alimentação não instalada.';
  else if (!build.cablesConnected.acPower) powerDetail = 'Cabo de força não conectado na tomada elétrica.';
  else if (!build.cablesConnected.atx24Pin || !build.cablesConnected.cpuEps)
    powerDetail = 'Cabos internos de energia (24 pinos da placa-mãe ou EPS da CPU) desconectados.';
  else if (gpu && !build.cablesConnected.gpuPower)
    powerDetail = 'Cabo de alimentação auxiliar da placa de vídeo desconectado.';
  else if (!mb) powerDetail = 'Placa-mãe ausente — sem circuito de inicialização.';

  steps.push({
    stage: 'power',
    label: 'Energia Elétrica',
    led: 'PWR',
    passed: powerOk,
    detail: powerDetail,
  });

  if (!powerOk) {
    return {
      canPowerOn: false,
      canPassPost: false,
      canDisplayVideo: false,
      canBootOs: false,
      failureCode: 'ERR_NO_POWER',
      headline: 'Computador sem energia',
      explanation: powerDetail,
      steps,
    };
  }

  // STAGE 2: POST (CPU + BIOS + RAM + COOLER)
  const cpuCompatIssue = compat.issues.find(
    (i) => i.category === 'socket' || (i.category === 'bios' && i.blocksBoot)
  );
  const cpuOk = Boolean(cpu && !cpuCompatIssue && cooler && !thermal.thermalShutdown);

  let cpuDetail = cpu ? `${cpu.name} reconhecido e estável (${thermal.cpuTempC} °C em repouso).` : 'Processador não instalado.';
  if (cpuCompatIssue) cpuDetail = cpuCompatIssue.title;
  else if (cpu && !cooler) cpuDetail = 'Cooler não instalado: desligamento de proteção térmica durante o POST.';
  else if (thermal.thermalShutdown) cpuDetail = 'Proteção térmica acionada: temperatura acima do TjMax no boot.';

  steps.push({
    stage: 'post',
    label: 'POST · Processador e BIOS',
    led: 'CPU',
    passed: cpuOk,
    detail: cpuDetail,
  });

  const ramCompatIssue = compat.issues.find((i) => i.category === 'memory' && i.blocksBoot);
  const dramOk = Boolean(rams.length > 0 && !ramCompatIssue);
  let dramDetail =
    rams.length > 0
      ? `${rams.reduce((s, r) => s + r.totalCapacityGb, 0)} GB ${rams[0].memoryType} inicializados.`
      : 'Nenhum módulo de memória RAM instalado.';
  if (ramCompatIssue) dramDetail = ramCompatIssue.title;

  steps.push({
    stage: 'post',
    label: 'POST · Memória RAM',
    led: 'DRAM',
    passed: dramOk,
    detail: dramDetail,
  });

  const canPassPost = cpuOk && dramOk;
  if (!canPassPost) {
    return {
      canPowerOn: true,
      canPassPost: false,
      canDisplayVideo: false,
      canBootOs: false,
      failureCode: !cpuOk ? (cpuCompatIssue?.category === 'bios' ? 'ERR_BIOS_MISMATCH' : 'ERR_CPU_POST') : 'ERR_DRAM_POST',
      headline: !cpuOk
        ? cpuCompatIssue?.category === 'bios'
          ? 'Falha no POST: atualização de BIOS necessária'
          : !cooler || thermal.thermalShutdown
            ? 'Desligamento de proteção térmica'
            : 'Falha no POST: Processador não inicializado'
        : 'Memória RAM não reconhecida no POST',
      explanation: !cpuOk ? cpuDetail : dramDetail,
      steps,
    };
  }

  // STAGE 3: VIDEO OUTPUT (VGA)
  const hasVideoSource = Boolean(gpu || cpu?.hasIntegratedGraphics);
  const videoCompatIssue = compat.issues.find((i) => i.category === 'video' && i.blocksBoot);
  const gpuPowerBlocked = compat.issues.find((i) => (i.id === 'psu_12v2x6_missing' || i.id === 'psu_pcie_8pin_missing') && i.blocksBoot);
  const videoOk = Boolean(
    hasVideoSource &&
      monitor &&
      cable &&
      build.cablesConnected.videoSignal &&
      !videoCompatIssue &&
      !gpuPowerBlocked
  );

  let videoDetail = gpu
    ? `Sinal de vídeo via ${gpu.name} (${cable?.videoPortType ?? 'cabo'}) para ${monitor?.name}.`
    : `Sinal de vídeo integrado (${cpu?.igpuName ?? 'iGPU'}) para ${monitor?.name}.`;

  if (!hasVideoSource) videoDetail = 'Processador sem gráficos integrados e sem placa de vídeo dedicada instalada.';
  else if (gpuPowerBlocked) videoDetail = gpuPowerBlocked.title;
  else if (!monitor) videoDetail = 'Nenhum monitor conectado na bancada.';
  else if (!cable || !build.cablesConnected.videoSignal) videoDetail = 'Cabo de vídeo desconectado entre o PC e o monitor.';
  else if (videoCompatIssue) videoDetail = videoCompatIssue.title;

  steps.push({
    stage: 'video',
    label: 'Saída de Vídeo (VGA)',
    led: 'VGA',
    passed: videoOk,
    detail: videoDetail,
  });

  if (!videoOk) {
    return {
      canPowerOn: true,
      canPassPost: true,
      canDisplayVideo: false,
      canBootOs: false,
      failureCode: 'ERR_NO_VIDEO',
      headline: 'Computador liga, mas sem imagem no monitor',
      explanation: videoDetail,
      steps,
    };
  }

  // STAGE 4: OS BOOT DEVICE
  const hasSataDrive = storages.some((s) => s.interfaceType !== 'M.2 NVMe');
  const hasBootableStorage =
    storages.length > 0 &&
    (storages.some((s) => s.interfaceType === 'M.2 NVMe') || (hasSataDrive && build.cablesConnected.storageSata));

  const bootOk = hasBootableStorage && power.status !== 'insufficient';
  let bootDetail = hasBootableStorage
    ? `Sistema HardLab OS carregado a partir de ${storages[0]?.name}.`
    : storages.length === 0
      ? 'Nenhuma unidade de armazenamento (SSD/HD) encontrada para carregar o sistema operacional.'
      : 'Unidade SATA instalada, mas cabo de dados SATA está desconectado.';

  if (power.status === 'insufficient') {
    bootDetail = 'Instabilidade elétrica severa: fonte subdimensionada não sustenta a inicialização completa.';
  }

  steps.push({
    stage: 'os',
    label: 'Inicialização do Sistema (BOOT)',
    led: 'BOOT',
    passed: bootOk,
    detail: bootDetail,
  });

  if (!bootOk) {
    return {
      canPowerOn: true,
      canPassPost: true,
      canDisplayVideo: true,
      canBootOs: false,
      failureCode: power.status === 'insufficient' ? 'ERR_PSU_OPP' : 'ERR_NO_BOOT_DEVICE',
      headline:
        power.status === 'insufficient'
          ? 'Desligamento por sobrecarga da fonte'
          : 'Ausência de sistema operacional / disco de boot',
      explanation: bootDetail,
      steps,
    };
  }

  return {
    canPowerOn: true,
    canPassPost: true,
    canDisplayVideo: true,
    canBootOs: true,
    failureCode: null,
    headline: 'POST concluído · HardLab OS pronto para uso',
    explanation: 'Energia, processador, memória, saída de vídeo e unidade de boot verificados com sucesso.',
    steps,
  };
}
