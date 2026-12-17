# EngineLife — Research website

An independently deployable React + TypeScript website for the Probability for AI project. It explores actual saved EngineLife v1.0 predictions for simulated NASA C-MAPSS FD002 engines. No server, secrets, inference API or third-party runtime requests are needed.

The inspector opens on engine 053 from split 101. Select a component label to read its function. Change the engine or split to inspect a different saved prediction. Selecting a range on the fleet chart also selects that engine. The Method view uses the selected engine to try different calibration targets. The two illustrations are shared by all engines.

## Run locally (Node.js 22.12+)

```sh
npm ci
npm run check
node tools/verify-results.mjs
npm run dev
```

Open the address printed by Vite.

## Build

```sh
npm run build
npm run preview
```

The production site in `dist/` uses relative asset paths, so it can also be published under a repository subpath. The prebuilt static ZIP can be deployed directly without Node.js. Serve the build through a web server rather than opening its HTML with a file:// URL.

## Host on GitHub Pages

In the combined repository, the Pages workflow lives at the repository root and is manually triggered. Run local commands from `website/`.

Option A (no build): extract the separately provided static website ZIP. Upload its root contents (index.html, assets/, .nojekyll) to a new repository or dedicated publishing branch. In GitHub, go to Settings > Pages > Build and deployment, select Deploy from a branch, then select the branch containing those files and /(root). Save. Use the public address shown by GitHub once deployed.

Option B (source project): push the source to your own repository, select GitHub Actions as the Pages publishing source, and run the included workflow. The workflow runs the course checker, builds the site and deploys dist/. Make sure the selected repository is one you want to publish.

Official Pages instructions: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

Other static hosts: use the prebuilt files, or select build command `npm run build` and output directory `dist`.

## Stanford upload

Upload only the five files inside `app/`, together. Do not upload dist/, package.json, development setup, or the source ZIP into the course website file picker. The course's own local checker is included (npm run check); the submission platform runs a separate final check.

## Science

Five repeated held-out splits, each with 156 fitting, 52 calibration and 52 evaluation engines. Global and adaptive bounds have identical point forecasts. The 90% conformal quantile is the 48th smallest calibration score; an adaptive score divides by prediction + 10. All values are derived from the original experiment outputs. The plotted engine IDs are simulated IDs. Earlier exploratory work accessed the official test labels, and repeated splits overlap. These results do not establish an untouched locked test or suitability for maintenance decisions.

See SOURCES.md and AI-NOTES.md. The assembly and cutaway are AI-generated illustrations.
