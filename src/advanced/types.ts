export const CATALOG_VERSION = '2.0.0';

export type HardwareCategory =
  | 'cpu'
  | 'motherboard'
  | 'gpu'
  | 'ram'
  | 'storage'
  | 'psu'
  | 'cooler'
  | 'case'
  | 'fan'
  | 'thermal_paste'
  | 'monitor'
  | 'cable'
  | 'peripheral';

export type CpuSocket = 'AM4' | 'AM5' | 'LGA1700' | 'LGA1851';
export type MemoryType = 'DDR4' | 'DDR5';
export type FormFactor = 'ATX' | 'Micro-ATX' | 'Mini-ITX';
export type CaseSizeClass = 'Mini Tower' | 'Mid Tower' | 'Full Tower';
export type PsuFormFactor = 'ATX' | 'SFX';
export type StorageInterface = 'M.2 NVMe' | 'SATA SSD' | 'SATA HDD';
export type CoolerType = 'stock' | 'air_tower' | 'air_dual_tower' | 'aio_240' | 'aio_360';
export type GpuPowerConnector = '1x8-pin' | '2x8-pin' | '12V-2x6';
export type VideoPortType = 'HDMI 2.0' | 'HDMI 2.1' | 'DisplayPort 1.4' | 'DisplayPort 2.1';
export type ThermalPastePattern = 'none' | 'pea' | 'cross' | 'excess';
export type FanPosition = 'front_top' | 'front_mid' | 'front_bot' | 'rear' | 'top_rear' | 'top_front';
export type FanDirection = 'intake' | 'exhaust';
export type LoadProfile = 'idle' | 'gaming' | 'productivity' | 'stress';
export type GuidanceLevel = 'guided' | 'moderate' | 'free';
export type FanCurvePreset = 'silent' | 'balanced' | 'performance' | 'full';
export type AdvancedWorkspaceTab =
  | 'workshop'
  | 'catalog'
  | 'compatibility'
  | 'cooling'
  | 'power'
  | 'bios'
  | 'os'
  | 'benchmark'
  | 'saved';

export interface BasePart {
  id: string;
  category: HardwareCategory;
  brand: string;
  name: string;
  modelCode: string;
  catalogImage: string;
  installedImage: string;
  priceRefBrl: number; // Simulated educational market reference value (BRL)
  sourceRef: string;
  summary: string;
}

export interface CpuPart extends BasePart {
  category: 'cpu';
  socket: CpuSocket;
  architecture: string;
  generationTag: string; // e.g., 'ryzen5000', 'ryzen7000', 'ryzen9000', 'intel12', 'intel14', 'coreUltra200'
  cores: number;
  threads: number;
  baseClockGhz: number;
  boostClockGhz: number;
  l3CacheMb: number;
  tdpWatts: number;
  maxTurboWatts: number;
  tjMaxC: number;
  supportedMemory: MemoryType[];
  maxMemorySpeedMt: number;
  hasIntegratedGraphics: boolean;
  igpuName?: string;
  singleCoreIndex: number; // Calibrated reference index (Ryzen 5 5600 = 100)
  multiCoreIndex: number;  // Calibrated reference index (Ryzen 5 5600 = 100)
  gamingIndex: number;     // Calibrated gaming CPU index (Ryzen 5 5600 = 100)
  pcieVersion: 4 | 5;
}

export interface MotherboardPart extends BasePart {
  category: 'motherboard';
  socket: CpuSocket;
  chipset: string;
  formFactor: FormFactor;
  memoryType: MemoryType;
  memorySlots: 2 | 4;
  maxMemoryGb: number;
  maxMemorySpeedMt: number;
  pcieX16Version: 3 | 4 | 5;
  m2Slots: number;
  m2PcieVersion: 3 | 4 | 5;
  sataPorts: number;
  powerConnectors: string;
  nativeCpuGenerations: string[];
  biosUpdateCpuGenerations: string[]; // Supported after BIOS update
  fanHeaders: number;
  rearVideoOutputs: VideoPortType[];
  usbPortsCount: number;
  vrmTier: 'entry' | 'mid' | 'high';
  supportsOverclock: boolean;
  visualStyle: 'atx' | 'matx' | 'itx';
}

export interface GpuPart extends BasePart {
  category: 'gpu';
  vendor: 'NVIDIA' | 'AMD' | 'Intel';
  architecture: string;
  vramGb: number;
  memoryBusBits: number;
  tgpWatts: number;
  recommendedPsuWatts: number;
  pcieInterface: string;
  pcieVersion: 4 | 5;
  lengthMm: number;
  thicknessSlots: number;
  coolingStyle: 'dual_compact' | 'dual_standard' | 'triple_flagship';
  powerConnector: GpuPowerConnector;
  videoOutputs: VideoPortType[];
  supportsRayTracing: boolean;
  upscalingTech: 'DLSS' | 'FSR' | 'XeSS';
  supportsFrameGen: boolean;
  rasterPerfIndex: number; // Calibrated index (RTX 3060 = 100)
  rtPerfIndex: number;     // Calibrated RT index (RTX 3060 = 100)
}

export interface RamPart extends BasePart {
  category: 'ram';
  memoryType: MemoryType;
  totalCapacityGb: number;
  modules: 1 | 2;
  speedMt: number;
  jedecSpeedMt: number;
  casLatency: number;
  profileSupport: 'XMP' | 'EXPO' | 'XMP/EXPO' | 'JEDEC';
  voltageV: number;
}

export interface StoragePart extends BasePart {
  category: 'storage';
  interfaceType: StorageInterface;
  capacityGb: number;
  pcieGen?: 3 | 4 | 5;
  readSpeedMbs: number;
  writeSpeedMbs: number;
  powerWatts: number;
  bootSpeedScore: number; // 1..100
}

export interface PsuPart extends BasePart {
  category: 'psu';
  wattage: number;
  efficiencyRating: '80+ Bronze' | '80+ Gold' | '80+ Platinum';
  efficiencyAt20: number;
  efficiencyAt50: number;
  efficiencyAt100: number;
  formFactor: PsuFormFactor;
  modular: 'Full Modular' | 'Semi Modular' | 'Não Modular';
  pcie8PinCount: number;
  has12V2x6: boolean;
  eps8PinCount: number;
  sataPowerCount: number;
}

export interface CoolerPart extends BasePart {
  category: 'cooler';
  coolerType: CoolerType;
  supportedSockets: CpuSocket[];
  maxTdpWatts: number;
  heightMm: number; // For air/stock coolers (pump height for AIO)
  radiatorSizeMm: 0 | 240 | 360;
  maxRpm: number;
  noiseMaxDba: number;
  thermalResistance: number; // Lower = better heat transfer (°C/W effective)
}

export interface CasePart extends BasePart {
  category: 'case';
  sizeClass: CaseSizeClass;
  supportedMotherboards: FormFactor[];
  supportedPsu: PsuFormFactor[];
  maxGpuLengthMm: number;
  maxGpuSlots: number;
  maxCoolerHeightMm: number;
  supportedRadiatorsMm: number[];
  maxFans: number;
  sataBays25: number;
  hddBays35: number;
  airflowIndex: number; // 0.65 (restricted) .. 1.05 (high mesh)
  internalVolumeLiters: number;
  includedFans: number;
}

export interface FanPart extends BasePart {
  category: 'fan';
  sizeMm: 120 | 140;
  maxRpm: number;
  airflowCfm: number;
  staticPressureMmH2O: number;
  noiseMaxDba: number;
  powerWatts: number;
}

export interface ThermalPastePart extends BasePart {
  category: 'thermal_paste';
  thermalConductivityWmK: number;
  tempBonusC: number; // Cooling delta relative to generic paste
}

export interface MonitorPart extends BasePart {
  category: 'monitor';
  resolutionLabel: 'HD (1280×720)' | 'Full HD (1920×1080)' | 'Quad HD (2560×1440)' | '4K UHD (3840×2160)';
  widthPx: number;
  heightPx: number;
  sizeInches: number;
  refreshRateHz: 60 | 75 | 120 | 144 | 165 | 240 | 360;
  panelType: 'IPS' | 'VA' | 'Fast IPS' | 'OLED';
  adaptiveSync: 'Nenhum' | 'FreeSync' | 'G-Sync Compatible / FreeSync';
  ports: VideoPortType[];
}

export interface CablePart extends BasePart {
  category: 'cable';
  videoPortType: VideoPortType;
  maxBandwidthGbps: number;
  maxHzAt1080p: number;
  maxHzAt1440p: number;
  maxHzAt4k: number;
}

export interface PeripheralPart extends BasePart {
  category: 'peripheral';
  peripheralKind: 'keyboard_mouse_combo';
  pollingRateHz: number;
  connection: 'USB';
}

export type AnyHardwarePart =
  | CpuPart
  | MotherboardPart
  | GpuPart
  | RamPart
  | StoragePart
  | PsuPart
  | CoolerPart
  | CasePart
  | FanPart
  | ThermalPastePart
  | MonitorPart
  | CablePart
  | PeripheralPart;

export interface InstalledFan {
  uid: string;
  partId: string;
  position: FanPosition;
  direction: FanDirection;
}

export interface BiosConfig {
  xmpExpoEnabled: boolean;
  fanCurve: FanCurvePreset;
  bootOrder: string[]; // Installed storage partIds
  biosUpdated: boolean;
  ecoPowerLimit: boolean;
}

export interface DisplaySettings {
  resolutionWidth: number;
  resolutionHeight: number;
  targetRefreshHz: number;
  vsyncEnabled: boolean;
  adaptiveSyncEnabled: boolean;
}

export interface AdvancedBuildState {
  buildName: string;
  caseId: string | null;
  motherboardId: string | null;
  cpuId: string | null;
  coolerId: string | null;
  thermalPasteId: string | null;
  thermalPastePattern: ThermalPastePattern;
  ramIds: string[]; // Each entry is a RamPart kit installed (1 or 2 kits within DIMM slots)
  gpuId: string | null;
  storageIds: string[]; // Multiple NVMe / SATA SSD / HDD
  psuId: string | null;
  fans: InstalledFan[];
  monitorId: string | null;
  videoCableId: string | null;
  peripheralId: string | null;
  // Cable & physical connections
  cablesConnected: {
    atx24Pin: boolean;
    cpuEps: boolean;
    gpuPower: boolean;
    storageSata: boolean;
    acPower: boolean;
    videoSignal: boolean;
  };
  bios: BiosConfig;
  display: DisplaySettings;
  ambientTempC: number;
  loadProfile: LoadProfile;
  guidanceLevel: GuidanceLevel;
  budgetLimitBrl: number | null;
}

export type CompatibilitySeverity = 'green' | 'yellow' | 'red';

export interface CompatibilityIssue {
  id: string;
  severity: CompatibilitySeverity;
  category: 'socket' | 'bios' | 'memory' | 'physical' | 'cooling' | 'storage' | 'power' | 'video';
  blocksAssembly: boolean;
  blocksBoot: boolean;
  title: string;
  explanation: string;
  suggestion: string;
}

export interface CompatibilityReport {
  status: CompatibilitySeverity;
  issues: CompatibilityIssue[];
  passedChecks: string[];
  canAssemble: boolean;
  canBoot: boolean;
}

export interface PowerReport {
  idleWatts: number;
  gamingWatts: number;
  productivityWatts: number;
  peakWatts: number;
  activeLoadWatts: number;
  psuNominalWatts: number;
  efficiencyPct: number;
  wallDrawWatts: number;
  headroomWatts: number;
  headroomPct: number;
  perfPerWatt: number;
  status: 'optimal' | 'tight' | 'insufficient' | 'missing';
  breakdown: { label: string; watts: number }[];
  notes: string[];
}

export interface ThermalReport {
  ambientC: number;
  caseInternalC: number;
  cpuTempC: number;
  cpuTjMaxC: number;
  gpuTempC: number;
  gpuTjMaxC: number;
  vrmTempC: number;
  ramTempC: number;
  storageTempC: number;
  intakeCfm: number;
  exhaustCfm: number;
  pressureType: 'positive' | 'neutral' | 'negative';
  airflowScore: number; // 0..100
  avgFanRpm: number;
  estimatedNoiseDba: number;
  cpuThrottlePct: number; // 0..45
  gpuThrottlePct: number; // 0..35
  thermalShutdown: boolean;
  status: 'cool' | 'warm' | 'throttling' | 'critical';
  warnings: string[];
}

export interface BootDiagnosticStep {
  stage: 'power' | 'post' | 'video' | 'os';
  label: string;
  led: 'PWR' | 'CPU' | 'DRAM' | 'VGA' | 'BOOT';
  passed: boolean;
  detail: string;
}

export interface BootDiagnosticReport {
  canPowerOn: boolean;
  canPassPost: boolean;
  canDisplayVideo: boolean;
  canBootOs: boolean;
  failureCode: string | null;
  headline: string;
  explanation: string;
  steps: BootDiagnosticStep[];
}

export type GraphicsSceneId = 'forest' | 'cybercity' | 'architecture' | 'space' | 'particles';
export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export interface GraphicsTestConfig {
  sceneId: GraphicsSceneId;
  resolution: '720p' | '1080p' | '1440p' | '4k';
  quality: GraphicsQuality;
  rayTracing: boolean;
  upscaling: boolean;
  frameGen: boolean;
  vsync: boolean;
  fpsCap: 0 | 60 | 120 | 144 | 240;
}

export interface GraphicsTestMetrics {
  avgFps: number;
  onePercentLowFps: number;
  frameTimeMs: number;
  displayedHzCap: number;
  monitorNativeHz: number;
  cableMaxHz: number;
  tearingRisk: boolean;
  cpuUtilPct: number;
  gpuUtilPct: number;
  ramUsedGb: number;
  ramTotalGb: number;
  vramUsedGb: number;
  vramTotalGb: number;
  vramSpillPenalty: boolean;
  limitingFactor: string;
  rtAvailable: boolean;
  upscalingLabel: string;
  frameGenAvailable: boolean;
  notes: string[];
}

export interface BottleneckInsight {
  workload: string;
  primaryLimiter: string;
  severity: 'balanced' | 'moderate' | 'strong';
  explanation: string;
  upgradeAdvice: string;
}

export interface BenchmarkResult {
  timestamp: string;
  cpuScore: number;
  gpuScore: number;
  ramScore: number;
  storageScore: number;
  coolingScore: number;
  efficiencyScore: number;
  balanceScore: number;
  overallScore: number;
  activityScores: {
    competitive1080p: number;
    aaaHighQuality: number;
    productivityEditing: number;
    studyGeneral: number;
  };
  strengths: string[];
  limitations: string[];
  upgradeSuggestions: string[];
  bottlenecks: BottleneckInsight[];
}

export interface UpgradeHistoryEntry {
  timestamp: string;
  summary: string;
  scoreDelta?: number;
}

export interface SavedBuildRecord {
  id: string;
  name: string;
  savedAt: string;
  totalPriceRefBrl: number;
  build: AdvancedBuildState;
  lastBenchmark?: BenchmarkResult;
  upgradeHistory: UpgradeHistoryEntry[];
}
