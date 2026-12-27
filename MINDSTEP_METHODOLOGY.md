# MINDSTEP 0.2.0 — Metodologia e trasparenza scientifica

## 1. Classificazione delle procedure

Ogni metrica e procedura di MINDSTEP 0.2.0 è classificata secondo tre categorie:

- **A. Misura validata:** utilizzata **solo** se esiste uno strumento standardizzato validato e vengono rispettate le sue condizioni d'uso.
  - *Stato in MINDSTEP 0.2.0:* **nessuna**. Questa applicazione non riproduce né sostituisce test neuropsicologici clinici.
- **B. Principio derivato dalla letteratura cognitiva:** compiti ispirati a paradigmi consolidati in psicologia cognitiva (es. span di cifre, riordino in memoria, interferenza verbale dual-task, ricerca visiva, vigilanza continua, inibizione go/no-go, task switching, corrispondenza simbolo-cifra), implementati in forma semplificata per allenamento personale.
- **C. Indicatore o compito sperimentale:** formule, soglie adattive, pianificazione e prove pratiche progettati internamente per MINDSTEP senza validazione indipendente.

> Non vengono citati riferimenti bibliografici clinici non verificati né attribuiti punteggi normativi o percentili.

## 2. I cinque domini cognitivi e le tipologie di esercizio

| Dominio | ID | Esercizio | Cat. | Abilità secondaria | Fattori confondenti principali |
|---|---|---|---|---|---|
| **Memoria** | `seq` | Cifre in sequenza | B | Attenzione focalizzata | Stanchezza, chunking verbale, digitazione |
| **Memoria** | `sort` | Riordino in memoria | B | Controllo esecutivo | Familiarità numerica, digitazione mobile |
| **Memoria** | `words` | Parole con interferenza | B | Attenzione divisa (calcolo intermedio separato) | Familiarità lessicale, affaticamento verbale |
| **Attenzione** | `find` | Ricerca selettiva di simboli | B | Elaborazione visiva | Dimensione schermo, luminosità |
| **Attenzione** | `odd` | Elemento anomalo | B | Discriminazione percettiva | Contrasto display, acuità visiva |
| **Attenzione** | `watch` | Attenzione sostenuta | B | Vigilanza | Latenza touch, distrazioni esterne |
| **Ragionamento** | `num` | Sequenze numeriche | B | Calcolo mentale | Confidenza con progressioni aritmetiche |
| **Ragionamento** | `shape` | Relazioni tra forme | B | Attenzione visiva | Discriminazione forme piccole |
| **Ragionamento** | `logic` | Deduzioni transitive | B | Memoria di lavoro | Velocità di lettura |
| **Ragionamento** | `rule` | Inferenza di regola | C | Ragionamento numerico | Algebra mentale di base |
| **Velocità** | `same` | Confronto rapido di simboli | B | Attenzione selettiva | Precisione touch |
| **Velocità** | `parity` | Classificazione rapida | B | Elaborazione numerica | Velocità motoria del pollice |
| **Velocità** | `match` | Corrispondenza simbolo-cifra | B | Memoria a brevissimo termine | Familiarità con legenda se ripetuta |
| **Funzioni esecutive** | `switch` | Cambio di regola | B | Attenzione e velocità | Confusione iniziale Sinistra/Destra |
| **Funzioni esecutive** | `stop` | Inibizione della risposta | B | Attenzione sostenuta | Latenza touch, impulsività |
| **Funzioni esecutive** | `plan` | Pianificazione sequenziale | C | Ragionamento pratico | Familiarità con lo scenario |
| **Funzioni esecutive** | `limit` | Ottimizzazione con vincoli | C | Calcolo mentale | Velocità di somma mentale |
| **Trasferimento** | `tInstr` | Istruzioni multiple | C | Memoria di lavoro verbale | Distrazioni esterne |
| **Trasferimento** | `tOrg` | Organizzare un'attività nuova | C | Pianificazione | Esperienza personale nello scenario |
| **Trasferimento** | `tErr` | Errore in un procedimento | C | Monitoraggio logico | Esperienza pratica |
| **Trasferimento** | `tInfo` | Gestione informazioni e vincoli | C | Calcolo e pianificazione | Aritmetica mentale |
| **Trasferimento** | `tFlex` | Cambio di strategia | C | Ragionamento condizionale | Comprensione del testo |

## 3. Memoria con interferenza (`words`)

Il compito `words` implementa una prova dual-task reale:

1. **Codifica:** esposizione di 3–7 parole (1,5 s/parola).
2. **Interferenza attiva:** calcolo mentale interattivo (somma per lv 1–2, moltiplicazione per lv 3–5, finestra 15 s). Accuratezza (`secAcc`), tempo (`secMs`) e omissione (`secOm`) sono registrati **separatamente** dal punteggio di memoria.
3. **Richiamo differenziato:**
   - **Richiamo libero (`free`):** accuratezza (`hits / target`), **intrusioni** (parole non presenti) e **ordine relativo** (proporzione di coppie concordanti tra le parole richiamate).
   - **Riconoscimento (`rec`):** accuratezza su bersagli e distrattori (`(TP + TN) / totale`), con conteggio falsi positivi come intrusioni.

## 4. Sistema di punteggio (`StatisticsEngine`)

In MINDSTEP 0.1.0 la formula `acc * (40 + 12 * lv)` aumentava artificialmente il punteggio al crescere del livello. In **0.2.0** tale formula è stata rimossa.

Le dimensioni sono ora **separate e mostrate esplicitamente** insieme a `n` (numero di prove):

- **Accuratezza media (%)**
- **Tempo mediano (s)** — con mediana corretta anche per campioni pari
- **Variabilità dei tempi (IQR, s)**
- **Errori e omissioni**
- **Livello di difficoltà (media e range min–max)** con avviso automatico se `maxLv - minLv >= 2`
- **Indice sperimentale di prestazione (0–100, Cat. C):**

  `indice = round(accuratezza × 100 × (1 − 0,15 × tasso_omissioni))`

  - *Cosa rappresenta:* sintesi sperimentale dell'accuratezza penalizzata lievemente per omissioni instabili.
  - *Cosa NON rappresenta:* non misura capacità cognitiva globale, non include velocità assoluta e **non aumenta automaticamente quando cresce il livello**.

### Soglie di affidabilità (sperimentali, Cat. C)
- `insufficiente`: `n < 8`
- `preliminare`: `8 ≤ n < 16`
- `bassa`: `n ≥ 16` e almeno 2 esercizi distinti (con `< 3` sessioni o `< 32` prove)
- `moderata`: `n ≥ 32`, almeno 2 esercizi distinti e almeno 3 sessioni

## 5. Difficoltà adattiva (`AdaptiveDifficultyEngine`)

- Richiede un blocco minimo di **4 prove** (altrimenti stato invariato).
- **Non penalizza risposte lente ma accurate:** se `acc ≥ 0,85` e `omRate ≤ 0,10` (senza peggioramento rapido di accuratezza), due blocchi consecutivi promuovono il livello di +1 (max 5).
- **Penalizza la fretta che genera errori:** una riduzione dei tempi >20% accompagnata da un calo di accuratezza >10% rispetto al blocco precedente inibisce l'avanzamento e può ridurre il livello di −1.
- Riduce il livello di −1 anche su `acc < 0,45`, `omRate > 0,50` o dopo 2 blocchi consecutivi deboli (`acc < 0,55` o `omRate > 0,40`).

## 6. Valutazione iniziale (`AssessmentEngine`)

- Ridotta rispetto alla 0.1.0: **10 esercizi** (2 tipologie distinte per ciascuno dei 5 domini), a livello neutro `2`, con `2` prove per esercizio (`6` per `stream`).
- Stato salvato in `db.assessment` e **riprendibile in più sessioni**.
- Dichiarata esplicitamente non clinica e non equivalente a un test del QI.

## 7. Fattori esterni e limiti di interpretazione

- Il check-in pre-sessione (qualità del sonno, stanchezza, concentrazione percepita, confusione mentale) viene salvato e visualizzato **per contesto**, senza modificare matematicamente i punteggi.
- Una singola giornata negativa non indica mai una perdita permanente di capacità.
- Distinguiamo esplicitamente tra:
  1. miglioramento nel compito allenato (suscettibile a familiarità);
  2. prestazione in prove nuove (`trasferimento`);
  3. trasferimento nella vita quotidiana (**non dimostrabile automaticamente dall'app**).
