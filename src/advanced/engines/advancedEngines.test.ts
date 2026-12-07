import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ALL_CATALOG_PARTS,
  CPU_CATALOG,
  MONITOR_CATALOG,
  MOTHERBOARD_CATALOG,
  STARTER_PRESETS,
  createEmptyAdvancedBuild,
} from '../catalog';
import {
  addCaseFan,
  connectAllRequiredCables,
  installPart,
  removePart,
  toggleFanDirection,
} from './assemblyEngine';
import { evaluateBootDiagnostics } from './bootBiosEngine';
import { evaluateCompatibility } from './compatibilityEngine';
import { evaluateBenchmark, evaluateGraphicsTest } from './performanceEngine';
import { evaluatePower } from './powerEngine';
import { evaluateThermals } from './thermalEngine';

describe('HardLab 2.0 Catalog Integrity', () => {
  it('contains 65+ verified real models with unique IDs and required coverage', () => {
    assert.ok(ALL_CATALOG_PARTS.length >= 65, `Expected >= 65 parts, got ${ALL_CATALOG_PARTS.length}`);
    const ids = new Set(ALL_CATALOG_PARTS.map((p) => p.id));
    assert.equal(ids.size, ALL_CATALOG_PARTS.length, 'Duplicate part IDs found');

    const sockets = new Set(CPU_CATALOG.map((c) => c.socket));
    assert.deepEqual([...sockets].sort(), ['AM4', 'AM5', 'LGA1700', 'LGA1851']);

    const formFactors = new Set(MOTHERBOARD_CATALOG.map((m) => m.formFactor));
    assert.deepEqual([...formFactors].sort(), ['ATX', 'Micro-ATX', 'Mini-ITX']);

    const refreshRates = new Set(MONITOR_CATALOG.map((m) => m.refreshRateHz));
    for (const hz of [60, 75, 120, 144, 165, 240, 360] as const) {
      assert.ok(refreshRates.has(hz), `Missing ${hz}Hz monitor`);
    }
  });

  it('has 3 complete starter presets that pass compatibility and boot cleanly', () => {
    assert.equal(STARTER_PRESETS.length, 3);
    for (const preset of STARTER_PRESETS) {
      const compat = evaluateCompatibility(preset.build);
      assert.equal(compat.canAssemble, true, `Preset ${preset.id} failed canAssemble`);
      assert.equal(compat.canBoot, true, `Preset ${preset.id} failed canBoot`);
      const boot = evaluateBootDiagnostics(preset.build);
      assert.equal(boot.canBootOs, true, `Preset ${preset.id} failed OS boot: ${boot.headline}`);
    }
  });
});

describe('Compatibility Engine', () => {
  it('detects AM4 CPU in AM5 motherboard as red assembly blocker', () => {
    const build = {
      ...createEmptyAdvancedBuild(),
      motherboardId: 'mb_gigabyte_b650_gaming_x',
      cpuId: 'cpu_r5_5600',
    };
    const report = evaluateCompatibility(build);
    assert.equal(report.status, 'red');
    assert.equal(report.canAssemble, false);
    assert.ok(report.issues.some((i) => i.id === 'cpu_mb_socket'));
  });

  it('flags B650 + Ryzen 9000 as BIOS update required (yellow) and resolves after BIOS update', () => {
    const base = {
      ...STARTER_PRESETS[1].build,
      motherboardId: 'mb_gigabyte_b650_gaming_x',
      cpuId: 'cpu_r5_9600x',
      bios: { ...STARTER_PRESETS[1].build.bios, biosUpdated: false },
    };
    const before = evaluateCompatibility(base);
    assert.ok(before.issues.some((i) => i.id === 'mb_bios_update_needed' && i.severity === 'yellow'));
    assert.equal(before.canBoot, false);

    const after = evaluateCompatibility({ ...base, bios: { ...base.bios, biosUpdated: true } });
    assert.ok(!after.issues.some((i) => i.id === 'mb_bios_update_needed'));
    assert.equal(after.canBoot, true);
  });

  it('blocks DDR4 RAM in DDR5 motherboard and oversized GPU/Cooler/360mm AIO in compact cases', () => {
    const ddrMismatch = {
      ...createEmptyAdvancedBuild(),
      motherboardId: 'mb_msi_b850m_mortar',
      ramIds: ['ram_kingston_16_d4_3200'],
    };
    assert.ok(evaluateCompatibility(ddrMismatch).issues.some((i) => i.id === 'ram_generation_mismatch' && i.blocksAssembly));

    const oversizedGpu = {
      ...createEmptyAdvancedBuild(),
      caseId: 'case_cm_q300l', // max 315mm
      gpuId: 'gpu_rtx_5080_flagship', // 340mm
    };
    assert.ok(evaluateCompatibility(oversizedGpu).issues.some((i) => i.id === 'gpu_length_exceeded' && i.blocksAssembly));

    const oversizedCooler = {
      ...createEmptyAdvancedBuild(),
      caseId: 'case_cm_q300l', // max 159mm
      coolerId: 'cool_noctua_nh_d15', // 165mm
    };
    assert.ok(evaluateCompatibility(oversizedCooler).issues.some((i) => i.id === 'cooler_height_exceeded' && i.blocksAssembly));

    const oversizedAio = {
      ...createEmptyAdvancedBuild(),
      caseId: 'case_nzxt_h5_flow', // max 240mm
      coolerId: 'cool_arctic_lf3_360', // 360mm
    };
    assert.ok(evaluateCompatibility(oversizedAio).issues.some((i) => i.id === 'cooler_radiator_unsupported' && i.blocksAssembly));
  });

  it('flags F-series CPU without dedicated GPU and HDMI 2.0 bottleneck on 4K 144Hz monitor', () => {
    const noVideo = {
      ...STARTER_PRESETS[0].build,
      motherboardId: 'mb_msi_b760m_mortar_d4',
      cpuId: 'cpu_i5_12400f',
      gpuId: null,
    };
    assert.ok(evaluateCompatibility(noVideo).issues.some((i) => i.id === 'no_video_output' && i.blocksBoot));

    const cableCap = {
      ...STARTER_PRESETS[2].build,
      monitorId: 'mon_gigabyte_m28u_4k144',
      videoCableId: 'cable_hdmi_20',
    };
    assert.ok(evaluateCompatibility(cableCap).issues.some((i) => i.id === 'video_cable_hz_bottleneck' && i.severity === 'yellow'));
  });
});

describe('Assembly Engine Physical Rules', () => {
  it('enforces physical removal dependencies and blocks incompatible slot keying', () => {
    let build = createEmptyAdvancedBuild();
    let res = installPart(build, 'mb_msi_b850m_mortar');
    assert.equal(res.ok, true);
    build = res.build;

    // DDR4 physically blocked in DDR5 slot
    const badRam = installPart(build, 'ram_kingston_16_d4_3200');
    assert.equal(badRam.ok, false);
    assert.match(badRam.message, /DDR4/i);

    // Install compatible CPU + Cooler
    build = installPart(build, 'cpu_r5_9600x').build;
    build = installPart(build, 'paste_arctic_mx6').build;
    build = installPart(build, 'cool_deepcool_ak400').build;

    // Cannot remove CPU while cooler is mounted
    const badCpuRm = removePart(build, 'cpu');
    assert.equal(badCpuRm.ok, false);

    // Cannot remove Motherboard while CPU & cooler are mounted
    const badMbRm = removePart(build, 'motherboard');
    assert.equal(badMbRm.ok, false);

    // Remove in proper physical order: cooler -> cpu -> motherboard
    build = removePart(build, 'cooler').build;
    build = removePart(build, 'cpu').build;
    const goodMbRm = removePart(build, 'motherboard');
    assert.equal(goodMbRm.ok, true);
  });
});

describe('Thermal, Power & Boot Engines', () => {
  it('models thermal paste omission, real per-CPU TjMax, fan direction balance, and fan curve impact', () => {
    const good = { ...STARTER_PRESETS[1].build, loadProfile: 'stress' as const };
    const goodTherm = evaluateThermals(good);

    const noPaste = { ...good, thermalPasteId: null, thermalPastePattern: 'none' as const };
    const noPasteTherm = evaluateThermals(noPaste);
    assert.ok(noPasteTherm.cpuTempC > goodTherm.cpuTempC + 20, 'Missing paste must raise CPU temp >20C');
    assert.ok(noPasteTherm.cpuThrottlePct > 0 || noPasteTherm.thermalShutdown);

    // Flipping all fans to exhaust lowers airflowScore vs balanced intake+exhaust
    let allExhaust = { ...good, loadProfile: good.loadProfile as typeof STARTER_PRESETS[1]['build']['loadProfile'] };
    for (const f of allExhaust.fans) {
      if (f.direction === 'intake') allExhaust = toggleFanDirection(allExhaust, f.uid);
    }
    const exhaustTherm = evaluateThermals(allExhaust);
    assert.ok(exhaustTherm.airflowScore < goodTherm.airflowScore);

    // Full fan curve cools better and is louder than silent
    const silentTherm = evaluateThermals({ ...good, bios: { ...good.bios, fanCurve: 'silent' } });
    const fullTherm = evaluateThermals({ ...good, bios: { ...good.bios, fanCurve: 'full' } });
    assert.ok(fullTherm.cpuTempC < silentTherm.cpuTempC);
    assert.ok(fullTherm.estimatedNoiseDba >= silentTherm.estimatedNoiseDba);

    // Verify real TjMax difference: 7800X3D (89C) vs Core Ultra 7 265K (105C)
    const t7800 = evaluateThermals({ ...good, cpuId: 'cpu_r7_7800x3d' });
    const t265k = evaluateThermals({ ...good, cpuId: 'cpu_ultra7_265k' });
    assert.equal(t7800.cpuTjMaxC, 89);
    assert.equal(t265k.cpuTjMaxC, 105);
  });

  it('models AC wall draw > DC load, efficiency differences, and insufficient PSU', () => {
    const buildGold = { ...STARTER_PRESETS[1].build, psuId: 'psu_corsair_rm750e', loadProfile: 'gaming' as const };
    const buildBronze = { ...buildGold, psuId: 'psu_corsair_cx650' };
    const pGold = evaluatePower(buildGold);
    const pBronze = evaluatePower(buildBronze);

    assert.ok(pGold.wallDrawWatts > pGold.activeLoadWatts);
    assert.ok(pGold.wallDrawWatts < pBronze.wallDrawWatts, 'Gold PSU must draw less AC power for same DC load');

    const underpowered = evaluatePower({ ...STARTER_PRESETS[2].build, psuId: 'psu_corsair_cx550' });
    assert.equal(underpowered.status, 'insufficient');
  });

  it('distinguishes power fail, BIOS fail, DRAM fail, no-video fail, and no-boot-device fail', () => {
    const base = STARTER_PRESETS[1].build;

    const noPower = evaluateBootDiagnostics({
      ...base,
      cablesConnected: { ...base.cablesConnected, acPower: false },
    });
    assert.equal(noPower.failureCode, 'ERR_NO_POWER');

    const biosFail = evaluateBootDiagnostics({
      ...base,
      motherboardId: 'mb_gigabyte_b650_gaming_x',
      cpuId: 'cpu_r5_9600x',
      bios: { ...base.bios, biosUpdated: false },
    });
    assert.equal(biosFail.failureCode, 'ERR_BIOS_MISMATCH');

    const dramFail = evaluateBootDiagnostics({ ...base, ramIds: [] });
    assert.equal(dramFail.failureCode, 'ERR_DRAM_POST');

    const noVideo = evaluateBootDiagnostics({
      ...base,
      cablesConnected: { ...base.cablesConnected, videoSignal: false },
    });
    assert.equal(noVideo.failureCode, 'ERR_NO_VIDEO');

    const noDisk = evaluateBootDiagnostics({ ...base, storageIds: [] });
    assert.equal(noDisk.failureCode, 'ERR_NO_BOOT_DEVICE');

    const allConnected = connectAllRequiredCables(base);
    const pass = evaluateBootDiagnostics(allConnected);
    assert.equal(pass.canBootOs, true);
  });
});

describe('Performance, FPS vs Hz & Benchmark Engines', () => {
  it('never caps GPU FPS by monitor Hz unless V-Sync is active, and models 4K & VRAM spill accurately', () => {
    const flagship = {
      ...STARTER_PRESETS[2].build,
      monitorId: 'mon_aoc_hd_60', // 60Hz monitor!
      videoCableId: 'cable_dp_21',
    };
    const noVsync = evaluateGraphicsTest(flagship, {
      sceneId: 'space',
      resolution: '1080p',
      quality: 'high',
      rayTracing: false,
      upscaling: false,
      frameGen: false,
      vsync: false,
      fpsCap: 0,
    });
    assert.ok(noVsync.avgFps > 120, `Expected unlocked GPU FPS >120 on 60Hz monitor, got ${noVsync.avgFps}`);
    assert.equal(noVsync.displayedHzCap, 60);
    assert.equal(noVsync.tearingRisk, true);

    const withVsync = evaluateGraphicsTest(flagship, {
      sceneId: 'space',
      resolution: '1080p',
      quality: 'high',
      rayTracing: false,
      upscaling: false,
      frameGen: false,
      vsync: true,
      fpsCap: 0,
    });
    assert.equal(withVsync.avgFps, 60);
    assert.equal(withVsync.tearingRisk, false);

    // 4K vs 1080p drop & VRAM spill on 8GB GPU
    const gpu8gb = { ...STARTER_PRESETS[1].build, gpuId: 'gpu_rtx_4060_dual' };
    const fhd = evaluateGraphicsTest(gpu8gb, {
      sceneId: 'cybercity',
      resolution: '1080p',
      quality: 'high',
      rayTracing: false,
      upscaling: false,
      frameGen: false,
      vsync: false,
      fpsCap: 0,
    });
    const uhdUltra = evaluateGraphicsTest(gpu8gb, {
      sceneId: 'cybercity',
      resolution: '4k',
      quality: 'ultra',
      rayTracing: true,
      upscaling: false,
      frameGen: false,
      vsync: false,
      fpsCap: 0,
    });
    assert.ok(uhdUltra.avgFps < fhd.avgFps * 0.45);
    assert.equal(uhdUltra.vramSpillPenalty, true);
  });

  it('produces contextual benchmark scores and bottleneck insights without flat percentages', () => {
    const budgetBench = evaluateBenchmark(STARTER_PRESETS[0].build);
    const flagshipBench = evaluateBenchmark(STARTER_PRESETS[2].build);
    assert.ok(flagshipBench.overallScore > budgetBench.overallScore);
    assert.ok(flagshipBench.bottlenecks.length >= 3);
    assert.ok(budgetBench.activityScores.studyGeneral > budgetBench.activityScores.aaaHighQuality);

    // Adding a case fan works cleanly
    const fanAdded = addCaseFan(STARTER_PRESETS[0].build, 'fan_noctua_a12x25');
    assert.equal(fanAdded.ok, true);
  });
});
