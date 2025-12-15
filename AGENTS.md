# Repository Guidelines

## Project Structure & Module Organization
The app is a Vite-powered React + TypeScript client. `App.tsx` orchestrates game state, hooks, and Gemini sessions. UI pieces sit under `components/` (cards, logs, modals), pure data lives in `data/initialWorld.ts`, API bridges stay in `services/` (currently `geminiService.ts`), and audio helpers plus shared utilities belong in `utils/`. Types are centralized in `types.ts` so add new contracts there before wiring components. Static HTML entry, import maps, and permissions live in `index.html` and `metadata.json`.

## Build, Test, and Development Commands
```
npm install            # install dependencies
npm run dev            # start Vite dev server with hot reload
npm run build          # generate optimized production bundle in dist/
npm run preview        # serve the build locally for smoke tests
```
Run commands from the repo root; use `API_KEY=... npm run dev` to expose Gemini credentials.

## Coding Style & Naming Conventions
Code is formatted with Prettier defaults baked into Vite (no separate script yet); follow four-space indentation shown in existing files, semicolons on, and single quotes for strings. Keep React components as PascalCase files in `components/`, hooks/utilities in camelCase, and TypeScript interfaces/types in `types.ts` using PascalCase names. Prefer pure functions inside `services/` and `utils/`, memoize heavy callbacks with `useCallback`, and colocate UI state in the component that renders it. Document tricky logic with short comments rather than block prose.

## Testing Guidelines
There is no dedicated test runner yet, so prioritize adding Vitest + React Testing Library when expanding surface area. Place specs beside the file under `__tests__/` or use `*.test.ts(x)` naming. At minimum, cover command parsing utilities, Gemini service transforms, and audio helpers. Until automated tests land, run `npm run preview` plus manual voice and keyboard flows before pushing; log reductions that touch world persistence must include reproduction steps in the PR.

## Commit & Pull Request Guidelines
Mimic Conventional Commits (`feat: add Hermes log filter`, `fix: clamp health floor`) to keep change history searchable. Commits should bundle related code + documentation only. PRs must include: summary of gameplay impact, screenshots/GIFs when UI shifts, notes on API key handling, and a checklist of tests or manual scenarios exercised. Link to tracking issues or TODOs in the summary so owners can trace context quickly.

## Security & Configuration Tips
Never commit API keys—load them through environment variables or `.env.local` ignored by git. Microphone access prompts are triggered by `metadata.json`; if you introduce new permissions, update that file and document the rationale. When experimenting with Gemini models, gate preview features behind feature flags or `SettingsModal` toggles so production sessions remain stable.
