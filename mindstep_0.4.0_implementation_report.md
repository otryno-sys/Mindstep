# MINDSTEP 0.4.0 — Implementation Report

**Data:** 27/12/2026  
**Repository:** `otryno-sys/Mindstep`  
**Branch:** `feature/mindstep-0.4-cognitive-profile`  
**Commit di partenza (0.3.0):** `5ec5576a6f4addde1f4c55d198c64df5a9f62287`  
**Commit finale (0.4.0):** registrato nel commit locale che include questo report (verificabile tramite `git rev-parse HEAD` su `feature/mindstep-0.4-cognitive-profile`).

---

## 1. Integrità branch storici e backup SHA-256

- `main` (MINDSTEP 0.1.0): `6e24ee6777483a66581a76f6e85323a72927d87c` (inalterato)
- `feature/mindstep-0.2-methodology` (MINDSTEP 0.2.0): `8c8583e495059955768e399246e282cb81b78ade` (inalterato)
- `feature/mindstep-0.3-functional-corrections` (MINDSTEP 0.3.0): `5ec5576a6f4addde1f4c55d198c64df5a9f62287` (inalterato)
- Backup verificabili:
  - `backups/index-0.1.0.html`: `92a501a0ae6a3eb2d3cda368eee374adc4329d318018788d831653c8c0ab8086`
  - `backups/index-0.2.0.html`: `4810ad1c8712a93fbc995523ddf7616f3f9844a58d4b15a1a6e99d8cc6f32fb0`
  - `backups/index-0.3.0.html`: `8facfa20b00588761055ccfe969586bee32976ad23ee27339504869b769e5055`

## 2. File modificati e aggiunti

- **Modificati:** `index.html`, `tests/run_tests.mjs`, `README.md`, `MINDSTEP_METHODOLOGY.md`, `MINDSTEP_TEST_REPORT.md`, `MINDSTEP_KNOWN_LIMITATIONS.md`
- **Aggiunti:** `backups/index-0.3.0.html`, `mindstep_0.4.0_implementation_report.md`

## 3. Problemi corretti (P0 e P1)

### Parte A — P0 risolti
1. **`watch` e `stop` (anti-passivo / anti-impulsivo):** introdotto `StatisticsEngine.streamMetrics()` (Hit, Miss, FA, CR, sensibilità/hitRate, specificità/crRate, missRate, faRate, accuratezza bilanciata, discriminazione). `AdaptiveDifficultyEngine` riduce il livello su strategie passive (`hitRate < 0.50`) o impulsive (`crRate < 0.50`) e non promuove strategie casuali.
2. **`words_free` (normalizzazione italiana):** `normalizeItalianWord()` e `normTokens()` gestiscono maiuscole/minuscole, punteggiatura, Unicode NFC/NFD, accenti italiani (`caffè` ↔ `caffe`), spazi multipli e duplicati target/intrusione, con 0 collisioni su tutte le 120 parole di `WORDS`.
3. **Separazione tempi corretti / errati:** `correctActiveTimes()` esclude FA, errori, omissioni e CR; `errorActiveTimes()` conserva separatamente `errorMedianMs`; `switchMetrics()` calcola `switchCostMs` esclusivamente su risposte corrette con soglia minima (`>= 4` per condizione).

### Parte B — P1 risolti
4. **`switch` bilanciato:** `buildSwitchSchedule(16)` garantisce warm-up + 15 prove bilanciate (`7–8` switch / `7–8` repeat, regole bilanciate, max 3 consecutive) con persistenza di `schedule` e `ctx` in `db.run`.
5. **Migrazione storica `v1/v2/v3 → v4`:** backup preventivo automatico (`mindstep_pre_v4_backup_*`), conservazione integrale dei trial storici con `exVer` e flag `legacyIncompatible` per `v1`/`v2` `watch`/`stop` (`ms = null`, `msRawLegacy` conservato) e `words` legacy, conservazione di `run` e `assessment` incompleti senza eliminazioni silenziose.
6. **`tErr` non ambiguo:** 6 scenari con spostamento a distanza `>= 2` su posizioni `{1, 2, 3, 4}`, verificati matematicamente con soluzione unica.
7. **Prove secondarie omesse (`secOm = true`):** marcate `validForAdaptation = false`, escluse da `AdaptiveDifficultyEngine` e visibili in diagnostica ed export JSON.

### Problemi non corretti / rinviati
- Baseline motoria pura (Simple Reaction Time) — rinviata a 0.5.0.
- Baseline parole senza interferenza per isolare codifica vs interferenza — rinviata a 0.5.0.
- Test manuale su dispositivo Android fisico con TalkBack — non eseguibile in sandbox.

## 4. Nuova architettura e schema dati `v4` (`mindstep04`)

Moduli aggiunti con responsabilità separate:
- `AssessmentMapping`: mappatura puramente descrittiva WAIS-IV (ICV, IRP, IML, IVE, QIT, IAG, ICC) e strumenti personalizzati, con grado di pertinenza e limiti espliciti.
- `ExternalAssessmentManager`: CRUD, validazione, importazione JSON e rilevazione non distruttiva di incongruenze (`detectInconsistencies`).
- `BaselineManager`: gestione modalità onboarding (`manual`, `import`, `direct_no_data`) e stato progressivo per dominio (`non_misurato`, `in_costruzione`, `preliminare`, `operativa`).
- `CognitiveProfileManager`: vista unificata che separa rigorosamente **A. Profilo storico esterno** e **B. Profilo operativo MINDSTEP**.

Nuovi campi schema `v4`: `externalAssessments[]`, `profileConfig{}`, `archivedIncomplete[]`, `migrationLog[]`, `trials[].validForAdaptation`, `trials[].legacyIncompatible`, `run.ctx`.

## 5. Dimostrazione inserimento WAIS-IV e avvio diretto senza assessment

Verificata sia in Node.js (test 9) sia end-to-end nel browser (`http://127.0.0.1:8768/index.html`):
1. Aperto il modulo **Profilo cognitivo iniziale → Inserimento manuale risultati** (campi vuoti di default).
2. Inseriti i valori di test WAIS-IV (`ICV=100, IRP=100, IML=89, IVE=95, QIT=95, IAG=100, ICC=90`) e salvato il profilo.
3. Verificato che **A. Profilo storico esterno** mostra i 7 indici originali con mappatura descrittiva, mentre **B. Profilo operativo MINDSTEP** rimane `"Non ancora misurato da MINDSTEP"` su tutti i 5 domini (zero conversione numerica, zero livelli inventati).
4. Avviato direttamente l'allenamento (`Inizia direttamente l'allenamento` → `5 minuti`) **senza** eseguire la valutazione iniziale; completate 2 prove di `Parole: richiamo libero` (`4/4`): `Panoramica` mostra `Valutazione iniziale MINDSTEP (facoltativa): non eseguita` e `Memoria: Baseline operativa in costruzione (2 prove)`.

## 6. Test eseguiti e risultati

- **Node.js (`node tests/run_tests.mjs`):** **9 / 9 superati, 0 falliti** (`10.000` blocchi `watch`/`stop`, `10.000` blocchi `switch`, `115.000` istanze esercizi, fixture migrazione `v1/v2/v3`, fixture WAIS-IV).
- **Browser end-to-end + Android `390×844`:** **tutti superati, 0 errori console, 0 overflow orizzontale** (dopo fix `.tablewrap` su `Profilo`).
- **Test falliti:** nessuno.
