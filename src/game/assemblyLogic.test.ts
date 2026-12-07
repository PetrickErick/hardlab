import test from 'node:test';
import assert from 'node:assert/strict';
import {
  attemptInstall,
  createInitialState,
  diagnosePowerOn,
  getInstalledSummaryList,
  getNextHint,
  getProgress,
  hasAnyStorage,
  isStorageOptional,
} from './assemblyLogic';

test('initial state starts at 0% progress on internal stage', () => {
  const state = createInitialState();
  const progress = getProgress(state);
  assert.equal(progress.completedSteps, 0);
  assert.equal(progress.totalSteps, 14);
  assert.equal(progress.percentage, 0);
  assert.equal(state.activeStage, 'internal');
  assert.equal(state.powerStatus, 'off');
});

test('prerequisites enforce motherboard before CPU and CPU before cooler', () => {
  let state = createInitialState();

  const cpuEarly = attemptInstall(state, 'cpu', 'slot_cpu');
  assert.equal(cpuEarly.ok, false);
  assert.equal(cpuEarly.feedbackTone, 'error');
  assert.match(cpuEarly.feedbackMessage, /placa-mãe/i);

  const mb = attemptInstall(state, 'motherboard', 'slot_motherboard');
  assert.equal(mb.ok, true);
  state = mb.nextState;

  const coolerEarly = attemptInstall(state, 'cooler', 'slot_cooler');
  assert.equal(coolerEarly.ok, false);
  assert.match(coolerEarly.feedbackMessage, /processador/i);

  const cpuOk = attemptInstall(state, 'cpu', 'slot_cpu');
  assert.equal(cpuOk.ok, true);
  state = cpuOk.nextState;

  const coolerOk = attemptInstall(state, 'cooler', 'slot_cooler');
  assert.equal(coolerOk.ok, true);
});

test('wrong slot placement returns friendly educational error without breaking state', () => {
  const state = createInitialState();
  const wrong = attemptInstall(state, 'ram', 'slot_psu');
  assert.equal(wrong.ok, false);
  assert.equal(wrong.feedbackTone, 'error');
  assert.equal(wrong.nextState.installed.ram, false);
  assert.equal(wrong.nextState.mistakesCount, 1);
  assert.match(wrong.feedbackMessage, /fonte/i);
});

test('SSD and HD are mutually optional for completing storage requirement', () => {
  let state = createInitialState();
  assert.equal(hasAnyStorage(state), false);

  const ssdInstall = attemptInstall(state, 'ssd', 'slot_storage');
  assert.equal(ssdInstall.ok, true);
  state = ssdInstall.nextState;
  assert.equal(hasAnyStorage(state), true);
  assert.equal(isStorageOptional(state, 'hdd'), true);
  assert.equal(isStorageOptional(state, 'ssd'), false);

  // Also test HD-only path
  let stateHdd = createInitialState();
  const hddInstall = attemptInstall(stateHdd, 'hdd', 'slot_storage');
  assert.equal(hddInstall.ok, true);
  stateHdd = hddInstall.nextState;
  assert.equal(hasAnyStorage(stateHdd), true);
  assert.equal(isStorageOptional(stateHdd, 'ssd'), true);
});

test('diagnosePowerOn reports educational messages for missing pieces and passes when complete', () => {
  let state = createInitialState();
  const emptyDiag = diagnosePowerOn(state);
  assert.equal(emptyDiag.ready, false);
  assert.match(emptyDiag.headline, /energia/i);

  const steps: [Parameters<typeof attemptInstall>[1], Parameters<typeof attemptInstall>[2]][] = [
    ['motherboard', 'slot_motherboard'],
    ['cpu', 'slot_cpu'],
    ['ram', 'slot_ram'],
    ['cooler', 'slot_cooler'],
    ['ssd', 'slot_storage'],
    ['psu', 'slot_psu'],
    ['gpu', 'slot_gpu'],
    ['internal_power_cable', 'slot_internal_power'],
    ['internal_data_cable', 'slot_internal_data'],
  ];

  for (const [comp, slot] of steps) {
    const res = attemptInstall(state, comp, slot);
    assert.equal(res.ok, true, `Failed installing ${comp}: ${res.feedbackMessage}`);
    state = res.nextState;
  }

  assert.equal(getProgress(state).isStage1Ready, true);
  const halfDiag = diagnosePowerOn(state);
  assert.equal(halfDiag.ready, false);
  assert.ok(halfDiag.issues.some((i) => /monitor/i.test(i.message)));

  const extSteps: [Parameters<typeof attemptInstall>[1], Parameters<typeof attemptInstall>[2]][] = [
    ['monitor', 'slot_monitor'],
    ['video_cable', 'slot_video_cable'],
    ['keyboard', 'slot_keyboard'],
    ['mouse', 'slot_mouse'],
    ['ac_power_cable', 'slot_ac_power'],
  ];

  for (const [comp, slot] of extSteps) {
    const res = attemptInstall(state, comp, slot);
    assert.equal(res.ok, true, `Failed installing ${comp}: ${res.feedbackMessage}`);
    state = res.nextState;
  }

  const finalProgress = getProgress(state);
  assert.equal(finalProgress.percentage, 100);
  assert.equal(finalProgress.isAllReady, true);

  const finalDiag = diagnosePowerOn(state);
  assert.equal(finalDiag.ready, true);
  assert.equal(finalDiag.issues.length, 0);

  const hint = getNextHint(state);
  assert.equal(hint.readyToPowerOn, true);

  const summary = getInstalledSummaryList(state);
  assert.ok(summary.some((item) => item.name === 'Gabinete'));
  assert.ok(summary.some((item) => item.name === 'SSD'));
  assert.ok(!summary.some((item) => item.name === 'HD (Disco Rígido)'));
});

test('hint engine guides user step by step without modifying state', () => {
  const state = createInitialState();
  const h1 = getNextHint(state);
  assert.equal(h1.componentId, 'motherboard');
  assert.equal(h1.slotId, 'slot_motherboard');
  assert.equal(state.installed.motherboard, false);
});

test('all inspectable components include educational description and connection guidance', async () => {
  const { COMPONENT_LIST_ORDER, getInspectableInfo } = await import('./componentsData');
  const caseInfo = getInspectableInfo('case');
  assert.ok(caseInfo.description.length > 10);
  assert.ok(caseInfo.whereToConnect.length > 10);

  for (const id of COMPONENT_LIST_ORDER) {
    const info = getInspectableInfo(id);
    assert.ok(info.name.length > 1, `Missing name for ${id}`);
    assert.ok(info.description.length > 10, `Missing description for ${id}`);
    assert.ok(info.whereToConnect.length > 10, `Missing whereToConnect for ${id}`);
  }
});
