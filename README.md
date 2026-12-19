# Grimorio

Grimorio per incantatori D&D 5e, pensato per il telefono: incantesimi
preparati pronti da lanciare, archivio completo (385 incantesimi),
slot e risorse di classe, riposi breve/lungo, concentrazione e cinque
temi. Funziona offline come PWA installabile.

È un sito statico senza dipendenze e senza build:

```sh
python3 -m http.server 8000
# poi apri http://localhost:8000
```

## Struttura

| File | Ruolo |
| --- | --- |
| `index.html` | Scheletro statico: Lancio, Archivio, Slot, Personaggio |
| `css/style.css` | Tutti gli stili e i cinque temi |
| `js/app.js` | Rendering e gestione eventi |
| `js/core/rules.js` | Regole pure: classi, tabelle slot, CD/attacco, risorse |
| `js/core/state.js` | Stato versionato, persistenza, migrazione, export/import |
| `js/core/data.js` | Caricamento e ricerca nel database incantesimi |
| `data/spells/v5_lvl0..9.js` | Database incantesimi, un modulo per livello |
| `service-worker.js` | Precache completa, funzionamento offline |

I dati del personaggio vivono in `localStorage` sotto la chiave
`grimorio_v2`. Al primo avvio vengono importati automaticamente il
personaggio e il tema salvati dalla versione precedente (chiavi
`character` e `grimorio_theme`): preparati, preferiti, slot usati,
risorse, note e override di caratteristica inclusi.

Note sul modello:

- Gli slot massimi si **derivano** da classe, livello, bonus e modalità
  manuale; nello stato si salvano solo gli slot *usati*. Salire di
  livello non ricarica più slot e risorse.
- Le risorse di classe dichiarano massimo e tipo di riposo che le
  ricarica; riposo breve e lungo applicano le regole di ciascuna
  (incluso il Warlock, i cui slot del Patto tornano a entrambi).
- La preparazione oltre il massimo base è segnalata ma non bloccata,
  per restare flessibili con talenti e oggetti magici.
- L'export JSON resta compatibile con la versione precedente, e
  l'import accetta entrambi i formati.

## Test

```sh
node --test tests/*.test.mjs
```

## Pubblicare una nuova versione

Aumenta `APP_VERSION` in `service-worker.js`: i client scaricheranno i
file nuovi e la vecchia cache verrà rimossa.
