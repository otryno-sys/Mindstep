import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const match = html.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(match, 'Script inline non trovato in index.html');
(new Function(match[1]))();

const MS = globalThis.MS;
assert.ok(MS, 'Modulo globale MS non esposto');

const {
  SCHEMA_VERSION, DOMAINS, EX, WORDS, TRANSFER_ERR_SCENARIOS,
  createRng, normalizeItalianWord,
  buildStreamSchedule, buildSwitchSchedule,
  AssessmentMapping, ExternalAssessmentManager, BaselineManager, CognitiveProfileManager,
  ExerciseEngine, StorageManager, AssessmentEngine, AdaptiveDifficultyEngine,
  StatisticsEngine, ProgressTracker, ExportManager,
  blankDb, mean, median, iqr
} = MS;

const results = [];
const runTest = (name, body) => {
  try {
    const detail = body();
    results.push({ name, ok: true, detail: detail || '' });
    console.log(`PASS  ${name}${detail ? ' — ' + detail : ''}`);
  } catch (err) {
    results.push({ name, ok: false, error: err.message });
    console.error(`FAIL  ${name}: ${err.message}`);
  }
};

/* 1. P0-2: WATCH & STOP — 10.000 blocchi seeded + strategie passive/impulsive/casuali/corrette */
runTest('P0-2: watch/stop 10.000 blocchi + anti-passivo/impulsivo + adattamento', () => {
  const rng = createRng(40401);
  let zeroB = 0, run3 = 0;
  let randWatchAcc = 0, randStopAcc = 0;
  const N = 10000;
  for (let i = 0; i < N; i++) {
    const sch = buildStreamSchedule(20, 6, rng);
    const t = sch.filter(Boolean).length;
    assert.equal(t, 6);
    if (t === 0) zeroB++;
    for (let k = 2; k < 20; k++) if (sch[k] && sch[k - 1] && sch[k - 2]) run3++;

    // Strategia casuale 50% su watch e stop
    const wTrials = sch.map(isT => {
      const tap = rng() < 0.5;
      const out = isT ? (tap ? 'hit' : 'miss') : (tap ? 'fa' : 'cr');
      return { outcome: out, ms: tap ? 450 : null, om: out === 'miss', acc: (out === 'hit' || out === 'cr') ? 1 : 0, lv: 2, s: 1, ex: 'watch' };
    });
    randWatchAcc += StatisticsEngine.streamMetrics(wTrials).balancedAcc;

    const sTrials = sch.map(isNoGo => {
      const tap = rng() < 0.5;
      const out = !isNoGo ? (tap ? 'hit' : 'miss') : (tap ? 'fa' : 'cr');
      return { outcome: out, ms: tap ? 450 : null, om: out === 'miss', acc: (out === 'hit' || out === 'cr') ? 1 : 0, lv: 2, s: 1, ex: 'stop' };
    });
    randStopAcc += StatisticsEngine.streamMetrics(sTrials).balancedAcc;
  }
  assert.equal(zeroB, 0);
  assert.equal(run3, 0);
  const rw = randWatchAcc / N, rs = randStopAcc / N;
  assert.ok(rw > 0.48 && rw < 0.52, `Random watch balancedAcc fuori range: ${rw}`);
  assert.ok(rs > 0.48 && rs < 0.52, `Random stop balancedAcc fuori range: ${rs}`);

  // Utente passivo in watch (0/6 Hit, 14/14 CR) -> NON può avere esito positivo, DEVE scendere di livello!
  const passiveWatch = [
    ...Array.from({ length: 6 }, () => ({ s: 1, ex: 'watch', dom: 'A', lv: 2, acc: 0, ms: 1280, om: true, outcome: 'miss' })),
    ...Array.from({ length: 14 }, () => ({ s: 1, ex: 'watch', dom: 'A', lv: 2, acc: 1, ms: null, om: false, outcome: 'cr' }))
  ];
  const pSum = StatisticsEngine.summarize(passiveWatch);
  assert.equal(pSum.accuracyPct, 50);
  assert.equal(pSum.stream.hitRate, 0);
  assert.equal(pSum.stream.crRate, 1);
  assert.equal(pSum.stream.discrimination, 0);
  const pAdapt = AdaptiveDifficultyEngine.update(AdaptiveDifficultyEngine.initialState(), passiveWatch);
  assert.equal(pAdapt.lv, 1, 'Utente passivo in watch deve scendere a Lv 1!');
  assert.equal(pAdapt.reason, 'riduzione_strategia_passiva');

  // Utente impulsivo in stop (14/14 Go Hit, 6/6 No-Go FA) -> DEVE scendere di livello!
  const impulsiveStop = [
    ...Array.from({ length: 14 }, () => ({ s: 1, ex: 'stop', dom: 'E', lv: 2, acc: 1, ms: 350, om: false, outcome: 'hit' })),
    ...Array.from({ length: 6 }, () => ({ s: 1, ex: 'stop', dom: 'E', lv: 2, acc: 0, ms: 350, om: false, outcome: 'fa' }))
  ];
  const iSum = StatisticsEngine.summarize(impulsiveStop);
  assert.equal(iSum.accuracyPct, 50);
  assert.equal(iSum.stream.crRate, 0);
  assert.equal(iSum.stream.faRate, 1);
  const iAdapt = AdaptiveDifficultyEngine.update(AdaptiveDifficultyEngine.initialState(), impulsiveStop);
  assert.equal(iAdapt.lv, 1, 'Utente impulsivo in stop deve scendere a Lv 1!');
  assert.equal(iAdapt.reason, 'riduzione_strategia_impulsiva');

  // Strategia corretta (6/6 Hit, 14/14 CR) -> promuove dopo 2 blocchi
  const goodWatch = [
    ...Array.from({ length: 6 }, () => ({ s: 1, ex: 'watch', dom: 'A', lv: 2, acc: 1, ms: 420, om: false, outcome: 'hit' })),
    ...Array.from({ length: 14 }, () => ({ s: 1, ex: 'watch', dom: 'A', lv: 2, acc: 1, ms: null, om: false, outcome: 'cr' }))
  ];
  let gSt = AdaptiveDifficultyEngine.initialState();
  gSt = AdaptiveDifficultyEngine.update(gSt, goodWatch);
  gSt = AdaptiveDifficultyEngine.update(gSt, goodWatch);
  assert.equal(gSt.lv, 3);
  return `10k blocchi ok; random watch=${(rw * 100).toFixed(2)}%, stop=${(rs * 100).toFixed(2)}%`;
});

/* 2. P0-3: WORDS_FREE — Normalizzazione italiana (tutti gli 8 casi richiesti + zero collisioni) */
runTest('P0-3: words_free normalizzazione italiana, punteggiatura, accenti, duplicati', () => {
  // Zero collisioni nel vocabolario WORDS
  const normSet = new Set(WORDS.map(normalizeItalianWord));
  assert.equal(normSet.size, WORDS.length, 'Collisione rilevata nella normalizzazione di WORDS!');
  assert.ok(WORDS.includes('caffè'), 'WORDS deve contenere "caffè" con ortografia italiana');

  const wf = { type: 'words_free', targets: ['casa', 'fiume', 'pane', 'luna'], a: 'casa fiume pane luna' };
  assert.equal(ExerciseEngine.score(wf, 'casa, fiume; pane. luna!').acc, 1);
  assert.equal(ExerciseEngine.score(wf, 'casa, fiume; pane. luna!').meta.intrusions, 0);
  assert.equal(ExerciseEngine.score(wf, 'CASA Fiume PaNe LUNA').acc, 1);
  assert.equal(ExerciseEngine.score(wf, '   casa   fiume   pane   luna   ').acc, 1);

  const wfCaffe = { type: 'words_free', targets: ['caffè', 'pane'], a: 'caffè pane' };
  assert.equal(ExerciseEngine.score(wfCaffe, 'caffe pane').acc, 1);
  assert.equal(ExerciseEngine.score(wfCaffe, 'caffè pane').acc, 1);
  assert.equal(ExerciseEngine.score(wfCaffe, 'CAFFÈ, pane!').acc, 1);

  const repT = ExerciseEngine.score(wf, 'casa casa casa');
  assert.equal(repT.acc, 0.25);
  assert.equal(repT.meta.duplicates, 2);

  const repI = ExerciseEngine.score(wf, 'casa treno treno treno');
  assert.equal(repI.acc, 0.25);
  assert.equal(repI.meta.intrusions, 1);
  assert.equal(repI.meta.intrusionDuplicates, 2);

  const emp = ExerciseEngine.score(wf, '   ');
  assert.equal(emp.acc, 0);
  assert.equal(emp.outcome, 'om');

  const rev = ExerciseEngine.score(wf, 'luna pane fiume casa');
  assert.equal(rev.acc, 1);
  assert.equal(rev.meta.orderAcc, 0);
});

/* 3. P0-4: METRICHE TEMPORALI — separazione velocità/accuratezza, switchCost & watch FA */
runTest('P0-4: separazione tempi corretti/errati, switchCost +180ms resistente a errori rapidi', () => {
  // Caso sintetico mandato: Repeat 800ms, Switch 980ms (+180ms), aggiunti 3 errori Switch a 200ms
  const swTrials = [
    ...Array.from({ length: 5 }, () => ({ s: 1, ex: 'switch', dom: 'E', lv: 2, acc: 1, ms: 800, om: false, outcome: 'ok', meta: { isSwitch: false } })),
    ...Array.from({ length: 5 }, () => ({ s: 1, ex: 'switch', dom: 'E', lv: 2, acc: 1, ms: 980, om: false, outcome: 'ok', meta: { isSwitch: true } })),
    ...Array.from({ length: 3 }, () => ({ s: 1, ex: 'switch', dom: 'E', lv: 2, acc: 0, ms: 200, om: false, outcome: 'err', meta: { isSwitch: true } }))
  ];
  const sw = StatisticsEngine.switchMetrics(swTrials);
  assert.equal(sw.available, true);
  assert.equal(sw.switchMedMs, 980);
  assert.equal(sw.repeatMedMs, 800);
  assert.equal(sw.switchCostMs, 180, 'Errori rapidi a 200ms non devono alterare switchCostMs!');

  // Campioni insufficienti (< 4 per condizione) -> available: false, switchCostMs: null
  const swSmall = StatisticsEngine.switchMetrics(swTrials.slice(0, 7)); // 5 repeat, 2 switch
  assert.equal(swSmall.available, false);
  assert.equal(swSmall.switchCostMs, null);

  // Watch: 4 Hit a 400ms + 2 FA a 200ms + 14 CR (null) -> medianMs=400, iqrMs=0, errorMedianMs=200
  const wTrials = [
    ...Array.from({ length: 4 }, () => ({ s: 1, ex: 'watch', dom: 'A', lv: 2, acc: 1, ms: 400, om: false, outcome: 'hit' })),
    ...Array.from({ length: 2 }, () => ({ s: 1, ex: 'watch', dom: 'A', lv: 2, acc: 0, ms: 200, om: false, outcome: 'fa' })),
    ...Array.from({ length: 14 }, () => ({ s: 1, ex: 'watch', dom: 'A', lv: 2, acc: 1, ms: null, om: false, outcome: 'cr' }))
  ];
  const ws = StatisticsEngine.summarize(wTrials);
  assert.equal(ws.medianMs, 400);
  assert.equal(ws.iqrMs, 0);
  assert.equal(ws.errorMedianMs, 200);

  // Nessun tempo valido + mediana pari/dispari + risposte corrette lente
  assert.equal(StatisticsEngine.summarize([{ s: 1, ex: 'seq', dom: 'M', lv: 2, acc: 0, ms: 30000, om: true, outcome: 'om' }]).medianMs, null);
  assert.equal(median([10, 2, 8]), 8);
  assert.equal(median([10, 2, 8, 4]), 6);
  assert.equal(iqr([10, 20, 30, 40, 50]), 20);
  const slowOk = Array.from({ length: 4 }, () => ({ ex: 'seq', acc: 1, ms: 15000, om: false, outcome: 'ok' }));
  let st = AdaptiveDifficultyEngine.initialState();
  st = AdaptiveDifficultyEngine.update(st, slowOk);
  st = AdaptiveDifficultyEngine.update(st, slowOk);
  assert.equal(st.lv, 3, 'Risposte corrette lente non devono essere penalizzate!');
});

/* 4. P1-5: SWITCH — 10.000 schedule bilanciati + zero-cost + known-cost */
runTest('P1-5: switch 10.000 blocchi bilanciati + simulazione zero/noto costo', () => {
  const rng = createRng(40501);
  let missingCat = 0, minSw = 99, maxSw = -1, minPar = 99, maxPar = -1;
  for (let i = 0; i < 10000; i++) {
    const sch = buildSwitchSchedule(16, rng);
    assert.equal(sch.length, 16);
    assert.equal(sch[0].isSwitch, null);
    const sw = sch.filter(x => x.isSwitch === true).length;
    const rp = sch.filter(x => x.isSwitch === false).length;
    const par = sch.filter(x => x.rule === 'parity').length;
    if (sw === 0 || rp === 0) missingCat++;
    if (sw < minSw) minSw = sw;
    if (sw > maxSw) maxSw = sw;
    if (par < minPar) minPar = par;
    if (par > maxPar) maxPar = par;
  }
  assert.equal(missingCat, 0);
  assert.ok(minSw >= 7 && maxSw <= 8, `Bilanciamento switch atteso 7..8, osservato ${minSw}..${maxSw}`);

  // Simulazione senza costo (noise +-20ms) vs costo noto +150ms
  const sim = (trueCost, seed) => {
    const r = createRng(seed);
    const trials = [];
    for (let b = 0; b < 10; b++) {
      const sch = buildSwitchSchedule(16, r);
      for (const step of sch) {
        if (step.isSwitch === null) continue;
        const base = 750 + (step.isSwitch ? trueCost : 0) + Math.round((r() - 0.5) * 40);
        trials.push({ s: 1, ex: 'switch', dom: 'E', lv: 2, acc: 1, ms: base, om: false, outcome: 'ok', meta: { isSwitch: step.isSwitch, rule: step.rule } });
      }
    }
    return StatisticsEngine.switchMetrics(trials).switchCostMs;
  };
  const zeroEst = sim(0, 77);
  const knownEst = sim(150, 88);
  assert.ok(Math.abs(zeroEst) <= 10, `Zero cost fuori tolleranza: ${zeroEst}`);
  assert.ok(Math.abs(knownEst - 150) <= 10, `Known cost 150ms fuori tolleranza: ${knownEst}`);
  return `10k blocchi ok (sw=${minSw}..${maxSw}, parity=${minPar}..${maxPar}); zero=${zeroEst}ms, known150=${knownEst}ms`;
});

/* 5. P1-6: MIGRAZIONE FIXTURE v1, v2, v3, incompleti, corrotti, vuoto */
runTest('P1-6: migrazione fixture v1/v2/v3, incompleti, corrotti, vuoto', () => {
  // Vuoto
  const emptyMig = StorageManager.normalize(blankDb());
  assert.equal(emptyMig.v, SCHEMA_VERSION);

  // Corrotto -> errore esplicito
  assert.throws(() => StorageManager.normalize({ v: 99, trials: 'bad' }));
  assert.throws(() => ExportManager.parseImport('{json rotto'));

  // v1 con watch CR (ms=1280) e words legacy + run incompleto
  const v1 = {
    v: 1,
    sessions: [{ s: 10, kind: 'allenamento', complete: false }],
    trials: [
      { s: 10, ex: 'watch', lv: 2, acc: 1, ms: 1280, om: false },
      { s: 10, ex: 'words', lv: 2, acc: 1, ms: 3000, om: false }
    ],
    levels: { words: { lv: 2, good: 1, prev: { acc: 1, ms: 3000 } } },
    history: [],
    run: { s: 10, q: ['words', 'seq'], i: 0, block: [], left: 50000 }
  };
  const m1 = StorageManager.normalize(v1);
  assert.equal(m1.trials.length, 2, 'Nessuna perdita di prove storiche');
  assert.equal(m1.trials[0].legacyIncompatible, true);
  assert.equal(m1.trials[0].ms, null, 'Vecchio CR timeout non deve entrare in ms');
  assert.equal(m1.trials[0].meta.msRawLegacy, 1280, 'Tempo grezzo storico conservato');
  assert.equal(m1.trials[1].ex, 'words_free');
  assert.equal(m1.trials[1].legacyIncompatible, true);
  assert.equal(m1.trials[1].acc, 1, 'Punteggio storico originale conservato senza ricalcolo');
  assert.ok(m1.run && m1.run.q[0] === 'words_free', 'Run incompleto v1 conservato!');
  assert.equal(StatisticsEngine.domain('A', m1.trials).legacyCount, 1);
  assert.equal(StatisticsEngine.domain('A', m1.trials).n, 0, 'Prove storiche non mescolate a v0.4');

  // v2 con assessment incompleto
  const v2 = {
    v: 2,
    sessions: [{ s: 20, kind: 'valutazione', complete: false }],
    trials: [{ s: 20, ex: 'seq', lv: 2, acc: 1, ms: 2000, om: false }],
    levels: {}, history: [], run: null,
    assessment: { s: 20, q: ['seq', 'words'], done: ['seq'], i: 1, complete: false }
  };
  const m2 = StorageManager.normalize(v2);
  assert.ok(m2.assessment && m2.assessment.done.includes('seq') && m2.assessment.q.includes('words_free'), 'Assessment incompleto v2 conservato!');

  // v3 -> v4 round-trip export
  const v3 = {
    v: 3,
    sessions: [{ s: 30, kind: 'allenamento', complete: true }],
    trials: [{ s: 30, ex: 'parity', exVer: '0.3', dom: 'V', lv: 2, acc: 1, ms: 650, om: false, outcome: 'ok' }],
    levels: { parity: { lv: 2, good: 1, bad: 0, prev: null } }, history: [], run: null, assessment: null
  };
  const m3 = StorageManager.normalize(v3);
  assert.equal(m3.trials[0].legacyIncompatible, false);
  const expText = ExportManager.stringify(m3);
  const re = ExportManager.parseImport(expText);
  assert.equal(re.v, 4);
  assert.equal(re.trials.length, 1);
});

/* 6. P1-7: tErr — 6 scenari non ambigui (verifica matematica unicità spostamento) */
runTest('P1-7: tErr tutti i 6 scenari hanno soluzione unica e non ambigua', () => {
  assert.equal(TRANSFER_ERR_SCENARIOS.length, 6);
  const positions = new Set();
  for (const sc of TRANSFER_ERR_SCENARIOS) {
    assert.equal(sc.steps.length, 4);
    assert.ok([1, 2, 3, 4].includes(sc.wrongStep));
    positions.add(sc.wrongStep);
    // Verifica matematica: SOLO spostare sc.wrongStep ripristina sc.correctOrder!
    const current = [1, 2, 3, 4];
    const fixes = [];
    for (const candidate of [1, 2, 3, 4]) {
      const rest = current.filter(x => x !== candidate);
      let canFix = false;
      for (let pos = 0; pos <= rest.length; pos++) {
        const trial = [...rest.slice(0, pos), candidate, ...rest.slice(pos)];
        if (JSON.stringify(trial) === JSON.stringify(sc.correctOrder)) canFix = true;
      }
      if (canFix) fixes.push(candidate);
    }
    assert.deepEqual(fixes, [sc.wrongStep], `Scenario ${sc.id} ambiguo! Risposte che riparano l'ordine: ${fixes}`);

    // Test risposta corretta, errata e vuota
    const it = { type: 'choice', a: String(sc.wrongStep), opts: ['1', '2', '3', '4'] };
    assert.equal(ExerciseEngine.score(it, String(sc.wrongStep)).acc, 1);
    const wrong = sc.wrongStep === 1 ? '2' : '1';
    assert.equal(ExerciseEngine.score(it, wrong).acc, 0);
    assert.equal(ExerciseEngine.score(it, '').acc, 0);
  }
  assert.equal(positions.size, 4, 'tErr deve coprire tutte le posizioni 1, 2, 3, 4');
});

/* 7. P1-8: PROVE SECONDARIE INCOMPLETE IN WORDS */
runTest('P1-8: compito secondario omesso (secOm=true) escluso dall’adattamento', () => {
  let st = AdaptiveDifficultyEngine.initialState();
  const blkWithSecOm = [
    { ex: 'words_free', acc: 1, ms: 3000, om: false, outcome: 'ok', validForAdaptation: false, meta: { secOm: true } },
    { ex: 'words_free', acc: 1, ms: 3000, om: false, outcome: 'ok', validForAdaptation: true, meta: { secOm: false } },
    { ex: 'words_free', acc: 1, ms: 3000, om: false, outcome: 'ok', validForAdaptation: true, meta: { secOm: false } },
    { ex: 'words_free', acc: 1, ms: 3000, om: false, outcome: 'ok', validForAdaptation: true, meta: { secOm: false } }
  ];
  // Solo 3 prove valide (< MIN_BLOCK=4) -> non può aumentare né diminuire il livello!
  const next1 = AdaptiveDifficultyEngine.update(st, blkWithSecOm);
  assert.equal(next1.lv, 2);
  assert.equal(next1.reason, 'stabile_prove_insufficienti');

  const blkAllSecOmFail = Array.from({ length: 4 }, () => ({ ex: 'words_free', acc: 0, ms: 3000, om: false, outcome: 'err', validForAdaptation: false, meta: { secOm: true } }));
  const next2 = AdaptiveDifficultyEngine.update(st, blkAllSecOmFail);
  assert.equal(next2.lv, 2, 'Prove secondarie omesse non devono diminuire il livello!');
});

/* 8. GENERAZIONE MASSIVA: 1.000 istanze x 23 esercizi x 5 livelli (seedato) */
runTest('Generazione 1.000 istanze x 23 esercizi x 5 livelli (115.000 istanze)', () => {
  const rng = createRng(40801);
  let total = 0;
  for (const id of Object.keys(EX)) {
    for (let lv = 1; lv <= 5; lv++) {
      for (let i = 0; i < 1000; i++) {
        const it = ExerciseEngine.make(id, lv, null, rng);
        total++;
        assert.equal(typeof it.q, 'string');
        assert.equal(typeof it.a, 'string');
        if (it.opts) {
          assert.equal(new Set(it.opts).size, it.opts.length, `${id} lv${lv} opzioni duplicate`);
          if (it.type === 'choice') assert.ok(it.opts.includes(it.a));
        }
        if (id === 'words_free') assert.equal(ExerciseEngine.score(it, it.a).acc, 1);
        else if (id === 'words_rec') assert.equal(ExerciseEngine.score(it, it.targets).acc, 1);
        else if (it.type !== 'stream') assert.equal(ExerciseEngine.score(it, it.a).acc, 1);
      }
    }
  }
  return `${total} istanze verificate`;
});

/* 9. PARTE C: PROFILO COGNITIVO INIZIALE — FIXTURE WAIS-IV REALE, SEPARAZIONE E AVVIO DIRETTO */
runTest('Parte C: profilo WAIS-IV manuale, incoerenze, separazione, avvio diretto, CRUD & import', () => {
  const db = blankDb();
  const waisFixture = {
    instrument: 'WAIS-IV',
    version: 'Edizione italiana',
    date: '2025-11-10',
    ageAtAssessment: 34,
    source: 'Referto clinico esterno',
    notes: 'Valutazione esterna di riferimento',
    indices: [
      { name: 'ICV', score: 100, scale: 'M=100, DS=15', percentile: 50, ci: '93-107' },
      { name: 'IRP', score: 100, scale: 'M=100, DS=15', percentile: 50, ci: '93-107' },
      { name: 'IML', score: 89, scale: 'M=100, DS=15', percentile: 23, ci: '82-97' },
      { name: 'IVE', score: 95, scale: 'M=100, DS=15', percentile: 37, ci: '87-104' },
      { name: 'QIT', score: 95, scale: 'M=100, DS=15', percentile: 37, ci: '90-100' },
      { name: 'IAG', score: 100, scale: 'M=100, DS=15', percentile: 50, ci: '94-106' },
      { name: 'ICC', score: 90, scale: 'M=100, DS=15', percentile: 25, ci: '83-98' }
    ]
  };
  const saved = ExternalAssessmentManager.upsert(db, waisFixture);
  assert.equal(saved.ok, true);
  assert.equal(saved.warnings.length, 0);
  assert.equal(db.externalAssessments.length, 1);

  // Avvio diretto senza ripetere assessment
  BaselineManager.configure(db, 'manual', true);
  const snap = CognitiveProfileManager.snapshot(db);
  assert.equal(snap.hasExternalProfile, true);
  assert.equal(snap.assessmentStatus.complete, false, 'Assessment non eseguito automaticamente');
  assert.equal(Object.keys(db.levels).length, 0, 'Nessun livello MINDSTEP inventato da WAIS-IV!');
  assert.equal(snap.operationalProfile.M.code, 'non_misurato');
  assert.equal(snap.operationalProfile.V.code, 'non_misurato');

  // Verifica segnalazione incoerenza SENZA correzione automatica + accettazione profilo incompleto
  const incRes = ExternalAssessmentManager.upsert(db, {
    instrument: 'WAIS-IV',
    indices: [
      { name: 'IML', score: 89, scale: 'M=100, DS=15', percentile: 120, ci: '95-105' }, // incoerente!
      { name: 'IVE', unavailable: true }
    ]
  });
  assert.ok(incRes.warnings.length >= 2, 'Deve segnalare percentile > 100 e score fuori IC');
  assert.equal(incRes.value.indices[0].percentile, 120, 'Non deve modificare il valore originale');
  assert.equal(incRes.value.indices[1].unavailable, true);

  // Export/Import profilo JSON + modifica + cancellazione
  const exp = ExportManager.stringify(db);
  const impProf = ExternalAssessmentManager.parseImport(exp);
  assert.equal(impProf.entries.length, 2);
  assert.equal(ExternalAssessmentManager.remove(db, incRes.value.id), true);
  assert.equal(db.externalAssessments.length, 1);

  // Baseline operativa progressiva con nuove prove MINDSTEP
  db.sessions.push({ s: 1, kind: 'allenamento', complete: true });
  for (let i = 0; i < 4; i++) {
    db.trials.push({ s: 1, ex: 'seq', exVer: '0.4.1', dom: 'M', lv: 2, acc: 1, ms: 2000, om: false, outcome: 'ok', validForAdaptation: true, legacyIncompatible: false });
  }
  assert.equal(BaselineManager.domainStatus('M', db.trials).code, 'in_costruzione');
  assert.equal(AssessmentMapping.getMappingForIndex('WAIS-IV', 'QIT').mindstepDomains.length, 0);
});

/* 10. 0.4.2 P2-1: Statistiche separate per domini eterogenei, validazione acc al confine e 8 profili watch/stop */
runTest('0.4.2 P2-1: domini eterogenei -> acc=null + breakdown per esercizio + validazione acc', () => {
  const mkS = (ex, h, m, fa, cr, hMs = 450, faMs = 250) => [
    ...Array.from({ length: h }, () => ({ s: 1, ex, dom: ex === 'watch' ? 'A' : 'E', lv: 2, acc: 1, ms: hMs, om: false, outcome: 'hit' })),
    ...Array.from({ length: m }, () => ({ s: 1, ex, dom: ex === 'watch' ? 'A' : 'E', lv: 2, acc: 0, ms: 1280, om: true, outcome: 'miss' })),
    ...Array.from({ length: fa }, () => ({ s: 1, ex, dom: ex === 'watch' ? 'A' : 'E', lv: 2, acc: 0, ms: faMs, om: false, outcome: 'fa' })),
    ...Array.from({ length: cr }, () => ({ s: 1, ex, dom: ex === 'watch' ? 'A' : 'E', lv: 2, acc: 1, ms: null, om: false, outcome: 'cr' }))
  ];
  const mkF = (n, acc = 1) => Array.from({ length: n }, () => ({ s: 1, ex: 'find', dom: 'A', lv: 2, acc, ms: 3000, om: false, outcome: acc === 1 ? 'ok' : 'err' }));

  // Domini eterogenei: 20w+4f, 4w+20f, 100w+1f, 1w+100f -> NESSUN punteggio unico ingannevole!
  for (const [label, trials] of [
    ['20w+4f', [...mkS('watch', 0, 6, 0, 14), ...mkF(4, 1)]],
    ['4w+20f', [...mkS('watch', 0, 1, 0, 3), ...mkF(20, 1)]],
    ['100w+1f', [...mkS('watch', 0, 30, 0, 70), ...mkF(1, 1)]],
    ['1w+100f', [...mkS('watch', 0, 1, 0, 0), ...mkF(100, 1)]]
  ]) {
    const s = StatisticsEngine.summarize(trials);
    assert.equal(s.heterogeneous, true, `${label}: deve essere marcato eterogeneo`);
    assert.equal(s.acc, null, `${label}: nessun punteggio unico aggregato`);
    assert.equal(s.accuracyPct, null, `${label}: accuracyPct deve essere null`);
    assert.ok(s.aggregationNote && s.byExercise.length === 2, `${label}: breakdown obbligatorio`);
    assert.equal(s.metricsByType.nonStream.pct, 100, `${label}: nonStream deve restare 100%`);
  }

  // Omogenei: solo watch, solo find, stream all ok, stream all FA, stream all omissions, legacy
  assert.equal(StatisticsEngine.summarize(mkS('watch', 0, 6, 0, 14)).accuracyPct, 50);
  assert.equal(StatisticsEngine.summarize(mkS('watch', 6, 0, 0, 14)).accuracyPct, 100);
  assert.equal(StatisticsEngine.summarize(mkS('watch', 0, 0, 20, 0)).acc, null, 'Solo FA senza target -> balancedAcc incompleto (null)');
  assert.equal(StatisticsEngine.summarize(mkS('watch', 0, 20, 0, 0)).acc, null, 'Solo omissioni senza non-target -> balancedAcc incompleto (null)');
  assert.equal(StatisticsEngine.summarize(mkF(4, 1)).accuracyPct, 100);
  assert.equal(StatisticsEngine.summarize([{ s: 1, ex: 'watch', dom: 'A', lv: 2, acc: 1, outcome: 'legacy_stream', legacyIncompatible: true }]).acc, null);

  // Validazione rigorosa di acc al confine API (zero clamp silenziosi)
  const badAccs = [undefined, null, NaN, Infinity, -Infinity, -0.1, 1.5, '0.5'];
  const badTrials = badAccs.map(acc => ({ s: 1, ex: 'find', dom: 'A', lv: 2, acc, ms: 1000, om: false, outcome: 'ok' }));
  const badSum = StatisticsEngine.summarize([...badTrials, ...mkF(2, 1)]);
  assert.equal(badSum.invalidAccCount, badAccs.length, 'Tutti gli acc invalidi devono essere conteggiati ed esclusi');
  assert.equal(badSum.n, 2);
  assert.equal(badSum.accuracyPct, 100);

  // 8 profili avversariali AdaptiveDifficultyEngine (invariato)
  const deg = [mkS('watch', 3, 3, 7, 7), mkS('watch', 6, 0, 14, 0), mkS('watch', 0, 6, 0, 14), mkS('watch', 5, 1, 10, 4, 150, 150), mkS('watch', 6, 0, 8, 6), mkS('watch', 2, 4, 0, 14)];
  for (const blk of deg) {
    let st = AdaptiveDifficultyEngine.initialState();
    st = AdaptiveDifficultyEngine.update(st, blk);
    st = AdaptiveDifficultyEngine.update(st, blk);
    assert.equal(st.lv, 1);
  }
  for (const blk of [mkS('watch', 6, 0, 0, 14, 1350), mkS('watch', 5, 1, 1, 13, 520)]) {
    let st = AdaptiveDifficultyEngine.initialState();
    st = AdaptiveDifficultyEngine.update(st, blk);
    st = AdaptiveDifficultyEngine.update(st, blk);
    assert.equal(st.lv, 3);
  }
});

/* 11. 0.4.2 P1-3 & P2-3: secOm=true + validazione secMs (-500, 0, null, NaN, legacy) */
runTest('0.4.2 P1-3/P2-3: secOm=true escluso e secMs validato (-500, 0, null, NaN)', () => {
  const secOmTrials = Array.from({ length: 4 }, () => ({
    s: 1, ex: 'words_free', exVer: '0.4.2', dom: 'M', lv: 2, acc: 1, ms: 2500, om: false, outcome: 'ok',
    validForAdaptation: false, legacyIncompatible: false,
    meta: { recallMode: 'free', hits: 4, totalTargets: 4, intrusions: 0, secAcc: 0, secMs: 15000, secOm: true }
  }));
  const base = BaselineManager.domainStatus('M', secOmTrials);
  assert.equal(base.code, 'non_misurato');
  assert.equal(base.stats.n, 0);
  assert.equal(base.stats.secOmittedCount, 4);

  const wmOm = StatisticsEngine.wordsMetrics(secOmTrials);
  assert.equal(wmOm.freeCount, 0);
  assert.equal(wmOm.secMedianMs, null);

  // secMs anomali: -500, null, NaN esclusi; 0 e 1200 validi -> mediana 600
  const secMixed = [
    { s: 1, ex: 'words_free', dom: 'M', lv: 2, acc: 1, ms: 2000, om: false, outcome: 'ok', meta: { secAcc: 1, secMs: -500, secOm: false } },
    { s: 1, ex: 'words_free', dom: 'M', lv: 2, acc: 1, ms: 2000, om: false, outcome: 'ok', meta: { secAcc: 1, secMs: null, secOm: false } },
    { s: 1, ex: 'words_free', dom: 'M', lv: 2, acc: 1, ms: 2000, om: false, outcome: 'ok', meta: { secAcc: 1, secMs: NaN, secOm: false } },
    { s: 1, ex: 'words_free', dom: 'M', lv: 2, acc: 1, ms: 2000, om: false, outcome: 'ok', meta: { secAcc: 1, secMs: 0, secOm: false } },
    { s: 1, ex: 'words_free', dom: 'M', lv: 2, acc: 1, ms: 2000, om: false, outcome: 'ok', meta: { secAcc: 1, secMs: 1200, secOm: false } }
  ];
  const wm = StatisticsEngine.wordsMetrics(secMixed);
  assert.equal(wm.secMedianMs, 600);
  assert.equal(wm.secTimeExcluded, 3, 'Devono risultare 3 misurazioni temporali anomale escluse');
});

/* 12. 0.4.2 P1-4 & P2-2: importEntries atomico, blocco duplicati interni al batch, conflitti DB */
runTest('0.4.2 P1-4/P2-2: blocco duplicati interni al batch + conflitti DB + atomicità', () => {
  const db = blankDb();
  const e1 = { id: 'wais_1', instrument: 'WAIS-IV', indices: [{ name: 'QIT', score: 95, scale: 'M=100, DS=15' }] };
  const e2 = { id: 'wais_2', instrument: 'WAIS-IV', indices: [{ name: 'QIT', score: 102, scale: 'M=100, DS=15' }] };

  // 1. Due nuovi record con ID differenti
  const r2 = ExternalAssessmentManager.importEntries(db, [e1, e2], () => { throw new Error('Nessun conflitto atteso'); });
  assert.equal(r2.imported, 2);
  assert.equal(db.externalAssessments.length, 2);

  // 2. Due nuovi record con lo stesso ID -> BLOCCATO atomicamente!
  const dbDup = blankDb();
  assert.throws(
    () => ExternalAssessmentManager.importEntries(dbDup, [
      { id: 'dup_x', instrument: 'WAIS-IV', indices: [] },
      { id: 'dup_x', instrument: 'WAIS-IV', indices: [] }
    ], () => true),
    /ID duplicati nel file \(dup_x\)/
  );
  assert.equal(dbDup.externalAssessments.length, 0, 'Nessuna voce deve essere salvata in caso di duplicati');

  // 3. Tre record di cui due duplicati -> BLOCCATO atomicamente!
  assert.throws(
    () => ExternalAssessmentManager.importEntries(dbDup, [
      { id: 'ok_a', instrument: 'WAIS-IV', indices: [] },
      { id: 'dup_b', instrument: 'WAIS-IV', indices: [] },
      { id: 'dup_b', instrument: 'WAIS-IV', indices: [] }
    ], () => true),
    /dup_b/
  );
  assert.equal(dbDup.externalAssessments.length, 0);

  // 4. ID duplicato nel database: annullamento vs conferma
  const e1Mod = { id: 'wais_1', instrument: 'WAIS-IV', indices: [{ name: 'QIT', score: 110, scale: 'M=100, DS=15' }] };
  assert.equal(ExternalAssessmentManager.importEntries(db, [e1Mod], () => false).cancelled, true);
  assert.equal(db.externalAssessments[0].indices[0].score, 95);
  assert.equal(ExternalAssessmentManager.importEntries(db, [e1Mod], () => true).overwritten, 1);
  assert.equal(db.externalAssessments[0].indices[0].score, 110);

  // 5. Batch misto valido + invalido, JSON malformato, ID numerico
  assert.throws(() => ExternalAssessmentManager.importEntries(dbDup, [e1, { id: 'bad', instrument: '', indices: [] }], () => true));
  assert.equal(dbDup.externalAssessments.length, 0);
  assert.throws(() => ExternalAssessmentManager.parseImport('{malformato'));
  assert.equal(ExternalAssessmentManager.validateEntry({ id: 12345, instrument: 'WAIS-IV', indices: [] }).ok, false);
});

/* 13. 0.4.2 P2-5: Normalizzazione italiana, elisioni senza intrusione e preservazione parole di 1 lettera */
runTest('0.4.2 P2-5: elisioni (l\'albero/l’albero, d\'accordo, all\'acqua, un\'amica), 1-lettera (e,è,a,o), coppie minime', () => {
  const { normTokens } = MS;
  assert.deepEqual(normTokens("l'albero"), ["l'albero"]);
  assert.deepEqual(normTokens("l’albero"), ["l'albero"]);
  assert.deepEqual(normTokens("d'accordo"), normTokens("d’accordo"));
  assert.deepEqual(normTokens("all'acqua"), ["all'acqua"]);
  assert.deepEqual(normTokens("un'amica"), ["un'amica"]);
  // Parole valide di 1 lettera MAI eliminate
  assert.deepEqual(normTokens('e è a o'), ['e', 'è', 'a', 'o']);
  // Coppie minime accentate preservate
  assert.notEqual(normalizeItalianWord('papa'), normalizeItalianWord('papà'));
  assert.notEqual(normalizeItalianWord('pero'), normalizeItalianWord('però'));
  assert.notEqual(normalizeItalianWord('e'), normalizeItalianWord('è'));
  assert.notEqual(normalizeItalianWord('da'), normalizeItalianWord('dà'));
  assert.notEqual(normalizeItalianWord('si'), normalizeItalianWord('sì'));
  assert.equal(normalizeItalianWord('caffe'), 'caffè');
  assert.equal(normalizeItalianWord('caffè'), 'caffè');
  assert.equal(new Set(WORDS.map(normalizeItalianWord)).size, WORDS.length);

  // words_free: "l'albero" / "l’albero" contro target "albero" -> 100% hit, 0 intrusioni!
  const wf = { type: 'words_free', targets: ['albero', 'caffè', 'isola'], a: 'albero caffè isola' };
  const r1 = ExerciseEngine.score(wf, "l'albero, caffe, un'isola!");
  assert.equal(r1.acc, 1, `Elisioni devono dare 100%, osservato ${r1.acc}`);
  assert.equal(r1.meta.intrusions, 0);
  const r2 = ExerciseEngine.score(wf, "l’albero caffè l’isola");
  assert.equal(r2.acc, 1);
  assert.equal(r2.meta.intrusions, 0);
});

/* 14. 0.4.2 P1-2/P2-3/Switch 10k seed 9999 & Privacy statica */
runTest('0.4.2 P1-2/P2-3/Switch 10k (seed 9999)/Privacy statica', () => {
  assert.ok(html.includes('Contesto soggettivo delle sessioni'));
  assert.ok(html.includes('.sort((a, b) => a.s - b.s)'), 'P2-3: ordinamento cronologico s.s richiesto');
  assert.ok(html.includes('it.rationale'));
  const rng = createRng(9999);
  const swAtPos = Array(16).fill(0);
  for (let i = 0; i < 10000; i++) {
    const sch = buildSwitchSchedule(16, rng);
    for (let p = 1; p < 16; p++) if (sch[p].isSwitch === true) swAtPos[p]++;
  }
  assert.ok(Math.min(...swAtPos.slice(1)) > 4700 && Math.max(...swAtPos.slice(1)) < 5300);
  for (const kw of ['fetch(', 'XMLHttpRequest', 'WebSocket', 'sendBeacon', 'console.log', 'console.warn', 'console.error']) {
    assert.equal(html.includes(kw), false, `Trovata chiamata vietata: ${kw}`);
  }
});

/* 15. 0.4.3 AUD-042-01: ProgressTracker.domainReport e streamMetrics — unica fonte di verità */
runTest('0.4.3 AUD-042-01: domainReport.extraStream coerente con summary.stream su acc invalidi', () => {
  const db = blankDb();
  const validWatch = [
    ...Array.from({ length: 2 }, () => ({ s: 1, ex: 'watch', dom: 'A', lv: 2, acc: 1, ms: 420, om: false, outcome: 'hit', validForAdaptation: true, legacyIncompatible: false })),
    ...Array.from({ length: 2 }, () => ({ s: 1, ex: 'watch', dom: 'A', lv: 2, acc: 0, ms: null, om: true, outcome: 'miss', validForAdaptation: true, legacyIncompatible: false })),
    ...Array.from({ length: 4 }, () => ({ s: 1, ex: 'watch', dom: 'A', lv: 2, acc: 1, ms: null, om: false, outcome: 'cr', validForAdaptation: true, legacyIncompatible: false }))
  ];
  const invalidWatch = [
    { s: 1, ex: 'watch', dom: 'A', lv: 2, acc: 1.5, ms: 120, om: false, outcome: 'hit', validForAdaptation: true, legacyIncompatible: false },
    { s: 1, ex: 'watch', dom: 'A', lv: 2, acc: NaN, ms: 130, om: false, outcome: 'hit', validForAdaptation: true, legacyIncompatible: false }
  ];
  db.trials = [...validWatch, ...invalidWatch];
  db.sessions = [{ s: 1, kind: 'allenamento', complete: true }];

  const rep = ProgressTracker.domainReport('A', db);
  assert.equal(rep.summary.n, 8);
  assert.equal(rep.summary.invalidAccCount, 2);
  assert.equal(rep.summary.stream.n, 8);
  assert.equal(rep.summary.stream.hits, 2);
  assert.equal(rep.summary.stream.misses, 2);
  assert.equal(rep.summary.stream.correctRejections, 4);
  assert.deepEqual(rep.extraStream, rep.summary.stream, 'extraStream deve coincidere con summary.stream');
  const directSm = StatisticsEngine.streamMetrics(db.trials);
  assert.equal(directSm.n, 8);
  assert.equal(directSm.hits, 2);
  // Dati grezzi preservati
  assert.equal(db.trials.length, 10);

  // Caso misto (eterogeneo) con trial invalidi in watch e find
  db.trials.push(
    { s: 1, ex: 'find', dom: 'A', lv: 2, acc: 1, ms: 900, om: false, outcome: 'ok', validForAdaptation: true, legacyIncompatible: false },
    { s: 1, ex: 'find', dom: 'A', lv: 2, acc: -0.5, ms: 900, om: false, outcome: 'err', validForAdaptation: true, legacyIncompatible: false }
  );
  const mixRep = ProgressTracker.domainReport('A', db);
  assert.equal(mixRep.summary.heterogeneous, true);
  assert.equal(mixRep.summary.acc, null);
  assert.equal(mixRep.summary.invalidAccCount, 3);
  assert.deepEqual(mixRep.extraStream, mixRep.summary.stream);
  assert.equal(mixRep.extraStream.n, 8);
});

/* 16. 0.4.3 AUD-042-03 & AUD-042-04: Alias coerenti con doc e duplicati su elisioni non-target */
runTest('0.4.3 AUD-042-03/04: alias caffe-only e duplicati elisioni non-target', () => {
  // AUD-042-03: solo caffe -> caffè (unica voce accentata in WORDS); nessuna espansione non motivata
  assert.equal(normalizeItalianWord('caffe'), 'caffè');
  assert.equal(normalizeItalianWord('perche'), 'perche');
  assert.equal(normalizeItalianWord('lunedi'), 'lunedi');
  assert.notEqual(normalizeItalianWord('papa'), normalizeItalianWord('papà'));
  assert.notEqual(normalizeItalianWord('pero'), normalizeItalianWord('però'));

  // AUD-042-04: "l'amico un'amico" con target ['casa'] -> 1 intrusione + 1 duplicato intrusione
  const rNonTarget = ExerciseEngine.score({ type: 'words_free', targets: ['casa'] }, "l'amico un'amico");
  assert.equal(rNonTarget.meta.hits, 0);
  assert.equal(rNonTarget.meta.intrusions, 1);
  assert.equal(rNonTarget.meta.duplicates, 1);
  assert.equal(rNonTarget.meta.intrusionDuplicates, 1);

  // Apostrofo curvo e diritto equivalenti anche per intrusioni
  const rCurly = ExerciseEngine.score({ type: 'words_free', targets: ['casa'] }, "l’amico l'amico amico");
  assert.equal(rCurly.meta.intrusions, 1);
  assert.equal(rCurly.meta.duplicates, 2);
  assert.equal(rCurly.meta.intrusionDuplicates, 2);

  // Target con elisione + duplicato
  const rTarget = ExerciseEngine.score({ type: 'words_free', targets: ['albero'] }, "l'albero l’albero albero");
  assert.equal(rTarget.acc, 1);
  assert.equal(rTarget.meta.hits, 1);
  assert.equal(rTarget.meta.intrusions, 0);
  assert.equal(rTarget.meta.duplicates, 2);
  assert.equal(rTarget.meta.intrusionDuplicates, 0);

  // Parole di 1 lettera e apostrofi non elisi preservati
  const rOneLetter = ExerciseEngine.score({ type: 'words_free', targets: ['casa'] }, "e è a o c'è");
  assert.equal(rOneLetter.meta.intrusions, 5);
  assert.equal(rOneLetter.meta.duplicates, 0);
});

/* 17. 0.4.3 AUD-042-05: Identificazione stream tramite EX[t.ex].isStream e gestione non classificabili */
runTest('0.4.3 AUD-042-05: classificazione stream via EX.isStream, outcome mancanti/invalidi e sconosciuti', () => {
  const mk = (overrides) => ({ s: 1, ex: 'watch', dom: 'A', lv: 2, acc: 1, ms: 400, om: false, outcome: 'hit', validForAdaptation: true, legacyIncompatible: false, ...overrides });

  assert.equal(StatisticsEngine.classifyTrial(mk({ outcome: 'hit' })), 'stream');
  assert.equal(StatisticsEngine.classifyTrial(mk({ outcome: 'miss', acc: 0, om: true })), 'stream');
  assert.equal(StatisticsEngine.classifyTrial(mk({ outcome: 'fa', acc: 0 })), 'stream');
  assert.equal(StatisticsEngine.classifyTrial(mk({ outcome: 'cr', ms: null })), 'stream');
  assert.equal(StatisticsEngine.classifyTrial(mk({ outcome: undefined })), 'unclassifiable');
  assert.equal(StatisticsEngine.classifyTrial(mk({ outcome: 'ok' })), 'unclassifiable');
  assert.equal(StatisticsEngine.classifyTrial(mk({ ex: 'find', outcome: 'ok' })), 'non_stream');
  assert.equal(StatisticsEngine.classifyTrial(mk({ ex: 'esercizio_inesistente', outcome: 'ok' })), 'unclassifiable');
  assert.equal(StatisticsEngine.classifyTrial({ s: 1, ex: 'watch', legacyIncompatible: true }), 'legacy');

  // Un trial watch con outcome mancante o 'ok' NON deve mai essere riclassificato come non-stream
  const badWatchTrials = [
    mk({ outcome: 'hit' }),
    mk({ outcome: 'cr', ms: null }),
    mk({ outcome: undefined }),
    mk({ outcome: 'ok' }),
    mk({ ex: 'unknown_ex', outcome: 'ok' }),
    { s: 1, ex: 'watch', legacyIncompatible: true }
  ];
  const sum = StatisticsEngine.summarize(badWatchTrials);
  assert.equal(sum.n, 2, 'Solo i 2 trial watch con outcome stream valido entrano nelle statistiche');
  assert.equal(sum.heterogeneous, false, 'Non deve risultare eterogeneo per riclassificazione errata');
  assert.equal(sum.metricsByType.nonStream.n, 0, 'Nessun watch con outcome invalido deve finire in nonStream');
  assert.equal(sum.metricsByType.stream.n, 2);
  assert.equal(sum.unclassifiableCount, 3);
  assert.equal(sum.legacyCount, 1);
  assert.equal(sum.byExercise.length, 1);
  assert.equal(sum.byExercise[0].ex, 'watch');
  assert.equal(sum.byExercise[0].n, 2);
  assert.equal(sum.byExercise[0].excludedCount, 2);
  // Dati grezzi intatti
  assert.equal(badWatchTrials[2].outcome, undefined);
  assert.equal(badWatchTrials[3].outcome, 'ok');
});

/* 18. 0.4.3 AUD-042-02: Presenza strutturale indicatore condizionale di scroll su Tabella B */
runTest('0.4.3 AUD-042-02: markup e logica condizionale indicatore scroll Tabella B', () => {
  assert.ok(html.includes('class="tablebox"'));
  assert.ok(html.includes('.tablebox.has-scroll-right'));
  assert.ok(html.includes('class="scrollhint"'));
  assert.ok(html.includes('syncTableScrollHints'));
  assert.ok(html.includes('tabindex="0" role="region" aria-label="Profilo operativo MINDSTEP"'));
});

/* 19. 0.4.4 AUD-043-01: Validazione simmetrica degli outcome stream (hit/miss/fa/cr) e non-stream (ok/err/om) */
runTest('0.4.4 AUD-043-01: validazione simmetrica outcome stream/non-stream, baseline e adaptive', () => {
  const mk = (ex, outcome, extra = {}) => ({
    s: 1, ex, dom: EX[ex]?.dom || 'A', lv: 2, acc: 1, ms: 500, om: outcome === 'om' || outcome === 'miss',
    outcome, validForAdaptation: true, legacyIncompatible: false, ...extra
  });

  // A. Esercizio non-stream: find
  assert.equal(StatisticsEngine.classifyTrial(mk('find', 'ok')), 'non_stream');
  assert.equal(StatisticsEngine.classifyTrial(mk('find', 'err', { acc: 0 })), 'non_stream');
  assert.equal(StatisticsEngine.classifyTrial(mk('find', 'om', { acc: 0, ms: null })), 'non_stream');
  for (const bad of ['hit', 'miss', 'fa', 'cr', undefined, null, '', 'unknown_out']) {
    assert.equal(StatisticsEngine.classifyTrial(mk('find', bad)), 'unclassifiable', `find + ${String(bad)} deve essere unclassifiable`);
  }

  // B. Esercizio stream: watch
  assert.equal(StatisticsEngine.classifyTrial(mk('watch', 'hit')), 'stream');
  assert.equal(StatisticsEngine.classifyTrial(mk('watch', 'miss', { acc: 0, ms: null })), 'stream');
  assert.equal(StatisticsEngine.classifyTrial(mk('watch', 'fa', { acc: 0 })), 'stream');
  assert.equal(StatisticsEngine.classifyTrial(mk('watch', 'cr', { ms: null })), 'stream');
  for (const bad of ['ok', 'err', 'om', undefined, null, '', 'unknown_out']) {
    assert.equal(StatisticsEngine.classifyTrial(mk('watch', bad)), 'unclassifiable', `watch + ${String(bad)} deve essere unclassifiable`);
  }

  // C. Ulteriori casi: sconosciuto, metadati mancanti, legacy, acc invalido, insieme vuoto di validi
  assert.equal(StatisticsEngine.classifyTrial(mk('esercizio_sconosciuto', 'ok')), 'unclassifiable');
  assert.equal(StatisticsEngine.classifyTrial({ s: 1, acc: 1, outcome: 'ok' }), 'unclassifiable');
  assert.equal(StatisticsEngine.classifyTrial(null), 'unclassifiable');
  assert.equal(StatisticsEngine.classifyTrial(mk('find', 'ok', { acc: NaN })), 'invalid_acc');
  assert.equal(StatisticsEngine.classifyTrial(mk('find', 'ok', { acc: 1.5 })), 'invalid_acc');
  assert.equal(StatisticsEngine.classifyTrial(mk('find', 'hit', { legacyIncompatible: true })), 'legacy');
  assert.equal(StatisticsEngine.classifyTrial(mk('watch', undefined, { acc: NaN, legacyIncompatible: true })), 'legacy');

  // D. Nessun doppio conteggio tra legacyCount e unclassifiableCount
  const onlyBadAndLegacy = [
    mk('find', 'hit'),
    mk('watch', 'ok'),
    mk('unknown_ex', 'ok'),
    mk('find', 'ok', { acc: -0.1 }),
    mk('find', 'hit', { acc: NaN, legacyIncompatible: true }),
    mk('watch', undefined, { legacyIncompatible: true })
  ];
  const emptyValidSum = StatisticsEngine.summarize(onlyBadAndLegacy);
  assert.equal(emptyValidSum.n, 0);
  assert.equal(emptyValidSum.acc, null);
  assert.equal(emptyValidSum.legacyCount, 2);
  assert.equal(emptyValidSum.unclassifiableCount, 3);
  assert.equal(emptyValidSum.invalidAccCount, 1);
  assert.equal(emptyValidSum.legacyCount + emptyValidSum.unclassifiableCount + emptyValidSum.invalidAccCount, onlyBadAndLegacy.length);

  // E. Invarianza metriche valide (stream, non-stream, domainReport, baseline, adaptive) e dati raw intatti
  const db = blankDb();
  const validFind = [mk('find', 'ok'), mk('find', 'ok'), mk('find', 'ok'), mk('find', 'err', { acc: 0 })];
  const validWatch = [
    mk('watch', 'hit'), mk('watch', 'hit'),
    mk('watch', 'miss', { acc: 0, ms: null }), mk('watch', 'miss', { acc: 0, ms: null }),
    mk('watch', 'cr', { ms: null }), mk('watch', 'cr', { ms: null }),
    mk('watch', 'cr', { ms: null }), mk('watch', 'cr', { ms: null })
  ];
  const badNoise = [
    mk('find', 'hit', { acc: 0 }),
    mk('find', undefined, { acc: 0 }),
    mk('watch', 'ok', { acc: 0 }),
    mk('watch', 'err', { acc: 0 })
  ];

  // Solo find + rumore non classificabile
  const findClean = StatisticsEngine.summarize(validFind);
  const findNoisy = StatisticsEngine.summarize([...validFind, ...badNoise.slice(0, 2)]);
  assert.equal(findClean.accuracyPct, 75);
  assert.equal(findNoisy.accuracyPct, 75);
  assert.equal(findNoisy.n, 4);
  assert.equal(findNoisy.unclassifiableCount, 2);

  // Solo watch + rumore non classificabile
  const watchClean = StatisticsEngine.summarize(validWatch);
  const watchNoisy = StatisticsEngine.summarize([...validWatch, ...badNoise.slice(2)]);
  assert.equal(watchClean.accuracyPct, 75);
  assert.equal(watchNoisy.accuracyPct, 75);
  assert.equal(watchNoisy.n, 8);
  assert.equal(watchNoisy.unclassifiableCount, 2);

  // Dominio misto + BaselineManager + ProgressTracker.domainReport
  db.trials = [...validFind, ...validWatch, ...badNoise];
  db.sessions = [{ s: 1, kind: 'allenamento', complete: true }];
  const rep = ProgressTracker.domainReport('A', db);
  const bl = BaselineManager.domainStatus('A', db.trials);
  assert.equal(rep.summary.n, 12);
  assert.equal(rep.summary.unclassifiableCount, 4);
  assert.deepEqual(rep.extraStream, rep.summary.stream);
  assert.equal(bl.stats.totalN, 12);
  // Dati grezzi intatti
  assert.equal(badNoise[0].outcome, 'hit');
  assert.equal(badNoise[1].outcome, undefined);
  assert.equal(badNoise[2].outcome, 'ok');

  // AdaptiveDifficultyEngine ignora prove non classificabili
  const st0 = AdaptiveDifficultyEngine.initialState();
  const adaptOnlyBad = AdaptiveDifficultyEngine.update(st0, [
    mk('find', 'hit', { acc: 1 }), mk('find', 'hit', { acc: 1 }),
    mk('find', 'hit', { acc: 1 }), mk('find', 'hit', { acc: 1 })
  ]);
  assert.equal(adaptOnlyBad.lv, 2);
  assert.equal(adaptOnlyBad.reason, 'stabile_prove_insufficienti');

  const ok4 = [mk('find', 'ok'), mk('find', 'ok'), mk('find', 'ok'), mk('find', 'ok')];
  let stA = AdaptiveDifficultyEngine.update(st0, [...ok4, mk('find', 'hit', { acc: 0 }), mk('find', undefined, { acc: 0 })]);
  stA = AdaptiveDifficultyEngine.update(stA, [...ok4, mk('find', 'cr', { acc: 0 })]);
  assert.equal(stA.lv, 3, 'Trial unclassifiable con acc=0 non devono impedire la promozione dei 4 trial validi');
});

/* 20. 0.4.5 AUD-044-01 & AUD-044-02: nessuna via alternativa in AdaptiveDifficultyEngine e banner neutro */
runTest('0.4.5 AUD-044-01/02: AdaptiveDifficultyEngine via classifyTrial senza fallback e banner neutro', () => {
  const mk = (ex, outcome, extra = {}) => ({
    s: 1, ex, dom: EX[ex]?.dom || 'A', lv: 2, acc: 1, ms: 500, om: outcome === 'om' || outcome === 'miss',
    outcome, validForAdaptation: true, legacyIncompatible: false, ...extra
  });
  const st0 = AdaptiveDifficultyEngine.initialState();

  // A. Trial senza ex (outcome ok, outcome hit, accuracy valida) -> sempre esclusi
  const noExOk = Array.from({ length: 4 }, () => ({ s: 1, acc: 1, ms: 500, om: false, outcome: 'ok' }));
  const noExHit = Array.from({ length: 4 }, () => ({ s: 1, acc: 1, ms: 400, om: false, outcome: 'hit' }));
  const noExErr = Array.from({ length: 4 }, () => ({ s: 1, acc: 0, ms: 400, om: false, outcome: 'err' }));
  for (const blk of [noExOk, noExHit, noExErr]) {
    assert.equal(StatisticsEngine.classifyTrial(blk[0]), 'unclassifiable');
    const res = AdaptiveDifficultyEngine.update(st0, blk);
    assert.equal(res.lv, 2, 'Trial senza ex non deve modificare il livello');
    assert.equal(res.reason, 'stabile_prove_insufficienti');
  }

  // B. Trial con ex sconosciuto -> esclusi
  const ghostBlk = Array.from({ length: 4 }, () => mk('ghost', 'ok', { acc: 1 }));
  assert.equal(AdaptiveDifficultyEngine.update(st0, ghostBlk).reason, 'stabile_prove_insufficienti');

  // C. Trial con ex valido e outcome incompatibile -> esclusi
  const incompatFind = Array.from({ length: 4 }, () => mk('find', 'hit', { acc: 1 }));
  const incompatWatch = Array.from({ length: 4 }, () => mk('watch', 'ok', { acc: 1 }));
  assert.equal(AdaptiveDifficultyEngine.update(st0, incompatFind).reason, 'stabile_prove_insufficienti');
  assert.equal(AdaptiveDifficultyEngine.update(st0, incompatWatch).reason, 'stabile_prove_insufficienti');

  // D. Trial legacy -> esclusi
  const legacyBlk = Array.from({ length: 4 }, () => mk('find', 'ok', { acc: 0, legacyIncompatible: true }));
  const resLeg = AdaptiveDifficultyEngine.update(st0, legacyBlk);
  assert.equal(resLeg.lv, 2);
  assert.equal(resLeg.reason, 'stabile_prove_insufficienti');

  // E. Trial validi -> adattamento identico alla versione 0.4.4 (backups/index-0.4.4.html)
  const html44 = fs.readFileSync(new URL('../backups/index-0.4.4.html', import.meta.url), 'utf8');
  const m44 = html44.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(m44, 'Script inline non trovato in backups/index-0.4.4.html');
  const sb44 = {
    console, Math, Date, Number, String, Boolean, Array, Object, Set, Map, JSON, RegExp, Error, TypeError,
    isNaN, isFinite, parseInt, parseFloat, encodeURIComponent, decodeURIComponent,
    setTimeout: () => 0, clearTimeout: () => {},
    URL: { createObjectURL: () => 'blob:mock', revokeObjectURL: () => {} },
    Blob: class MockBlob { constructor(parts) { this.parts = parts; } }
  };
  sb44.globalThis = sb44;
  vm.createContext(sb44);
  vm.runInContext(m44[1], sb44);
  const ADE44 = sb44.MS.AdaptiveDifficultyEngine;

  const validFind = Array.from({ length: 4 }, () => mk('find', 'ok', { acc: 1, ms: 900 }));
  const validWatch = [
    ...Array.from({ length: 6 }, () => mk('watch', 'hit', { acc: 1, ms: 420 })),
    ...Array.from({ length: 14 }, () => mk('watch', 'cr', { acc: 1, ms: null }))
  ];
  for (const blk of [validFind, validWatch]) {
    let s44 = ADE44.initialState(), s45 = AdaptiveDifficultyEngine.initialState();
    s44 = ADE44.update(ADE44.update(s44, blk), blk);
    s45 = AdaptiveDifficultyEngine.update(AdaptiveDifficultyEngine.update(s45, blk), blk);
    assert.deepEqual(
      JSON.parse(JSON.stringify(s45)),
      JSON.parse(JSON.stringify(s44)),
      'Adattamento sui trial validi deve coincidere con 0.4.4'
    );
  }

  // F. Blocchi misti: 4 find validi (acc=1) + 4 senza ex (acc=0, outcome='hit') + sconosciuto + legacy
  const mixedBlk = [
    ...validFind,
    ...Array.from({ length: 4 }, () => ({ s: 1, acc: 0, ms: 200, om: false, outcome: 'hit' })),
    mk('ghost', 'err', { acc: 0 }),
    mk('find', 'ok', { acc: 0, legacyIncompatible: true })
  ];
  let stMix = AdaptiveDifficultyEngine.update(st0, mixedBlk);
  stMix = AdaptiveDifficultyEngine.update(stMix, mixedBlk);
  assert.equal(stMix.lv, 3, 'Trial non classificabili in blocco misto non devono bloccare la promozione dei 4 trial validi');

  // G. Blocco composto esclusivamente da trial non classificabili (acc=1 e acc=0) -> né promozione né retrocessione
  const onlyUncl = [
    { s: 1, acc: 1, ms: 500, om: false, outcome: 'ok' },
    { s: 1, acc: 0, ms: 500, om: false, outcome: 'hit' },
    mk('ghost', 'ok', { acc: 1 }),
    mk('find', 'hit', { acc: 0 }),
    mk('watch', 'ok', { acc: 0 })
  ];
  let stOnly = st0;
  stOnly = AdaptiveDifficultyEngine.update(stOnly, onlyUncl);
  stOnly = AdaptiveDifficultyEngine.update(stOnly, onlyUncl);
  assert.equal(stOnly.lv, 2);
  assert.equal(stOnly.good, 0);
  assert.equal(stOnly.bad, 0);
  assert.equal(stOnly.reason, 'stabile_prove_insufficienti');

  // AUD-044-02: Banner neutro per categorie stream e non-stream
  assert.ok(html.includes('(esercizio sconosciuto o esito mancante/incompatibile)'), 'Banner unclassifiableCount deve essere neutro');
  assert.equal(html.includes('esito stream mancante/non valido'), false, 'Riferimento obsoleto solo stream non deve rimanere nel banner');
});

/* 21. 0.5.0 Analisi longitudinale: soglia 4 sessioni, finestre indipendenti acc/speed, livelli separati */
runTest('0.5.0 Longitudinale: soglia 4, indipendenza acc/speed (T-050-10), multi-blocco e livelli misti', () => {
  const mk = (s, ex, lv, outcome, acc, ms, extra = {}) => ({
    s, ex, dom: EX[ex]?.dom || 'A', lv, acc, ms,
    om: outcome === 'om' || outcome === 'miss', outcome,
    validForAdaptation: true, legacyIncompatible: false, kind: 'allenamento', ...extra
  });

  // < 4 vs 4 sessioni su find Lv 2 (T-050-01)
  const s3 = [
    mk(1000, 'find', 2, 'ok', 0.5, 1200),
    mk(2000, 'find', 2, 'ok', 0.75, 1000),
    mk(3000, 'find', 2, 'ok', 1.0, 900)
  ];
  const r3 = StatisticsEngine.exerciseLongitudinal('find', s3, []);
  assert.equal(r3.focusLevel, 2);
  assert.equal(r3.byLevel[2].accuracy.available, false);
  assert.equal(r3.byLevel[2].accuracy.comparableSessions, 3);
  assert.equal(r3.byLevel[2].accuracy.delta, null);

  const s4 = [...s3, mk(4000, 'find', 2, 'ok', 1.0, 800)];
  const r4 = StatisticsEngine.exerciseLongitudinal('find', s4, []);
  assert.equal(r4.byLevel[2].accuracy.available, true);
  assert.equal(r4.byLevel[2].accuracy.windowSize, 2);
  assert.equal(r4.byLevel[2].accuracy.initial, 0.625);
  assert.equal(r4.byLevel[2].accuracy.recent, 1);
  assert.equal(r4.byLevel[2].accuracy.deltaPct, 38);
  assert.equal(r4.byLevel[2].speed.available, true);
  assert.equal(r4.byLevel[2].speed.initialMedianMs, 1100);
  assert.equal(r4.byLevel[2].speed.recentMedianMs, 850);
  assert.equal(r4.byLevel[2].speed.deltaMedianMs, -250);

  // T-050-02: Più blocchi nella stessa sessione consolidati in 1 punto
  const multiBlock = Array.from({ length: 8 }, () => mk(1000, 'find', 2, 'ok', 1, 900));
  const rMB = StatisticsEngine.exerciseLongitudinal('find', multiBlock, []);
  assert.equal(rMB.byLevel[2].sessionsTotal, 1);
  assert.equal(rMB.byLevel[2].accuracy.available, false);

  // T-050-03: Livelli misti mai aggregati
  const mixedLv = [
    mk(1000, 'find', 2, 'ok', 1, 900), mk(2000, 'find', 2, 'ok', 1, 850),
    mk(3000, 'find', 3, 'ok', 0.5, 1100), mk(4000, 'find', 3, 'ok', 0.75, 1000)
  ];
  const rML = StatisticsEngine.exerciseLongitudinal('find', mixedLv, []);
  assert.deepEqual(rML.levels, [2, 3]);
  assert.equal(rML.byLevel[2].accuracy.available, false);
  assert.equal(rML.byLevel[3].accuracy.available, false);
  assert.equal(rML.focusLevel, 3, 'A parità di sessioni comparabili vince il livello più recente');

  // T-050-10: Indipendenza finestre Accuratezza vs Velocità su watch
  const wSess = [
    mk(1000, 'watch', 2, 'hit', 1, 400), mk(1000, 'watch', 2, 'cr', 1, null),
    mk(2000, 'watch', 2, 'hit', 1, 420), mk(2000, 'watch', 2, 'cr', 1, null),
    mk(3000, 'watch', 2, 'hit', 1, 440), mk(3000, 'watch', 2, 'cr', 1, null),
    // S4 passiva: balancedAcc = 0.50, ma nessun tempo corretto attivo!
    mk(4000, 'watch', 2, 'miss', 0, null), mk(4000, 'watch', 2, 'cr', 1, null)
  ];
  const rIndep = StatisticsEngine.exerciseLongitudinal('watch', wSess, []);
  assert.equal(rIndep.byLevel[2].accuracy.comparableSessions, 4);
  assert.equal(rIndep.byLevel[2].accuracy.available, true);
  assert.equal(rIndep.byLevel[2].speed.comparableSessions, 3);
  assert.equal(rIndep.byLevel[2].speed.available, false);
  assert.equal(rIndep.byLevel[2].speed.deltaMedianMs, null);

  // Stream classe singola: non comparabile per balanced accuracy
  const wSingle = [mk(1000, 'watch', 2, 'hit', 1, 400), mk(1000, 'watch', 2, 'hit', 1, 420)];
  const rSing = StatisticsEngine.exerciseLongitudinal('watch', wSingle, []);
  assert.equal(rSing.byLevel[2].sessionsTotal, 1);
  assert.equal(rSing.byLevel[2].accuracy.comparableSessions, 0);
  assert.equal(rSing.byLevel[2].speed.comparableSessions, 1);
});

/* 22. 0.5.0 Stabilità: soglia 4, mediana/IQR/ratio separati, unrounded ratio, zero_median, intra-session */
runTest('0.5.0 Stabilità: soglia 4, errori esclusi, zero_median e distinzione pooled vs intra-session', () => {
  const mk = (s, ex, lv, outcome, acc, ms) => ({
    s, ex, dom: EX[ex]?.dom || 'A', lv, acc, ms,
    om: outcome === 'om' || outcome === 'miss', outcome,
    validForAdaptation: true, legacyIncompatible: false
  });

  // T-050-05: < 4 tempi corretti attivi, errori/FA/CR esclusi
  const w3 = [
    mk(1, 'watch', 2, 'hit', 1, 400),
    mk(1, 'watch', 2, 'hit', 1, 420),
    mk(1, 'watch', 2, 'hit', 1, 440),
    mk(1, 'watch', 2, 'fa', 0, 150),
    mk(1, 'watch', 2, 'fa', 0, 160),
    mk(1, 'watch', 2, 'cr', 1, null)
  ];
  const st3 = StatisticsEngine.exerciseStability('watch', w3, 2);
  assert.equal(st3.n, 3);
  assert.equal(st3.median.available, false);
  assert.equal(st3.iqr.available, false);
  assert.equal(st3.iqrRatio.available, false);

  const w4 = [...w3, mk(2, 'watch', 2, 'hit', 1, 460)];
  const st4 = StatisticsEngine.exerciseStability('watch', w4, 2);
  assert.equal(st4.n, 4);
  assert.equal(st4.scope, 'pooled_level');
  assert.equal(st4.median.available, true);
  assert.equal(st4.median.value, 430);
  assert.equal(st4.iqr.available, true);
  assert.equal(st4.iqrRatio.available, true);
  // Ratio su valori non arrotondati: sorted=[400,420,440,460], med=430, q1=415, q3=445, iqr=30 -> 30/430 = 0.070
  assert.equal(st4.iqrRatio.value, 0.07);
  // Nessuna sessione ha >= 4 tempi nella stessa seduta (s=1 ha 3, s=2 ha 1) -> intraSession non disponibile!
  assert.equal(st4.intraSession.available, false);
  assert.equal(st4.intraSession.sessionsEligible, 0);

  // T-050-11: mediana = 0 -> median e iqr disponibili, iqrRatio non calcolabile (zero_median)
  const z4 = Array.from({ length: 4 }, () => mk(1, 'find', 2, 'ok', 1, 0));
  const stZ = StatisticsEngine.exerciseStability('find', z4, 2);
  assert.deepEqual(stZ.median, { value: 0, available: true, reason: 'ok' });
  assert.deepEqual(stZ.iqr, { value: 0, available: true, reason: 'ok' });
  assert.deepEqual(stZ.iqrRatio, { value: null, available: false, reason: 'zero_median' });
  assert.equal(stZ.intraSession.available, true);
  assert.equal(stZ.intraSession.medianIqrMs, 0);

  // Tempi negativi esclusi
  const neg = Array.from({ length: 4 }, () => mk(1, 'find', 2, 'ok', 1, -100));
  assert.equal(StatisticsEngine.exerciseStability('find', neg, 2).n, 0);

  // Unrounded ratio check: [100, 100, 101, 101] -> Q1=100, Q3=101, rawIqr=1, rawMed=100.5 -> 1 / 100.5 = 0.010
  const unr = [mk(1, 'find', 2, 'ok', 1, 100), mk(1, 'find', 2, 'ok', 1, 100), mk(1, 'find', 2, 'ok', 1, 101), mk(1, 'find', 2, 'ok', 1, 101)];
  const stUnr = StatisticsEngine.exerciseStability('find', unr, 2);
  assert.equal(stUnr.iqrRatio.value, Number((1 / 100.5).toFixed(3)));
});

/* 23. 0.5.0 Familiarità: stream matrice confusione, non-stream delta, exposure/variant mancanti */
runTest('0.5.0 Familiarità: matrice stream, classi incomplete, delta repeat-new e dati mancanti', () => {
  const mk = (ex, lv, outcome, acc, ms, exposure, variant = 'v1') => ({
    s: 1, ex, dom: EX[ex]?.dom || 'A', lv, acc, ms,
    om: outcome === 'om' || outcome === 'miss', outcome,
    exposure, variant, validForAdaptation: true, legacyIncompatible: false
  });

  // T-050-07: Non-stream find Lv 2
  const fTrials = [
    ...Array.from({ length: 3 }, () => mk('find', 2, 'ok', 0.5, 1000, 'first')),
    ...Array.from({ length: 4 }, () => mk('find', 2, 'ok', 0.75, 950, 'new_variant', 'v2')),
    ...Array.from({ length: 4 }, () => mk('find', 2, 'ok', 1.0, 800, 'repeat', 'v1')),
    mk('find', 2, 'ok', 1.0, 900, undefined, 'legacy'),
    mk('find', 2, 'ok', 1.0, 900, 'invalid_exp', null)
  ];
  const famF = StatisticsEngine.exerciseFamiliarity('find', fTrials, 2);
  assert.equal(famF.categories.first.available, false);
  assert.equal(famF.categories.new_variant.pct, 75);
  assert.equal(famF.categories.repeat.pct, 100);
  assert.equal(famF.deltaRepeatVsNewPct, 25);
  assert.equal(famF.missingExposureCount, 2);
  assert.equal(famF.missingVariantCount, 2);

  // T-050-12: Stream watch con n >= 4 ma una sola classe -> incomplete_stream_classes
  const wOneClass = Array.from({ length: 6 }, () => mk('watch', 2, 'hit', 1, 410, 'repeat'));
  const famW = StatisticsEngine.exerciseFamiliarity('watch', wOneClass, 2);
  assert.equal(famW.categories.repeat.n, 6);
  assert.equal(famW.categories.repeat.available, false);
  assert.equal(famW.categories.repeat.reason, 'incomplete_stream_classes');
  assert.equal(famW.categories.repeat.acc, null);
  assert.deepEqual(famW.categories.repeat.stream, {
    hits: 6, misses: 0, correctRejections: 0, falseAlarms: 0,
    hitRate: 1, crRate: null, balancedAcc: null
  });
  assert.equal(famW.deltaRepeatVsNewPct, null);
});

/* 24. 0.5.0 Qualità dell'osservazione (priorità esclusiva), regressione 0.4.5 e privacy */
runTest('0.5.0 Qualità (T-050-13/14), ProgressTracker, regressione 0.4.5 e privacy', () => {
  // T-050-13: 6 cause distinte con sovrapposizione di difetti -> una sola causa primaria ciascuna
  const raw6 = [
    { s: 1000, ex: 'find', lv: 99, acc: NaN, outcome: 'ok', legacyIncompatible: true },
    { s: 1000, ex: 'words_free', lv: 99, acc: 1, outcome: 'ok', validForAdaptation: false, meta: { secOm: true } },
    { s: 1000, ex: 'ghost', lv: 2, acc: NaN, outcome: 'ok' },
    { s: 1000, ex: 'find', lv: 99, acc: 1.5, outcome: 'ok' },
    { s: 1000, ex: 'find', lv: 99, acc: 1, outcome: 'hit' },
    { s: 1000, ex: 'find', lv: 99, acc: 1, outcome: 'ok' }
  ];
  const before = JSON.stringify(raw6);
  const q6 = StatisticsEngine.observationQuality(raw6, [{ s: 1000, q: 4, f: 2, c: 4, n: false }]);
  assert.equal(JSON.stringify(raw6), before, 'observationQuality non deve mutare i dati grezzi');
  assert.deepEqual(q6.excluded, { legacy: 1, secOmitted: 1, invalidAcc: 1, unclassifiable: 2, invalidLevel: 1, totalExcluded: 6 });
  assert.equal(q6.validTrials, 0);
  assert.equal(q6.totalRawTrials, q6.validTrials + q6.excluded.totalExcluded);

  // T-050-14: sessioni duplicate e trial orfani
  const qDup = StatisticsEngine.observationQuality(
    [
      { s: 1000, ex: 'find', lv: 2, acc: 1, ms: 900, outcome: 'ok', om: false },
      { s: 2000, ex: 'find', lv: 2, acc: 1, ms: 800, outcome: 'ok', om: false }
    ],
    [{ s: 1000, q: 3, f: null, c: null, n: false }, { s: 1000, q: 5, f: null, c: null, n: false }]
  );
  assert.deepEqual(qDup.duplicateSessionIds, [1000]);
  assert.equal(qDup.orphanSessionTrials, 1);
  assert.equal(qDup.subjectiveContextCoverage.sessionsWithContext, 1);
  assert.equal(qDup.subjectiveContextCoverage.totalSessions, 2);
  assert.equal(qDup.subjectiveContextCoverage.ratio, 0.5);

  // Regressione diretta vs backups/index-0.4.5.html
  const html45 = fs.readFileSync(new URL('../backups/index-0.4.5.html', import.meta.url), 'utf8');
  const m45 = html45.match(/<script>([\s\S]*?)<\/script>/);
  const sb45 = {
    console, Math, Date, Number, String, Boolean, Array, Object, Set, Map, JSON, RegExp, Error, TypeError,
    isNaN, isFinite, parseInt, parseFloat, encodeURIComponent, decodeURIComponent,
    setTimeout: () => 0, clearTimeout: () => {},
    URL: { createObjectURL: () => 'blob:mock', revokeObjectURL: () => {} },
    Blob: class MockBlob { constructor(parts) { this.parts = parts; } }
  };
  sb45.globalThis = sb45;
  vm.createContext(sb45);
  vm.runInContext(m45[1], sb45);
  const M45 = sb45.MS;

  const db45 = M45.blankDb(), db50 = blankDb();
  const sess = { s: 1798438800000, kind: 'allenamento', q: 4, f: 2, c: 4, n: false, int: 0, complete: true, dom: 'A' };
  const sampleTrials = [
    { s: sess.s, ex: 'find', dom: 'A', lv: 2, acc: 1, ms: 900, om: false, outcome: 'ok', exposure: 'first', variant: 'v1', validForAdaptation: true, legacyIncompatible: false },
    { s: sess.s, ex: 'watch', dom: 'A', lv: 2, acc: 1, ms: 420, om: false, outcome: 'hit', exposure: 'first', variant: 'v1', validForAdaptation: true, legacyIncompatible: false },
    { s: sess.s, ex: 'watch', dom: 'A', lv: 2, acc: 1, ms: null, om: false, outcome: 'cr', exposure: 'first', variant: 'v1', validForAdaptation: true, legacyIncompatible: false }
  ];
  db45.sessions = [sess]; db45.trials = structuredClone(sampleTrials);
  db50.sessions = [sess]; db50.trials = structuredClone(sampleTrials);
  const r45 = M45.ProgressTracker.domainReport('A', db45);
  const r50 = ProgressTracker.domainReport('A', db50);
  assert.deepEqual(JSON.parse(JSON.stringify(r50.summary)), JSON.parse(JSON.stringify(r45.summary)));
  assert.deepEqual(JSON.parse(JSON.stringify(r50.extraStream)), JSON.parse(JSON.stringify(r45.extraStream)));
  assert.equal(r50.exerciseDetails.length, 2);

  // Privacy statica e schema v4 invariato
  assert.equal(SCHEMA_VERSION, 4);
  for (const kw of ['fetch(', 'XMLHttpRequest', 'WebSocket', 'sendBeacon']) {
    assert.equal(html.includes(kw), false, `Chiamata di rete vietata: ${kw}`);
  }
  assert.equal(/<script[^>]+src=/i.test(html), false, 'Script esterno vietato');
});

const passed = results.filter(r => r.ok).length;
const failed = results.filter(r => !r.ok).length;
console.log(`\nTOTALE: ${passed} superati, ${failed} falliti.`);
if (failed > 0) process.exit(1);
