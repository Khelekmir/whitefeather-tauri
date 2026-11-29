# Save envelope (intermittent)

Whitefeather’s desktop save system is a **versioned JSON blob** written by Tauri to AppData. TypeScript owns the meaning of the fields. Rust’s job right now is mostly **reliable file I/O** that does not throw away unknown keys while the design is still moving.

This is the **intermittent** envelope: good enough to round-trip climate + lightweight roster + future bags, without locking the detailed combat/social/lewd models into Rust structs yet.

---

## Mental model

```text
┌─────────────────────────────┐
│  React / Zustand            │
│  gameStore.gameState        │  ← source of truth while the app runs
└─────────────┬───────────────┘
              │ invoke('save_game_autosave', { state })
              ▼
┌─────────────────────────────┐
│  Tauri command (Rust)       │
│  write pretty JSON to disk  │  ← does NOT strip unknown keys
└─────────────┬───────────────┘
              ▼
   %AppData%/whitefeather/saves/*.json
```

On load, the reverse happens: Rust reads JSON → returns it to TS → `normalizeGameState` fills defaults and folds surprises into `extensions`.

---

## What is saved today (first-class)

Defined in `src/types/game.ts` as `GameState`:

| Field | Role |
|-------|------|
| `saveVersion` | Envelope schema number (`SAVE_VERSION`, currently **1**). Legacy files missing it normalize to **0**. |
| `savedAt` | ISO time of last successful write |
| `lastAutosave` | Same idea, kept for older UI / saves |
| `chapter`, `turn`, `phase`, `mapId` | Campaign clock / scene |
| `units` | **Lightweight** roster only (list / DevBuild) — see below |
| `gold`, `caravan`, `storyFlags` | Economy / inventory ids / flags |
| `worldWeather` | Climate clock (day, hour, sky, precip, …) |
| `extensions?` | Optional bag for keys that aren’t first-class yet |

Constant to bump when you change the envelope in a breaking way:

```ts
export const SAVE_VERSION = 1; // src/types/game.ts
```

---

## What is NOT saved yet

These live in TypeScript design models and **labs** (local React state / placeholders). They do **not** go through `gameStore` autosave today:

- Detailed units (`src/types/characters.ts`) — itemized health, stance/weapon skills, full equipment kits, organs, blood loss, …
- Social lab state (pressures, task clocks, mood overlays, …)
- Lewd lab state (arousal encounter, fluid samples, soil, …)
- Battleground fighter clones

So: rebooting the app restores the **lightweight envelope**, not “Amberyl’s wounds from the last Battleground session.”

When you promote a system into the save, either:

1. Add a **named first-class field** and bump `SAVE_VERSION`, or  
2. Park it under `extensions` temporarily (it already round-trips).

---

## TypeScript files (authoritative behavior)

| File | Role |
|------|------|
| `src/types/game.ts` | `SAVE_VERSION`, `GameState`, `Unit` (lightweight), `createEmptyGameState` |
| `src/store/gameStore.ts` | Zustand store; `normalizeGameState`, `toSavePayload`; `invoke` save/load |
| `src/store/SAVE.md` | Short pointer next to the code |
| `src/DevBuild.tsx` | Manual autosave / chapter save / load / delete UI |
| `scripts/smokeSaveEnvelope.ts` | Pure-TS smoke (no Tauri window required) |

### Write path

1. `toSavePayload(state)`  
   - Spreads `extensions` to **top-level** JSON keys  
   - Overwrites with named fields (named fields win on conflict)  
   - Stamps `saveVersion: SAVE_VERSION`, `savedAt`, `lastAutosave`
2. `invoke('save_game_autosave' | 'save_game_manual', { state: payload })`
3. On success, store re-normalizes the payload so in-memory state matches what was written

### Load path

1. `invoke('load_game', { filename? })` → raw JSON object  
2. `normalizeGameState(raw)`  
   - Defaults for missing fields  
   - `inventory` → `caravan`  
   - Missing `saveVersion` → `0`  
   - Default `worldWeather` if absent  
   - Any **unknown** top-level key → `extensions`

That unknown-key fold is what lets you add a future field in a save file before TS has a typed property for it, without losing it on the next save.

---

## Rust files (disk I/O + documented shape)

| File | Role |
|------|------|
| `src-tauri/src/main.rs` | Tauri commands: save / load / delete / list — use `serde_json::Value` |
| `src-tauri/src/models/game_state.rs` | Documents first-class shape + unit tests; **not** what the commands deserialize into today |
| `src-tauri/src/models/character.rs` | Older detailed-character sketch — **do not wire into save** until the frontend sends that shape |
| `src-tauri/src/commands/save.rs` | Empty placeholder; real commands live in `main.rs` |

Why `Value` instead of the Rust `GameState` struct in the commands?

- If Rust deserializes into a **strict struct**, any JSON key the struct doesn’t list is **dropped** when writing back out.  
- That already bit us conceptually with `worldWeather` before this envelope.  
- `serde_json::Value` ≈ TypeScript `unknown` / a parsed JSON tree: read file → write file, keys survive.

The Rust `GameState` struct still matters: it’s the **documented** first-class shape and has tests. Think of it as a typed README that can compile.

For a line-by-line Rust reading guide, see [saveEnvelope-rust-walkthrough.md](./saveEnvelope-rust-walkthrough.md).

---

## On-disk location

See [findSaves.md](./findSaves.md).

Typical Windows path:

```text
C:\Users\<you>\AppData\Roaming\whitefeather\saves\
```

Files: `autosave.json`, `chapter_1_….json`, etc.

---

## How to bump the envelope later

1. Change `GameState` / add a field in `src/types/game.ts`.  
2. Bump `SAVE_VERSION`.  
3. Teach `normalizeGameState` how to migrate `saveVersion < N` (defaults, renames, splits).  
4. Optionally extend the Rust `GameState` **documentation struct** the same way (still optional for I/O while commands use `Value`).  
5. Add a case to `scripts/smokeSaveEnvelope.ts`.  
6. Run smokes above.

You do **not** need a full Rust character-model sync just to persist a new top-level bag.

---

## Quick “did it work?” checks

**TS only (always):**

```bash
npx tsx scripts/smokeSaveEnvelope.ts
```

**Rust unit tests (shape + Value non-stripping):**

```bash
cd src-tauri
cargo test game_state
```

**In the running Tauri app:** Dev Build → Autosave → confirm message shows `v1` → open the JSON under AppData and look for `saveVersion`, `savedAt`, `worldWeather`.

---

## Related design notes

- Lightweight vs detailed units: comment at top of `src/types/characters.ts`  
- Weather type: `src/types/world.ts`  
- Character Detail combat dossier is **not** the save roster — see Character Detail / lab UIs
