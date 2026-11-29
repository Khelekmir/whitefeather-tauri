# Reading the Rust save code (for TypeScript readers)

You do not need to be fluent in Rust to follow the save path. This note maps each idea to something you already know in TypeScript / Node, then walks the real files.

Companion overview: [saveEnvelope.md](./saveEnvelope.md).

---

## 1. Where Rust lives in this repo

```text
whitefeather/
  src/                    ← React + TypeScript (Vite)
  src-tauri/              ← Rust desktop shell (Tauri)
    src/
      main.rs             ← app entry + save/load commands  ← start here
      lib.rs              ← alternate entry (greet demo; not used for saves)
      models/
        game_state.rs     ← documented GameState + tests
        character.rs      ← old detailed sketch (ignore for saves)
        item.rs
        position.rs
        mod.rs            ← “export these modules”
      commands/           ← mostly empty stubs; saves are in main.rs
    Cargo.toml            ← like package.json for Rust deps
```

**Tauri** = a small Rust process that opens a window and hosts your web UI.  
Your UI calls Rust with `invoke('command_name', { … })` from `@tauri-apps/api` — similar to calling an IPC API or a local RPC.

---

## 2. Mini glossary (TS ↔ Rust)

| Rust | Rough TypeScript meaning |
|------|---------------------------|
| `fn name(...) -> T` | `function name(...): T` |
| `Result<T, String>` | “success `T` or failure message” — like returning a value vs throwing, but as a type |
| `Ok(value)` | success branch of `Result` |
| `Err("msg".into())` / `Err(e.to_string())` | failure branch |
| `?` after an expression | “if this failed, return the error from **this** function” — early return on failure |
| `serde_json::Value` | parsed JSON of any shape — like `JSON.parse` result typed as a tree (`any` / unknown object) |
| `serde` | library that converts Rust structs ↔ JSON (like `class-transformer` / zod-ish codegen) |
| `#[tauri::command]` | marks a function the frontend may `invoke` by name |
| `AppHandle` | handle to the running app (paths, windows, …) |
| `fs::write` / `fs::read_to_string` | `fs.writeFileSync` / `fs.readFileSync` (Node) |
| `mod models;` | “there is a `models` module (folder or file)” |
| `use crate::models::…` | import from this package (`crate` ≈ “this project”) |
| `pub struct Foo { … }` | exported interface/class-shaped data |
| `#[derive(Serialize, Deserialize)]` | auto-generate JSON to/from for this struct |
| `#[serde(rename_all = "camelCase")]` | JSON keys are camelCase even if Rust fields are snake_case |
| `#[serde(default)]` | if JSON key missing, use `Default` / field default instead of error |
| `#[cfg(test)]` | only compile this block when running `cargo test` |
| `cargo test game_state` | run tests whose names match the filter (like a jest pattern) |

### snake_case vs camelCase

In Rust source you often see `map_id`, `save_version`, `world_weather`.  
In JSON / TypeScript you see `mapId`, `saveVersion`, `worldWeather`.  

`#[serde(rename_all = "camelCase")]` on the struct does that rename automatically when reading/writing JSON. You do **not** rename by hand in the commands that use `Value` — the file already stores camelCase from TypeScript.

---

## 3. Walkthrough: `main.rs` save commands

File: `src-tauri/src/main.rs`

### 3.1 Why `serde_json::Value`?

```rust
fn save_game_autosave(app: AppHandle, state: serde_json::Value) -> Result<(), String> {
```

TypeScript analogy:

```ts
async function saveGameAutosave(
  app: AppHandle,
  state: unknown // or Record<string, unknown>
): Promise<void> {
  // throw string on failure
}
```

- Argument `state` is **whatever JSON** the frontend sent.  
- Return `Result<(), String>` means: either “done” (`Ok(())` — `()` is like `void`) or an error string.  
- Tauri turns `Err(...)` into a rejected `invoke` promise in the UI.

If this took `GameState` instead of `Value`, serde would build a struct and **drop** JSON keys the struct doesn’t declare. That is the stripping bug the envelope avoids.

### 3.2 Resolve the saves directory

```rust
let saves_dir = app
    .path()
    .app_data_dir()
    .map_err(|e| e.to_string())?
    .join("saves");
```

Analogy:

```ts
const savesDir = path.join(app.getPath('appData'), 'saves');
```

- `map_err(|e| e.to_string())` — convert a typed error into `String` so it fits `Result<…, String>`.  
- `?` — if `app_data_dir` failed, return that error now.  
- `.join("saves")` — append folder name (path join).

### 3.3 Write autosave

```rust
fs::create_dir_all(&saves_dir).map_err(|e| e.to_string())?;
let file_path = saves_dir.join("autosave.json");
let json = serde_json::to_string_pretty(&state).map_err(|e| e.to_string())?;
fs::write(&file_path, json).map_err(|e| e.to_string())?;
Ok(())
```

Analogy:

```ts
fs.mkdirSync(savesDir, { recursive: true });
const filePath = path.join(savesDir, 'autosave.json');
const json = JSON.stringify(state, null, 2);
fs.writeFileSync(filePath, json);
```

`to_string_pretty` = indented JSON (readable in a text editor).

### 3.4 Load

```rust
fn load_game(app: AppHandle, filename: Option<String>) -> Result<serde_json::Value, String> {
```

`Option<String>` ≈ `string | undefined`.  
`None` → use `autosave.json`.  
`Some(name)` → that file (add `.json` if missing).

```rust
let json = fs::read_to_string(&file_path).map_err(|e| e.to_string())?;
let state: serde_json::Value = serde_json::from_str(&json).map_err(|e| { ... })?;
Ok(state)
```

Analogy:

```ts
const text = fs.readFileSync(filePath, 'utf8');
const state = JSON.parse(text); // returned as-is to the frontend
return state;
```

No field filtering. TypeScript’s `normalizeGameState` is where meaning and defaults are applied.

### 3.5 Register commands with Tauri

Near the bottom of `main.rs`:

```rust
.invoke_handler(tauri::generate_handler![
    save_game_autosave,
    load_game,
    delete_game,
    save_game_manual,
    list_saves
])
```

The **function names** are the strings you pass to `invoke` in `gameStore.ts`:

```ts
await invoke('save_game_autosave', { state: payload });
await invoke('load_game');                    // filename omitted → autosave
await invoke('load_game', { filename });
await invoke('save_game_manual', { filename, state: payload });
await invoke('list_saves');
await invoke('delete_game', { filename });
```

Argument object keys must match the Rust parameter names (`state`, `filename`, …).

---

## 4. Walkthrough: `models/game_state.rs`

File: `src-tauri/src/models/game_state.rs`

This file is the **typed documentation** of the first-class envelope. Commands do not have to deserialize into it today; tests prove the shape and that `Value` round-trips unknown keys.

### 4.1 Module docstring

The `//!` comments at the top are **crate/module docs** (like a file-level JSDoc). They state:

- Matches `src/types/game.ts`  
- Detailed characters are not save-backed  
- Don’t plug `character.rs` into save/load early  

### 4.2 `WorldWeather` / `Unit` / `GameState` structs

```rust
#[derive(Debug, Serialize, Deserialize, Clone, Default)]
#[serde(rename_all = "camelCase")]
pub struct GameState {
    #[serde(default)]
    pub save_version: u32,
    ...
    pub world_weather: WorldWeather,
    ...
}
```

Analogy:

```ts
interface GameState {
  saveVersion: number;      // rename_all maps save_version ↔ saveVersion
  worldWeather: WorldWeather;
  // ...
}
```

| Attribute | Meaning |
|-----------|---------|
| `Serialize` | can turn into JSON |
| `Deserialize` | can build from JSON |
| `Clone` | can copy (like structuredClone for owned data) |
| `Default` | empty / zero values available |
| `#[serde(default)]` | missing JSON key → default, don’t fail parse |
| `alias = "inventory"` on `caravan` | old saves that said `inventory` still parse |

### 4.3 The tests at the bottom

```rust
#[cfg(test)]
mod tests {
    #[test]
    fn round_trip_preserves_world_weather_and_version() { ... }

    #[test]
    fn value_io_preserves_unknown_top_level_keys() { ... }
}
```

- First test: JSON → typed `GameState` → JSON still has `saveVersion` / `worldWeather`.  
- Second test: JSON `Value` with a fake `futureLabBlob` survives stringify/parse — this is the **command I/O** guarantee.

Run:

```bash
cd src-tauri
cargo test game_state
```

You should see both tests `ok`. Warnings about unused structs in `character.rs` / `item.rs` are expected for now (old sketches).

---

## 5. What you can ignore (for saves)

| Path | Why ignore for now |
|------|--------------------|
| `src-tauri/src/lib.rs` | Separate `greet` demo entry; save commands are in `main.rs` |
| `src-tauri/src/commands/save.rs` | Empty; not wired |
| `src-tauri/src/models/character.rs` | Detailed character sketch, **not** on the save path |
| `src-tauri/src/types.rs` | Duplicate/older types sketch |

If you open `character.rs` and it looks “behind” the TS detailed model: that is expected. Updating it is a later milestone, after labs write detailed state into the envelope.

---

## 6. End-to-end story in one paragraph

DevBuild (or App mount) calls `saveGameAutosave` in Zustand → TS builds a payload with `saveVersion`, weather, roster, and any flattened `extensions` → `invoke('save_game_autosave')` sends that object into Rust → Rust pretty-prints it to `autosave.json` under AppData → on load, Rust reads the file as `Value` and returns it → TS `normalizeGameState` restores a typed `GameState` and keeps unknown keys in `extensions` so the next save doesn’t lose them.

---

## 7. If something fails

| Symptom | Likely cause |
|---------|----------------|
| `invoke` errors / “command not found” | Running **Vite-only** in the browser without the Tauri shell — Rust commands aren’t there. Use `npm run tauri dev` (or your usual Tauri launch). |
| Autosave load skipped on first run | No `autosave.json` yet — normal. |
| Field missing after save/load | Old Rust build still on disk, or you looked at an old save file. Confirm `saveVersion` in the JSON. Rebuild Tauri after `main.rs` changes. |
| Detailed wounds / gear gone after reboot | Not a bug of this envelope — those systems aren’t save-backed yet (see [saveEnvelope.md](./saveEnvelope.md)). |

---

## 8. Suggested reading order

1. [saveEnvelope.md](./saveEnvelope.md) — what / why  
2. `src/types/game.ts` — TS envelope fields  
3. `src/store/gameStore.ts` — `toSavePayload` + `normalizeGameState` + `invoke`  
4. This file’s §3 — `main.rs`  
5. `models/game_state.rs` top comments + `GameState` struct + tests  
6. [findSaves.md](./findSaves.md) — open a real JSON and match fields to the docs  
