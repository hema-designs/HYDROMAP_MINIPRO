# Hydromap Routes

A Bengaluru driving route planner. The map displays the selected route, alternatives, and coral line segments where the experimental flood model flags exposure.

## Run locally

Use Node.js 22.13 or later and pnpm.

1. Run `pnpm install`.
2. Copy `.env.example` to `.env` and fill in the Mapbox tokens. The browser token supports map tiles and place search. The backend token supports Directions and stays on the server.
3. Run `pnpm api` in one terminal and `pnpm dev` in another. Open the URL printed by Vite.

Vite proxies `/api` to the API on port 8787. Run `pnpm build` to build the frontend and `pnpm preview` to try the build with the API still running. A hosted frontend needs a same-origin proxy for `/api`.

## Route scoring

`POST /api/routes` accepts `from` and `to` as longitude/latitude pairs, `rainfall` in mm/hr (0–80), and an optional `destination` display name. It returns up to two Mapbox routes with instructions, exposure as a percentage of route length, and coordinates for highlighted sections. If the first routes have modeled exposure, the backend can check up to six waypoint detours. `GET /api/health` reports API and token configuration status.

A logistic regression fits deterministic synthetic training examples at startup using hourly rainfall and assumed hotspot susceptibility. A hotspot with a model score of at least 0.5 contributes exposure within 700 metres. Labels, hotspot locations and susceptibility scores, and the exposure radius are demo inputs. The model has no observed flood or road-closure data and has no validated real-world accuracy.
