# Tauri / save notes

Dev notes for the Rust (Tauri) side of Whitefeather and how it talks to the TypeScript app.

| Note | What it’s for |
|------|----------------|
| [saveEnvelope.md](./saveEnvelope.md) | **Start here** — what a save is, what is / isn’t persisted, TS ↔ Rust flow |
| [saveEnvelope-rust-walkthrough.md](./saveEnvelope-rust-walkthrough.md) | Read the Rust save files with TS analogies (serde, `Value`, `Result`, commands) |
| [findSaves.md](./findSaves.md) | Where save JSON files live on disk (Windows) |

Code-side short pointer (same topic, next to the store):

- `src/store/SAVE.md`

Smoke checks:

```bash
npx tsx scripts/smokeSaveEnvelope.ts
cd src-tauri && cargo test game_state
```
