# Save / load (store pointer)

Zustand + Tauri persist a **versioned JSON envelope**, not the detailed combat/social/lewd unit model.

## This folder

| Symbol | File | Role |
|--------|------|------|
| `SAVE_VERSION`, `GameState` | `../types/game.ts` | Envelope schema |
| `normalizeGameState`, `toSavePayload` | `gameStore.ts` | Load migrate / write stamp |
| `saveGameAutosave` / `loadGame` / … | `gameStore.ts` | `invoke` into Rust |

## Full notes (start here)

- `src/Coding_Notes/TAURI_NOTES/saveEnvelope.md` — architecture  
- `src/Coding_Notes/TAURI_NOTES/saveEnvelope-rust-walkthrough.md` — read Rust with TS analogies  
- `src/Coding_Notes/TAURI_NOTES/findSaves.md` — AppData path  

## Smoke

```bash
npx tsx scripts/smokeSaveEnvelope.ts
cd src-tauri && cargo test game_state
```

## Not save-backed yet

Detailed units (`types/characters.ts`), Battleground / Social / Lewd lab local state.
