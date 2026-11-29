# Where save files live (Windows)

Tauri writes JSON under the app data directory:

```text
C:\Users\<you>\AppData\Roaming\whitefeather\saves\
```

### Open it quickly

1. `Win + R` → paste → Enter:

   ```text
   %appdata%\whitefeather\saves
   ```

2. Or File Explorer address bar: same path.

### What you should see

- `autosave.json` — last autosave from DevBuild / app load path  
- `chapter_<n>_<timestamp>.json` — manual chapter saves from DevBuild  
- Any other `*.json` names you saved

### While developing

Deleting files here (or the whole `saves` folder) is a fine way to “start fresh.” The next autosave recreates the folder.

Open a save in a text editor and look for:

- `saveVersion` (current writes use `1`; very old files may omit it)  
- `savedAt`  
- `worldWeather`  
- `units` (lightweight roster only)

### Related notes

- [saveEnvelope.md](./saveEnvelope.md) — what the envelope means  
- [saveEnvelope-rust-walkthrough.md](./saveEnvelope-rust-walkthrough.md) — how Rust writes these files  
- [README.md](./README.md) — index of Tauri notes  
