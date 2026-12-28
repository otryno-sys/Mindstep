# MINDSTEP 0.5.0

Applicazione personale offline-first per conoscere, allenare e monitorare le proprie prestazioni cognitive su desktop e smartphone Android.

> **Avviso scientifico:** MINDSTEP produce esclusivamente **indicatori sperimentali interni**. Non è uno strumento clinico o diagnostico, non misura il QI, non fornisce percentili normativi e non dimostra automaticamente il trasferimento delle capacità alla vita quotidiana. Eventuali valutazioni esterne inserite nel **Profilo cognitivo iniziale** (es. WAIS-IV) restano strettamente separate e non vengono convertite in punteggi o livelli MINDSTEP.

## Funzionalità principali (0.5.0)

- **23 esercizi in 5 domini + prove pratiche** (`Memoria`, `Attenzione e concentrazione`, `Ragionamento logico e astratto`, `Velocità di elaborazione`, `Funzioni esecutive`, `Prove pratiche`), interamente offline in un unico file [index.html](index.html) HTML/CSS/JS vanilla.
- **4 dimensioni analitiche separate (schema v4 invariato, zero punteggi compositi):**
  1. **Andamento longitudinale per esercizio e livello** (finestre disgiunte iniziale/recente, soglia minima `4` sessioni comparabili, finestre indipendenti per accuratezza e velocità).
  2. **Stabilità temporale** (mediana, IQR pooled, rapporto `IQR / mediana` non arrotondato con gestione di mediana nulla, e IQR mediano intra-sessione; soglia `4` tempi corretti attivi).
  3. **Familiarità** (`first`, `new_variant`, `repeat` per esercizio e livello con matrice di confusione completa per `watch`/`stop`; soglia `4` prove per categoria).
  4. **Qualità dell'osservazione** (cause primarie esclusive di esclusione tramite `StatisticsEngine.classifyTrial()`, conteggio sessioni, livelli, anomalie e copertura del check-in soggettivo).
- **Onboarding breve ed esperienza smartphone:** pannelli espandibili `<details>` in `Progressi`, accessibilità da tastiera, indicazione visiva condizionale di scroll orizzontale sui viewport compatti (`320px+`).
- **Protezione dati locale:** archiviazione esclusiva in `localStorage` (`mindstep04`), esportazione JSON completa, validazione rigorosa in importazione, migrazioni non distruttive `v1/v2/v3 → v4` e backup preventivo locale (`mindstep_pre_import_backup_*`) prima del ripristino.

## Stato delle versioni

- **Branch `main`:** MINDSTEP **0.5.0** (integrazione verificata di `feature/mindstep-0.5.0-complete-implementation`).
- **Branch storici inalterati:** `0.2.0` (`8c8583e`), `0.3.0` (`5ec5576`), `0.4.0` (`c56a3ae`), `0.4.1` (`f0dbf46`), `0.4.2` (`9f3027b`), `0.4.3` (`14375c0`), `0.4.4` (`5b02d99`), `0.4.5` (`9d3cfc5`).
- **Backup verificabili (`backups/`):** `index-0.1.0.html` (prototipo originale), `index-0.2.0.html`, `index-0.3.0.html`, `index-0.4.1.html`, `index-0.4.2.html`, `index-0.4.3.html`, `index-0.4.4.html`, `index-0.4.5.html`.

## Installazione, avvio e test

### Avvio locale (desktop o smartphone sulla stessa rete Wi-Fi)
```bash
git clone https://github.com/otryno-sys/Mindstep.git
cd Mindstep
python3 -m http.server 8000
```
Poi aprire `http://localhost:8000/index.html` nel browser (oppure aprire direttamente il file `index.html`).

### Test automatici (Node.js 18+)
```bash
node tests/run_tests.mjs
```
(Suite attuale: **24/24 test**, incluse 115.000 istanze generate, 10.000 blocchi `watch`/`stop`, 10.000 blocchi `switch`, migrazioni v1/v2/v3 → v4, privacy statica e regressioni `0.4.5 → 0.5.0`.)

## Dati e privacy

- Tutti i dati restano esclusivamente sul dispositivo (`localStorage`, chiave `mindstep04`).
- Nessuna dipendenza esterna, nessun server, nessun cloud, nessuna telemetria.
- Per trasferire o conservare una copia dei dati usare **Dati → Esporta JSON completo**.
