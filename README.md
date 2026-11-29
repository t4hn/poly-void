# Poly Void

A low-poly, flat-shaded 3D space flight and trading game inspired by classic space sims like *Elite*, built with TypeScript, React, and Three.js.

<!-- TODO: Add screenshot or gameplay GIF here, e.g.: ![Poly Void gameplay](docs/screenshot.gif) -->

## Features

- **Space Flight & Station Docking**: Cockpit and Chase camera views, virtual-joystick mouse steering and keyboard pitch/roll/yaw, scroll-wheel and keyboard throttle, mass-lock clearance (`3.0 km` around stations, stars, planets, asteroid belts, and pirates), `16x` Supercruise drive, docking corridor alignment guidance, Auto-Dock within `2.0 km`, and manual docking inside rotating station bays.
- **3D Holographic Radar & Combat**: Directional 3D radar classifying stations, security patrols, commercial traffic, hostile raiders, Veil autonomous craft (`Unknown Vessel`), anomalies, salvage canisters, and stars, paired with target cycling and `5°` gimbal lead-assist pulse lasers.
- **64-System Seeded Galaxy & 7 Factions**: Deterministic 64-system sector (starting at Lave) governed by 7 factions (*The Terran Directorate*, *The Auroran Assembly*, *The Veil*, *The Elysian Commonwealth*, *The Corellian Bloc*, *The Reach Federation*, and *The Unaligned*), a Voronoi territory map overlay, 5 station archetypes (Coriolis, Torus, Refinery, Biosphere, Freeport), and 5-tier faction standing with fuel/repair discounts and outfitting rebates.
- **Trading Economy & Arbitrage**: 7 core commodities priced by system economy and tech level, persistent visited-market price memory, cross-system arbitrage hints, asteroid ore mining, and cargo canister salvage.
- **Shipyard & Outfitting**: 4 playable ship classes (*Kestrel Courier*, *Cobra Mk III*, *Asp Explorer*, *Python Corvette*) with 75% hull trade-in, Cargo Bay Extensions (tiers 1–3), Pulse Laser Mk II, Shield Booster, and Solar Fuel Scoop for skimming stars.
- **Bulletin Board & Ambient Traffic**: Station contracts (`haulage`, `bounty`, `mining`, and faction-tailored `survey` missions), security-scaled pirate encounters, faction patrol wings, station shuttles, and faction commercial traffic (`Transit`, `Arrival`, `Departure`).
- **Exotic Space Phenomena**: Black holes, pulsars, fractureable ice comets, emission nebulae, and ancient derelicts (kept uncharted until you visit the system).
- **NEXUS 1.0 Shipboard Computer**: Full-screen terminal (`Tab`) with Overview, Ship details, Cargo manifest, Navigation/route telemetry, and a 64-system / 7-faction / 4-hull Database.
- **Procedural Audio & Customization**: Synthesized Web Audio sound effects, Web Speech API ship computer voice alerts, Escape Pod rescue on hull loss, and 5 HUD color themes.

## Controls

### Flight & Combat
| Input | Action |
| --- | --- |
| `Mouse Move` | Virtual joystick pitch / yaw steering |
| `Left Click` / `Space` | Fire pulse lasers |
| `W` / `S` | Pitch nose down / up |
| `A` / `D` | Roll left / right |
| `Q` / `E` | Yaw left / right |
| `Scroll Wheel` | Adjust throttle (`±5%`) |
| `Shift` / `Arrow Up` | Throttle up |
| `Ctrl` / `Arrow Down` | Throttle down |
| `X` | All stop (zero throttle) |
| `T` | Cycle locked target / waypoint |

### Navigation, Systems & Menus
| Input | Action |
| --- | --- |
| `J` | Engage / drop Supercruise |
| `C` | Toggle Auto-Dock (within `2.0 km`) |
| `F` | Manual dock (when aligned inside bay) |
| `M` | Open / close Galaxy Star Map |
| `H` | Initiate Hyperspace Jump |
| `Tab` | Open / close NEXUS shipboard terminal |
| `V` | Toggle mouse steering |
| `I` | Toggle invert pitch |
| `G` | Switch Cockpit / Chase camera |
| `N` | Mute / unmute audio |
| `Esc` / `P` | Pause / resume flight (or close active overlay) |
| `Enter` / `Space` | Launch from the title screen |

## Getting Started

Requires [Bun](https://bun.sh/).

```bash
bun install
bun run dev
```

Open `http://localhost:3000` in your browser.

### Scripts

- `bun run dev` — Start the Vite development server on port `3000`
- `bun run build` — Build the production bundle to `dist/`
- `bun run test` — Run the `node:test` suite via `tsx`
- `bun run lint` — Type-check the codebase with `tsc --noEmit`

## Project Structure

- `src/game/` — Three.js simulation engine (`SpaceSimEngine`), ship controller, stations, planets, asteroid fields, radar, procedural audio, galaxy/faction/economy systems, NEXUS selectors, save persistence, and unit tests
- `src/components/` — React UI overlays including the title screen, flight HUD, NEXUS terminal, Galaxy Star Map, station trading/shipyard/contract modals, and pause/settings menus

## Persistence

Pilot saves (`poly_void_save_v1`) and settings (`poly_void_settings_v1`) are stored automatically in browser `localStorage` with a versioned migration pipeline (`CURRENT_SAVE_VERSION`) and one-time raw backup (`poly_void_save_backup_v1`) if a corrupted save is encountered.

## License

License: TBD
