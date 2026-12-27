# MINDSTEP 0.4.0 — Metodologia, normalizzazione e profilo cognitivo iniziale

## 1. Classificazione A / B / C

- **A — Misura validata:** nessuna prodotta dagli esercizi MINDSTEP. Eventuali valutazioni cliniche esterne (es. WAIS-IV) inserite dall'utente appartengono esclusivamente allo strumento originale e non vengono mai convertite in punteggi MINDSTEP.
- **B — Principio derivato dalla letteratura:** paradigmi semplificati (span seriale, riordino, richiamo libero con normalizzazione italiana, riconoscimento bilanciato 50/50, ricerca visiva, vigilanza e Go/No-Go su sensibilità/specificità, task switching bilanciato con switch cost su sole risposte corrette, digit-symbol costante).
- **C — Misura sperimentale proprietaria:** soglie adattive, pianificazione procedurale, ottimizzazione con vincoli e prove pratiche.

## 2. Regole di normalizzazione linguistica italiana (`words_free`)

1. Normalizzazione Unicode `NFC` → minuscolo → rimozione spazi ai margini.
2. Tokenizzazione su spazi e punteggiatura (`/[\s,;:.!?/\\|()[\]{}"'«»–—-]+/u`).
3. Rimozione caratteri non alfanumerici residui e normalizzazione diacritici italiani (`à→a, è/é→e, ì/í→i, ò/ó→o, ù/ú→u`) via `NFD`.
4. Il vocabolario di 120 sostantivi (`WORDS`, incluso `"caffè"`) è verificato automaticamente privo di collisioni dopo normalizzazione.
5. Duplicati target e duplicati intrusione sono conteggiati separatamente senza attribuire punti multipli.

## 3. Metriche Go/No-Go e Vigilanza (`watch`, `stop`)

- Registrazione esplicita di `Hit`, `Miss`, `False Alarm`, `Correct Rejection`.
- Calcolo separato di:
  - Sensibilità (`hitRate = Hit / (Hit + Miss)`)
  - Specificità (`crRate = CR / (CR + FA)`)
  - `missRate`, `faRate`
  - Accuratezza bilanciata (`0,5 × (hitRate + crRate)`)
  - Discriminazione (`hitRate − faRate`)
- Strategie sistematicamente passive (`hitRate < 0,50`) o impulsive (`crRate < 0,50`) producono riduzione di livello in `AdaptiveDifficultyEngine` e non possono mai ottenere esito positivo.

## 4. Separazione velocità / accuratezza e `switchCost`

- `correctActiveTimes()` include esclusivamente risposte corrette attive (`outcome === 'hit' || outcome === 'ok'`).
- `errorActiveTimes()` conserva separatamente i tempi degli errori (`fa`, `err`) a scopo diagnostico (`errorMedianMs`), senza contaminare `medianMs`, `iqrMs` né `switchCostMs`.
- `buildSwitchSchedule(16)` garantisce 1 warm-up + 15 prove bilanciate (`7–8` switch / `7–8` repeat, max 3 consecutive, regole bilanciate).
- `switchCostMs` è dichiarato non disponibile se i campioni corretti sono `< 4` per condizione.

## 5. Profilo cognitivo iniziale e mappatura descrittiva

- **A. Profilo storico esterno:** conserva dati originali (strumento, versione, data, età, fonte, punteggio, scala, percentile, IC, note, non disponibile) e segnala eventuali incongruenze per verifica manuale **senza mai modificarle**.
- **B. Profilo operativo MINDSTEP:** baseline progressiva costruita dagli esercizi (`non_misurato` → `in_costruzione` → `preliminare` → `operativa`).
- **Mappatura descrittiva WAIS-IV (`AssessmentMapping`):** chiarisce pertinenza e limiti (es. Attenzione non è un singolo indice WAIS-IV; Funzioni esecutive non derivano dal QIT; nessuna conversione numerica; nessun nuovo QI).
