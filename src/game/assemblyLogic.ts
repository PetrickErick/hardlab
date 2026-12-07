import { COMPONENT_DEFINITIONS, SLOT_DEFINITIONS } from './componentsData';
import type {
  AssemblyState,
  ComponentId,
  HintResult,
  InstallResult,
  PowerDiagnostic,
  ProgressSummary,
  SlotId,
} from './types';

export function createInitialState(): AssemblyState {
  return {
    installed: {
      motherboard: false,
      cpu: false,
      ram: false,
      cooler: false,
      ssd: false,
      hdd: false,
      psu: false,
      gpu: false,
      internal_power_cable: false,
      internal_data_cable: false,
      monitor: false,
      video_cable: false,
      keyboard: false,
      mouse: false,
      ac_power_cable: false,
    },
    activeStage: 'internal',
    powerStatus: 'off',
    hintsUsed: 0,
    mistakesCount: 0,
  };
}

export function hasAnyStorage(state: AssemblyState): boolean {
  return state.installed.ssd || state.installed.hdd;
}

export function isStorageOptional(state: AssemblyState, componentId: ComponentId): boolean {
  if (componentId === 'ssd') {
    return state.installed.hdd && !state.installed.ssd;
  }
  if (componentId === 'hdd') {
    return state.installed.ssd && !state.installed.hdd;
  }
  return false;
}

export function getProgress(state: AssemblyState): ProgressSummary {
  const s1Checks = [
    state.installed.motherboard,
    state.installed.cpu,
    state.installed.ram,
    state.installed.cooler,
    hasAnyStorage(state),
    state.installed.psu,
    state.installed.gpu,
    state.installed.internal_power_cable,
    state.installed.internal_data_cable,
  ];
  const s2Checks = [
    state.installed.monitor,
    state.installed.video_cable,
    state.installed.keyboard,
    state.installed.mouse,
    state.installed.ac_power_cable,
  ];

  const stage1Completed = s1Checks.filter(Boolean).length;
  const stage1Total = s1Checks.length;
  const stage2Completed = s2Checks.filter(Boolean).length;
  const stage2Total = s2Checks.length;
  const completedSteps = stage1Completed + stage2Completed;
  const totalSteps = stage1Total + stage2Total;
  const percentage = Math.round((completedSteps / totalSteps) * 100);

  return {
    completedSteps,
    totalSteps,
    percentage,
    stage1Completed,
    stage1Total,
    stage2Completed,
    stage2Total,
    isStage1Ready: stage1Completed === stage1Total,
    isAllReady: completedSteps === totalSteps,
  };
}

function getPrerequisiteError(
  state: AssemblyState,
  componentId: ComponentId
): { message: string; stageSuggestion?: 'internal' | 'external' } | null {
  const def = COMPONENT_DEFINITIONS[componentId];

  for (const prereqId of def.prerequisites) {
    if (!state.installed[prereqId]) {
      const prereq = COMPONENT_DEFINITIONS[prereqId];
      if (componentId === 'cpu' && prereqId === 'motherboard') {
        return {
          message: 'Instale primeiro a placa-mãe no gabinete para poder encaixar o processador no soquete dela.',
          stageSuggestion: 'internal',
        };
      }
      if (componentId === 'ram' && prereqId === 'motherboard') {
        return {
          message: 'A memória RAM é conectada diretamente na placa-mãe. Instale a placa-mãe primeiro.',
          stageSuggestion: 'internal',
        };
      }
      if (componentId === 'cooler' && prereqId === 'motherboard') {
        return {
          message: 'Instale primeiro a placa-mãe e o processador antes de colocar o cooler.',
          stageSuggestion: 'internal',
        };
      }
      if (componentId === 'cooler' && prereqId === 'cpu') {
        return {
          message: 'O cooler vai em cima do processador para resfriá-lo. Encaixe o processador primeiro.',
          stageSuggestion: 'internal',
        };
      }
      if (componentId === 'gpu' && prereqId === 'motherboard') {
        return {
          message: 'A placa de vídeo encaixa na placa-mãe. Instale a placa-mãe primeiro.',
          stageSuggestion: 'internal',
        };
      }
      if (componentId === 'internal_power_cable') {
        return {
          message:
            prereqId === 'motherboard'
              ? 'Instale a placa-mãe antes de conectar o cabo de energia interno.'
              : 'Instale a fonte de alimentação antes de ligar o cabo de energia até a placa-mãe.',
          stageSuggestion: 'internal',
        };
      }
      if (componentId === 'internal_data_cable' && prereqId === 'motherboard') {
        return {
          message: 'Instale a placa-mãe antes de conectar o cabo de armazenamento.',
          stageSuggestion: 'internal',
        };
      }
      if (componentId === 'video_cable' && prereqId === 'monitor') {
        return {
          message: 'Coloque o monitor na bancada antes de conectar o cabo de vídeo.',
          stageSuggestion: 'external',
        };
      }
      if (componentId === 'video_cable' && prereqId === 'gpu') {
        return {
          message: 'Instale a placa de vídeo dentro do gabinete (Etapa 1) para conectar o cabo de vídeo nela.',
          stageSuggestion: 'internal',
        };
      }
      if (componentId === 'ac_power_cable' && prereqId === 'psu') {
        return {
          message: 'Instale primeiro a fonte de alimentação dentro do gabinete (Etapa 1) para ligar o cabo de força.',
          stageSuggestion: 'internal',
        };
      }

      return {
        message: `Antes de instalar ${def.name}, instale primeiro: ${prereq.name}.`,
        stageSuggestion: prereq.stage,
      };
    }
  }

  if (def.requiresAnyStorage && !hasAnyStorage(state)) {
    return {
      message: 'Instale primeiro um SSD ou um HD na baia de armazenamento para poder conectar o cabo de dados.',
      stageSuggestion: 'internal',
    };
  }

  return null;
}

export function attemptInstall(
  state: AssemblyState,
  componentId: ComponentId,
  slotId: SlotId
): InstallResult {
  const def = COMPONENT_DEFINITIONS[componentId];
  const slot = SLOT_DEFINITIONS[slotId];

  if (state.installed[componentId]) {
    return {
      ok: false,
      nextState: state,
      feedbackTitle: `${def.name} já instalado`,
      feedbackMessage: 'Este componente já está no lugar correto. Continue com as próximas peças!',
      feedbackTone: 'info',
    };
  }

  // Wrong slot?
  if (!slot.accepts.includes(componentId)) {
    return {
      ok: false,
      nextState: {
        ...state,
        mistakesCount: state.mistakesCount + 1,
      },
      feedbackTitle: 'Esse não é o encaixe correto',
      feedbackMessage: `${slot.educationalRole} Tente levar ${def.name} ${def.tipLocation}.`,
      feedbackTone: 'error',
    };
  }

  // Right slot, check prerequisites
  const prereqError = getPrerequisiteError(state, componentId);
  if (prereqError) {
    return {
      ok: false,
      nextState: {
        ...state,
        mistakesCount: state.mistakesCount + 1,
      },
      feedbackTitle: 'Quase lá! Falta uma peça antes',
      feedbackMessage: prereqError.message,
      feedbackTone: 'error',
      targetStageSuggestion: prereqError.stageSuggestion,
    };
  }

  const nextInstalled = {
    ...state.installed,
    [componentId]: true,
  };

  const nextState: AssemblyState = {
    ...state,
    installed: nextInstalled,
  };

  const progress = getProgress(nextState);
  let successMsg = def.description;
  if (componentId === 'ssd' && !state.installed.hdd) {
    successMsg = 'SSD encaixado! Como você já instalou armazenamento, o HD agora é opcional.';
  } else if (componentId === 'hdd' && !state.installed.ssd) {
    successMsg = 'HD encaixado! Como você já instalou armazenamento, o SSD agora é opcional.';
  } else if (state.activeStage === 'internal' && progress.isStage1Ready && !getProgress(state).isStage1Ready) {
    successMsg = 'Etapa 1 concluída! Todos os componentes internos essenciais estão montados. Avance para a Etapa 2.';
  } else if (progress.isAllReady) {
    successMsg = 'Tudo conectado! Pressione o botão "Ligar computador" para testar sua montagem.';
  }

  return {
    ok: true,
    nextState,
    feedbackTitle: `${def.name} instalado!`,
    feedbackMessage: successMsg,
    feedbackTone: 'success',
  };
}

export function diagnosePowerOn(state: AssemblyState): PowerDiagnostic {
  const issues: PowerDiagnostic['issues'] = [];

  if (!state.installed.psu) {
    issues.push({
      message: 'O computador precisa de energia para funcionar. Instale a fonte de alimentação na Etapa 1.',
      stage: 'internal',
      componentId: 'psu',
    });
  }
  if (!state.installed.ac_power_cable) {
    issues.push({
      message: 'O computador precisa de energia para funcionar. Conecte o cabo de força na tomada (Etapa 2).',
      stage: 'external',
      componentId: 'ac_power_cable',
    });
  }
  if (!state.installed.motherboard) {
    issues.push({
      message: 'A placa-mãe ainda não foi instalada para conectar os componentes.',
      stage: 'internal',
      componentId: 'motherboard',
    });
  }
  if (!state.installed.internal_power_cable) {
    issues.push({
      message: 'O cabo de energia interno ainda não foi ligado entre a fonte e a placa-mãe.',
      stage: 'internal',
      componentId: 'internal_power_cable',
    });
  }
  if (!state.installed.cpu) {
    issues.push({
      message: 'Você ainda não instalou o processador (CPU) na placa-mãe.',
      stage: 'internal',
      componentId: 'cpu',
    });
  }
  if (!state.installed.cooler) {
    issues.push({
      message: 'Instale o cooler sobre o processador para evitar superaquecimento.',
      stage: 'internal',
      componentId: 'cooler',
    });
  }
  if (!state.installed.ram) {
    issues.push({
      message: 'Você ainda não instalou a memória RAM.',
      stage: 'internal',
      componentId: 'ram',
    });
  }
  if (!hasAnyStorage(state)) {
    issues.push({
      message: 'Instale um SSD ou um HD para guardar o sistema operacional.',
      stage: 'internal',
      componentId: 'ssd',
    });
  } else if (!state.installed.internal_data_cable) {
    issues.push({
      message: 'Conecte o cabo de armazenamento entre a placa-mãe e o seu SSD ou HD.',
      stage: 'internal',
      componentId: 'internal_data_cable',
    });
  }
  if (!state.installed.gpu) {
    issues.push({
      message: 'Instale a placa de vídeo para gerar as imagens do computador.',
      stage: 'internal',
      componentId: 'gpu',
    });
  }
  if (!state.installed.monitor || !state.installed.video_cable) {
    issues.push({
      message: 'Verifique a conexão do monitor e do cabo de vídeo na Etapa 2.',
      stage: 'external',
      componentId: !state.installed.monitor ? 'monitor' : 'video_cable',
    });
  }
  if (!state.installed.keyboard) {
    issues.push({
      message: 'Conecte o teclado na bancada para poder digitar comandos.',
      stage: 'external',
      componentId: 'keyboard',
    });
  }
  if (!state.installed.mouse) {
    issues.push({
      message: 'Conecte o mouse na bancada para poder movimentar o cursor.',
      stage: 'external',
      componentId: 'mouse',
    });
  }

  if (issues.length === 0) {
    return {
      ready: true,
      headline: 'Todos os componentes estão prontos! Iniciando o computador...',
      issues: [],
    };
  }

  return {
    ready: false,
    headline: issues[0].message,
    issues,
  };
}

export function getNextHint(state: AssemblyState): HintResult {
  const orderedSteps: ComponentId[] = [
    'motherboard',
    'cpu',
    'ram',
    'cooler',
    'ssd',
    'psu',
    'gpu',
    'internal_power_cable',
    'internal_data_cable',
    'monitor',
    'video_cable',
    'keyboard',
    'mouse',
    'ac_power_cable',
  ];

  for (const id of orderedSteps) {
    if (id === 'ssd' && hasAnyStorage(state)) {
      continue;
    }
    if (!state.installed[id]) {
      const def = COMPONENT_DEFINITIONS[id];
      const storageNote =
        id === 'ssd'
          ? 'Escolha o SSD ou o HD (não precisa instalar os dois) e arraste até a baia de armazenamento à direita.'
          : `Arraste ${def.name} até ${def.tipLocation}.`;
      return {
        componentId: id,
        slotId: def.targetSlot,
        stage: def.stage,
        title: `Dica: instale ${id === 'ssd' ? 'um SSD ou HD' : def.name}`,
        message: storageNote,
        readyToPowerOn: false,
      };
    }
  }

  return {
    componentId: null,
    slotId: null,
    stage: 'external',
    title: 'Tudo pronto para ligar!',
    message: 'Todas as peças essenciais e cabos estão conectados. Clique no botão "Ligar computador" para testar.',
    readyToPowerOn: true,
  };
}

export function getInstalledSummaryList(state: AssemblyState): { name: string; description: string }[] {
  const summary: { name: string; description: string }[] = [
    {
      name: 'Gabinete',
      description: 'Estrutura que abriga e protege os componentes internos do computador.',
    },
  ];

  const order: ComponentId[] = [
    'motherboard',
    'cpu',
    'ram',
    'cooler',
    'ssd',
    'hdd',
    'psu',
    'gpu',
    'internal_power_cable',
    'internal_data_cable',
    'monitor',
    'video_cable',
    'keyboard',
    'mouse',
    'ac_power_cable',
  ];

  for (const id of order) {
    if (state.installed[id]) {
      const def = COMPONENT_DEFINITIONS[id];
      summary.push({
        name: def.name,
        description: def.description,
      });
    }
  }

  return summary;
}
