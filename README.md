# MINDSTEP 0.3.0

Applicazione personale offline-first per conoscere, allenare e monitorare le proprie prestazioni cognitive su desktop e smartphone Android.

> **Avviso scientifico:** MINDSTEP produce esclusivamente **indicatori sperimentali interni**. Non misura il QI, non fornisce percentili normativi o diagnosi cliniche e non sostituisce una valutazione neuropsicologica professionale né la riabilitazione clinica.

## Stato delle versioni

- **Branch `main`:** prototipo originale **MINDSTEP 0.1.0** (`6e24ee6777483a66581a76f6e85323a72927d87c`), inalterato.
- **Branch `feature/mindstep-0.2-methodology`:** **MINDSTEP 0.2.0** (`8c8583e495059955768e399246e282cb81b78ade`), inalterato.
- **Branch `feature/mindstep-0.3-functional-corrections`:** **MINDSTEP 0.3.0** — correzione completa dei difetti P0/P1 individuati nell'audit 0.2.0.
- **Backup verificabili:** `backups/index-0.1.0.html` e `backups/index-0.2.0.html`.

## Struttura

- `index.html` — Applicazione autonoma a file singolo (HTML + CSS + JS inline, zero dipendenze esterne, schema dati `v3`).
- `tests/run_tests.mjs` — Suite automatica Node.js (115.000 istanze generate + test specifici P0/P1).
- `MINDSTEP_METHODOLOGY.md` — Classificazione A/B/C, formule e limiti metodologici 0.3.0.
- `MINDSTEP_0.3_CHANGELOG.md` — Tutte le correzioni rispetto a 0.2.0.
- `MINDSTEP_TEST_REPORT.md` — Risultati dei test automatici e browser.
- `MINDSTEP_KNOWN_LIMITATIONS.md` — Limiti residui e aspetti ancora aperti.

## Avvio e test

### Avvio locale
```bash
python3 -m http.server 8000
```
Poi aprire `http://localhost:8000/index.html` (desktop o Android sulla stessa rete Wi-Fi).

### Test automatici (Node.js 18+)
```bash
node tests/run_tests.mjs
```

## Dati e migrazione

I dati restano esclusivamente sul dispositivo in `localStorage` (chiave `mindstep03`). All'avvio, se `mindstep03` è assente, MINDSTEP migra in modo **non distruttivo** da `mindstep02` o `mindstep01` senza cancellare le chiavi precedenti.
