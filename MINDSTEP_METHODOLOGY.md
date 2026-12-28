# MINDSTEP 0.4.2 — Metodologia, integrità statistica e profilo cognitivo iniziale

## 1. Classificazione A / B / C

- **A — Misura validata:** nessuna prodotta dagli esercizi MINDSTEP. Eventuali valutazioni cliniche esterne (es. WAIS-IV) inserite dall'utente appartengono esclusivamente allo strumento originale e non vengono mai convertite in punteggi MINDSTEP.
- **B — Principio derivato dalla letteratura:** paradigmi semplificati (span seriale, riordino, richiamo libero con normalizzazione italiana, riconoscimento bilanciato 50/50, ricerca visiva, vigilanza e Go/No-Go su sensibilità/specificità, task switching bilanciato con switch cost su sole risposte corrette, digit-symbol costante).
- **C — Misura sperimentale proprietaria:** soglie adattive, pianificazione procedurale, ottimizzazione con vincoli e prove pratiche.

## 2. Regole di normalizzazione linguistica italiana (`words_free`)

1. Normalizzazione Unicode `NFC` → minuscolo → rimozione spazi ai margini → unificazione apostrofi tipografici (`’`, `‘`, `ʼ`, `` ` ``, `´` → `'`).
2. Tokenizzazione su spazi e punteggiatura (`/[\s,;:.!?/\\|()[\]{}"«»–—-]+/u`) **preservando gli apostrofi interni ai token** (es. `"l'albero"` e `"l’albero"` producono entrambi il token `"l'albero"`).
3. Gli accenti lessicalmente distintivi dell'italiano sono preservati per evitare il collasso di coppie minime (`papa ≠ papà`, `pero ≠ però`, `e ≠ è`, `da ≠ dà`, `si ≠ sì`, `ne ≠ né`).
4. È prevista una tabella esplicita di varianti ortografiche non ambigue senza accento solo per forme prive di omonimo comune (es. `caffe → caffè`, `perche → perché`, `lunedi → lunedì`, ecc.).
5. **Elisioni italiane (0.4.2):** esclusivamente nella fase di confronto lessicale di `scoreWordsFree()`, un token che non corrisponde direttamente a un target ma inizia con un articolo/preposizione/dimostrativo eliso riconosciuto (`l'`, `un'`, `d'`, `dell'`, `all'`, `dall'`, `nell'`, `sull'`, `quest'`, `quell'`) viene risolto sul lessema successivo (`"l'albero"` → `"albero"`), senza mai alterare il testo grezzo salvato in `tr.resp` e senza eliminare le parole valide di una sola lettera (`e`, `è`, `a`, `o`).
6. Il vocabolario di 120 sostantivi (`WORDS`, incluso `"caffè"`) è verificato automaticamente privo di collisioni dopo normalizzazione.
7. Duplicati target e duplicati intrusione sono conteggiati separatamente senza attribuire punti multipli.

## 3. Metriche Go/No-Go e Vigilanza (`watch`, `stop`) e domini eterogenei (0.4.2)

- Registrazione esplicita di `Hit`, `Miss`, `False Alarm`, `Correct Rejection`.
- Calcolo separato di:
  - Sensibilità (`hitRate = Hit / (Hit + Miss)`)
  - Specificità (`crRate = CR / (CR + FA)`)
  - `missRate`, `faRate`
  - Accuratezza bilanciata (`0,5 × (hitRate + crRate)`)
  - Discriminazione (`hitRate − faRate`)
- Strategie sistematicamente passive (`hitRate < 0,50`) o impulsive (`crRate < 0,50`) producono riduzione di livello in `AdaptiveDifficultyEngine` e non possono mai ottenere esito positivo.
- **Domini eterogenei (0.4.2):** quando un dominio contiene contemporaneamente prove *stream* (valutate con *balanced accuracy* su classi asimmetriche 30%/70%) e prove *non-stream* (valutate con *accuracy* ordinaria), `StatisticsEngine.summarize()` **non inventa una media ponderata unica**: imposta `acc = null`, `accuracyPct = null`, `heterogeneous = true` con spiegazione esplicita (`aggregationNote`), esponendo `metricsByType` e il `byExercise` completo.
- **Validazione al confine dell'API (0.4.2):** `StatisticsEngine.isValidAcc()` accetta esclusivamente valori `typeof === 'number' && Number.isFinite(v) && v >= 0 && v <= 1`. Nessun clamp silenzioso: i valori anomali (`NaN`, `Infinity`, `< 0`, `> 1`, stringhe, `null`/`undefined`) vengono esclusi dalle statistiche operative e conteggiati in `invalidAccCount` senza cancellare i dati grezzi.

## 4. Separazione velocità / accuratezza, `switchCost` e validazione `secMs`

- `correctActiveTimes()` include esclusivamente risposte corrette attive (`outcome === 'hit' || outcome === 'ok'`).
- `errorActiveTimes()` conserva separatamente i tempi degli errori (`fa`, `err`) a scopo diagnostico (`errorMedianMs`), senza contaminare `medianMs`, `iqrMs` né `switchCostMs`.
- `buildSwitchSchedule(16)` garantisce 1 warm-up + 15 prove bilanciate (`7–8` switch / `7–8` repeat, max 3 consecutive, regole bilanciate).
- `switchCostMs` è dichiarato non disponibile se i campioni corretti sono `< 4` per condizione.
- **Compito secondario (`wordsMetrics`, 0.4.2):** le prove con interferenza omessa (`secOm === true`) sono escluse dalle metriche operative e dalla baseline; i tempi `secMs` negativi, non numerici o non finiti sono esclusi da `secMedianMs` e conteggiati in `secTimeExcluded` preservando il dato grezzo nello storico.

## 5. Contesto soggettivo, importazione atomica e profilo cognitivo iniziale

- **Contesto soggettivo (`showProgress`, 0.4.2):** le sessioni sono ordinate cronologicamente per timestamp effettivo `s.s`; i grafici SVG di sonno (`q`), stanchezza (`f`) e concentrazione (`c`) condividono la stessa sequenza temporale e rappresentano i valori mancanti (`null`) come interruzioni/assenze senza mai sostituirli con `0` o spostare i punti sull'asse X. La confusione mentale (`n`) è riassunta e riportata in tabella come osservazione personale, mai come misura clinica.
- **Importazione valutazioni esterne (0.4.2):** `ExternalAssessmentManager.importEntries()` verifica preventivamente eventuali ID duplicati interni al batch JSON e blocca atomicamente l'intera importazione elencando gli ID duplicati, senza mai applicare sovrascritture silenziose (*last-write-wins*). I conflitti con ID già presenti nel database mantengono la conferma esplicita dell'utente.
- **A. Profilo storico esterno:** conserva dati originali (strumento, versione, data, età, fonte, punteggio, scala, percentile, IC, note, non disponibile) e segnala eventuali incongruenze per verifica manuale **senza mai modificarle**.
- **B. Profilo operativo MINDSTEP:** baseline progressiva costruita dagli esercizi (`non_misurato` → `in_costruzione` → `preliminare` → `operativa`).
- **Mappatura descrittiva WAIS-IV (`AssessmentMapping`):** chiarisce pertinenza e limiti (es. Attenzione non è un singolo indice WAIS-IV; Funzioni esecutive non derivano dal QIT; nessuna conversione numerica; nessun nuovo QI).
