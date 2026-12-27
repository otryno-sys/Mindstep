import fs from 'node:fs';
import assert from 'node:assert/strict';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const match = html.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(match, 'Script inline non trovato in index.html');
(new Function(match[1]))();

const MS = globalThis.MS;
assert.ok(MS, 'Modulo globale MS non esposto');

const {
  SCHEMA_VERSION, DOMAINS, EX, WORDS, buildStreamSchedule,
  ExerciseEngine, StorageManager, AssessmentEngine,
  AdaptiveDifficultyEngine, StatisticsEngine, ProgressTracker,
  ExportManager, blankDb, mean, median, iqr
} = MS;

const results = [];
const runTest = (name, body) => {
  try {
    body();
    results.push({ name, ok: true });
    console.log(`PASS  ${name}`);
  } catch (err) {
    results.push({ name, ok: false, error: err.message });
    console.error(`FAIL  ${name}: ${err.message}`);
  }
};

/* 1. Coerenza blocchi adattivi (P0-A) */
runTest('P0-A: tutti gli esercizi adattivi hanno size >= MIN_BLOCK', () => {
  for (const id of ExerciseEngine.trainingIds()) {
    assert.ok(
      EX[id].size >= AdaptiveDifficultyEngine.MIN_BLOCK,
      `${id}: size=${EX[id].size} < MIN_BLOCK=${AdaptiveDifficultyEngine.MIN_BLOCK}`
    );
  }
  for (const dom of Object.keys(DOMAINS)) {
    assert.ok(ExerciseEngine.listByDomain(dom).length >= 3, `Dominio ${dom} < 3 esercizi`);
  }
  // words_free e plan devono poter avanzare di livello dopo 2 blocchi perfetti!
  for (const id of ['words_free', 'words_rec', 'plan']) {
    let st = AdaptiveDifficultyEngine.initialState();
    const blk = Array.from({ length: EX[id].size }, () => ({ acc: 1, ms: 2500, om: false, outcome: 'ok' }));
    st = AdaptiveDifficultyEngine.update(st, blk);
    st = AdaptiveDifficultyEngine.update(st, blk);
    assert.equal(st.lv, 3, `${id} non è avanzato a Lv 3!`);
  }
  // Blocco incompleto non deve cambiare livello
  const inc = AdaptiveDifficultyEngine.update({ lv: 2, good: 1, bad: 0, prev: null }, [{ acc: 1, ms: 1000, om: false, outcome: 'ok' }]);
  assert.equal(inc.lv, 2);
  assert.equal(inc.reason, 'stabile_prove_insufficienti');
});

/* 2. Generazione massiva: 1.000 istanze x esercizio x livello */
const SAMPLES = 1000;
let totalGen = 0;
const tErrPositions = new Set();
const shapeVariants = { 1: new Set(), 2: new Set(), 3: new Set(), 4: new Set(), 5: new Set() };

runTest(`Generazione ${SAMPLES} istanze x ${Object.keys(EX).length} esercizi x 5 livelli`, () => {
  assert.ok(WORDS.length >= 120, `WORDS troppo piccolo: ${WORDS.length}`);
  for (const id of Object.keys(EX)) {
    const meta = EX[id];
    assert.ok(meta.name && meta.instructions && ['B', 'C'].includes(meta.cat), `Metadati incompleti per ${id}`);
    for (let lv = 1; lv <= 5; lv++) {
      for (let i = 0; i < SAMPLES; i++) {
        const it = ExerciseEngine.make(id, lv);
        totalGen++;
        assert.equal(typeof it.q, 'string', `${id} lv${lv}: q non stringa`);
        assert.equal(typeof it.a, 'string', `${id} lv${lv}: a non stringa`);
        assert.ok(Number.isFinite(it.ms) && it.ms > 0, `${id} lv${lv}: ms invalido`);

        if (it.opts) {
          assert.equal(new Set(it.opts).size, it.opts.length, `${id} lv${lv}: opzioni duplicate`);
          if (it.type === 'choice') assert.ok(it.opts.includes(it.a), `${id} lv${lv}: risposta assente`);
        }
        if (id === 'same') assert.deepEqual(it.opts, ['Uguali', 'Diversi']);
        if (id === 'parity') assert.deepEqual(it.opts, ['Pari', 'Dispari']);
        if (id === 'switch') assert.deepEqual(it.opts, ['Sinistra', 'Destra']);
        if (id === 'find') {
          assert.ok(Number(it.a) >= 1);
          assert.ok(it.opts.every(o => Number(o) >= 1));
          assert.ok(Array.isArray(it.gridSymbols) && it.gridSymbols.length >= 24);
        }
        if (id === 'odd') {
          assert.equal(it.type, 'odd_grid');
          assert.ok(it.cells.length >= 9);
          const idx = Number(it.a);
          const oddSym = it.cells[idx];
          assert.equal(it.cells.filter(c => c === oddSym).length, 1);
        }
        if (id === 'shape') shapeVariants[lv].add(it.variant);
        if (id === 'logic' && lv === 5 && it.variant.startsWith('logic_ext_')) {
          assert.equal(it.opts.length, 5, 'logic Lv 5 deve mostrare tutte le 5 persone!');
        }
        if (id === 'tErr') tErrPositions.add(Number(it.a));
        if (id === 'words_rec') {
          assert.equal(it.opts.length, it.targets.length * 2, 'words_rec deve essere esattamente 50/50!');
        }
        if (id === 'limit') {
          const m = it.q.match(/Budget massimo:\s*(\d+)/);
          const budget = Number(m[1]);
          const sumOf = s => s.split('+').reduce((x, y) => x + Number(y.trim()), 0);
          const ansSum = sumOf(it.a);
          assert.ok(ansSum <= budget);
          for (const o of it.opts) {
            if (o === it.a) continue;
            const os = sumOf(o);
            assert.ok(os > budget || os < ansSum);
          }
        }
        if (id === 'words_free') {
          assert.equal(ExerciseEngine.score(it, it.a).acc, 1);
        } else if (id === 'words_rec') {
          assert.equal(ExerciseEngine.score(it, it.targets).acc, 1);
        } else if (it.type !== 'stream') {
          assert.equal(ExerciseEngine.score(it, it.a).acc, 1);
        }
      }
    }
  }
  assert.ok(tErrPositions.size >= 3, `tErr deve variare posizione errore (trovate: ${[...tErrPositions]})`);
  // shape lv3 e lv4 devono avere varianti distinte
  assert.notDeepEqual([...shapeVariants[3]], [...shapeVariants[4]]);
  console.log(`      -> Generate ${totalGen} istanze valide. tErr posizioni: [${[...tErrPositions].sort()}]`);
});

/* 3. words_free: penalità intrusioni, duplicati, risposta vuota (P0-C) */
runTest('P0-C: words_free penalizza intrusioni, traccia duplicati e vuoti', () => {
  const it = ExerciseEngine.make('words_free', 1); // 3 target
  const exact = ExerciseEngine.score(it, it.a);
  assert.equal(exact.acc, 1);
  assert.equal(exact.meta.intrusions, 0);

  const dump = ExerciseEngine.score(it, [...it.targets, 'intruso1','intruso2','intruso3','intruso4','intruso5','intruso6','intruso7','intruso8','intruso9','intruso10','intruso11','intruso12'].join(' '));
  assert.equal(dump.acc, 3 / 15, `Dump deve dare 0.20, ottenuto ${dump.acc}`);
  assert.equal(dump.meta.intrusions, 12);

  const dups = ExerciseEngine.score(it, `${it.targets[0]} ${it.targets[0]} ${it.targets[0]}`);
  assert.equal(dups.acc, 1 / 3);
  assert.equal(dups.meta.duplicates, 2);

  const empty = ExerciseEngine.score(it, '   ');
  assert.equal(empty.acc, 0);
  assert.equal(empty.outcome, 'om');
});

/* 4. words_rec: bilanciamento 50/50, none=50%, all=50% (P0-D) */
runTest('P0-D: words_rec none=50%, all=50%, perfect=100%', () => {
  for (let lv = 1; lv <= 5; lv++) {
    const it = ExerciseEngine.make('words_rec', lv);
    const none = ExerciseEngine.score(it, []);
    const all = ExerciseEngine.score(it, it.opts);
    const perf = ExerciseEngine.score(it, it.targets);
    assert.equal(none.acc, 0.5, `lv${lv} none=${none.acc}`);
    assert.equal(none.meta.sensitivity, 0);
    assert.equal(none.meta.specificity, 1);
    assert.equal(all.acc, 0.5, `lv${lv} all=${all.acc}`);
    assert.equal(all.meta.sensitivity, 1);
    assert.equal(all.meta.specificity, 0);
    assert.equal(perf.acc, 1);
  }
});

/* 5. Stream schedule & RT purity (P0-B, P0-E) */
runTest('P0-B/E: schedule bilanciata, mai 0 bersagli, CR esclusi da medianMs/IQR', () => {
  for (let i = 0; i < 1000; i++) {
    const sch = buildStreamSchedule(20, 6);
    assert.equal(sch.length, 20);
    assert.equal(sch.filter(Boolean).length, 6);
    for (let k = 2; k < sch.length; k++) {
      assert.ok(!(sch[k] && sch[k - 1] && sch[k - 2]), 'Mai 3 target di fila');
    }
  }
  const watchTrials = [
    ...Array.from({ length: 4 }, () => ({ s: 1, ex: 'watch', dom: 'A', lv: 2, acc: 1, ms: 420, om: false, outcome: 'hit' })),
    ...Array.from({ length: 8 }, () => ({ s: 1, ex: 'watch', dom: 'A', lv: 2, acc: 1, ms: null, om: false, outcome: 'cr' }))
  ];
  const s = StatisticsEngine.summarize(watchTrials);
  assert.equal(s.hits, 4);
  assert.equal(s.correctRejections, 8);
  assert.equal(s.medianMs, 420, 'CR non deve inquinare medianMs!');
  assert.equal(s.iqrMs, 0);
});

/* 6. Switch cost e match legenda costante (P1) */
runTest('P1: switch cost e legenda fissa in match', () => {
  const m1 = ExerciseEngine.make('match', 2);
  const m2 = ExerciseEngine.make('match', 2, m1.blockCtx);
  assert.equal(m1.key, m2.key, 'match deve mantenere la legenda costante nel blocco');

  const swTrials = [
    { s: 1, ex: 'switch', dom: 'E', lv: 2, acc: 1, ms: 700, om: false, outcome: 'ok', meta: { isSwitch: false, rule: 'parity' } },
    { s: 1, ex: 'switch', dom: 'E', lv: 2, acc: 1, ms: 950, om: false, outcome: 'ok', meta: { isSwitch: true, rule: 'magnitude' } }
  ];
  const sw = StatisticsEngine.switchMetrics(swTrials);
  assert.equal(sw.switchCostMs, 250);
  assert.equal(sw.nSwitch, 1);
  assert.equal(sw.nRepeat, 1);
});

/* 7. Coerenza tra StatisticsEngine.domain() e ProgressTracker.domainReport() (P1) */
runTest('P1: identica finestra dati tra StatisticsEngine.domain e ProgressTracker', () => {
  const db = blankDb();
  db.sessions.push({ s: 1, kind: 'allenamento', complete: true }, { s: 2, kind: 'allenamento', complete: true });
  for (let i = 0; i < 60; i++) {
    db.trials.push({
      s: i < 30 ? 1 : 2,
      ex: i % 2 ? 'seq' : 'sort',
      dom: 'M', lv: 2, acc: i < 30 ? 0 : 1, ms: 1500, om: false, outcome: i < 30 ? 'err' : 'ok',
      exposure: i < 30 ? 'first' : 'repeat'
    });
  }
  const d = StatisticsEngine.domain('M', db.trials);
  const r = ProgressTracker.domainReport('M', db);
  assert.equal(d.n, r.summary.n);
  assert.equal(d.accuracyPct, r.summary.accuracyPct);
  assert.equal(d.n, 60);
});

/* 8. Migrazione sicura v1/v2 -> v3 e round-trip ExportManager */
runTest('Migrazione sicura v1/v2 -> v3 e ExportManager round-trip', () => {
  const v2 = {
    v: 2,
    sessions: [{ s: 10, kind: 'allenamento', q: 4, f: 2, c: 4, n: false, int: 0, complete: true }],
    trials: [
      { s: 10, ex: 'words', lv: 2, acc: 0.75, ms: 4000, om: false, meta: { recallMode: 'free', hits: 3, intrusions: 1 } },
      { s: 10, ex: 'words', lv: 2, acc: 0.8, ms: 2000, om: false, meta: { recallMode: 'rec', tp: 2, fp: 0, fn: 1, tn: 3 } }
    ],
    levels: { words: { lv: 2, good: 0, bad: 0, prev: null } },
    history: [],
    run: null,
    assessment: null
  };
  const m = StorageManager.normalize(v2);
  assert.equal(m.v, SCHEMA_VERSION);
  assert.equal(m.trials[0].ex, 'words_free');
  assert.equal(m.trials[1].ex, 'words_rec');
  assert.equal(m.trials[0].exposure, 'first');

  const json = ExportManager.stringify(m);
  const re = ExportManager.parseImport(json);
  assert.equal(re.v, 3);
  assert.equal(re.trials.length, 2);
  assert.throws(() => ExportManager.parseImport('{roto'));
});

/* 9. AssessmentEngine static isStream + mediana/IQR */
runTest('AssessmentEngine, mediana pari e IQR', () => {
  assert.equal(AssessmentEngine.trialSize('watch'), 16);
  assert.equal(AssessmentEngine.trialSize('seq'), 4);
  assert.equal(median([10, 2, 8, 4]), 6);
  assert.equal(iqr([10, 20, 30, 40, 50]), 20);
  assert.equal(mean([2, 4, 6]), 4);
});

const passed = results.filter(r => r.ok).length;
const failed = results.filter(r => !r.ok).length;
console.log(`\nTOTALE: ${passed} superati, ${failed} falliti.`);
if (failed > 0) process.exit(1);
