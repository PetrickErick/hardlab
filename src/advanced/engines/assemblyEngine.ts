import {
  getCase,
  getCooler,
  getCpu,
  getFan,
  getGpu,
  getMonitor,
  getMotherboard,
  getPartById,
  getRam,
  getStorage,
} from '../catalog';
import type {
  AdvancedBuildState,
  FanDirection,
  FanPosition,
  HardwareCategory,
  ThermalPastePattern,
} from '../types';

export interface AssemblyActionResult {
  ok: boolean;
  build: AdvancedBuildState;
  severity: 'success' | 'warning' | 'error';
  message: string;
}

export function installPart(
  build: AdvancedBuildState,
  partId: string,
  options?: { force?: boolean }
): AssemblyActionResult {
  const part = getPartById(partId);
  if (!part) {
    return { ok: false, build, severity: 'error', message: 'Componente não encontrado no catálogo.' };
  }

  const force = options?.force ?? false;
  const pcCase = getCase(build.caseId);
  const mb = getMotherboard(build.motherboardId);
  const cpu = getCpu(build.cpuId);

  switch (part.category) {
    case 'case': {
      // Trim fans if new case supports fewer fans
      const trimmedFans = build.fans.slice(0, part.maxFans);
      const next: AdvancedBuildState = {
        ...build,
        caseId: part.id,
        fans: trimmedFans,
      };
      return {
        ok: true,
        build: next,
        severity: 'success',
        message: `Gabinete alterado para ${part.name} (${part.sizeClass}).`,
      };
    }

    case 'motherboard': {
      if (!force && pcCase && !pcCase.supportedMotherboards.includes(part.formFactor)) {
        return {
          ok: false,
          build,
          severity: 'error',
          message: `Encaixe físico bloqueado: a placa-mãe ${part.formFactor} não cabe no gabinete ${pcCase.name} (suporta ${pcCase.supportedMotherboards.join(' / ')}).`,
        };
      }
      // If replacing an existing motherboard while parts are mounted, block unless removing mounted parts first?
      // To make catalog swapping ergonomic yet realistic: if motherboard is already empty or force, install cleanly;
      // if swapping from another MB, check if mounted CPU/RAM are incompatible and warn/clear or require removal.
      if (build.motherboardId && build.motherboardId !== part.id) {
        const hasMountedOnMb = Boolean(
          build.cpuId ||
            build.coolerId ||
            build.ramIds.length > 0 ||
            build.gpuId ||
            build.storageIds.some((id) => getStorage(id)?.interfaceType === 'M.2 NVMe')
        );
        if (hasMountedOnMb && !force) {
          return {
            ok: false,
            build,
            severity: 'error',
            message:
              'Para trocar a placa-mãe fisicamente, remova primeiro os componentes acoplados a ela (Cooler, CPU, RAM, GPU e SSD M.2) na Oficina.',
          };
        }
      }
      return {
        ok: true,
        build: { ...build, motherboardId: part.id },
        severity: 'success',
        message: `Placa-mãe ${part.name} (${part.socket} · ${part.memoryType}) fixada nos espaçadores do gabinete.`,
      };
    }

    case 'cpu': {
      if (!mb) {
        return {
          ok: false,
          build,
          severity: 'error',
          message: 'Instale uma placa-mãe no gabinete antes de encaixar o processador.',
        };
      }
      if (build.coolerId && build.cpuId && build.cpuId !== part.id && !force) {
        return {
          ok: false,
          build,
          severity: 'error',
          message: 'Remova o cooler do processador antes de substituir a CPU no soquete.',
        };
      }
      if (!force && part.socket !== mb.socket) {
        return {
          ok: false,
          build,
          severity: 'error',
          message: `Encaixe físico bloqueado: o processador ${part.name} usa soquete ${part.socket}, incompatível com o soquete ${mb.socket} da ${mb.name}.`,
        };
      }
      const needsBios = !mb.nativeCpuGenerations.includes(part.generationTag) && mb.biosUpdateCpuGenerations.includes(part.generationTag);
      return {
        ok: true,
        build: {
          ...build,
          cpuId: part.id,
          thermalPastePattern: build.cpuId === part.id ? build.thermalPastePattern : 'none',
        },
        severity: needsBios && !build.bios.biosUpdated ? 'warning' : 'success',
        message:
          needsBios && !build.bios.biosUpdated
            ? `${part.name} encaixado no soquete ${part.socket}. Atenção: o chipset ${mb.chipset} exigirá atualização de BIOS antes do boot.`
            : `${part.name} instalado no soquete ${part.socket}. Aplique pasta térmica antes de montar o cooler.`,
      };
    }

    case 'thermal_paste': {
      if (!build.cpuId) {
        return {
          ok: false,
          build,
          severity: 'error',
          message: 'Instale o processador primeiro para aplicar a pasta térmica sobre o dissipador integrado (IHS).',
        };
      }
      const pattern: ThermalPastePattern =
        build.thermalPastePattern === 'none' ? 'pea' : build.thermalPastePattern;
      return {
        ok: true,
        build: {
          ...build,
          thermalPasteId: part.id,
          thermalPastePattern: pattern,
        },
        severity: 'success',
        message: `Pasta térmica ${part.name} selecionada (${pattern === 'pea' ? 'padrão gota central' : pattern === 'cross' ? 'padrão X' : 'excesso'}).`,
      };
    }

    case 'cooler': {
      if (!cpu) {
        return {
          ok: false,
          build,
          severity: 'error',
          message: 'Instale o processador no soquete antes de fixar o cooler.',
        };
      }
      if (!force && !part.supportedSockets.includes(cpu.socket)) {
        return {
          ok: false,
          build,
          severity: 'error',
          message: `Fixação incompatível: ${part.name} suporta ${part.supportedSockets.join(', ')} e não encaixa no soquete ${cpu.socket}.`,
        };
      }
      if (!force && pcCase && part.radiatorSizeMm === 0 && part.heightMm > pcCase.maxCoolerHeightMm) {
        return {
          ok: false,
          build,
          severity: 'error',
          message: `Altura excedida: ${part.name} tem ${part.heightMm} mm e o gabinete ${pcCase.name} aceita até ${pcCase.maxCoolerHeightMm} mm.`,
        };
      }
      if (!force && pcCase && part.radiatorSizeMm > 0 && !pcCase.supportedRadiatorsMm.includes(part.radiatorSizeMm)) {
        return {
          ok: false,
          build,
          severity: 'error',
          message: `Radiador incompatível: ${pcCase.name} não possui suporte para radiador de ${part.radiatorSizeMm} mm.`,
        };
      }
      const noPaste = !build.thermalPasteId || build.thermalPastePattern === 'none';
      return {
        ok: true,
        build: { ...build, coolerId: part.id },
        severity: noPaste ? 'warning' : 'success',
        message: noPaste
          ? `${part.name} instalado, mas sem pasta térmica aplicada! Isso causará superaquecimento severo.`
          : `${part.name} fixado sobre o processador com contato térmico completo.`,
      };
    }

    case 'ram': {
      if (!mb) {
        return {
          ok: false,
          build,
          severity: 'error',
          message: 'Instale uma placa-mãe antes de encaixar os módulos de memória RAM.',
        };
      }
      if (!force && part.memoryType !== mb.memoryType) {
        return {
          ok: false,
          build,
          severity: 'error',
          message: `Entalhe físico incompatível: memória ${part.memoryType} não encaixa fisicamente em slots ${mb.memoryType} da ${mb.name}.`,
        };
      }
      const currentModules = build.ramIds.reduce((sum, id) => sum + (getRam(id)?.modules ?? 0), 0);
      if (!force && currentModules + part.modules > mb.memorySlots) {
        // If already full, offer clean replacement when installing a single kit that fits
        if (part.modules <= mb.memorySlots) {
          return {
            ok: true,
            build: { ...build, ramIds: [part.id] },
            severity: 'success',
            message: `Slots ocupados substituídos pelo kit ${part.name} (${part.totalCapacityGb} GB ${part.memoryType}).`,
          };
        }
        return {
          ok: false,
          build,
          severity: 'error',
          message: `A placa-mãe possui apenas ${mb.memorySlots} slots DIMM disponíveis.`,
        };
      }
      return {
        ok: true,
        build: { ...build, ramIds: [...build.ramIds, part.id] },
        severity: 'success',
        message: `${part.name} instalado nos slots DIMM (${currentModules + part.modules}/${mb.memorySlots} slots ocupados).`,
      };
    }

    case 'gpu': {
      if (!mb) {
        return {
          ok: false,
          build,
          severity: 'error',
          message: 'Instale uma placa-mãe antes de conectar a placa de vídeo no slot PCIe x16.',
        };
      }
      if (!force && pcCase && part.lengthMm > pcCase.maxGpuLengthMm) {
        return {
          ok: false,
          build,
          severity: 'error',
          message: `Espaço físico insuficiente: a ${part.name} mede ${part.lengthMm} mm, acima do limite de ${pcCase.maxGpuLengthMm} mm do gabinete ${pcCase.name}.`,
        };
      }
      if (!force && pcCase && part.thicknessSlots > pcCase.maxGpuSlots) {
        return {
          ok: false,
          build,
          severity: 'error',
          message: `Espessura incompatível: a GPU ocupa ${part.thicknessSlots} slots e o gabinete aceita até ${pcCase.maxGpuSlots} slots.`,
        };
      }
      return {
        ok: true,
        build: {
          ...build,
          gpuId: part.id,
          cablesConnected: { ...build.cablesConnected, gpuPower: false },
        },
        severity: 'success',
        message: `${part.name} (${part.lengthMm} mm) conectada ao slot PCIe x16. Conecte o cabo de energia ${part.powerConnector}.`,
      };
    }

    case 'storage': {
      if (!mb && part.interfaceType === 'M.2 NVMe') {
        return {
          ok: false,
          build,
          severity: 'error',
          message: 'Instale a placa-mãe antes de fixar um SSD M.2 NVMe.',
        };
      }
      const existingStorages = build.storageIds
        .map((id) => getStorage(id))
        .filter((s): s is NonNullable<typeof s> => Boolean(s));

      if (!force && part.interfaceType === 'M.2 NVMe' && mb) {
        const nvmeCount = existingStorages.filter((s) => s.interfaceType === 'M.2 NVMe').length;
        if (nvmeCount >= mb.m2Slots) {
          return {
            ok: false,
            build,
            severity: 'error',
            message: `Todos os ${mb.m2Slots} slot(s) M.2 da placa-mãe já estão ocupados. Remova um SSD M.2 ou escolha SSD/HD SATA.`,
          };
        }
      }
      if (!force && part.interfaceType !== 'M.2 NVMe' && mb) {
        const sataCount = existingStorages.filter((s) => s.interfaceType !== 'M.2 NVMe').length;
        if (sataCount >= mb.sataPorts) {
          return {
            ok: false,
            build,
            severity: 'error',
            message: `Todas as ${mb.sataPorts} portas SATA da placa-mãe estão ocupadas.`,
          };
        }
      }
      if (!force && part.interfaceType === 'SATA HDD' && pcCase) {
        const hddCount = existingStorages.filter((s) => s.interfaceType === 'SATA HDD').length;
        if (hddCount >= pcCase.hddBays35) {
          return {
            ok: false,
            build,
            severity: 'error',
            message: `Todas as ${pcCase.hddBays35} baias de 3.5" do gabinete estão ocupadas.`,
          };
        }
      }
      const nextIds = [...build.storageIds, part.id];
      const nextBootOrder = build.bios.bootOrder.includes(part.id)
        ? build.bios.bootOrder
        : [...build.bios.bootOrder, part.id];
      return {
        ok: true,
        build: {
          ...build,
          storageIds: nextIds,
          bios: { ...build.bios, bootOrder: nextBootOrder },
        },
        severity: 'success',
        message: `${part.name} (${part.interfaceType}) instalado e adicionado à ordem de boot.`,
      };
    }

    case 'psu': {
      if (!force && pcCase && !pcCase.supportedPsu.includes(part.formFactor)) {
        return {
          ok: false,
          build,
          severity: 'error',
          message: `Fonte ${part.formFactor} incompatível com o compartimento de fonte do gabinete.`,
        };
      }
      return {
        ok: true,
        build: { ...build, psuId: part.id },
        severity: 'success',
        message: `Fonte ${part.name} (${part.wattage}W · ${part.efficiencyRating}) fixada no compartimento inferior.`,
      };
    }

    case 'fan': {
      return addCaseFan(build, part.id);
    }

    case 'monitor': {
      return {
        ok: true,
        build: {
          ...build,
          monitorId: part.id,
          display: {
            ...build.display,
            resolutionWidth: part.widthPx,
            resolutionHeight: part.heightPx,
            targetRefreshHz: part.refreshRateHz,
          },
        },
        severity: 'success',
        message: `Monitor ${part.name} (${part.resolutionLabel} · ${part.refreshRateHz}Hz) posicionado na bancada.`,
      };
    }

    case 'cable': {
      return {
        ok: true,
        build: {
          ...build,
          videoCableId: part.id,
          cablesConnected: { ...build.cablesConnected, videoSignal: true },
        },
        severity: 'success',
        message: `Cabo ${part.name} conectado entre o computador e o monitor.`,
      };
    }

    case 'peripheral': {
      return {
        ok: true,
        build: { ...build, peripheralId: part.id },
        severity: 'success',
        message: `Kit ${part.name} conectado às portas USB.`,
      };
    }
  }
}

export function removePart(
  build: AdvancedBuildState,
  category: HardwareCategory,
  indexOrUid?: number | string
): AssemblyActionResult {
  switch (category) {
    case 'motherboard': {
      const blockers: string[] = [];
      if (build.coolerId) blockers.push('Cooler');
      if (build.cpuId) blockers.push('Processador');
      if (build.ramIds.length > 0) blockers.push('Memória RAM');
      if (build.gpuId) blockers.push('Placa de Vídeo');
      if (build.storageIds.some((id) => getStorage(id)?.interfaceType === 'M.2 NVMe')) {
        blockers.push('SSD M.2 NVMe');
      }
      if (blockers.length > 0) {
        return {
          ok: false,
          build,
          severity: 'error',
          message: `Dependência física: remova primeiro ${blockers.join(', ')} antes de retirar a placa-mãe do gabinete.`,
        };
      }
      return {
        ok: true,
        build: {
          ...build,
          motherboardId: null,
          cablesConnected: { ...build.cablesConnected, atx24Pin: false, cpuEps: false },
        },
        severity: 'success',
        message: 'Placa-mãe removida com segurança.',
      };
    }

    case 'cpu': {
      if (build.coolerId) {
        return {
          ok: false,
          build,
          severity: 'error',
          message: 'Dependência física: remova o cooler antes de destravar e retirar o processador do soquete.',
        };
      }
      return {
        ok: true,
        build: {
          ...build,
          cpuId: null,
          thermalPastePattern: 'none',
        },
        severity: 'success',
        message: 'Processador removido do soquete.',
      };
    }

    case 'cooler': {
      return {
        ok: true,
        build: { ...build, coolerId: null },
        severity: 'success',
        message: 'Cooler removido. O processador ficou exposto (verifique a pasta térmica ao reinstalar).',
      };
    }

    case 'thermal_paste': {
      return {
        ok: true,
        build: { ...build, thermalPasteId: null, thermalPastePattern: 'none' },
        severity: 'success',
        message: 'Pasta térmica limpa do IHS do processador.',
      };
    }

    case 'ram': {
      const idx = typeof indexOrUid === 'number' ? indexOrUid : build.ramIds.length - 1;
      if (idx < 0 || idx >= build.ramIds.length) {
        return { ok: false, build, severity: 'warning', message: 'Nenhum módulo de RAM para remover.' };
      }
      const next = [...build.ramIds];
      next.splice(idx, 1);
      return {
        ok: true,
        build: { ...build, ramIds: next },
        severity: 'success',
        message: 'Kit de memória RAM removido dos slots DIMM.',
      };
    }

    case 'gpu': {
      return {
        ok: true,
        build: {
          ...build,
          gpuId: null,
          cablesConnected: { ...build.cablesConnected, gpuPower: false },
        },
        severity: 'success',
        message: 'Placa de vídeo removida do slot PCIe x16.',
      };
    }

    case 'storage': {
      const idx = typeof indexOrUid === 'number' ? indexOrUid : build.storageIds.length - 1;
      if (idx < 0 || idx >= build.storageIds.length) {
        return { ok: false, build, severity: 'warning', message: 'Nenhuma unidade de armazenamento para remover.' };
      }
      const removedId = build.storageIds[idx];
      const next = [...build.storageIds];
      next.splice(idx, 1);
      const nextBoot = build.bios.bootOrder.filter((id) => next.includes(id));
      return {
        ok: true,
        build: {
          ...build,
          storageIds: next,
          bios: { ...build.bios, bootOrder: nextBoot },
        },
        severity: 'success',
        message: `${getStorage(removedId)?.name ?? 'Unidade'} removida do sistema.`,
      };
    }

    case 'psu': {
      return {
        ok: true,
        build: {
          ...build,
          psuId: null,
          cablesConnected: {
            ...build.cablesConnected,
            atx24Pin: false,
            cpuEps: false,
            gpuPower: false,
            acPower: false,
          },
        },
        severity: 'success',
        message: 'Fonte de alimentação removida e cabos de energia desconectados.',
      };
    }

    case 'fan': {
      if (typeof indexOrUid === 'string') {
        return removeCaseFan(build, indexOrUid);
      }
      const last = build.fans[build.fans.length - 1];
      if (!last) return { ok: false, build, severity: 'warning', message: 'Nenhuma ventoinha instalada.' };
      return removeCaseFan(build, last.uid);
    }

    case 'monitor': {
      return {
        ok: true,
        build: { ...build, monitorId: null, cablesConnected: { ...build.cablesConnected, videoSignal: false } },
        severity: 'success',
        message: 'Monitor removido da bancada.',
      };
    }

    case 'cable': {
      return {
        ok: true,
        build: { ...build, videoCableId: null, cablesConnected: { ...build.cablesConnected, videoSignal: false } },
        severity: 'success',
        message: 'Cabo de vídeo desconectado.',
      };
    }

    case 'peripheral': {
      return {
        ok: true,
        build: { ...build, peripheralId: null },
        severity: 'success',
        message: 'Periféricos removidos.',
      };
    }

    case 'case': {
      return {
        ok: false,
        build,
        severity: 'warning',
        message: 'Escolha outro gabinete no Catálogo para substituir o gabinete atual.',
      };
    }
  }
}

const FAN_POSITION_ORDER: { position: FanPosition; defaultDirection: FanDirection }[] = [
  { position: 'front_mid', defaultDirection: 'intake' },
  { position: 'rear', defaultDirection: 'exhaust' },
  { position: 'front_top', defaultDirection: 'intake' },
  { position: 'front_bot', defaultDirection: 'intake' },
  { position: 'top_rear', defaultDirection: 'exhaust' },
  { position: 'top_front', defaultDirection: 'exhaust' },
];

export function addCaseFan(
  build: AdvancedBuildState,
  fanPartId: string,
  preferredPosition?: FanPosition
): AssemblyActionResult {
  const pcCase = getCase(build.caseId);
  const fanPart = getFan(fanPartId);
  if (!fanPart) {
    return { ok: false, build, severity: 'error', message: 'Modelo de ventoinha inválido.' };
  }
  const maxFans = pcCase?.maxFans ?? 6;
  if (build.fans.length >= maxFans) {
    return {
      ok: false,
      build,
      severity: 'error',
      message: `Limite de ventoinhas atingido (${maxFans} posições ocupadas no gabinete ${pcCase?.name ?? ''}).`,
    };
  }
  const usedPositions = new Set(build.fans.map((f) => f.position));
  const slot = preferredPosition && !usedPositions.has(preferredPosition)
    ? FAN_POSITION_ORDER.find((s) => s.position === preferredPosition) ?? { position: preferredPosition, defaultDirection: 'intake' as FanDirection }
    : FAN_POSITION_ORDER.find((s) => !usedPositions.has(s.position));

  if (!slot) {
    return { ok: false, build, severity: 'error', message: 'Todas as posições de ventoinha estão ocupadas.' };
  }

  const uid = `fan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  return {
    ok: true,
    build: {
      ...build,
      fans: [
        ...build.fans,
        { uid, partId: fanPart.id, position: slot.position, direction: slot.defaultDirection },
      ],
    },
    severity: 'success',
    message: `Ventoinha ${fanPart.name} instalada (${slot.defaultDirection === 'intake' ? 'entrada de ar' : 'exaustão'}).`,
  };
}

export function removeCaseFan(build: AdvancedBuildState, uid: string): AssemblyActionResult {
  const next = build.fans.filter((f) => f.uid !== uid);
  return {
    ok: true,
    build: { ...build, fans: next },
    severity: 'success',
    message: 'Ventoinha removida do gabinete.',
  };
}

export function toggleFanDirection(build: AdvancedBuildState, uid: string): AdvancedBuildState {
  return {
    ...build,
    fans: build.fans.map((f) =>
      f.uid === uid ? { ...f, direction: f.direction === 'intake' ? 'exhaust' : 'intake' } : f
    ),
  };
}

export function applyThermalPastePattern(
  build: AdvancedBuildState,
  pattern: ThermalPastePattern,
  pasteId?: string
): AdvancedBuildState {
  return {
    ...build,
    thermalPasteId: pasteId ?? build.thermalPasteId ?? 'paste_arctic_mx6',
    thermalPastePattern: pattern,
  };
}

export function connectAllRequiredCables(build: AdvancedBuildState): AdvancedBuildState {
  const hasSata = build.storageIds.some((id) => {
    const s = getStorage(id);
    return s && s.interfaceType !== 'M.2 NVMe';
  });
  return {
    ...build,
    cablesConnected: {
      atx24Pin: Boolean(build.psuId && build.motherboardId),
      cpuEps: Boolean(build.psuId && build.motherboardId),
      gpuPower: Boolean(build.psuId && build.gpuId),
      storageSata: hasSata && Boolean(build.motherboardId),
      acPower: Boolean(build.psuId),
      videoSignal: Boolean(build.monitorId && build.videoCableId),
    },
  };
}

export function getNextAdvancedHint(build: AdvancedBuildState): {
  title: string;
  detail: string;
  targetCategory?: HardwareCategory;
} {
  if (!build.motherboardId) {
    return {
      title: '1. Instale a Placa-mãe',
      detail: 'Escolha uma placa-mãe no Catálogo (AM4, AM5, LGA1700 ou LGA1851) compatível com o gabinete.',
      targetCategory: 'motherboard',
    };
  }
  if (!build.cpuId) {
    const mb = getMotherboard(build.motherboardId);
    return {
      title: '2. Encaixe o Processador',
      detail: `Selecione uma CPU com soquete ${mb?.socket ?? ''} compatível com sua placa-mãe.`,
      targetCategory: 'cpu',
    };
  }
  if (!build.thermalPasteId || build.thermalPastePattern === 'none') {
    return {
      title: '3. Aplique a Pasta Térmica',
      detail: 'Aplique pasta térmica (padrão gota ou X) sobre o processador antes de montar o cooler.',
      targetCategory: 'thermal_paste',
    };
  }
  if (!build.coolerId) {
    return {
      title: '4. Instale o Sistema de Refrigeração',
      detail: 'Fixe um Air Cooler ou Water Cooler compatível com o soquete da CPU e com o gabinete.',
      targetCategory: 'cooler',
    };
  }
  if (build.ramIds.length === 0) {
    const mb = getMotherboard(build.motherboardId);
    return {
      title: '5. Instale a Memória RAM',
      detail: `Escolha um kit ${mb?.memoryType ?? ''} (preferencialmente 2 módulos Dual-Channel).`,
      targetCategory: 'ram',
    };
  }
  if (build.storageIds.length === 0) {
    return {
      title: '6. Adicione Armazenamento (SSD/HD)',
      detail: 'Instale ao menos um SSD M.2 NVMe ou SATA para carregar o HardLab OS.',
      targetCategory: 'storage',
    };
  }
  const cpu = getCpu(build.cpuId);
  if (!build.gpuId && cpu && !cpu.hasIntegratedGraphics) {
    return {
      title: '7. Instale a Placa de Vídeo',
      detail: `O ${cpu.name} não possui vídeo integrado — uma GPU dedicada é obrigatória para gerar imagem.`,
      targetCategory: 'gpu',
    };
  }
  if (!build.psuId) {
    return {
      title: '8. Instale a Fonte de Alimentação (PSU)',
      detail: 'Escolha uma fonte com potência suficiente e conectores adequados à sua placa de vídeo.',
      targetCategory: 'psu',
    };
  }
  if (
    !build.cablesConnected.atx24Pin ||
    !build.cablesConnected.cpuEps ||
    !build.cablesConnected.acPower ||
    (build.gpuId && !build.cablesConnected.gpuPower) ||
    !build.cablesConnected.videoSignal
  ) {
    return {
      title: '9. Conecte os Cabos de Energia e Vídeo',
      detail: 'Finalize as conexões ATX 24 pinos, EPS CPU, GPU, cabo de vídeo e tomada elétrica.',
    };
  }
  return {
    title: 'Montagem pronta para BIOS, OS Virtual e Benchmark',
    detail: 'Verifique a aba Compatibilidade, ative XMP/EXPO na BIOS e rode os testes gráficos de FPS e Benchmark.',
  };
}
