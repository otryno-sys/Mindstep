# MINDSTEP 0.2.0

Applicazione personale offline-first per conoscere, allenare e monitorare le proprie prestazioni cognitive su desktop e smartphone Android.

> **Avviso scientifico:** MINDSTEP produce esclusivamente **indicatori sperimentali interni**. Non misura il QI, non fornisce percentili normativi o diagnosi cliniche e non sostituisce una valutazione neuropsicologica professionale né la riabilitazione clinica.

## Stato delle versioni

- **Branch `main`:** conserva inalterato il prototipo originale **MINDSTEP 0.1.0** (`6e24ee6777483a66581a76f6e85323a72927d87c`).
- **Branch `feature/mindstep-0.2-methodology`:** contiene **MINDSTEP 0.2.0** con revisione tecnica, cognitiva e metodologica completa.
- **Backup originale verificabile:** `backups/index-0.1.0.html` (SHA-256: `92a501a0ae6a3eb2d3cda368eee374adc4329d318018788d831653c8c0ab8086`).

## Struttura del progetto

- `index.html` — Applicazione autonoma offline-first a file singolo (HTML + CSS + JS inline, zero dipendenze esterne).
  Moduli interni esposti su `globalThis.MS`:
  - `StorageManager` (schema v2, validazione rigorosa, migrazione automatica da v1)
  - `ExerciseEngine` (22 esercizi con metadati completi: 5 domini × ≥3 tipologie + 5 prove pratiche di trasferimento)
  - `AssessmentEngine` (valutazione iniziale breve, 10 prove su 5 domini, riprendibile su più sessioni)
  - `AdaptiveDifficultyEngine` (adattamento graduale multi-prova, non penalizza lentezza accurata)
  - `StatisticsEngine` (metriche separate per accuratezza, velocità, variabilità IQR, omissioni, difficoltà)
  - `ProgressTracker` (andamenti separati, prime esposizioni vs già conosciute, contesto soggettivo)
  - `ExportManager` (envelope JSON v2, retrocompatibilità v1, revoca URL Blob, protezione dati correnti)
- `tests/run_tests.mjs` — Suite automatica Node.js (110.000 istanze generate + test unitari di tutti i moduli).
- `MINDSTEP_METHODOLOGY.md` — Classificazione A/B/C, formule, soglie e limiti metodologici.
- `MINDSTEP_0.2_CHANGELOG.md` — Elenco dettagliato delle modifiche rispetto alla 0.1.0.
- `MINDSTEP_TEST_REPORT.md` — Risultati completi dei test automatici e browser.
- `MINDSTEP_KNOWN_LIMITATIONS.md` — Limiti noti e aspetti ancora aperti.

## Avvio

Non è richiesta alcuna build né installazione di librerie.

### Desktop
Apri `index.html` nel browser oppure avvia un server locale:

```bash
python3 -m http.server 8000
```

Poi apri `http://localhost:8000/index.html`.

### Android
1. Copia `index.html` sul telefono e aprilo con Chrome / Firefox, oppure
2. Collegati dallo smartphone al server locale sulla stessa rete Wi-Fi (`http://<IP-PC>:8000/index.html`).
3. Consigliato: usa un server locale HTTP (o `"Aggiungi a schermata Home"`) così `localStorage` resta coerente tra le aperture.

## Test automatici

Richiede solo Node.js 18+:

```bash
node tests/run_tests.mjs
```

## Privacy e dati

Tutti i dati rimangono esclusivamente sul dispositivo in `localStorage` (chiave `mindstep02`, con migrazione non distruttiva da `mindstep01` se presente). Dalla scheda **Dati** è possibile esportare un backup JSON (`mindstep-0.2-backup.json`), importarlo o cancellare tutto.
