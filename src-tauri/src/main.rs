#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod models;
mod commands;

use std::fs;
use tauri::{AppHandle, Manager};

// ### GAME FUNCTIONS ###
//
// Save I/O uses `serde_json::Value` so the Rust layer does not strip unknown
// top-level keys while the TypeScript envelope is still evolving. First-class
// shape is documented in `models::game_state::GameState`.
//
// Dev notes (TS-friendly walkthrough of this file):
//   src/Coding_Notes/TAURI_NOTES/saveEnvelope.md
//   src/Coding_Notes/TAURI_NOTES/saveEnvelope-rust-walkthrough.md

#[tauri::command]
fn save_game_autosave(app: AppHandle, state: serde_json::Value) -> Result<(), String> {
    let saves_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("saves");

    fs::create_dir_all(&saves_dir).map_err(|e| e.to_string())?;

    let file_path = saves_dir.join("autosave.json");
    let json = serde_json::to_string_pretty(&state).map_err(|e| e.to_string())?;

    fs::write(&file_path, json).map_err(|e| e.to_string())?;
    println!("✅ Game saved: {}", file_path.display());
    Ok(())
}

#[tauri::command]
fn load_game(app: AppHandle, filename: Option<String>) -> Result<serde_json::Value, String> {
    let saves_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("saves");

    let file_path = match filename {
        Some(name) => {
            let clean_name = if name.ends_with(".json") {
                name
            } else {
                format!("{}.json", name)
            };
            saves_dir.join(clean_name)
        }
        None => saves_dir.join("autosave.json"),
    };

    if !file_path.exists() {
        println!("⚠️ Save file not found: {}", file_path.display());
        return Err(format!("Save file not found: {}", file_path.display()));
    }

    let json = fs::read_to_string(&file_path).map_err(|e| e.to_string())?;
    let state: serde_json::Value = serde_json::from_str(&json).map_err(|e| {
        format!(
            "Failed to parse save {}: {}",
            file_path.display(),
            e
        )
    })?;

    println!("✅ Game loaded: {}", file_path.display());
    Ok(state)
}

#[tauri::command]
fn delete_game(app: AppHandle, filename: String) -> Result<(), String> {
    let saves_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("saves");

    let file_path = saves_dir.join(&filename);
    if !file_path.exists() {
        return Err(format!("Save file not found: {}", filename));
    }
    fs::remove_file(&file_path).map_err(|e| e.to_string())?;
    println!("✅ Game deleted: {}", filename);
    Ok(())
}

#[tauri::command]
fn save_game_manual(
    app: AppHandle,
    filename: String,
    state: serde_json::Value,
) -> Result<(), String> {
    let saves_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("saves");

    fs::create_dir_all(&saves_dir).map_err(|e| e.to_string())?;

    // Ensure .json extension so list_saves picks it up consistently
    let clean_name = if filename.ends_with(".json") {
        filename
    } else {
        format!("{}.json", filename)
    };

    let file_path = saves_dir.join(&clean_name);
    let json = serde_json::to_string_pretty(&state).map_err(|e| e.to_string())?;

    fs::write(&file_path, json).map_err(|e| e.to_string())?;
    println!("✅ Saved to: {}", file_path.display());
    Ok(())
}

#[tauri::command]
fn list_saves(app: AppHandle) -> Result<Vec<String>, String> {
    let saves_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("saves");

    if !saves_dir.exists() {
        return Ok(vec![]);
    }

    let mut files = vec![];
    for entry in fs::read_dir(saves_dir).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let path = entry.path();
        if path.extension().and_then(|s| s.to_str()) == Some("json") {
            if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                files.push(name.to_string());
            }
        }
    }
    files.sort();
    Ok(files)
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            save_game_autosave,
            load_game,
            delete_game,
            save_game_manual,
            list_saves
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
