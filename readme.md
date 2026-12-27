# Research Planner web frontend

This folder follows the Svelte/Vite configuration and `web/` organization inherited from the task-time-tracker web reference project.

The `cmd/research-planner/build-run.sh` script generates Wails v3.2.0 TypeScript bindings into `web/wailsjs/`, runs the existing Vite build, copies its output into the Go package for embedding, and builds/runs the Windows app in development mode with DevTools enabled.

Useful commands from this directory:

- `pnpm b` builds the frontend.
- `pnpm check` runs Svelte and TypeScript diagnostics.
