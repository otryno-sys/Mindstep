# MINDSTEP 0.4.5

Applicazione personale offline-first per conoscere, allenare e monitorare le proprie prestazioni cognitive su desktop e smartphone Android.

> **Avviso scientifico:** MINDSTEP produce esclusivamente **indicatori sperimentali interni**. Non misura il QI, non fornisce percentili normativi o diagnosi cliniche e non sostituisce una valutazione neuropsicologica professionale. Eventuali valutazioni esterne inserite nel **Profilo cognitivo iniziale** (es. WAIS-IV) restano strettamente separate e non vengono convertite in punteggi o livelli MINDSTEP.

## Stato delle versioni

- **Branch `main`:** prototipo originale **MINDSTEP 0.1.0** (`6e24ee6777483a66581a76f6e85323a72927d87c`), inalterato.
- **Branch `feature/mindstep-0.2-methodology`:** **MINDSTEP 0.2.0** (`8c8583e495059955768e399246e282cb81b78ade`), inalterato.
- **Branch `feature/mindstep-0.3-functional-corrections`:** **MINDSTEP 0.3.0** (`5ec5576a6f4addde1f4c55d198c64df5a9f62287`), inalterato.
- **Branch `feature/mindstep-0.4-cognitive-profile`:** **MINDSTEP 0.4.0** (`c56a3ae39bae5b643a3cbf4666adf26e0e9cc958`), inalterato.
- **Branch `feature/mindstep-0.4.1-functional-corrections`:** **MINDSTEP 0.4.1** (`f0dbf46e53a8690ccccbb1d3eb544c6966ec85d1`), inalterato.
- **Branch `feature/mindstep-0.4.2-methodological-integrity`:** **MINDSTEP 0.4.2** (`9f3027b57d7d24b77c6e22a50c3985cb52354602`), inalterato.
- **Branch `feature/mindstep-0.4.3-consistency-reliability`:** **MINDSTEP 0.4.3** (`14375c03bc4a851502c1df66b9b07a1e7f912595`), inalterato.
- **Branch `feature/mindstep-0.4.4-outcome-validation`:** **MINDSTEP 0.4.4** (`5b02d99cda4a45491460b6e76f9d063c88857494`), inalterato.
- **Branch `feature/mindstep-0.4.5-adaptive-validation`:** **MINDSTEP 0.4.5** — validazione rigorosa tramite `StatisticsEngine.classifyTrial(t)` senza fallback permissivi in `AdaptiveDifficultyEngine.update()` (`AUD-044-01`) e messaggio neutro del banner `unclassifiableCount` in `showProgress()` (`AUD-044-02`).
- **Backup verificabili:** `backups/index-0.1.0.html`, `backups/index-0.2.0.html`, `backups/index-0.3.0.html`, `backups/index-0.4.1.html`, `backups/index-0.4.2.html`, `backups/index-0.4.3.html`, `backups/index-0.4.4.html`.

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

## Dati, privacy e migrazione

- Tutti i dati restano esclusivamente sul dispositivo (`localStorage`, chiave `mindstep04`), senza invio a server né telemetria.
- All'avvio, MINDSTEP esegue un backup preventivo automatico (`mindstep_pre_v4_backup_*`) e migra in modo non distruttivo da `mindstep03`, `mindstep02` o `mindstep01`, conservando i dati storici e segnalando quelli non equivalenti metodologicamente.
