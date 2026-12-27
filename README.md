# MINDSTEP 0.1

Prototipo originale HTML/CSS/JavaScript di MINDSTEP, conservato senza modifiche funzionali.

> **Nota:** Gli indicatori prodotti dall'applicazione sono sperimentali e interni. Non rappresentano QI, percentili o diagnosi cliniche e non sostituiscono una valutazione neuropsicologica professionale.

## Struttura

- `index.html` — Applicazione autonoma a file singolo (HTML + CSS + JavaScript inline, nessuna dipendenza esterna).
- `README.md` — Istruzioni per l'avvio.

## Avvio

Non è richiesta alcuna installazione né fase di build.

### Opzione 1 — Apertura diretta
Aprire `index.html` direttamente in un browser moderno (desktop o Android).

### Opzione 2 — Server locale (consigliato per `localStorage` coerente)
Dalla cartella del progetto:

```bash
python3 -m http.server 8000
```

Poi aprire `http://localhost:8000/index.html` nel browser.

## Salvataggio dati

- I dati vengono salvati localmente nel browser tramite `localStorage` (chiave `mindstep01`).
- Dalla sezione **Dati** è possibile esportare un backup JSON (`mindstep-backup.json`), importarlo o cancellare tutti i dati.

## Versione di riferimento

- Prototipo originale: **MINDSTEP 0.1.0** (generato da Claude, conservato inalterato).
