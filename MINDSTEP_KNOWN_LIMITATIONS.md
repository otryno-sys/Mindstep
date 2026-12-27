# MINDSTEP 0.3.0 — Limiti noti

Permangono i seguenti limiti strutturali e metodologici:

1. **Nessuna validazione psicometrica o clinica:** nessuna misura è di Categoria A; le soglie adattive e di affidabilità restano sperimentali (Cat. C).
2. **Effetto familiarità / strategia:** la ripetizione di paradigmi simili può migliorare le prestazioni indipendentemente da un cambiamento della capacità generale.
3. **Trasferimento quotidiano non dimostrabile:** le prove `T` sono compiti digitali brevi e non dimostrano trasferimento alle attività reali.
4. **Dipendenza da hardware e contesto:** dimensioni schermo, latenza touch Android, luminosità e distrazioni esterne incidono sui tempi di reazione.
5. **Mancanza di una prova di richiamo parole senza interferenza come baseline di codifica:** in `words_free`/`words_rec`, non è ancora presente una fase di confronto immediata senza calcolo intermedio.
6. **Sovrapposizioni residue nei domini:** `limit` e `tInfo` conservano una forte componente di aritmetica mentale; `plan` e `tOrg` condividono struttura procedurale su scenari differenti.
7. **Durata vigilanza:** i blocchi da 20 stimoli (`watch`, `stop`) correggono il bias statistico della 0.2.0 ma restano brevi (~30–35 s) rispetto a paradigmi classici di attenzione sostenuta multi-minuto.
8. **Assenza di baseline motoria pura:** i tempi di risposta in Velocità (`V`) includono la componente motoria del pollice su smartphone.
9. **Archiviazione solo locale:** senza esportazione JSON esplicita, la pulizia della cache del browser può eliminare i dati.
10. **Verifica su dispositivi fisici Android e TalkBack non ancora eseguita.**
