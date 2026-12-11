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

## Backend Laravel (account, messaggi, preferiti sincronizzati)

```
cd backend
composer install
cp .env.example .env && php artisan key:generate   # solo la prima volta
php artisan migrate --seed                          # crea il DB SQLite con 48 annunci
php artisan serve --host=127.0.0.1 --port=8000      # API su http://127.0.0.1:8000/api
```

Il sito statico (`python -m http.server 8080` dalla cartella principale) usa le API: se il backend è spento,
gli annunci si leggono da `annunci.json` e i preferiti restano locali. Account demo: `giulia@presto.test` / `password`
(anche marco@, sara@, luca@presto.test). Test: `cd backend && php artisan test`.

### Funzioni extra
Pagina di dettaglio per ogni annuncio (`resources/views/annuncio.html?id=…`), profilo venditore, confronto fino a 3 annunci,
filtri per città e condizione, badge "Nuovo" (ultime 48 ore), segnalazione degli annunci e ricerche salvate con avviso sui nuovi annunci.
Dopo l'aggiornamento esegui `php artisan migrate` nella cartella `backend` (per un DB nuovo: `php artisan migrate --seed`).

### Server API veloce in locale (Windows)
Se `php artisan serve` risulta lento (1–2 secondi a richiesta perché PHP non ha opcache attivo), avvia il server così, dalla cartella `backend\public`:

```
set PHP_CLI_SERVER_WORKERS=4
php -d zend_extension=opcache -d opcache.enable_cli=1 -S 127.0.0.1:8000 ..\vendor\laravel\framework\src\Illuminate\Foundation\resources\server.php
```
