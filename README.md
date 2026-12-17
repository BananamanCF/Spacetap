
## Flight controls

- Drag to orbit the focus point. Double-click or double-tap an object to fly to it, then drag to see the other side.
- Scroll, pinch, slide the zoom bar or use + and − to change distance. Point at a body to zoom toward it.
- Pan by right-dragging, Shift-dragging, dragging with two fingers, pressing arrow keys, or selecting the four-arrow button. Use the orbit icon to toggle orbit paths.
- Use W and S for forward and backward travel, A and D for lateral movement, and Q and E for vertical movement relative to the camera.
- Click or tap to set a pin. Space pins the center. Enter confirms the guess or advances to the next round. R returns to Earth or reframes the answer.

## Scoring and scale

Every round opens facing Earth. Zoom out to reveal the other planets. Automatic challenges start with a planet, then move to another Solar System body, a star, a deep-sky object and finally a black hole or asteroid. Custom schedules can use any of the 144,565 catalog entries.

Direct hits snap to 3D centers. Empty space uses the camera's focus depth. Scores decrease exponentially with 3D distance beyond a tolerance, with a maximum of 1,000 per round. Gold marks the answer and blue marks your guess.

The UTC clue sets the positions of planets and the Moon via Astronomy Engine, as well as Earth's rotation. Asteroids, Ceres, Eris and Makemake use simplified orbits derived from JPL elements. Distant objects keep fixed approximate positions. Galaxy distances derived from radial velocity can be especially uncertain. The game exaggerates sizes, compresses deep-space distances with `2400 × lightYears^0.245` and uses logarithmic zoom. The Milky Way panorama adds scenery. Catalog stars, galaxies and asteroids are selectable.

## Development

Run `npm ci` to install development dependencies and `npm test` to check the catalog, projection, scoring, daily rotation, clock and schedule editor. Run `npm run catalog` to regenerate `public/objects.js` from the local files in `data/`. Run `node pack-textures.mjs` to regenerate `public/maps.js` from `textures/`. See [catalog and asset credits](public/CREDITS.txt).

- `public/game.js` handles camera movement, pins, scoring feedback, saved progress and sound.
- `public/daily.js` controls the clock, target pools, rotation and schedule validation.
- `public/scene.js`, `public/field.js` and `public/art.js` render the 3D scene and handle catalog picking.
- `public/catalog.js` defines the coordinates, orbital model and scoring.
- `manager.html` and `manage.mjs` provide a local schedule editor.

## Astronomy references

Approximate distances and sky positions are rounded for gameplay. Published estimates vary, particularly for distant objects and binary systems.

- [NASA’s planet sizes and orbital distances](https://science.nasa.gov/solar-system/planet-sizes-and-locations-in-our-solar-system/)
- [Western Washington University’s bright stars](https://astro101.wwu.edu/a101_brightstars.html)
- [IIT Kanpur’s Messier object table](https://www.iitk.ac.in/ac/right/util/m_data.htm) and [nearby galaxies](https://spacecatalog.org/galaxies/nearest)
- [NASA’s Black Hole Field Guide](https://science.nasa.gov/wp-content/uploads/2023/09/black_hole_field_guide_web.pdf), [Herschel’s Sagittarius A* observations](https://herscheltelescope.org.uk/results/sagittarius-a-star/) and the [SIMBAD object database](https://simbad.harvard.edu/simbad/sim-id?Ident=V404+Cygni)

