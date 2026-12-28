# MINDSTEP 0.4.5 — Metodologia, integrità statistica e profilo cognitivo iniziale

## 1. Classificazione A / B / C

- **A — Misura validata:** nessuna prodotta dagli esercizi MINDSTEP. Eventuali valutazioni cliniche esterne (es. WAIS-IV) inserite dall'utente appartengono esclusivamente allo strumento originale e non vengono mai convertite in punteggi MINDSTEP.
- **B — Principio derivato dalla letteratura:** paradigmi semplificati (span seriale, riordino, richiamo libero con normalizzazione italiana, riconoscimento bilanciato 50/50, ricerca visiva, vigilanza e Go/No-Go su sensibilità/specificità, task switching bilanciato con switch cost su sole risposte corrette, digit-symbol costante).
- **C — Misura sperimentale proprietaria:** soglie adattive, pianificazione procedurale, ottimizzazione con vincoli e prove pratiche.

## 2. Regole di normalizzazione linguistica italiana (`words_free`)

1. Normalizzazione Unicode `NFC` → minuscolo → rimozione spazi ai margini → unificazione apostrofi tipografici (`’`, `‘`, `ʼ`, `` ` ``, `´` → `'`).
2. Tokenizzazione su spazi e punteggiatura (`/[\s,;:.!?/\\|()[\]{}"«»–—-]+/u`) **preservando gli apostrofi interni ai token** (es. `"l'albero"` e `"l’albero"` producono entrambi il token `"l'albero"`).
3. Gli accenti lessicalmente distintivi dell'italiano sono preservati per evitare il collasso di coppie minime (`papa ≠ papà`, `pero ≠ però`, `e ≠ è`, `da ≠ dà`, `si ≠ sì`, `ne ≠ né`).
4. **Tabella alias senza accento (`ITALIAN_UNACCENTED_ALIASES`, 0.4.3):** mappa esclusivamente `caffe → caffè`, l'unica voce accentata presente nel vocabolario di 120 sostantivi (`WORDS`). Altre parole (es. `perche`, `lunedi`) non vengono alterate automaticamente.
5. **Elisioni italiane (0.4.2 / 0.4.3):** nella fase di confronto lessicale e tracciamento dei duplicati di `scoreWordsFree()`, un token che inizia con un articolo/preposizione/dimostrativo eliso riconosciuto (`l'`, `un'`, `d'`, `dell'`, `all'`, `dall'`, `nell'`, `sull'`, `quest'`, `quell'`) viene risolto sul lessema successivo (`"l'albero"` → `"albero"`, `"l'amico"` / `"un'amico"` → `"amico"`). In questo modo:
   - le elisioni dei target vengono riconosciute senza generare false intrusioni `"l"`;
   - due intrusioni non-target con elisioni diverse dello stesso lessema (es. `"l'amico un'amico"`) sono conteggiate come **1 intrusione + 1 duplicato di intrusione**;
   - le parole valide di una sola lettera (`e`, `è`, `a`, `o`) e le forme non appartenenti all'elenco dei prefissi elisi (es. `c'è`) restano integre;
   - il testo grezzo dell'utente in `tr.resp` non viene mai modificato.
6. Il vocabolario di 120 sostantivi (`WORDS`, incluso `"caffè"`) è verificato automaticamente privo di collisioni dopo normalizzazione.
7. Duplicati target e duplicati intrusione sono conteggiati separatamente senza attribuire punti multipli.

## 3. Metriche Go/No-Go e Vigilanza (`watch`, `stop`), classificazione e domini eterogenei

- Registrazione esplicita di `Hit`, `Miss`, `False Alarm`, `Correct Rejection`.
- Calcolo separato di:
  - Sensibilità (`hitRate = Hit / (Hit + Miss)`)
  - Specificità (`crRate = CR / (CR + FA)`)
  - `missRate`, `faRate`
  - Accuratezza bilanciata (`0,5 × (hitRate + crRate)`)
  - Discriminazione (`hitRate − faRate`)
- Strategie sistematicamente passive (`hitRate < 0,50`) o impulsive (`crRate < 0,50`) producono riduzione di livello in `AdaptiveDifficultyEngine` e non possono mai ottenere esito positivo.
- **Unica fonte di verità e validazione simmetrica degli outcome (0.4.3 / 0.4.4 / 0.4.5):** `StatisticsEngine.classifyTrial()` classifica ogni prova tramite i metadati `EX[t.ex]` (`legacy`, `sec_omitted`, `invalid_acc`, `unclassifiable`, `stream`, `non_stream`) validando gli outcome in modo simmetrico per categoria: **stream** (`EX[t.ex].isStream === true`) accetta esclusivamente `hit | miss | fa | cr`; **non-stream** accetta esclusivamente `ok | err | om`. Qualsiasi prova con esercizio sconosciuto, metadati mancanti, `outcome` mancante, sconosciuto o appartenente alla categoria opposta (es. `find` con `hit` oppure `watch` con `ok`) viene classificata come `unclassifiable`, esclusa da statistiche, baseline e `AdaptiveDifficultyEngine` (conteggiata in `unclassifiableCount` senza mai sovrapporsi a `legacyCount` né alterare il dato grezzo). `AdaptiveDifficultyEngine.update()` valida ogni trial esclusivamente tramite `StatisticsEngine.classifyTrial(t)`, senza alcun percorso alternativo permissivo per trial privi di `ex`. `StatisticsEngine.streamMetrics()` filtra sempre tramite `classifyTrial(t) === 'stream'`, e `ProgressTracker.domainReport()` riutilizza direttamente `summary.stream` per `extraStream`.
- **Domini eterogenei (0.4.2):** quando un dominio contiene contemporaneamente prove *stream* (valutate con *balanced accuracy* su classi asimmetriche 30%/70%) e prove *non-stream* (valutate con *accuracy* ordinaria), `StatisticsEngine.summarize()` **non inventa una media ponderata unica**: imposta `acc = null`, `accuracyPct = null`, `heterogeneous = true` con spiegazione esplicita (`aggregationNote`), esponendo `metricsByType` e il `byExercise` completo.
- **Validazione al confine dell'API (0.4.2):** `StatisticsEngine.isValidAcc()` accetta esclusivamente valori `typeof === 'number' && Number.isFinite(v) && v >= 0 && v <= 1`. Nessun clamp silenzioso: i valori anomali (`NaN`, `Infinity`, `< 0`, `> 1`, stringhe, `null`/`undefined`) vengono esclusi dalle statistiche operative e conteggiati in `invalidAccCount` senza cancellare i dati grezzi.

## 4. Separazione velocità / accuratezza, `switchCost` e validazione `secMs`

- `correctActiveTimes()` include esclusivamente risposte corrette attive (`outcome === 'hit' || outcome === 'ok'`).
- `errorActiveTimes()` conserva separatamente i tempi degli errori (`fa`, `err`) a scopo diagnostico (`errorMedianMs`), senza contaminare `medianMs`, `iqrMs` né `switchCostMs`.
- `buildSwitchSchedule(16)` garantisce 1 warm-up + 15 prove bilanciate (`7–8` switch / `7–8` repeat, max 3 consecutive, regole bilanciate).
- `switchCostMs` è dichiarato non disponibile se i campioni corretti sono `< 4` per condizione.
- **Compito secondario (`wordsMetrics`, 0.4.2):** le prove con interferenza omessa (`secOm === true`) sono escluse dalle metriche operative e dalla baseline; i tempi `secMs` negativi, non numerici o non finiti sono esclusi da `secMedianMs` e conteggiati in `secTimeExcluded` preservando il dato grezzo nello storico.

## 5. Contesto soggettivo, importazione atomica, accessibilità e profilo cognitivo iniziale

- **Contesto soggettivo (`showProgress`, 0.4.2):** le sessioni sono ordinate cronologicamente per timestamp effettivo `s.s`; i grafici SVG di sonno (`q`), stanchezza (`f`) e concentrazione (`c`) condividono la stessa sequenza temporale e rappresentano i valori mancanti (`null`) come interruzioni/assenze senza mai sostituirli con `0` o spostare i punti sull'asse X. La confusione mentale (`n`) è riassunta e riportata in tabella come osservazione personale, mai come misura clinica.
- **Importazione valutazioni esterne (0.4.2):** `ExternalAssessmentManager.importEntries()` verifica preventivamente eventuali ID duplicati interni al batch JSON e blocca atomicamente l'intera importazione elencando gli ID duplicati, senza mai applicare sovrascritture silenziose (*last-write-wins*). I conflitti con ID già presenti nel database mantengono la conferma esplicita dell'utente.
- **Accessibilità Tabella B (0.4.3):** `.tablebox` visualizza un'indicazione visiva discreta di scorrimento orizzontale (sfumatura sul bordo destro + testo suggerimento) **esclusivamente** quando esiste overflow orizzontale reale (`scrollWidth > clientWidth + scrollLeft + 1`), scomparendo automaticamente al termine dello scorrimento o sui viewport dove tutte le colonne sono già visibili, preservando `tabindex="0"`, `role="region"` e navigazione da tastiera.
- **A. Profilo storico esterno:** conserva dati originali (strumento, versione, data, età, fonte, punteggio, scala, percentile, IC, note, non disponibile) e segnala eventuali incongruenze per verifica manuale **senza mai modificarle**.
- **B. Profilo operativo MINDSTEP:** baseline progressiva costruita dagli esercizi (`non_misurato` → `in_costruzione` → `preliminare` → `operativa`).
- **Mappatura descrittiva WAIS-IV (`AssessmentMapping`):** chiarisce pertinenza e limiti (es. Attenzione non è un singolo indice WAIS-IV; Funzioni esecutive non derivano dal QIT; nessuna conversione numerica; nessun nuovo QI).
