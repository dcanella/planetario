# Il cielo di stasera

Planetario interattivo in italiano: stelle, costellazioni, Luna e pianeti visti dalla tua posizione, con una visita guidata, i miti delle costellazioni e testi per adulti e per bambini.

Sul telefono, "Segui il telefono" orienta la mappa con bussola e giroscopio.

La posizione GPS viene usata solo nel browser: non viene salvata né inviata.

## Pubblicarlo con GitHub Pages

Settings → Pages → Source: "Deploy from a branch" → ramo `main`, cartella `/ (root)` → Save.

## File

- `index.html`: la pagina e il suo stile
- `planetario.js`: calcoli, disegno del cielo e comandi
- `testi.js`: miti, note, elenco delle città
- `dati.js`: stelle, linee delle costellazioni e Via Lattea
- `astronomy.js`: libreria Astronomy Engine
- `crea-file-unico.py`: unisce tutto in un solo file, `planetario-gps.html`

## Crediti

- Dati di [d3-celestial](https://github.com/ofrohn/d3-celestial), © Olaf Frohn, licenza BSD a 3 clausole (testo in `dati.js`)
- [Astronomy Engine](https://github.com/cosinekitty/astronomy) 2.1.19, © Don Cross, licenza MIT (testo in `LICENSE-astronomy-engine.txt`)
