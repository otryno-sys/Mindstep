# MINDSTEP 0.3.0 — Metodologia e trasparenza scientifica

## 1. Classificazione A / B / C

- **A — Misura realmente validata:** **nessuna** in MINDSTEP 0.3.0.
- **B — Principio derivato dalla letteratura cognitiva:** paradigmi semplificati (span seriale, riordino numerico, richiamo libero con penalità intrusioni, riconoscimento 50/50 con sensibilità/specificità, ricerca visiva, vigilanza bilanciata con ISI neutra, Go/No-Go, task switching con switch cost, digit-symbol con legenda costante).
- **C — Misura sperimentale proprietaria:** soglie adattive, pianificazione procedurale, ottimizzazione con vincoli e prove pratiche (`T`) senza validazione indipendente.

Non vengono citati riferimenti bibliografici, coefficienti di validità o soglie cliniche non verificati. MINDSTEP non misura il QI, non formula diagnosi e non sostituisce una valutazione neuropsicologica.

## 2. Principali formule e criteri di valutazione (v0.3)

### `words_free` (richiamo libero con interferenza)
- Vocabolario: 120 sostantivi comuni italiani.
- Compito intermedio: calcolo aritmetico interattivo registrato separatamente (`secAcc`, `secMs`, `secOm`).
- Punteggio: `acc = hits / max(targetCount, hits + intrusions)`.
  - Richiamo esatto (0 intrusioni): `100%`.
  - Aggiunta di parole casuali / dump lessicale: penalizzata proporzionalmente.
  - Risposta vuota: registrata come omissione (`outcome: 'om'`).
  - Ripetizioni (`duplicates`) e ordine relativo (`orderAcc`) salvati separatamente.

### `words_rec` (riconoscimento bilanciato 50/50)
- Esattamente `N` parole target e `N` distrattori nuovi.
- `sensibilità = TP / (TP + FN)`
- `specificità = TN / (TN + FP)`
- `accuratezza bilanciata = 0,5 × (sensibilità + specificità)` (nessuna selezione = `50%`, tutte = `50%`).

### `watch` e `stop` (Go/No-Go e vigilanza)
- Sequenza pianificata `buildStreamSchedule(20, 6)`: 6 bersagli (30%) garantiti, max 2 consecutivi.
- Pausa neutra (fissazione `+`) reale di `380 ms` tra gli stimoli.
- Esiti distinti: `hit`, `miss` (omissione), `fa` (falso allarme / commissione), `cr` (corretta astensione).
- `medianMs` e `iqrMs` calcolati **solo** sulle risposte attive (`hit`/`fa` o prove non-stream non omesse); i timeout `cr` hanno `ms = null`.

### `switch` (task switching)
- Pulsanti fissi `Sinistra` / `Destra` senza shuffle.
- Tracciamento `isSwitch` (`true` cambio regola, `false` mantenimento).
- `switchCostMs = median RT (switch) − median RT (repeat)` calcolato solo su risposte attive.

### Statistiche e affidabilità
- Finestra unica condivisa tra **Panoramica** e **Progressi** (`StatisticsEngine.domainTrials()`).
- Nessun indice composito sintetico con pesi arbitrari.
- Soglie di affidabilità (Cat. C, sperimentali):
  - `insufficiente`: `n < 8`
  - `preliminare`: `8 ≤ n < 20` (o sessioni/esercizi insufficienti)
  - `bassa`: `n ≥ 20`, ≥2 esercizi, ≥2 sessioni
  - `moderata`: `n ≥ 40`, ≥2 esercizi, ≥3 sessioni

### Difficoltà adattiva
- Tutti gli esercizi di allenamento hanno `size >= MIN_BLOCK (4)`.
- Nessun avanzamento su blocchi incompleti; risposte lente ma accurate non vengono penalizzate.

## 3. Conclusioni legittime e non legittime

- **Legittime:** andamento interno della prestazione su un esercizio specifico, a parità di livello e su stesso dispositivo; confronto tra prima sessione, nuove varianti e ripetizioni.
- **Non legittime:** inferire QI, capacità cognitive globali, miglioramento quotidiano automatico o diagnosi cliniche.
