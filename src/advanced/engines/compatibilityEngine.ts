import {
  getCable,
  getCase,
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
  CompatibilityIssue,
  CompatibilityReport,
  CompatibilitySeverity,
} from '../types';
import { evaluatePower } from './powerEngine';

export function evaluateCompatibility(build: AdvancedBuildState): CompatibilityReport {
  const issues: CompatibilityIssue[] = [];
  const passedChecks: string[] = [];

  const pcCase = getCase(build.caseId);
  const mb = getMotherboard(build.motherboardId);
  const cpu = getCpu(build.cpuId);
  const cooler = getCooler(build.coolerId);
  const gpu = getGpu(build.gpuId);
  const psu = getPsu(build.psuId);
  const monitor = getMonitor(build.monitorId);
  const cable = getCable(build.videoCableId);
  const rams = build.ramIds.map((id) => getRam(id)).filter((r): r is NonNullable<typeof r> => Boolean(r));
  const storages = build.storageIds.map((id) => getStorage(id)).filter((s): s is NonNullable<typeof s> => Boolean(s));

  // 1. Motherboard Form Factor vs Case
  if (pcCase && mb) {
    if (!pcCase.supportedMotherboards.includes(mb.formFactor)) {
      issues.push({
        id: 'mb_case_form_factor',
        severity: 'red',
        category: 'physical',
        blocksAssembly: true,
        blocksBoot: true,
        title: `Placa-mãe ${mb.formFactor} não cabe no gabinete ${pcCase.sizeClass}`,
        explanation: `O gabinete ${pcCase.name} aceita apenas formatos ${pcCase.supportedMotherboards.join(' / ')}, enquanto a ${mb.name} é ${mb.formFactor}.`,
        suggestion: 'Escolha um gabinete Mid Tower/Full Tower compatível com ATX ou troque para uma placa Micro-ATX/Mini-ITX.',
      });
    } else {
      passedChecks.push(`Formato da placa-mãe (${mb.formFactor}) compatível com o gabinete ${pcCase.sizeClass}.`);
    }
  }

  // 2. CPU Socket & BIOS vs Motherboard
  if (cpu && mb) {
    if (cpu.socket !== mb.socket) {
      issues.push({
        id: 'cpu_mb_socket',
        severity: 'red',
        category: 'socket',
        blocksAssembly: true,
        blocksBoot: true,
        title: `Soquete incompatível: CPU ${cpu.socket} em placa ${mb.socket}`,
        explanation: `O processador ${cpu.name} usa o soquete ${cpu.socket}, que possui encaixe físico e pinagem incompatíveis com o soquete ${mb.socket} da ${mb.name}.`,
        suggestion: `Selecione uma placa-mãe com soquete ${cpu.socket} ou um processador ${mb.socket}.`,
      });
    } else {
      passedChecks.push(`Soquete ${cpu.socket} compatível entre processador e placa-mãe.`);

      const nativelySupported = mb.nativeCpuGenerations.includes(cpu.generationTag);
      const supportedWithBios = mb.biosUpdateCpuGenerations.includes(cpu.generationTag);

      if (!nativelySupported && supportedWithBios && !build.bios.biosUpdated) {
        issues.push({
          id: 'mb_bios_update_needed',
          severity: 'yellow',
          category: 'bios',
          blocksAssembly: false,
          blocksBoot: true,
          title: `Chipset ${mb.chipset} exige atualização de BIOS para ${cpu.name}`,
          explanation: `A placa ${mb.name} suporta a geração ${cpu.architecture}, mas sai de fábrica sem o microcódigo atualizado. Sem atualizar a BIOS, o PC não conclui o POST.`,
          suggestion: 'Acesse a aba BIOS e execute a atualização simulada de firmware (BIOS Flashback) ou escolha um chipset mais recente.',
        });
      } else if (!nativelySupported && !supportedWithBios) {
        issues.push({
          id: 'mb_chipset_unsupported',
          severity: 'red',
          category: 'bios',
          blocksAssembly: false,
          blocksBoot: true,
          title: `Chipset ${mb.chipset} não suporta ${cpu.name}`,
          explanation: `A revisão de chipset e BIOS desta placa não oferece suporte oficial ao processador selecionado.`,
          suggestion: 'Escolha uma placa-mãe de geração compatível com o processador.',
        });
      } else {
        passedChecks.push(`Chipset ${mb.chipset} e BIOS prontos para ${cpu.architecture}.`);
      }

      // Entry VRM warning on high-wattage CPUs
      if (mb.vrmTier === 'entry' && cpu.maxTurboWatts >= 160) {
        issues.push({
          id: 'mb_vrm_entry_limit',
          severity: 'yellow',
          category: 'power',
          blocksAssembly: false,
          blocksBoot: false,
          title: `VRM de entrada (${mb.chipset}) pode limitar o turbo do ${cpu.name}`,
          explanation: `O processador atinge até ${cpu.maxTurboWatts}W em carga máxima, acima do ideal para o circuito regulador de tensão (VRM) de placas de entrada.`,
          suggestion: 'Para máximo desempenho sustentado em multitarefa, prefira uma placa com VRM intermediário ou avançado.',
        });
      }
    }
  }

  // 3. RAM Generation, Slots, Capacity & Speed
  if (mb && rams.length > 0) {
    let totalModules = 0;
    let totalGb = 0;
    let hasMemoryTypeMismatch = false;

    for (const ram of rams) {
      totalModules += ram.modules;
      totalGb += ram.totalCapacityGb;
      if (ram.memoryType !== mb.memoryType) {
        hasMemoryTypeMismatch = true;
      }
    }

    if (hasMemoryTypeMismatch) {
      issues.push({
        id: 'ram_generation_mismatch',
        severity: 'red',
        category: 'memory',
        blocksAssembly: true,
        blocksBoot: true,
        title: `Memória incompatível: placa-mãe exige ${mb.memoryType}`,
        explanation: `Módulos DDR4 e DDR5 possuem entalhe físico em posições diferentes e tensões elétricas distintas — não encaixam fisicamente no slot errado.`,
        suggestion: `Remova o kit incompatível e instale módulos ${mb.memoryType}.`,
      });
    } else {
      passedChecks.push(`Geração de memória ${mb.memoryType} compatível com a placa-mãe.`);
    }

    if (cpu && rams.some((r) => !cpu.supportedMemory.includes(r.memoryType))) {
      issues.push({
        id: 'ram_cpu_controller_mismatch',
        severity: 'red',
        category: 'memory',
        blocksAssembly: true,
        blocksBoot: true,
        title: `Controlador de memória da CPU não suporta o padrão instalado`,
        explanation: `O processador ${cpu.name} aceita somente ${cpu.supportedMemory.join(' / ')}.`,
        suggestion: `Instale memória ${cpu.supportedMemory.join(' ou ')}.`,
      });
    }

    if (totalModules > mb.memorySlots) {
      issues.push({
        id: 'ram_slots_exceeded',
        severity: 'red',
        category: 'memory',
        blocksAssembly: true,
        blocksBoot: true,
        title: `Quantidade de pentes (${totalModules}) excede os ${mb.memorySlots} slots da placa`,
        explanation: `A ${mb.name} possui apenas ${mb.memorySlots} slots DIMM disponíveis.`,
        suggestion: 'Remova um kit ou escolha uma placa-mãe com 4 slots de memória.',
      });
    }

    if (totalGb > mb.maxMemoryGb) {
      issues.push({
        id: 'ram_capacity_exceeded',
        severity: 'red',
        category: 'memory',
        blocksAssembly: false,
        blocksBoot: true,
        title: `Capacidade total (${totalGb} GB) excede o máximo da placa (${mb.maxMemoryGb} GB)`,
        explanation: `A placa-mãe suporta até ${mb.maxMemoryGb} GB de RAM endereçável.`,
        suggestion: 'Reduza a capacidade total instalada ou selecione uma placa com suporte maior.',
      });
    }

    if (totalModules === 1) {
      issues.push({
        id: 'ram_single_channel',
        severity: 'yellow',
        category: 'memory',
        blocksAssembly: false,
        blocksBoot: false,
        title: 'Memória operando em Single-Channel (1 módulo)',
        explanation: 'Com apenas um pente instalado, a largura de banda de memória cai pela metade, reduzindo FPS mínimos (1% low) e desempenho integrado.',
        suggestion: 'Instale um kit com 2 módulos (Dual-Channel) para dobrar a largura de banda.',
      });
    }

    const maxRamSpeed = Math.max(...rams.map((r) => r.speedMt));
    if (maxRamSpeed > mb.maxMemorySpeedMt) {
      issues.push({
        id: 'ram_speed_capped',
        severity: 'yellow',
        category: 'memory',
        blocksAssembly: false,
        blocksBoot: false,
        title: `Frequência da RAM (${maxRamSpeed} MT/s) limitada pela placa (${mb.maxMemorySpeedMt} MT/s)`,
        explanation: 'A memória funcionará, porém será ajustada automaticamente para o teto suportado pela placa-mãe.',
        suggestion: 'O computador funcionará normalmente em frequência reduzida.',
      });
    }
  }

  // 4. GPU Clearance & PCIe
  if (gpu && pcCase) {
    if (gpu.lengthMm > pcCase.maxGpuLengthMm) {
      issues.push({
        id: 'gpu_length_exceeded',
        severity: 'red',
        category: 'physical',
        blocksAssembly: true,
        blocksBoot: true,
        title: `Placa de vídeo (${gpu.lengthMm} mm) não cabe no gabinete (máx. ${pcCase.maxGpuLengthMm} mm)`,
        explanation: `A ${gpu.name} é longa demais para o espaço interno horizontal do ${pcCase.name}.`,
        suggestion: 'Escolha uma variante compacta dual-fan (ex.: RTX 5070 Ventus 2X) ou um gabinete Mid/Full Tower maior.',
      });
    } else if (gpu.thicknessSlots > pcCase.maxGpuSlots) {
      issues.push({
        id: 'gpu_thickness_exceeded',
        severity: 'red',
        category: 'physical',
        blocksAssembly: true,
        blocksBoot: true,
        title: `Espessura da GPU (${gpu.thicknessSlots} slots) excede a folga do gabinete`,
        explanation: `O gabinete suporta placas de até ${pcCase.maxGpuSlots} slots sem obstruir a ventilação inferior.`,
        suggestion: 'Selecione uma GPU mais fina ou um gabinete mais espaçoso.',
      });
    } else {
      passedChecks.push(`Dimensões da GPU (${gpu.lengthMm} mm / ${gpu.thicknessSlots} slots) cabem no gabinete.`);
    }
  }

  if (gpu && mb && gpu.pcieVersion > mb.pcieX16Version) {
    issues.push({
      id: 'gpu_pcie_gen_downgrade',
      severity: 'yellow',
      category: 'physical',
      blocksAssembly: false,
      blocksBoot: false,
      title: `GPU PCIe ${gpu.pcieVersion}.0 operando em slot PCIe ${mb.pcieX16Version}.0`,
      explanation: `O padrão PCIe é retrocompatível, mas a largura de banda do barramento será limitada à geração ${mb.pcieX16Version}.0 da placa-mãe.`,
      suggestion: 'Compatível para uso real; em placas com barramento x8 pode haver pequena perda em 1080p.',
    });
  }

  // 5. Cooler Socket, Height, Radiator & Thermal Paste
  if (cooler && cpu) {
    if (!cooler.supportedSockets.includes(cpu.socket)) {
      issues.push({
        id: 'cooler_socket_mismatch',
        severity: 'red',
        category: 'cooling',
        blocksAssembly: true,
        blocksBoot: true,
        title: `Cooler ${cooler.name} não possui suporte para soquete ${cpu.socket}`,
        explanation: `O suporte de fixação deste cooler aceita apenas ${cooler.supportedSockets.join(', ')}.`,
        suggestion: `Escolha um Air Cooler ou Water Cooler compatível com ${cpu.socket}.`,
      });
    } else {
      passedChecks.push(`Sistema de fixação do cooler compatível com ${cpu.socket}.`);
    }

    if (cooler.maxTdpWatts < cpu.maxTurboWatts * 0.72) {
      issues.push({
        id: 'cooler_tdp_undersized',
        severity: 'yellow',
        category: 'cooling',
        blocksAssembly: false,
        blocksBoot: false,
        title: `Capacidade térmica do cooler (${cooler.maxTdpWatts}W) baixa para ${cpu.name}`,
        explanation: `Em cargas elevadas o processador pode atingir até ${cpu.maxTurboWatts}W, causando temperaturas altas e thermal throttling.`,
        suggestion: 'Considere um Air Cooler torre (AK400/NH-D15) ou Water Cooler 240/360 mm.',
      });
    }
  }

  if (cooler && pcCase) {
    if (cooler.radiatorSizeMm === 0 && cooler.heightMm > pcCase.maxCoolerHeightMm) {
      issues.push({
        id: 'cooler_height_exceeded',
        severity: 'red',
        category: 'cooling',
        blocksAssembly: true,
        blocksBoot: true,
        title: `Air Cooler (${cooler.heightMm} mm) ultrapassa o limite do gabinete (${pcCase.maxCoolerHeightMm} mm)`,
        explanation: `A tampa lateral do ${pcCase.name} não fecha com um dissipador de ${cooler.heightMm} mm.`,
        suggestion: 'Troque para um cooler mais baixo (como AK400 de 155 mm) ou um gabinete Mid/Full Tower mais largo.',
      });
    }
    if (cooler.radiatorSizeMm > 0 && !pcCase.supportedRadiatorsMm.includes(cooler.radiatorSizeMm)) {
      issues.push({
        id: 'cooler_radiator_unsupported',
        severity: 'red',
        category: 'cooling',
        blocksAssembly: true,
        blocksBoot: true,
        title: `Gabinete não suporta radiador de ${cooler.radiatorSizeMm} mm`,
        explanation: `O ${pcCase.name} aceita radiadores de ${pcCase.supportedRadiatorsMm.join(' / ')} mm, incompatível com este Water Cooler de ${cooler.radiatorSizeMm} mm.`,
        suggestion: 'Escolha um Water Cooler de 240 mm ou um gabinete compatível com 360 mm (4000D Airflow / Meshify 2 XL).',
      });
    }
  }

  if (cpu && cooler && (!build.thermalPasteId || build.thermalPastePattern === 'none')) {
    issues.push({
      id: 'missing_thermal_paste',
      severity: 'yellow',
      category: 'cooling',
      blocksAssembly: false,
      blocksBoot: false,
      title: 'Pasta térmica não aplicada entre o processador e o cooler',
      explanation: 'Sem pasta térmica, microbolhas de ar isolam o calor e elevam a temperatura da CPU em +25 °C a +30 °C, provocando throttling severo ou desligamento.',
      suggestion: 'Aplique uma pasta térmica (padrão gota ou X) diretamente sobre o processador na Oficina.',
    });
  }

  // 6. Storage Slots & Interfaces
  if (mb && storages.length > 0) {
    const nvmeCount = storages.filter((s) => s.interfaceType === 'M.2 NVMe').length;
    const sataSsdCount = storages.filter((s) => s.interfaceType === 'SATA SSD').length;
    const hddCount = storages.filter((s) => s.interfaceType === 'SATA HDD').length;
    const totalSata = sataSsdCount + hddCount;

    if (nvmeCount > mb.m2Slots) {
      issues.push({
        id: 'storage_m2_exceeded',
        severity: 'red',
        category: 'storage',
        blocksAssembly: true,
        blocksBoot: false,
        title: `SSDs M.2 (${nvmeCount}) excedem os ${mb.m2Slots} slots M.2 da placa-mãe`,
        explanation: `A ${mb.name} oferece ${mb.m2Slots} slot(s) M.2.`,
        suggestion: 'Remova um SSD M.2 ou utilize um SSD SATA 2.5".',
      });
    }

    if (totalSata > mb.sataPorts) {
      issues.push({
        id: 'storage_sata_exceeded',
        severity: 'red',
        category: 'storage',
        blocksAssembly: true,
        blocksBoot: false,
        title: `Unidades SATA (${totalSata}) excedem as ${mb.sataPorts} portas SATA da placa`,
        explanation: `Não há portas SATA livres suficientes na placa-mãe.`,
        suggestion: 'Remova uma unidade SATA excedente.',
      });
    }

    if (pcCase && sataSsdCount > pcCase.sataBays25) {
      issues.push({
        id: 'storage_case_25_bays',
        severity: 'yellow',
        category: 'storage',
        blocksAssembly: false,
        blocksBoot: false,
        title: `SSDs 2.5" excedem as ${pcCase.sataBays25} baias dedicadas do gabinete`,
        explanation: 'Será necessário adaptador de baia 3.5" para 2.5".',
        suggestion: 'Prefira SSD M.2 NVMe ou gabinete com mais baias.',
      });
    }

    if (pcCase && hddCount > pcCase.hddBays35) {
      issues.push({
        id: 'storage_case_35_bays',
        severity: 'red',
        category: 'storage',
        blocksAssembly: true,
        blocksBoot: false,
        title: `HDs 3.5" (${hddCount}) excedem as ${pcCase.hddBays35} baias do gabinete`,
        explanation: `O gabinete ${pcCase.name} possui apenas ${pcCase.hddBays35} baia(s) física(s) para HD de 3.5".`,
        suggestion: 'Remova um HD 3.5" ou escolha um gabinete com mais gaiolas.',
      });
    }

    const nvmeDowngrade = storages.find((s) => s.interfaceType === 'M.2 NVMe' && (s.pcieGen ?? 3) > mb.m2PcieVersion);
    if (nvmeDowngrade) {
      issues.push({
        id: 'storage_nvme_gen_cap',
        severity: 'yellow',
        category: 'storage',
        blocksAssembly: false,
        blocksBoot: false,
        title: `SSD ${nvmeDowngrade.name} limitado a PCIe ${mb.m2PcieVersion}.0`,
        explanation: `O slot M.2 desta placa-mãe opera em PCIe ${mb.m2PcieVersion}.0, reduzindo a velocidade sequencial máxima para cerca de 3.500 MB/s.`,
        suggestion: 'Funciona normalmente e ainda é muito mais rápido que um SSD SATA ou HD.',
      });
    }
  }

  // 7. PSU Form Factor, Wattage & Connectors
  if (psu && pcCase && !pcCase.supportedPsu.includes(psu.formFactor)) {
    issues.push({
      id: 'psu_case_form_factor',
      severity: 'red',
      category: 'power',
      blocksAssembly: true,
      blocksBoot: true,
      title: `Fonte ${psu.formFactor} incompatível com o gabinete`,
      explanation: `O gabinete suporta fontes ${pcCase.supportedPsu.join(' / ')}.`,
      suggestion: 'Escolha uma fonte no padrão suportado pelo gabinete.',
    });
  }

  if (psu && gpu) {
    if (gpu.powerConnector === '12V-2x6' && !psu.has12V2x6) {
      if (psu.pcie8PinCount >= 2) {
        issues.push({
          id: 'psu_12v2x6_adapter',
          severity: 'yellow',
          category: 'power',
          blocksAssembly: false,
          blocksBoot: false,
          title: `GPU usa conector 12V-2x6 e fonte não possui cabo nativo`,
          explanation: `A ${gpu.name} requer 12V-2x6. A fonte ${psu.name} funcionará apenas com adaptador 2x8-pin para 12V-2x6.`,
          suggestion: 'Para maior segurança elétrica e organização, prefira fontes ATX 3.0/3.1 com cabo 12V-2x6 nativo.',
        });
      } else {
        issues.push({
          id: 'psu_12v2x6_missing',
          severity: 'red',
          category: 'power',
          blocksAssembly: false,
          blocksBoot: true,
          title: 'Fonte sem conectores PCIe suficientes para a placa de vídeo',
          explanation: 'A fonte não possui nem cabo 12V-2x6 nativo nem conectores PCIe de 8 pinos suficientes.',
          suggestion: 'Substitua por uma fonte ATX 3.0/3.1 de maior potência.',
        });
      }
    } else if (gpu.powerConnector === '2x8-pin' && psu.pcie8PinCount < 2) {
      issues.push({
        id: 'psu_pcie_8pin_missing',
        severity: 'red',
        category: 'power',
        blocksAssembly: false,
        blocksBoot: true,
        title: 'Fonte não possui 2 conectores PCIe de 8 pinos para a GPU',
        explanation: `A ${gpu.name} exige 2 cabos PCIe de 8 pinos dedicados.`,
        suggestion: 'Escolha uma fonte de 650W ou superior com pelo menos 2 cabos PCIe 8 pinos.',
      });
    }
  }

  if (psu) {
    const power = evaluatePower(build);
    if (power.status === 'insufficient') {
      issues.push({
        id: 'psu_underpowered',
        severity: 'red',
        category: 'power',
        blocksAssembly: false,
        blocksBoot: false,
        title: `Fonte (${psu.wattage}W) abaixo da demanda máxima estimada (${power.peakWatts}W)`,
        explanation: `Sob carga de jogos ou estresse, o consumo excede a capacidade nominal segura da fonte, podendo causar desligamento de proteção (OPP).`,
        suggestion: `Instale uma fonte de pelo menos ${Math.ceil((power.peakWatts * 1.25) / 50) * 50}W com certificação 80+ Gold.`,
      });
    } else if (power.status === 'tight') {
      issues.push({
        id: 'psu_tight_headroom',
        severity: 'yellow',
        category: 'power',
        blocksAssembly: false,
        blocksBoot: false,
        title: `Margem de potência reduzida (${power.headroomPct}% livre em pico)`,
        explanation: `A fonte consegue alimentar o sistema, porém trabalha próxima ao limite em carga máxima, elevando ruído e reduzindo margem para futuros upgrades.`,
        suggestion: 'Recomenda-se manter pelo menos 20% de folga energética em pico.',
      });
    } else {
      passedChecks.push(`Potência nominal da fonte (${psu.wattage}W) com boa folga para o pico de ${power.peakWatts}W.`);
    }
  }

  // 8. Video Output & Display Cable Bandwidth
  if (cpu && !gpu && !cpu.hasIntegratedGraphics) {
    issues.push({
      id: 'no_video_output',
      severity: 'red',
      category: 'video',
      blocksAssembly: false,
      blocksBoot: true,
      title: 'Sistema sem saída de vídeo (CPU sem vídeo integrado e sem GPU)',
      explanation: `O ${cpu.name} não possui gráficos integrados. Sem uma placa de vídeo dedicada, o PC liga mas não gera imagem no monitor.`,
      suggestion: 'Instale uma placa de vídeo dedicada ou escolha um processador com gráficos integrados (ex.: Ryzen 5 7600 / Core Ultra).',
    });
  }

  if (monitor && cable) {
    const monSupportsPort = monitor.ports.some(
      (p) =>
        (p.startsWith('HDMI') && cable.videoPortType.startsWith('HDMI')) ||
        (p.startsWith('DisplayPort') && cable.videoPortType.startsWith('DisplayPort'))
    );
    if (!monSupportsPort) {
      issues.push({
        id: 'video_cable_port_mismatch',
        severity: 'red',
        category: 'video',
        blocksAssembly: false,
        blocksBoot: true,
        title: `Cabo ${cable.videoPortType} não encaixa nas entradas do monitor`,
        explanation: `O monitor ${monitor.name} aceita apenas ${monitor.ports.join(' / ')}.`,
        suggestion: `Troque para um cabo compatível com ${monitor.ports[0]}.`,
      });
    } else {
      const cableCap =
        monitor.widthPx >= 3840
          ? cable.maxHzAt4k
          : monitor.widthPx >= 2560
            ? cable.maxHzAt1440p
            : cable.maxHzAt1080p;

      if (cableCap < monitor.refreshRateHz) {
        issues.push({
          id: 'video_cable_hz_bottleneck',
          severity: 'yellow',
          category: 'video',
          blocksAssembly: false,
          blocksBoot: false,
          title: `Cabo ${cable.videoPortType} limita o monitor de ${monitor.refreshRateHz}Hz para ${cableCap}Hz`,
          explanation: `A largura de banda de ${cable.maxBandwidthGbps} Gbps do cabo não comporta ${monitor.resolutionLabel} a ${monitor.refreshRateHz}Hz.`,
          suggestion: 'Utilize um cabo DisplayPort 1.4/2.1 ou HDMI 2.1 para liberar a frequência máxima do monitor.',
        });
      } else {
        passedChecks.push(`Cabo ${cable.videoPortType} suporta ${monitor.resolutionLabel} a ${monitor.refreshRateHz}Hz.`);
      }
    }
  }

  let status: CompatibilitySeverity = 'green';
  if (issues.some((i) => i.severity === 'red')) {
    status = 'red';
  } else if (issues.some((i) => i.severity === 'yellow')) {
    status = 'yellow';
  }

  return {
    status,
    issues,
    passedChecks,
    canAssemble: !issues.some((i) => i.blocksAssembly),
    canBoot: !issues.some((i) => i.blocksBoot),
  };
}
