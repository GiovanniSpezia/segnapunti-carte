# Segnapunti

Segnapunti da tavolo per Cirulla, Scopa, Scopone e Briscola. Sito statico (HTML, CSS, JavaScript): nessun server, nessuna build, nessuna dipendenza.

Dopo la prima apertura con internet, il telefono tiene una copia del sito (`sw.js`): si apre anche senza rete e si aggiorna da solo quando la rete c'è. Solo la diretta ha bisogno di internet.

Giocatori, gruppi, partite e statistiche restano nel browser (`localStorage`). Dalla home si può scaricare un backup o copiare un codice per spostare tutto su un altro dispositivo.

## Struttura

```
index.html        menu dei giochi, giocatori, gruppi, statistiche, backup
cirulla.html      Cirulla, Scopa e Scopone (?g=cirulla, ?g=scopa, ?g=scopone)
briscola.html     Briscola
css/
  stile.css       stile della home
  cirulla.css     stile di Cirulla, Scopa e Scopone
  briscola.css    stile della Briscola
js/
  app.js          home: giocatori, gruppi, statistiche, backup
  cirulla.js      logica di Cirulla, Scopa e Scopone
  briscola.js     logica della Briscola
sw.js             copia del sito sul telefono: si apre anche senza internet
.nojekyll         dice a GitHub Pages di servire i file così come sono
```

## Pubblicazione su GitHub Pages

1. Caricare nella radice del repository il **contenuto** di questa cartella: `index.html`, `cirulla.html`, `briscola.html`, `sw.js`, `.nojekyll`, `README.md` e le cartelle `css/` e `js/`.
2. Settings → Pages → *Deploy from a branch* → branch `main`, cartella `/ (root)`.
3. Dopo circa un minuto il sito è su `https://<utente>.github.io/<repository>/`.

I percorsi sono relativi, quindi funziona anche sotto `/<repository>/`.
