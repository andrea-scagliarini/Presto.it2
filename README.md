# Presto.it

Sito vetrina di un marketplace di annunci: home con categorie e ultimi annunci, pagina annunci con ricerca, filtri, ordinamento, preferiti e dettaglio.

## Avvio

Il sito è statico ma carica `annunci.json` con `fetch`, quindi va servito da un server locale:

```
python -m http.server 8000
```

Poi apri http://localhost:8000.

## Struttura

```
index.html                 home
annunci.json               dati degli annunci
resources/views/annunci.html   pagina annunci
resources/css/home.css     stile condiviso (tema chiaro/scuro con variabili CSS)
resources/js/common.js     tema, menu, animazioni, preferiti
resources/js/home.js       logica della home
resources/js/annunci.js    ricerca, filtri, ordinamento, dettaglio
resources/img/img/         immagini
```

## Note

- Filtri e ordinamento sono riflessi nell'URL (`?cat=Motori&q=...&sort=asc&fav=1`).
- Tema e preferiti sono salvati in `localStorage`.
- Nomi e ruoli del team, e i link legali/social, sono segnaposto da sostituire.
