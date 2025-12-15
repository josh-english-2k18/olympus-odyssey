
# Olympus Odyssey

Olympus Odyssey is a Vite-powered React + TypeScript client that turns Gemini into a sarcastic Game Master. Players type or speak MUD-style commands, Hermes narrates the consequences in real time, and Gemini-generated locations expand the Greek myth inspired world as you explore.

## Screenshot
![Screenshot of Olympus Odyssey UI showing location, player stats, command input, and action log](./screenshot.png)

## Features
- **Voice or text commands** – Type into the command line or stream microphone audio into the Gemini Live API for hands-free play. Hermes (the `gemini-2.5-flash-native-audio-preview-09-2025` voice) transcribes, calls back into the game via function calling, and narrates the outcome.
- **Infinite, persistent world** – The starter map from `data/initialWorld.ts` is augmented on demand by `generateLocation` (Gemini `2.5-flash`) whenever you walk into undiscovered coordinates. Everything is cached under `olympus-odyssey-save-state` in `localStorage`.
- **Dual-log UI** – The `LocationCard` blends static location data with the narrative log, while `ActionLog` shows collapsible, timestamped debug output so developers can trace AI calls and state mutations separately from the story.
- **In-browser settings** – The gear icon opens `SettingsModal`, letting you paste/clear your Google AI Studio key (stored locally as `olympus-odyssey-api-key`), inspect raw JSON game state, and wipe progress.
- **Classic MUD loop** – `processCommandLogic` in `App.tsx` handles `go`, `look`, `take/get`, `drop`, `attack`, `rest`, `eat`, and `help`, emitting strongly typed `GameEvent` payloads that feed both on-screen logs and the AI narrator.
- **Pure client delivery** – No backend services. React 19, Tailwind (via CDN), and the `@google/genai` SDK are loaded through `index.html` import maps, keeping deployment as simple as static hosting.

## Tech Stack
- **Runtime**: React 19 + TypeScript on top of Vite 6 (`vite.config.ts` exposes the dev server on `0.0.0.0:3000` and aliases `@` to the repo root).
- **Styling**: Tailwind utility classes via CDN plus `index.css` for global mono-spaced theming.
- **AI SDK**: `@google/genai` for both content generation (`services/geminiService.ts`) and Live audio sessions inside `App.tsx`.
- **Audio helpers**: `utils/audio.ts` encodes microphone PCM blobs, decodes streamed narration, and wraps the Web Audio API nodes.
- **Data & types**: `data/initialWorld.ts` seeds the world, while `types.ts` centralizes shared contracts for `Player`, `Location`, `Item`, `Enemy`, `GameEvent`, etc.

## Repository Layout
```
├── App.tsx                 # Game loop, state, Gemini session lifecycle
├── components/             # UI cards (Location, Player, Command, ActionLog, Settings)
├── data/initialWorld.ts    # Hand-authored starter coordinates
├── services/geminiService.ts# Structured location generation helper
├── utils/audio.ts          # PCM encode/decode for Live audio streaming
├── types.ts                # Shared TypeScript models and helpers
├── index.html / index.tsx  # Vite entry point + import maps
├── metadata.json           # Declares microphone permission for the app shell
└── vite.config.ts          # Vite + React plugin setup, aliasing, dev server config
```

## Getting Started
### Prerequisites
- Node.js **>= 20.19.0** (run `nvm use` to match `.nvmrc`) and npm 10+.
- A Chromium-based browser with microphone access (the Live API requires `MediaDevices.getUserMedia`).
- A Google AI Studio key with access to Gemini 2.5 models.

### Install & Run
```bash
npm install
npm run dev       # launches Vite at http://localhost:3000 (use --host for LAN)
npm run build     # outputs a production bundle in dist/
npm run preview   # serves the dist/ build for manual smoke testing
```

### Configure the Gemini API key
1. Start the dev server and open the UI.
2. Click the settings gear ➜ paste your AI Studio key ➜ **Save Key**.
3. The key is only stored in this browser (under `olympus-odyssey-api-key`). Clear it or reset progress from the same modal.
4. Without a key, movement into unexplored tiles and the Hermes voice session are disabled, but the seeded world still works for testing.

## Gameplay Primer
- Use the command line to type instructions or click **Start Voice** to begin a Live session. While voice is active, the text input is locked so Gemini can stream turn-by-turn tool calls.
- Available commands:

| Command | Description |
| --- | --- |
| `go <north|south|east|west>` | Move between coordinates. Triggers AI location generation when a tile does not exist. |
| `look` | Reprints the current location data and primes the narrator. |
| `take/get <item>` | Move an item from the location to your inventory. Partial names are supported. |
| `drop <item>` | Drop something you carry. |
| `attack <enemy>` | Resolve turn-based combat, including weapon modifiers and retaliation damage. |
| `rest` | Recover up to 20 HP and mana if the room is safe. |
| `eat <food>` | Consume a food item to heal. |
| `help` | Show the in-app reference list. |

The `PlayerCard` tracks vitals, stats, and inventory; `LocationCard` highlights loot/enemies and scrolls the narrative log; `ActionLog` is the developer console for debugging AI calls, damage rolls, and persistence events.

## AI Integration
### Location Generation (`services/geminiService.ts`)
- Invoked when `processCommandLogic` attempts to move the player into a missing coordinate.
- Calls `gemini-2.5-flash` with a strict JSON schema so responses can be parsed without brittle string manipulation.
- Returns `{ name, description, enemies, items }` which is merged into the world state with auto-generated ids and coordinates.
- Errors bubble back to the UI as `GameEvent` entries, prompting the player to retry after fixing credentials or quota.

### Hermes Live Session (`App.tsx`)
- `startVoiceSession` spins up the Gemini Live client with `Modality.AUDIO` output, the Zephyr prebuilt voice, and function-calling enabled via the `executeCommand` declaration.
- Microphone frames are transformed into PCM blobs (`utils/audio.ts#createBlob`) and streamed into the session; responses are decoded (`decodeAudioData`) and queued on an `AudioContext` to avoid stutters.
- Every spoken command triggers a tool call. The app executes it locally, packages the resulting `GameEvent[]`, and sends a tool response so Gemini can narrate based on structured data instead of raw text.
- `stopVoiceSession` tears down the live connection, microphone tracks, and AudioContext instances to prevent resource leaks.

## State, Persistence, and Settings
- The full save payload `{ player, world, playerPositionId, narrativeLogs, actionLogs, isGameOver }` is serialized to `localStorage` on each change via `SAVE_STATE_KEY`.
- On load, timestamps are rehydrated and the UI shows either welcome-back copy or the onboarding messages.
- Storage failures (e.g., quota exceeded) are surfaced inside `CommandCard` so players know why autosave stalled.
- The settings modal exposes raw JSON state for quick debugging and includes a one-click **Start Anew** button that clears storage and reloads the app.

## Development Workflow & Testing
- There is no automated test suite yet. When touching gameplay, run `npm run preview` and manually cover: launching a fresh save, regenerating a tile, at least one combat, inventory changes, and a voice session start/stop.
- Future additions should favor Vitest + React Testing Library (place specs next to the component or under `__tests__/`). Prioritize coverage for `processCommandLogic`, `generateLocation`, and `utils/audio`.
- The Action Log already captures most traces needed for regression triage; include reproduction steps in PR descriptions for anything that changes persistence or world data.

## Troubleshooting
- **Voice session never starts** – Verify a key is saved, the browser granted microphone access (the prompt comes from `metadata.json`), and no other tab is holding the mic. Check the Action Log for Live API error codes.
- **New locations fail to load** – Usually a missing/invalid key or quota exhaustion. The error text from `generateLocation` is piped to both logs.
- **Storage warning banner** – Clear logs or reset from Settings when `localStorage` quota is exceeded. Saves are skipped until space is available.

## License

Olympus Odyssey is released under the [MIT License](LICENSE).
