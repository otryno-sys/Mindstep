# MINDSTEP 0.2.0 — Rapporto di test

Data verifica: 27/12/2026  
Branch: `feature/mindstep-0.2-methodology`  
Base di riferimento: `main` (`6e24ee6777483a66581a76f6e85323a72927d87c`, MINDSTEP 0.1.0)

> Nota: la generazione massiva verifica la **correttezza tecnica e algoritmica** dei generatori, non costituisce una validazione psicometrica o clinica.

## 1. Test automatici Node.js (`node tests/run_tests.mjs`)

| Test | Esito | Dettaglio |
|---|---|---|
| Copertura domini (≥3 tipologie distinte per dominio + ≥4 trasferimento) | **SUPERATO** | 5 domini coperti, 22 esercizi totali |
| Generazione `1.000` istanze × `22` esercizi × `5` livelli | **SUPERATO** | **110.000** istanze valide, nessuna opzione duplicata, nessun tipo errato (`q`/`a` stringhe), `find` sempre `>= 1`, `limit` ottimo unico `<= budget` (`+ 4` ratio: `0.0%`), `self-score === 1` |
| `words`: intrusioni, ordine relativo, riconoscimento e separazione compito secondario | **SUPERATO** | Verificati `free` e `rec` |
| Statistiche di base: `mean`, `median` (pari e dispari), `iqr` | **SUPERATO** | Mediana pari corretta |
| `StatisticsEngine`: indipendenza dell'indice sperimentale dal livello | **SUPERATO** | `75%` a Lv 1 e Lv 5 restituiscono identico indice sperimentale |
| `AdaptiveDifficultyEngine`: stabilità `n < 4`, tutela lentezza accurata, freno fretta/errori | **SUPERATO** | 2 blocchi lenti accurati promuovono; blocco veloce con errori riduce |
| `StorageManager`: validazione `run`/`trials`, blocco malformati, migrazione `v1 → v2` | **SUPERATO** | Campi extra `avviso`/`prove` rimossi nella migrazione |
| `ExportManager`: round-trip JSON v2 e rifiuto JSON corrotto | **SUPERATO** | Dati non corrotti su importazione invalida |
| `AssessmentEngine` e `ProgressTracker`: 5 domini, stato riprendibile, esposizioni | **SUPERATO** | 10 esercizi su 5 domini |

**Totale Node.js:** `9 / 9` superati, `0` falliti.

## 2. Verifica dal vivo nel browser (`http://127.0.0.1:8766/index.html`)

| Verifica | Esito | Dettaglio |
|---|---|---|
| Caricamento pagina e console | **SUPERATO** | HTTP 200, titolo `"MINDSTEP 0.2.0"`, favicon SVG inline presente, **0 errori console** (eliminato il 404 `/favicon.ico` della 0.1.0) |
| Navigazione tra sezioni | **SUPERATO** | Panoramica, Progressi, Metodo (classificazione A/B/C e tabella 22 esercizi), Dati (schema v2) |
| Flusso valutazione iniziale e pausa/ripresa | **SUPERATO** | Check-in soggettivo (4/2/4), `"Preparati"` → `"Via"`, 2 prove `Cifre in sequenza` (`Corretto` + `Continua`), pausa su `Parole con interferenza` e comparsa di `"Riprendi sessione"` / `"Riprendi valutazione"` |
| Visualizzazione Progressi | **SUPERATO** | 2 grafici SVG dominio (`Accuratezza %`, `Tempo mediano s`) + tabella metriche separate (IQR, affidabilità `insufficiente`) + 3 grafici SVG contesto soggettivo |
| Esportazione JSON v2 | **SUPERATO** | Download `mindstep-0.2-backup.json` e textarea `#jsonOut` visibile con envelope valido (`app`, `schemaVersion: 2`, `exportedAt`, `notice`, `exercises`, `data`) |
| Viewport Android (`390×844`) | **SUPERATO** | Panoramica e Progressi senza overflow orizzontale (`scroll delta = 0`), tutti i pulsanti visibili `>= 48px` di altezza, grafici SVG e tabella contenuti in 343 px utili |

## 3. Test non eseguibili in questo ambiente

- Test interattivo del **file picker nativo OS** per importazione JSON (coperto comunque in Node.js tramite `ExportManager.parseImport`).
- Verifica con dispositivo fisico Android reale (latenza touch hardware, tastiera virtuale `inputmode="numeric"` e screen reader TalkBack).
- Cattura completa del pannello di rete XHR (`page.networkRequests()` non disponibile nel browser sandboxed).
