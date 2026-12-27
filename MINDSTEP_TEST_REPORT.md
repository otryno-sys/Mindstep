# MINDSTEP 0.3.0 — Rapporto di test

Data verifica: 27/12/2026  
Branch: `feature/mindstep-0.3-functional-corrections`  
Base di riferimento: `feature/mindstep-0.2-methodology` (`8c8583e495059955768e399246e282cb81b78ade`)  
Prototipo originale: `main` (`6e24ee6777483a66581a76f6e85323a72927d87c`)

> Nota: questi test verificano la **robustezza tecnica, matematica e di generazione**. Non costituiscono una validazione psicometrica o clinica.

## 1. Test automatici Node.js (`node tests/run_tests.mjs`)

| Test | Esito | Dettaglio |
|---|---|---|
| P0-A: `size >= MIN_BLOCK (4)` su tutti gli esercizi di allenamento | **SUPERATO** | `words_free`, `words_rec` e `plan` avanzano regolarmente da Lv 2 a Lv 3 dopo 2 blocchi perfetti; blocchi incompleti restano stabili |
| Generazione `1.000` istanze × `23` esercizi × `5` livelli | **SUPERATO** | **115.000** istanze valide; `tErr` posizioni variabili `[2, 3, 4]`; `shape` Lv 3 ≠ Lv 4; `logic` Lv 5 mostra 5 opzioni; `words_rec` 50/50 esatto; `same`/`parity`/`switch` ordine fisso; `limit` ottimo unico |
| P0-C: `words_free` penalità intrusioni, duplicati, risposta vuota | **SUPERATO** | Esatto = `1.0`; dump 3 target + 12 intrusioni = `0.20`; duplicati tracciati; vuota = omissione |
| P0-D: `words_rec` bilanciamento 50/50 | **SUPERATO** | Su tutti i livelli 1–5: nessuna selezione = `50%`, tutte = `50%`, perfette = `100%` |
| P0-B / P0-E: `buildStreamSchedule` e purezza RT | **SUPERATO** | 1.000 schedule da 20 stimoli: esattamente 6 bersagli, mai 3 consecutivi; 4 Hit a `420 ms` + 8 CR (`ms: null`) → `medianMs = 420 ms`, `iqrMs = 0 ms` |
| P1: `switchCost` e legenda fissa in `match` | **SUPERATO** | Legenda costante nel blocco; `switchCostMs` calcolato correttamente (`250 ms` sul caso di test) |
| P1: coerenza `StatisticsEngine.domain()` vs `ProgressTracker.domainReport()` | **SUPERATO** | Entrambi restituiscono esattamente `n = 60` e identica accuratezza |
| Migrazione `v1/v2 → v3` e round-trip `ExportManager` | **SUPERATO** | `words` migrato a `words_free`/`words_rec`, `exposure` calcolata, JSON corrotto rifiutato |
| `AssessmentEngine`, `median` pari, `iqr` | **SUPERATO** | `trialSize` usa flag statico `EX[id].isStream` |

**Totale Node.js:** `9 / 9` superati, `0` falliti.

## 2. Verifica dal vivo nel browser (`http://127.0.0.1:8767/index.html`)

| Verifica | Esito | Dettaglio |
|---|---|---|
| Caricamento e console | **SUPERATO** | HTTP 200, titolo e `<h1>` `"MINDSTEP 0.3.0"`, **0 errori console** |
| Navigazione, `Metodo`, `Dati` | **SUPERATO** | `Metodo` mostra 23 esercizi e classificazione A/B/C; `Dati` mostra `Schema attuale: v3 (chiave mindstep03)` |
| Ordine fisso pulsanti binari | **SUPERATO** | `Classificazione rapida`: `Pari` fisso a sinistra (`x=316`) e `Dispari` fisso a destra (`x=645`) su prove consecutive |
| Coerenza `Panoramica` vs `Progressi` | **SUPERATO** | `Funzioni esecutive`: `4 prove / 100%` su entrambe le viste; `Velocità`: `4 prove / 75%` su entrambe le viste |
| Esportazione JSON v3 | **SUPERATO** | `#jsonOut` visibile (7.373 char), JSON valido con `schemaVersion: 3` e `data.v === 3` (`8` trial, `2` sessioni) |
| Viewport Android (`390×844`) | **SUPERATO** | Nessun overflow orizzontale su `Panoramica` e `Progressi`; tutti i pulsanti visibili `height: 48px` |

## 3. Non verificato nel browser automatico

- Scenario interattivo `plan` (non estratto casualmente durante il run browser automatico; coperto dai test Node.js).
- File picker nativo OS per importazione JSON (coperto da `ExportManager.parseImport` in Node.js).
- Dispositivo fisico Android reale (touch latency hardware, tastiere virtuali, TalkBack).
