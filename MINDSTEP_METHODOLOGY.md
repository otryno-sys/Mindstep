# MINDSTEP 0.5.0 — Metodologia, integrità statistica e profilo cognitivo iniziale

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
- Calcolo separato di sensibilità (`hitRate`), specificità (`crRate`), `missRate`, `faRate`, accuratezza bilanciata (`0,5 × (hitRate + crRate)`) e discriminazione (`hitRate − faRate`).
- Strategie sistematicamente passive (`hitRate < 0,50`) o impulsive (`crRate < 0,50`) producono riduzione di livello in `AdaptiveDifficultyEngine` e non possono mai ottenere esito positivo.
- **Unica fonte di verità e validazione simmetrica degli outcome (0.4.3–0.4.5):** `StatisticsEngine.classifyTrial()` classifica ogni prova tramite i metadati `EX[t.ex]` (`legacy`, `sec_omitted`, `invalid_acc`, `unclassifiable`, `stream`, `non_stream`) validando gli outcome in modo simmetrico: **stream** accetta solo `hit | miss | fa | cr`; **non-stream** accetta solo `ok | err | om`. `AdaptiveDifficultyEngine.update()` e tutte le nuove analisi 0.5.0 filtrano esclusivamente tramite `StatisticsEngine.classifyTrial(t)`, senza fallback permissivi.
- **Domini eterogenei (0.4.2):** quando un dominio contiene contemporaneamente prove *stream* e *non-stream*, `StatisticsEngine.summarize()` non inventa una media ponderata unica (`acc: null`, `accuracyPct: null`, `heterogeneous: true`, `metricsByType` e `byExercise`).
- **Validazione al confine dell'API (0.4.2):** `StatisticsEngine.isValidAcc()` accetta esclusivamente valori numerici finiti in `[0, 1]`, senza clamp silenziosi.

## 4. Motore analitico MINDSTEP 0.5.0 (4 dimensioni separate, schema v4 invariato)

Nessun punteggio composito riunisce le quattro dimensioni seguenti:

1. **Analisi longitudinale (`StatisticsEngine.exerciseLongitudinal`):**
   - Per singolo esercizio e singolo livello `lv ∈ {1..5}` (nessun confronto cross-level).
   - Più blocchi dello stesso `(exId, lv)` nella stessa sessione `t.s` sono consolidati in un unico punto-sessione.
   - **Finestre indipendenti per accuratezza e velocità** (`MIN_LONGITUDINAL_SESSIONS = 4`): una sessione senza tempi corretti attivi può contribuire all'accuratezza ma non alla velocità.
   - Finestre strettamente disgiunte `w = min(3, floor(K / 2))` tra inizio e periodo recente.
   - `focusLevel` selezionato in base a `max(accuracy.comparableSessions, speed.comparableSessions)` (a parità, sessione più recente).
2. **Stabilità temporale (`StatisticsEngine.exerciseStability`):**
   - Solo tempi di risposta **corretti e attivi** (`ok`/`hit`, `!om`, `ms >= 0`, `MIN_STABILITY_SAMPLES = 4`).
   - Disponibilità separata per `median`, `iqr` e `iqrRatio`: se `median === 0`, `median` e `iqr` restano disponibili mentre `iqrRatio` è `null` (`reason: 'zero_median'`).
   - **Rapporto `IQR / mediana` calcolato su valori NON arrotondati.**
   - Distinzione esplicita tra dispersione **pooled** (`scope: 'pooled_level'` o `'pooled_all_levels'`) e variabilità **intra-sessione** (`intraSession.medianIqrMs`, calcolata solo sulle sessioni con `>= 4` tempi corretti nella stessa seduta).
3. **Familiarità con il compito (`StatisticsEngine.exerciseFamiliarity`):**
   - Categorie `first`, `new_variant`, `repeat` per singolo esercizio e livello (`MIN_FAMILIARITY_TRIALS = 4` per categoria).
   - Per gli esercizi *stream* (`watch`, `stop`) espone sempre la matrice completa (`hits`, `misses`, `correctRejections`, `falseAlarms`, `hitRate`, `crRate`, `balancedAcc`) e segnala `incomplete_stream_classes` quando `n >= 4` ma manca una classe.
   - Traccia `missingExposureCount` e `missingVariantCount` senza inventare novità di variante.
   - Il confronto `repeat − new_variant` è calcolato solo se entrambe le categorie sono disponibili con la stessa metrica; **non dimostra trasferimento alla vita quotidiana**.
4. **Qualità dell'osservazione (`StatisticsEngine.observationQuality`):**
   - Causa primaria esclusiva per ogni trial escluso secondo priorità deterministica: `legacy > sec_omitted > unclassifiable > invalid_acc > invalid_level` (senza modificare `classifyTrial()`).
   - Invariante esatto: `totalRawTrials === validTrials + excluded.totalExcluded`.
   - Rileva `duplicateSessionIds`, `orphanSessionTrials`, livelli presenti e copertura del check-in soggettivo (`q, f, c, n`).

## 5. Separazione velocità / accuratezza, `switchCost` e validazione `secMs`

- `correctActiveTimes()` include esclusivamente risposte corrette attive (`hit`, `ok`).
- `errorActiveTimes()` conserva separatamente i tempi degli errori (`fa`, `err`) senza contaminare `medianMs`, `iqrMs` né `switchCostMs`.
- `buildSwitchSchedule(16)` garantisce 1 warm-up + 15 prove bilanciate (`7–8` switch / `7–8` repeat, max 3 consecutive).
- `switchCostMs` è dichiarato non disponibile se i campioni corretti sono `< 4` per condizione.
- `wordsMetrics()` esclude `secOm === true` e tempi `secMs < 0`/non finiti (conteggiati in `secTimeExcluded`).

## 6. Contesto soggettivo, importazione atomica, accessibilità e profilo cognitivo iniziale

- **Contesto soggettivo (`showProgress`):** ordinamento cronologico per `s.s`; assi X allineati per `q`, `f`, `c` con gap `null` reali; confusione (`n`) riportata come osservazione personale.
- **Protezione dati (`showData` & `ExternalAssessmentManager`):** importazione atomica con blocco duplicati interni al batch, conferma esplicita su conflitti DB e **backup locale preventivo di sicurezza** (`mindstep_pre_import_backup_*`) prima di sovrascrivere i dati esistenti in fase di ripristino JSON.
- **Accessibilità:** Tabella B e tabelle interne in `.tablebox` con indicazione visiva condizionale di scroll orizzontale (`.has-scroll-right`), aggiornata anche all'apertura dei pannelli espandibili `<details class="exdetail">` da tastiera (`Enter`/`Space`).
- **Profilo cognitivo iniziale:** separazione rigorosa tra Profilo storico esterno (es. WAIS-IV) e Profilo operativo MINDSTEP; nessuna conversione numerica né QI sintetico.
