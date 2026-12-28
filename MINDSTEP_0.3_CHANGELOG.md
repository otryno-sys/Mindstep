# MINDSTEP 0.3.0 — Changelog rispetto a 0.2.0

Tutte le correzioni derivano direttamente dall'audit metodologico della versione 0.2.0 (`mindstep_0.2.0_audit.md`).

## Correzioni P0 (difetti fondamentali)

1. **`AdaptiveDifficultyEngine` sbloccato per tutti gli esercizi:**
   - Separato `words` in `words_free` (`size = 4`) e `words_rec` (`size = 4`).
   - Portato `plan` a `size = 4`.
   - Verificato: **tutti** gli esercizi di allenamento soddisfano `EX[id].size >= MIN_BLOCK (4)`.
2. **Tempi di risposta puri in `watch` e `stop`:**
   - Introdotti `outcome` espliciti: `hit`, `miss`, `fa`, `cr`.
   - Per `cr` (corretta astensione), `ms = null` (`rawTimeoutMs` archiviato in `meta`).
   - `StatisticsEngine.activeTimes()` calcola `medianMs` e `iqrMs` **esclusivamente** su risposte attive non omesse.
3. **`words_free` con penalità intrusioni:**
   - Formula: `hits / max(targetCount, hits + intrusions)`.
   - Vocabolario ampliato da 36 a **120** sostantivi italiani.
   - Conteggio separato di `hits`, `missedTargets`, `intrusions`, `duplicates`, `orderAcc` e validità compito intermedio (`secOm`).
4. **`words_rec` bilanciato 50/50:**
   - Esattamente `count` target e `count` distrattori ad ogni livello.
   - Accuratezza bilanciata: `0,5 × (sensibilità + specificità)` (nessuna selezione = `50%`, tutte = `50%`).
5. **Distribuzione controllata in `watch` e `stop` + ISI reale:**
   - Generatore `buildStreamSchedule(size, targetCount)`: blocchi da 20 stimoli (6 bersagli garantiti, max 2 di fila).
   - Schermata neutra reale (`+`) di `380 ms` tra ogni stimolo.
6. **Posizione fissa dei pulsanti binari:**
   - `makeChoiceFixed()` elimina lo shuffle in `same` (`Uguali`/`Diversi`), `parity` (`Pari`/`Dispari`) e `switch` (`Sinistra`/`Destra`).
7. **`tErr` con posizioni errore variabili:**
   - 6 scenari con `wrongStep` distribuito su posizioni `2`, `3` e `4`.

## Correzioni P1 (metodologiche)

- **`switch`:** blocchi da 12 prove, registrazione `isSwitch` e `rule`, calcolo di `switchMedMs`, `repeatMedMs`, `switchCostMs` e `switchCostAcc`.
- **Esposizione (`exposure`):** sostituisce `firstExp` (singola prova) con `'first'` (prima sessione), `'new_variant'` e `'repeat'`.
- **Coerenza dashboard:** `StatisticsEngine.domain()` e `ProgressTracker.domainReport()` usano ora la **stessa finestra dati** (`StatisticsEngine.domainTrials()`).
- **Annulla / Ricomincia in `order`:** aggiunti pulsanti `"Annulla ultimo"` e `"Ricomincia"` in `plan`, `tInstr`, `tOrg`, con tracciamento `attempts`.
- **`shape` Lv 1–5 distinti:** `AB`, `ABC`, `ABCD`, `ABAC`, `AABCC`/`AABBC`.
- **`odd` senza scorciatoia indici:** griglia diretta di simboli cliccabili (`odd_grid`) con coppie graduate per difficoltà.
- **`logic` Lv 5 non troncato:** mostra tutte le 5 persone e include confronti su coppie non adiacenti (`Sì`/`No`).
- **`seq` / `sort` seriali:** presentazione cifra-per-cifra (`seqFlash`), cifre distinte in `sort`.
- **`find` in griglia CSS:** layout stabile `symgrid` su schermi Android.
- **`match` legenda fissa per blocco:** blocco di 8 prove con chiave costante.
- **`accountTime()` su `visibilitychange` e `nav`:** contabilizza il tempo attivo prima di lasciare una prova.
- **Rimozione indice composito `0,15`:** statistiche separate e trasparenti senza costante arbitraria.
- **Schema dati `v3` (`mindstep03`):** traccia `exVer`, `variant`, `resp`, `correct`, `outcome`, `errType`, `attempts`, `exposure`; migrazione non distruttiva da `mindstep01` e `mindstep02`; verifica referenza sessione in `valid()`; backup corrotti con timestamp.
