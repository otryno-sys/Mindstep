import fs from 'node:fs';
import assert from 'node:assert/strict';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const match = html.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(match, 'Script inline non trovato in index.html');

// Esegui il codice inline in ambiente headless (document non definito)
const fn = new Function(match[1]);
fn();

const MS = globalThis.MS;
assert.ok(MS, 'Modulo globale MS non esposto');

const {
  SCHEMA_VERSION, DOMAINS, EX, ExerciseEngine, StorageManager,
  AssessmentEngine, AdaptiveDifficultyEngine, StatisticsEngine,
  ProgressTracker, ExportManager, blankDb, mean, median, iqr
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

/* 1. Struttura domini ed esercizi */
runTest('Ogni dominio contiene almeno 3 tipologie distinte', () => {
  for (const dom of Object.keys(DOMAINS)) {
    const ids = ExerciseEngine.listByDomain(dom);
    assert.ok(ids.length >= 3, `Dominio ${dom} ha solo ${ids.length} esercizi`);
  }
  assert.ok(ExerciseEngine.transferIds().length >= 4, 'Servono almeno 4 prove di trasferimento');
});

/* 2. Generazione massiva: 1.000 istanze per esercizio x livello */
const SAMPLES = 1000;
let totalGenerated = 0;
let limitPlus4Count = 0;
let limitTotalCount = 0;

runTest(`Generazione ${SAMPLES} istanze x esercizio x livello (tutte le validazioni)`, () => {
  for (const id of Object.keys(EX)) {
    const meta = EX[id];
    assert.ok(meta.name && meta.instructions && meta.confounders && ['B', 'C'].includes(meta.cat), `Metadati incompleti per ${id}`);
    for (let lv = 1; lv <= 5; lv++) {
      for (let i = 0; i < SAMPLES; i++) {
        const it = ExerciseEngine.make(id, lv);
        totalGenerated++;
        assert.equal(typeof it.q, 'string', `${id} lv${lv}: q non stringa`);
        assert.ok(it.q.length > 0, `${id} lv${lv}: q vuoto`);
        assert.equal(typeof it.a, 'string', `${id} lv${lv}: a non stringa`);
        assert.ok(Number.isFinite(it.ms) && it.ms > 0, `${id} lv${lv}: ms invalido`);

        if (it.opts) {
          assert.ok(Array.isArray(it.opts) && it.opts.length >= 2, `${id} lv${lv}: poche opzioni`);
          const uniq = new Set(it.opts);
          assert.equal(uniq.size, it.opts.length, `${id} lv${lv}: opzioni duplicate ${JSON.stringify(it.opts)}`);
          if (it.type === 'choice') {
            assert.ok(it.opts.includes(it.a), `${id} lv${lv}: risposta ${it.a} non presente in ${JSON.stringify(it.opts)}`);
          }
        }

        if (id === 'find') {
          const cnt = Number(it.a);
          assert.ok(cnt >= 1, `find lv${lv}: conteggio 0 non ammesso`);
          assert.ok(it.opts.every(o => Number(o) >= 1), `find lv${lv}: distrattore <= 0: ${JSON.stringify(it.opts)}`);
        }

        if (id === 'limit') {
          limitTotalCount++;
          if (it.a.endsWith(' + 4')) limitPlus4Count++;
          const m = it.q.match(/Budget massimo:\s*(\d+)/);
          assert.ok(m, 'limit: budget non trovato nel testo');
          const budget = Number(m[1]);
          const sumOf = s => s.split('+').reduce((x, y) => x + Number(y.trim()), 0);
          const ansSum = sumOf(it.a);
          assert.ok(ansSum <= budget, `limit: risposta ${it.a}=${ansSum} > budget ${budget}`);
          for (const o of it.opts) {
            if (o === it.a) continue;
            const os = sumOf(o);
            assert.ok(os > budget || os < ansSum, `limit: opzione ${o}=${os} invalida rispetto a risposta ${it.a}=${ansSum} (budget ${budget})`);
          }
        }

        if (id === 'words') {
          assert.ok(it.mid && it.mid.q && it.mid.a && it.mid.ms > 0, `words lv${lv}: compito secondario mancante`);
          assert.ok(it.recallMode === 'free' || it.recallMode === 'rec', `words lv${lv}: recallMode non valido`);
          const scoreRes = it.recallMode === 'rec'
            ? ExerciseEngine.score(it, it.targets)
            : ExerciseEngine.score(it, it.a);
          assert.equal(scoreRes.acc, 1, `words lv${lv} (${it.recallMode}): self-score != 1`);
        } else if (it.type !== 'stream') {
          const scoreRes = ExerciseEngine.score(it, it.a);
          assert.equal(scoreRes.acc, 1, `${id} lv${lv}: self-score != 1 (${scoreRes.acc})`);
        }
      }
    }
  }
  const plus4Ratio = limitPlus4Count / limitTotalCount;
  assert.ok(plus4Ratio < 0.35, `limit troppo prevedibile: ${Math.round(plus4Ratio * 100)}% finisce in + 4`);
  console.log(`      -> Generate ${totalGenerated} istanze valide. limit "+ 4" ratio: ${(plus4Ratio * 100).toFixed(1)}%`);
});

/* 3. Scoring parole libero: intrusioni e ordine */
runTest('words scoring: intrusioni, ordine relativo e compito separato', () => {
  const it = { type: 'words', recallMode: 'free', targets: ['casa', 'fiume', 'pane', 'luna'], a: 'casa fiume pane luna' };
  const s1 = ExerciseEngine.score(it, 'casa luna intruso');
  assert.equal(s1.acc, 0.5);
  assert.equal(s1.meta.hits, 2);
  assert.equal(s1.meta.intrusions, 1);
  assert.equal(s1.meta.orderAcc, 1);

  const s2 = ExerciseEngine.score(it, 'luna casa');
  assert.equal(s2.acc, 0.5);
  assert.equal(s2.meta.orderAcc, 0);

  const rec = { type: 'words_rec', recallMode: 'rec', targets: ['casa', 'pane'], opts: ['casa', 'pane', 'vento', 'muro'] };
  const sr = ExerciseEngine.score(rec, ['casa', 'vento']); // tp=1, fp=1, fn=1, tn=1 => 2/4 = 0.5
  assert.equal(sr.acc, 0.5);
  assert.equal(sr.meta.intrusions, 1);
});

/* 4. Mediana (pari/dispari) e IQR */
runTest('Statistiche di base: mediana pari/dispari e IQR', () => {
  assert.equal(median([10, 2, 8]), 8);
  assert.equal(median([10, 2, 8, 4]), 6);
  assert.equal(median([]), null);
  assert.equal(iqr([10, 20, 30, 40, 50]), 20);
  assert.equal(iqr([100]), 0);
  assert.equal(mean([2, 4, 6]), 4);
});

/* 5. StatisticsEngine: nessuna inflazione artificiale da livello */
runTest('StatisticsEngine: indice sperimentale indipendente dal livello', () => {
  const mkTrials = lv => Array.from({ length: 20 }, (_, i) => ({
    s: i < 10 ? 1 : 2, ex: i % 2 ? 'seq' : 'sort', dom: 'M', lv, acc: 0.75, ms: 2000, om: false, kind: 'allenamento', firstExp: i < 2
  }));
  const d1 = StatisticsEngine.domain('M', mkTrials(1));
  const d5 = StatisticsEngine.domain('M', mkTrials(5));
  assert.equal(d1.experimentalIndex, d5.experimentalIndex, 'Il livello non deve gonfiare automaticamente lo score');
  assert.equal(d1.accuracyPct, 75);
  assert.equal(d1.enough, true);
  assert.equal(d1.avgLv, 1);
  assert.equal(d5.avgLv, 5);
});

/* 6. AdaptiveDifficultyEngine */
runTest('AdaptiveDifficultyEngine: graduale, non penalizza lenti accurati', () => {
  let st = AdaptiveDifficultyEngine.initialState();
  // n < 4 stabile
  st = AdaptiveDifficultyEngine.update(st, [{ acc: 1, ms: 500, om: false }]);
  assert.equal(st.lv, 2);

  // 2 blocchi lenti MA molto accurati devono far salire di livello (non penalizzare!)
  const slowAccurate = Array.from({ length: 4 }, () => ({ acc: 1, ms: 12000, om: false }));
  st = AdaptiveDifficultyEngine.update(st, slowAccurate);
  assert.equal(st.lv, 2);
  st = AdaptiveDifficultyEngine.update(st, slowAccurate);
  assert.equal(st.lv, 3);

  // Blocco veloce con crollo di accuratezza deve far scendere
  const fastSloppy = Array.from({ length: 4 }, () => ({ acc: 0.25, ms: 3000, om: false }));
  st = AdaptiveDifficultyEngine.update(st, fastSloppy);
  assert.equal(st.lv, 2);
});

/* 7. StorageManager: validazione rigorosa e migrazione v1 -> v2 */
runTest('StorageManager: valida run/trials e migra backup v1', () => {
  const b = blankDb();
  assert.equal(StorageManager.valid(b), true);

  // run con sessione inesistente -> rifiutato
  assert.equal(StorageManager.valid({ ...b, run: { s: 999, q: ['seq'], i: 0, block: [], left: 60000 } }), false);
  // run con tipo stringa -> rifiutato
  assert.equal(StorageManager.valid({ ...b, run: 'BAD' }), false);
  // trial con acc > 1 -> rifiutato
  assert.equal(StorageManager.valid({
    ...b,
    sessions: [{ s: 1, complete: false }],
    trials: [{ s: 1, ex: 'seq', lv: 2, acc: 1.5, ms: 1000, om: false }]
  }), false);

  // Migrazione v1 (MINDSTEP 0.1.0)
  const v1 = {
    v: 1,
    trials: [{ s: 100, ex: 'seq', lv: 2, acc: 1, ms: 1200, om: false }],
    sessions: [{ s: 100, kind: 'allenamento', q: 4, f: 2, c: 4, n: false, int: 0, complete: true }],
    levels: { seq: { lv: 2, good: 1, prev: { acc: 1, ms: 1200 } } },
    history: [],
    run: null,
    avviso: 'vecchio campo extra',
    prove: { seq: 'Cifre in sequenza' }
  };
  const migrated = StorageManager.normalize(v1);
  assert.equal(migrated.v, SCHEMA_VERSION);
  assert.equal(migrated.trials[0].dom, 'M');
  assert.equal(migrated.trials[0].firstExp, true);
  assert.equal('avviso' in migrated, false);
  assert.equal('prove' in migrated, false);
});

/* 8. ExportManager round-trip e rifiuto JSON malformato */
runTest('ExportManager: round-trip envelope v2 e blocco import malformato', () => {
  const b = blankDb();
  b.sessions.push({ s: 1, kind: 'allenamento', q: 4, f: 2, c: 4, n: false, int: 0, complete: true, dom: null });
  b.trials.push({ s: 1, ex: 'parity', dom: 'V', lv: 2, acc: 1, ms: 900, om: false, kind: 'allenamento', firstExp: true, meta: null });
  const text = ExportManager.stringify(b);
  const restored = ExportManager.parseImport(text);
  assert.equal(restored.v, 2);
  assert.equal(restored.trials.length, 1);
  assert.equal(restored.trials[0].ex, 'parity');

  assert.throws(() => ExportManager.parseImport('{non valido'));
  assert.throws(() => ExportManager.parseImport(JSON.stringify({ v: 99 })));
});

/* 9. AssessmentEngine e ProgressTracker */
runTest('AssessmentEngine: 5 domini coperti, stato riprendibile', () => {
  const q = AssessmentEngine.queue();
  assert.equal(q.length, 10);
  const doms = new Set(q.map(id => EX[id].dom));
  assert.equal(doms.size, 5);
  const db = blankDb();
  AssessmentEngine.ensure(db, 10);
  AssessmentEngine.markDone(db, q[0]);
  const st = AssessmentEngine.status(db);
  assert.equal(st.inProgress, true);
  assert.equal(st.doneCount, 1);

  db.trials.push({ s: 10, ex: 'seq', dom: 'M', lv: 2, acc: 1, ms: 1000, om: false, kind: 'valutazione', firstExp: true, meta: null });
  const rep = ProgressTracker.domainReport('M', db);
  assert.equal(rep.summary.n, 1);
  assert.equal(rep.exposure.first.n, 1);
});

const passed = results.filter(r => r.ok).length;
const failed = results.filter(r => !r.ok).length;
console.log(`\nTOTALE: ${passed} superati, ${failed} falliti.`);
if (failed > 0) process.exit(1);
