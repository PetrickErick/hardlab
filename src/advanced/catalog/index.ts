import {
  CATALOG_VERSION,
  type AdvancedBuildState,
  type AnyHardwarePart,
  type CablePart,
  type CasePart,
  type CoolerPart,
  type CpuPart,
  type FanPart,
  type GpuPart,
  type HardwareCategory,
  type MonitorPart,
  type MotherboardPart,
  type PeripheralPart,
  type PsuPart,
  type RamPart,
  type StoragePart,
  type ThermalPastePart,
} from '../types';
import { CPU_CATALOG } from './cpus';
import { GPU_CATALOG } from './gpus';
import { RAM_CATALOG, STORAGE_CATALOG } from './memoryStorage';
import { MOTHERBOARD_CATALOG } from './motherboards';
import {
  CABLE_CATALOG,
  CASE_CATALOG,
  COOLER_CATALOG,
  FAN_CATALOG,
  MONITOR_CATALOG,
  PERIPHERAL_CATALOG,
  PSU_CATALOG,
  THERMAL_PASTE_CATALOG,
} from './powerCoolingCases';

export {
  CATALOG_VERSION,
  CABLE_CATALOG,
  CASE_CATALOG,
  COOLER_CATALOG,
  CPU_CATALOG,
  FAN_CATALOG,
  GPU_CATALOG,
  MONITOR_CATALOG,
  MOTHERBOARD_CATALOG,
  PERIPHERAL_CATALOG,
  PSU_CATALOG,
  RAM_CATALOG,
  STORAGE_CATALOG,
  THERMAL_PASTE_CATALOG,
};

export const ALL_CATALOG_PARTS: AnyHardwarePart[] = [
  ...CPU_CATALOG,
  ...MOTHERBOARD_CATALOG,
  ...GPU_CATALOG,
  ...RAM_CATALOG,
  ...STORAGE_CATALOG,
  ...PSU_CATALOG,
  ...COOLER_CATALOG,
  ...CASE_CATALOG,
  ...FAN_CATALOG,
  ...THERMAL_PASTE_CATALOG,
  ...MONITOR_CATALOG,
  ...CABLE_CATALOG,
  ...PERIPHERAL_CATALOG,
];

const PART_MAP = new Map<string, AnyHardwarePart>(ALL_CATALOG_PARTS.map((p) => [p.id, p]));

export function getPartById<T extends AnyHardwarePart = AnyHardwarePart>(id: string | null | undefined): T | null {
  if (!id) return null;
  return (PART_MAP.get(id) as T | undefined) ?? null;
}

export const getCpu = (id: string | null | undefined) => getPartById<CpuPart>(id);
export const getMotherboard = (id: string | null | undefined) => getPartById<MotherboardPart>(id);
export const getGpu = (id: string | null | undefined) => getPartById<GpuPart>(id);
export const getRam = (id: string | null | undefined) => getPartById<RamPart>(id);
export const getStorage = (id: string | null | undefined) => getPartById<StoragePart>(id);
export const getPsu = (id: string | null | undefined) => getPartById<PsuPart>(id);
export const getCooler = (id: string | null | undefined) => getPartById<CoolerPart>(id);
export const getCase = (id: string | null | undefined) => getPartById<CasePart>(id);
export const getFan = (id: string | null | undefined) => getPartById<FanPart>(id);
export const getThermalPaste = (id: string | null | undefined) => getPartById<ThermalPastePart>(id);
export const getMonitor = (id: string | null | undefined) => getPartById<MonitorPart>(id);
export const getCable = (id: string | null | undefined) => getPartById<CablePart>(id);
export const getPeripheral = (id: string | null | undefined) => getPartById<PeripheralPart>(id);

export const CATEGORY_LABELS: Record<HardwareCategory, string> = {
  case: 'Gabinetes',
  motherboard: 'Placas-mãe',
  cpu: 'Processadores',
  cooler: 'Refrigeração',
  thermal_paste: 'Pasta Térmica',
  ram: 'Memória RAM',
  gpu: 'Placas de Vídeo',
  storage: 'Armazenamento',
  psu: 'Fontes (PSU)',
  fan: 'Ventoinhas',
  monitor: 'Monitores',
  cable: 'Cabos de Vídeo',
  peripheral: 'Periféricos',
};

export function calculateBuildPriceBrl(build: AdvancedBuildState): number {
  let total = 0;
  const singleIds = [
    build.caseId,
    build.motherboardId,
    build.cpuId,
    build.coolerId,
    build.thermalPasteId,
    build.gpuId,
    build.psuId,
    build.monitorId,
    build.videoCableId,
    build.peripheralId,
  ];
  for (const id of singleIds) {
    const p = getPartById(id);
    if (p) total += p.priceRefBrl;
  }
  for (const id of build.ramIds) {
    const p = getRam(id);
    if (p) total += p.priceRefBrl;
  }
  for (const id of build.storageIds) {
    const p = getStorage(id);
    if (p) total += p.priceRefBrl;
  }
  for (const f of build.fans) {
    const p = getFan(f.partId);
    if (p) total += p.priceRefBrl;
  }
  return total;
}

export function createEmptyAdvancedBuild(): AdvancedBuildState {
  return {
    buildName: 'Nova Montagem HardLab',
    caseId: 'case_corsair_4000d',
    motherboardId: null,
    cpuId: null,
    coolerId: null,
    thermalPasteId: null,
    thermalPastePattern: 'none',
    ramIds: [],
    gpuId: null,
    storageIds: [],
    psuId: null,
    fans: [
      { uid: 'fan_default_1', partId: 'fan_arctic_p12', position: 'front_mid', direction: 'intake' },
      { uid: 'fan_default_2', partId: 'fan_arctic_p12', position: 'rear', direction: 'exhaust' },
    ],
    monitorId: 'mon_aoc_24g2_144',
    videoCableId: 'cable_dp_14',
    peripheralId: 'periph_logitech_mk235',
    cablesConnected: {
      atx24Pin: false,
      cpuEps: false,
      gpuPower: false,
      storageSata: false,
      acPower: false,
      videoSignal: false,
    },
    bios: {
      xmpExpoEnabled: false,
      fanCurve: 'balanced',
      bootOrder: [],
      biosUpdated: false,
      ecoPowerLimit: false,
    },
    display: {
      resolutionWidth: 1920,
      resolutionHeight: 1080,
      targetRefreshHz: 144,
      vsyncEnabled: false,
      adaptiveSyncEnabled: true,
    },
    ambientTempC: 24,
    loadProfile: 'gaming',
    guidanceLevel: 'guided',
    budgetLimitBrl: 8500,
  };
}

export interface BuildPreset {
  id: string;
  label: string;
  subtitle: string;
  targetUse: string;
  build: AdvancedBuildState;
}

export const STARTER_PRESETS: BuildPreset[] = [
  {
    id: 'preset_budget_am4',
    label: 'Estudo & Jogos 1080p (AM4)',
    subtitle: 'Ryzen 5 5600 · B550 · RX 6600 · 16GB DDR4',
    targetUse: 'Econômico e equilibrado para Full HD e estudos',
    build: {
      buildName: 'Estação AM4 1080p Econômica',
      caseId: 'case_cm_q300l',
      motherboardId: 'mb_asus_a520m_k',
      cpuId: 'cpu_r5_5600',
      coolerId: 'cool_deepcool_ak400',
      thermalPasteId: 'paste_arctic_mx6',
      thermalPastePattern: 'pea',
      ramIds: ['ram_kingston_16_d4_3200'],
      gpuId: 'gpu_rx_6600',
      storageIds: ['sto_kingston_nv2_500gb'],
      psuId: 'psu_corsair_cx550',
      fans: [
        { uid: 'p1_f1', partId: 'fan_arctic_p12', position: 'front_mid', direction: 'intake' },
        { uid: 'p1_f2', partId: 'fan_arctic_p12', position: 'rear', direction: 'exhaust' },
      ],
      monitorId: 'mon_aoc_24g2_144',
      videoCableId: 'cable_dp_14',
      peripheralId: 'periph_logitech_mk235',
      cablesConnected: {
        atx24Pin: true,
        cpuEps: true,
        gpuPower: true,
        storageSata: true,
        acPower: true,
        videoSignal: true,
      },
      bios: {
        xmpExpoEnabled: true,
        fanCurve: 'balanced',
        bootOrder: ['sto_kingston_nv2_500gb'],
        biosUpdated: true,
        ecoPowerLimit: false,
      },
      display: {
        resolutionWidth: 1920,
        resolutionHeight: 1080,
        targetRefreshHz: 144,
        vsyncEnabled: false,
        adaptiveSyncEnabled: true,
      },
      ambientTempC: 24,
      loadProfile: 'gaming',
      guidanceLevel: 'moderate',
      budgetLimitBrl: 5500,
    },
  },
  {
    id: 'preset_balanced_1440p',
    label: 'Gamer 1440p Equilibrado (AM5)',
    subtitle: 'Ryzen 5 9600X · B850M · RTX 5070 · 32GB DDR5',
    targetUse: 'Quad HD 165Hz com DLSS 4 e ótimo fluxo de ar',
    build: {
      buildName: 'HardLab 1440p AM5 Equilibrado',
      caseId: 'case_corsair_4000d',
      motherboardId: 'mb_msi_b850m_mortar',
      cpuId: 'cpu_r5_9600x',
      coolerId: 'cool_corsair_h100x_240',
      thermalPasteId: 'paste_arctic_mx6',
      thermalPastePattern: 'cross',
      ramIds: ['ram_kingston_32_d5_6000'],
      gpuId: 'gpu_rtx_5070_triple',
      storageIds: ['sto_wd_sn850x_1tb'],
      psuId: 'psu_corsair_rm750e',
      fans: [
        { uid: 'p2_f1', partId: 'fan_arctic_p12', position: 'front_top', direction: 'intake' },
        { uid: 'p2_f2', partId: 'fan_arctic_p12', position: 'front_mid', direction: 'intake' },
        { uid: 'p2_f3', partId: 'fan_arctic_p12', position: 'front_bot', direction: 'intake' },
        { uid: 'p2_f4', partId: 'fan_arctic_p12', position: 'rear', direction: 'exhaust' },
      ],
      monitorId: 'mon_lg_27gp850_165',
      videoCableId: 'cable_dp_14',
      peripheralId: 'periph_hyperx_gamer_kit',
      cablesConnected: {
        atx24Pin: true,
        cpuEps: true,
        gpuPower: true,
        storageSata: true,
        acPower: true,
        videoSignal: true,
      },
      bios: {
        xmpExpoEnabled: true,
        fanCurve: 'balanced',
        bootOrder: ['sto_wd_sn850x_1tb'],
        biosUpdated: true,
        ecoPowerLimit: false,
      },
      display: {
        resolutionWidth: 2560,
        resolutionHeight: 1440,
        targetRefreshHz: 165,
        vsyncEnabled: false,
        adaptiveSyncEnabled: true,
      },
      ambientTempC: 24,
      loadProfile: 'gaming',
      guidanceLevel: 'free',
      budgetLimitBrl: 13500,
    },
  },
  {
    id: 'preset_workstation_4k',
    label: 'Entusiasta 4K & Workstation',
    subtitle: 'Ryzen 7 9800X3D · X870 · RTX 5080 · 64GB DDR5',
    targetUse: '4K 144Hz Ultra, Ray Tracing e produtividade pesada',
    build: {
      buildName: 'Workstation 4K Flagship',
      caseId: 'case_fractal_meshify_2xl',
      motherboardId: 'mb_asus_x870_tuf',
      cpuId: 'cpu_r7_9800x3d',
      coolerId: 'cool_arctic_lf3_360',
      thermalPasteId: 'paste_noctua_nth2',
      thermalPastePattern: 'cross',
      ramIds: ['ram_corsair_64_d5_6000'],
      gpuId: 'gpu_rtx_5080_flagship',
      storageIds: ['sto_samsung_990_pro_2tb', 'sto_seagate_barracuda_2tb'],
      psuId: 'psu_corsair_hx1000i',
      fans: [
        { uid: 'p3_f1', partId: 'fan_noctua_a12x25', position: 'front_top', direction: 'intake' },
        { uid: 'p3_f2', partId: 'fan_noctua_a12x25', position: 'front_mid', direction: 'intake' },
        { uid: 'p3_f3', partId: 'fan_noctua_a12x25', position: 'front_bot', direction: 'intake' },
        { uid: 'p3_f4', partId: 'fan_noctua_a12x25', position: 'rear', direction: 'exhaust' },
        { uid: 'p3_f5', partId: 'fan_noctua_a12x25', position: 'top_rear', direction: 'exhaust' },
      ],
      monitorId: 'mon_gigabyte_m28u_4k144',
      videoCableId: 'cable_dp_21',
      peripheralId: 'periph_hyperx_gamer_kit',
      cablesConnected: {
        atx24Pin: true,
        cpuEps: true,
        gpuPower: true,
        storageSata: true,
        acPower: true,
        videoSignal: true,
      },
      bios: {
        xmpExpoEnabled: true,
        fanCurve: 'performance',
        bootOrder: ['sto_samsung_990_pro_2tb', 'sto_seagate_barracuda_2tb'],
        biosUpdated: true,
        ecoPowerLimit: false,
      },
      display: {
        resolutionWidth: 3840,
        resolutionHeight: 2160,
        targetRefreshHz: 144,
        vsyncEnabled: false,
        adaptiveSyncEnabled: true,
      },
      ambientTempC: 24,
      loadProfile: 'gaming',
      guidanceLevel: 'free',
      budgetLimitBrl: 25000,
    },
  },
];
