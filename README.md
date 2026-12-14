# OpenLate

A mobile-first life and business simulation prototype. Built as a lightweight web app first, with a possible Android port later.

## Run locally

Requirements: Node.js 20+

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Build

```bash
npm run build
npm run preview
```

## Current prototype loop

- Configure action priorities: None, 1, 2, 3, 4.
- Choose an approach for actions that support variants.
- Advance time by manually performing an action or running the automatic priority selector.
- Actions affect needs, money and skills.
- Progress is saved in browser localStorage.

## Scope

This is an intentionally small first web prototype. It is not yet a complete life simulator. The current build has no backend, accounts, cloud saves, map, business ownership, transport system or Android wrapper. Keep the simulation logic separable from the UI as the project grows.

## Design constraints

- Phone-first responsive web UI.
- Keep dependencies, animations and test overhead low.
- Use touch-friendly controls and avoid hover-only interactions.
- Preserve a path to a future Android port.
