# O-Star

**Live: [dramatizer.dev/O-Star](https://dramatizer.dev/O-Star/)**

Ask about real stars in plain English. O-Star turns the question into SPARQL, runs it on a knowledge graph in your browser, and shows the answer on the sky, in the Hertzsprung–Russell diagram, in 3D space or as a graph. You can also open a star system and explore its planets and moons.

Try: *red giants within 100 light years*, *nearest sun-like stars with planets*, *stars hotter than Vega within 50 light years*, *what does a red dwarf become?*, *moons of Saturn*, *planets of Tau Ceti*, *rocky planets in the habitable zone*

## How it works
- **Graph:** `build.py` turns open data into 12,166 stars, 1,244 planets around other stars and 479 Solar System bodies. `graph.js` links them as about 199,000 facts, using the classes in `ontology.json`.
- **Queries:** `graph.js` also has a small SPARQL engine: `SELECT`, `FILTER`, `OPTIONAL`, `GROUP BY`, `ORDER BY`, `LIMIT` and the usual aggregates. It has no `UNION`, property paths or subqueries.
- **English:** `ask.js` translates questions with rules, not a language model. It says which words it did not understand.
- **Live data:** `live.js` sends queries to Wikidata's public SPARQL service.
- **Systems:** `system.js` draws orbits. Solar System bodies start where they are today, worked out from NASA JPL's orbit figures.
- **Drawing:** `view.js` moves every star between layouts with WebGL, and falls back to a plain canvas.

## Background
This is a rebuild of a five-person student project that connected an ontology and SPARQL to Llama 3. The code here is new and was built with Claude Code.

## Run it
    python -X utf8 get_systems.py  # optional: copy fresh planet and moon data from NASA
    python -X utf8 build.py        # rebuild site/data.js (downloads the 34 MB star catalogue once)
    python -X utf8 test.py         # run the checks in headless Edge or Chrome (GitHub does this on every push)
    python -m http.server 8768 --directory site

## Limits
- The graph is not every star: it holds stars of magnitude 6.5 or brighter, catalogued stars within about 80 light years, and stars with known planets.
- Temperature, radius and light output are estimates from spectral type, colour and brightness. Some star types are estimated as well, and the page says so on those stars.
- For planets around other stars, the starting position and the direction of the orbit are made up, because they are mostly not recorded. Many radii are worked out from mass, and the page says so.
- The Solar System holds all eight planets, five dwarf planets and the 460 moons JPL lists, but only four asteroids and two comets.
- The zone where liquid water is possible depends only on the star's light and temperature (Kopparapu and others, 2013). It says nothing about life.
- Companion stars are shown at the edge, because their orbits are not in the data.
- A few catalogue entries have the wrong star type, such as faint dwarfs listed as giants. The build corrects those that don't fit their brightness.

## Data and licences
- Stars: [HYG database](https://codeberg.org/astronexus/hyg) by David Nash, CC BY-SA 4.0. Adapted; `site/data.js` is shared under the same licence.
- Planets: [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/).
- Solar System: [NASA JPL Solar System Dynamics](https://ssd.jpl.nasa.gov/).
- Constellation lines and names: [d3-celestial](https://github.com/ofrohn/d3-celestial) by Olaf Frohn, BSD 3-Clause.
- Live facts: Wikidata, CC0. Pictures come from Wikimedia Commons, each with its own credit page.
