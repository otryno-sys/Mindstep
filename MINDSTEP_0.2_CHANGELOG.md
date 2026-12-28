# MINDSTEP 0.2.0 — Changelog rispetto a 0.1.0

Confronto diretto con il prototipo originale conservato su `main` (`6e24ee6777483a66581a76f6e85323a72927d87c`) e in `backups/index-0.1.0.html`.

## Bug critici e tecnici corretti (tutti i 16 previsti)

1. **`limit` prevedibile e distrattori deboli:** riscritto con budget casuale e generazione di coppie uniche (una fuori budget, le altre strettamente sub-ottimali). Nei test su 100.000+ istanze, lo schema `" + 4"` è passato dal 100% allo 0%.
2. **Validazione incompleta di `run` in `StorageManager`:** aggiunti `validRun`, `validAssessment`, `validTrial`, `validSession`, `validLevels` con verifica della referenza alla sessione esistente.
3. **Formula del punteggio gonfiata dal livello:** rimossa `acc * (40 + 12 * lv)`. Sostituita da metriche separate e indice sperimentale 0–100 indipendente dal livello.
4. **Logica di `AdaptiveDifficultyEngine` incoerente:** riscritta con gestione separata di `good`/`bad`, controllo omissioni, rilevamento fretta con errori e tutela per chi risponde lentamente ma accuratamente.
5. **Attività secondaria non interattiva in `words`:** aggiunti input numerico interattivo, timer dedicato (15 s) e registrazione separata di `secAcc`/`secMs`/`secOm`; introdotte modalità di richiamo libero (con intrusioni e ordine relativo) e riconoscimento.
6. **Calcolo della mediana per campioni pari:** corretto per calcolare la media dei due valori centrali.
7. **Timer sessione che includeva `"Preparati"`:** `activeStart` viene ora avviato solo dopo il clic su `"Via"`.
8. **Gestione pause/riprese:** pulizia coerente dei timer, verifica validità `activeSession()`, salvataggio stato prima del ritorno alla panoramica.
9. **Ripresa impropria di `stream`:** all'avvio o dopo pausa/ricaricamento viene sempre mostrata la schermata `"Preparati"`; l'avanzamento rapido avviene solo tra prove consecutive del blocco attivo.
10. **Conteggio zero in `find`:** garantito sempre almeno un simbolo `◆` e distrattori strettamente `>= 1` e unici.
11. **Campi extra nell'esportazione JSON che sporcavano `localStorage`:** adottato envelope `{app, schemaVersion, exportedAt, notice, exercises, data}` e normalizzazione pulita in importazione.
12. **Revoca degli URL Blob:** aggiunta `URL.revokeObjectURL` dopo il download del backup.
13. **Invio risposte con tasto `Enter`:** aggiunto listener `keydown` sia sugli input principali che sull'input intermedio di `words`.
14. **Aree touch `< 48dp`:** portati `min-height` e `min-width` dei pulsanti e controlli interattivi a `48px`.
15. **Favicon mancante (errore HTTP 404):** aggiunta favicon SVG inline tramite data URI.
16. **Incoerenza tipo `q` in `parity`:** `q` e `a` sono ora sempre di tipo `string` su tutti i 22 esercizi.

## Nuove funzionalità e miglioramenti metodologici

- **Nuovo esercizio di velocità `match`** (corrispondenza simbolo-cifra) → ogni dominio ha ora almeno 3 tipologie realmente distinte.
- **Scenari ampliati** per `plan` (6 scenari), `tInstr`, `tOrg` (4), `tErr` (4) e `tFlex` (3 generatori parametrici).
- **Schema dati v2** (`mindstep02`) con migrazione automatica non distruttiva da `mindstep01`.
- **Valutazione iniziale più breve e riprendibile** su più sessioni (`AssessmentEngine`, 10 prove su 5 domini).
- **Progressi separati** con grafici SVG per accuratezza, tempi mediani e contesto soggettivo (sonno, stanchezza, concentrazione), confronto prime esposizioni vs prove conosciute e avviso automatico se si confrontano livelli distanti.
- **Sezione Metodo aggiornata** con classificazione scientifica A/B/C e tabella completa dei 22 esercizi con fattori confondenti.
- **Suite di test automatici** in `tests/run_tests.mjs` (110.000 istanze generate + test unitari).
