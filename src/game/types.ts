export type ComponentId =
  | 'motherboard'
  | 'cpu'
  | 'ram'
  | 'cooler'
  | 'ssd'
  | 'hdd'
  | 'psu'
  | 'gpu'
  | 'internal_power_cable'
  | 'internal_data_cable'
  | 'monitor'
  | 'video_cable'
  | 'keyboard'
  | 'mouse'
  | 'ac_power_cable';

export type InspectableId = ComponentId | 'case';

export type SlotId =
  | 'slot_motherboard'
  | 'slot_cpu'
  | 'slot_ram'
  | 'slot_cooler'
  | 'slot_storage'
  | 'slot_psu'
  | 'slot_gpu'
  | 'slot_internal_power'
  | 'slot_internal_data'
  | 'slot_monitor'
  | 'slot_video_cable'
  | 'slot_keyboard'
  | 'slot_mouse'
  | 'slot_ac_power';

export type StageId = 'internal' | 'external';

export type AppScreen = 'title' | 'workbench';

export type PowerStatus = 'off' | 'booting' | 'running';

export interface ComponentDefinition {
  id: ComponentId;
  name: string;
  shortName: string;
  stage: StageId;
  category: 'hardware' | 'storage' | 'cable' | 'peripheral';
  targetSlot: SlotId;
  description: string;
  whereToConnect: string;
  tipLocation: string;
  prerequisites: ComponentId[];
  requiresAnyStorage?: boolean;
}

export interface SlotDefinition {
  id: SlotId;
  stage: StageId;
  label: string;
  accepts: ComponentId[];
  educationalRole: string;
}

export interface AssemblyState {
  installed: Record<ComponentId, boolean>;
  activeStage: StageId;
  powerStatus: PowerStatus;
  hintsUsed: number;
  mistakesCount: number;
}

export interface InstallResult {
  ok: boolean;
  nextState: AssemblyState;
  feedbackTitle: string;
  feedbackMessage: string;
  feedbackTone: 'success' | 'error' | 'info';
  targetStageSuggestion?: StageId;
}

export interface HintResult {
  componentId: ComponentId | null;
  slotId: SlotId | null;
  stage: StageId;
  title: string;
  message: string;
  readyToPowerOn: boolean;
}

export interface PowerDiagnostic {
  ready: boolean;
  headline: string;
  issues: {
    message: string;
    stage: StageId;
    componentId?: ComponentId;
  }[];
}

export interface ProgressSummary {
  completedSteps: number;
  totalSteps: number;
  percentage: number;
  stage1Completed: number;
  stage1Total: number;
  stage2Completed: number;
  stage2Total: number;
  isStage1Ready: boolean;
  isAllReady: boolean;
}
