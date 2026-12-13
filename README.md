# Spacetap.gg daily

[Play locally](http://127.0.0.1:5173/) with `npm start`. Use a WebGL-capable browser. Node.js is only needed to run local tools. The built site includes all its libraries and data.

## Hosting

1. Create a static website. Leave the build command blank and set the publish directory to `public`. For manual uploads, extract Spacetap-Daily.zip and upload its contents with `index.html` at the root. Preserve the fonts folder and credits.
2. Open the host's HTTPS address to check that Earth renders and the zoom controls work. Enable compression if available. Let browsers revalidate `schedule.js` on each load so custom picks stay current.
3. To use spacetap.gg, register or use a domain you control. Add it in the host's custom domain settings, then enter the DNS records the host supplies at your DNS provider. Enable HTTPS.

The browser renders the game, calculates the challenge for the current Central day, scores guesses and stores progress locally. You can shut down your computer after publishing. No hosted Node process, database, API keys or midnight job are needed. Anyone can inspect future rounds in the public files or alter their local score. A competitive leaderboard would need trusted server-side checks.

## Schedule five rounds

Run `npm run manage` locally and open [the schedule editor](http://127.0.0.1:5174/). Choose a game day, look up five distinct objects by name or catalog ID, set their clue times in UTC, then save. Reload the game to preview changes for today. Use **Restore automatic** to remove a custom day. Edits to a day's lineup reset saved progress for that lineup.

The editor writes [public/schedule.js](public/schedule.js). Publish the updated file or redeploy the public folder to make changes live. The ZIP is a snapshot. To refresh it after edits on Windows, run `Compress-Archive -Path public/* -DestinationPath Spacetap-Daily.zip -Force` in PowerShell. Keep the editor and project files local.

Unscheduled days generate automatically from the date. The game checks for midnight in America/Chicago every 15 seconds and when the tab becomes visible. Everyone using the same version and a correctly set clock receives the same five rounds. Replaying keeps those same targets and times.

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

