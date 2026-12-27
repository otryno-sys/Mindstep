# MINDSTEP 0.2.0 — Limiti noti

Nonostante i miglioramenti tecnici e metodologici della versione 0.2.0, permangono i seguenti limiti strutturali e scientifici:

1. **Nessuna validazione clinica o normativa:** nessun esercizio, soglia o indice 0–100 è stato validato su campioni rappresentativi. I punteggi non sono QI, percentili o diagnosi.
2. **Effetto familiarità / pratica:** la ripetizione degli stessi paradigmi può migliorare i punteggi tramite strategie apprese o confidenza con l'interfaccia, senza implicare un potenziamento cognitivo generale.
3. **Trasferimento quotidiano non dimostrabile:** le prove pratiche (`T`) restano compiti digitali brevi; non dimostrano trasferimento automatico alle attività reali.
4. **Dipendenza da hardware e contesto:** dimensione dello schermo, latenza del touch Android, luminosità e distrazioni ambientali influenzano in particolare i compiti di velocità (`V`) e vigilanza/inibizione (`watch`, `stop`).
5. **Archiviazione solo locale (`localStorage`):** la cancellazione dei dati del browser o della cache può rimuovere lo storico se non si è esportato un backup JSON.
6. **Nessuna modalità multi-utente o sincronizzazione:** i dati non sono protetti da account né sincronizzati tra dispositivi.
7. **Input vocale / accessibilità screen reader avanzata:** la navigazione base e `aria-live` sono presenti, ma l'usabilità completa con lettori schermo su esercizi rapidi (`stream`) non è stata ancora testata su dispositivi reali con TalkBack.
8. **Controllo qualità manuale del test d'importazione file picker:** in ambiente browser sandboxed automatico non è stato possibile pilotare la finestra nativa di selezione file dell'OS (la logica di parsing e validazione `ExportManager.parseImport` è comunque coperta dai test automatici Node.js).
