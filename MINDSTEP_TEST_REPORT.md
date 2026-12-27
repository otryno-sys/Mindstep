# MINDSTEP 0.4.0 — Rapporto di test

Data verifica: 27/12/2026  
Branch: `feature/mindstep-0.4-cognitive-profile`  
Base di partenza: `feature/mindstep-0.3-functional-corrections` (`5ec5576a6f4addde1f4c55d198c64df5a9f62287`)

> Nota: questi test verificano correttezza tecnica, matematica, riproducibilità e integrità dei dati. Non costituiscono validazione clinica o psicometrica.

## 1. Test automatici Node.js (`node tests/run_tests.mjs`, seed riproducibili)

| Test | Esito | Risultato osservato |
|---|---|---|
| P0-2: `watch`/`stop` 10.000 blocchi + strategie passive/impulsive/casuali/corrette | **SUPERATO** | 10.000 blocchi (`0` senza bersagli, `0` con 3 consecutivi); casuale `watch=49,97%`, `stop=49,99%`; passivo `watch` (0/6 Hit) → Lv 1 (`riduzione_strategia_passiva`); impulsivo `stop` (6/6 FA) → Lv 1 (`riduzione_strategia_impulsiva`); corretto → Lv 3 |
| P0-3: `words_free` normalizzazione italiana | **SUPERATO** | 0 collisioni su 120 parole; `"casa, fiume; pane. luna!"` = `100%` (0 intrusioni); `"CASA Fiume PaNe LUNA"` = `100%`; `"caffe"`/`"caffè"` = `100%`; spazi, duplicati target/intrusione, vuota, ordine invertito tutti verificati |
| P0-4: separazione velocità/accuratezza + `switchCost` + `watch` FA | **SUPERATO** | Repeat `800ms` / Switch `980ms` + 3 errori `200ms` → `switchCostMs = +180ms` (nessuna inversione!); `watch` 4 Hit `400ms` + 2 FA `200ms` → `medianMs = 400ms`, `iqrMs = 0ms`, `errorMedianMs = 200ms`; campioni insufficienti → `available: false` |
| P1-5: `switch` 10.000 blocchi bilanciati + zero/noto costo | **SUPERATO** | 10.000 blocchi (`0` privi di switch/repeat, `sw = 7..8`, `parity = 7..9`); simulazione zero-cost = `-4ms`; simulazione `+150ms` = `153ms` |
| P1-6: migrazione fixture v1, v2, v3, incompleti, corrotti, vuoto | **SUPERATO** | Nessuna perdita silenziosa; vecchi `watch` CR `ms = null` (`msRawLegacy = 1280`, `legacyIncompatible = true`); vecchi `words` isolati; `run` e `assessment` incompleti conservati; export/import v4 ok |
| P1-7: `tErr` 6 scenari non ambigui | **SUPERATO** | Verifica matematica unicità: solo spostare `wrongStep` ripara la sequenza in tutti e 6 gli scenari (`wrongStep` ∈ `{1,2,3,4}`) |
| P1-8: compito secondario omesso (`secOm = true`) | **SUPERATO** | Escluso dall'adattamento: non aumenta né diminuisce il livello; dati grezzi conservati |
| Generazione 1.000 istanze × 23 esercizi × 5 livelli | **SUPERATO** | **115.000** istanze valide (seed `40801`) |
| Parte C: Profilo cognitivo iniziale (fixture WAIS-IV reale) | **SUPERATO** | Inserimento manuale (ICV 100, IRP 100, IML 89, IVE 95, QIT 95, IAG 100, ICC 90), segnalazione incoerenze senza modifica valore originale, profili incompleti accettati, zero conversione in livelli MINDSTEP, avvio diretto senza assessment, CRUD e import JSON |

**Totale Node.js:** `9 / 9` superati, `0` falliti.

## 2. Verifica end-to-end nel browser (`http://127.0.0.1:8768/index.html`)

| Verifica | Esito | Dettaglio |
|---|---|---|
| Caricamento, nav 5 schede, onboarding, console | **SUPERATO** | HTTP 200, `MINDSTEP 0.4.0`, **0 errori console** |
| Inserimento manuale WAIS-IV + separazione A/B | **SUPERATO** | Campi inizialmente vuoti; inseriti i 7 valori WAIS-IV; `A. Profilo storico esterno` mostra valori + mappatura descrittiva; `B. Profilo operativo MINDSTEP` resta `"Non ancora misurato da MINDSTEP"` su tutti e 5 i domini |
| Avvio diretto allenamento senza assessment | **SUPERATO** | Completate 2 prove `Parole: richiamo libero` (`4/4` ciascuna), pausa: `Valutazione iniziale: non eseguita`, `Memoria: Baseline operativa in costruzione (2 prove)` |
| Export JSON v4 | **SUPERATO** | `#jsonOut` visibile, JSON valido con `schemaVersion: 4`, `data.v === 4`, `externalAssessments.length === 1`, `trials.length === 2` |
| Viewport Android (`390×844`) su `Panoramica` e `Profilo` | **SUPERATO** | Dopo fix `.tablewrap`: `0` overflow orizzontale (`htmlX=0, bodyX=0, overflows=[]`), tutti i pulsanti visibili `>= 48px` |

## 3. Test non eseguibili in ambiente sandboxed

- File picker nativo OS per importazione JSON (coperto da `ExportManager.parseImport` e `ExternalAssessmentManager.parseImport` in Node.js).
- Verifica su smartphone Android fisico reale (tastiere virtuali, latenza touch hardware, TalkBack).
