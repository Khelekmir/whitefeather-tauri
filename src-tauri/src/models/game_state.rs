//! Runtime / save-file game state envelope.
//!
//! Mirrors the TypeScript model in `src/types/game.ts` (lightweight Unit +
//! climate). Save commands in `main.rs` persist `serde_json::Value` so unknown
//! top-level keys round-trip; this struct documents the first-class shape and
//! is available for typed helpers / tests.
//!
//! Detailed combat / social / lewd units (`types/characters.ts`) are **not**
//! save-backed yet — do not plug `models/character.rs` into save/load until
//! the frontend writes that shape into the envelope.
//!
//! Dev notes (read these if you are stronger in TS than Rust):
//! - `src/Coding_Notes/TAURI_NOTES/saveEnvelope.md`
//! - `src/Coding_Notes/TAURI_NOTES/saveEnvelope-rust-walkthrough.md`
//! - `src/store/SAVE.md`

use serde::{Deserialize, Serialize};
use std::collections::HashMap;

use crate::models::position::Position;

/// Current envelope version written by the frontend (`SAVE_VERSION` in TS).
pub const SAVE_VERSION: u32 = 1;

/// World climate clock — matches `types/world.ts` `WorldWeather`.
#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct WorldWeather {
    #[serde(default)]
    pub day_index: u32,
    #[serde(default = "default_hour")]
    pub hour: f64,
    #[serde(default = "default_sky")]
    pub sky: String,
    #[serde(default)]
    pub precip01: f64,
    #[serde(default)]
    pub wind01: f64,
    #[serde(default = "default_ambient_f")]
    pub ambient_f: f64,
    #[serde(default)]
    pub surface_wet01: f64,
}

fn default_hour() -> f64 {
    14.0
}
fn default_sky() -> String {
    "clear".into()
}
fn default_ambient_f() -> f64 {
    70.0
}

impl Default for WorldWeather {
    fn default() -> Self {
        Self {
            day_index: 0,
            hour: default_hour(),
            sky: default_sky(),
            precip01: 0.0,
            wind01: 0.0,
            ambient_f: default_ambient_f(),
            surface_wet01: 0.0,
        }
    }
}

/// Lightweight unit used in saves and the current DevBuild roster.
#[derive(Debug, Serialize, Deserialize, Clone, Default)]
#[serde(rename_all = "camelCase")]
pub struct Unit {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub sex: String,
    #[serde(default)]
    pub age: u32,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub personality: String,
    #[serde(default)]
    pub temperament: String,
    #[serde(default)]
    pub note: Option<String>,
    pub class: String,
    pub level: u32,
    pub hp: u32,
    pub max_hp: u32,
    #[serde(default)]
    pub position: Position,
    pub allegiance: String,
    #[serde(default)]
    pub relationship: i32,
    #[serde(default)]
    pub arousal: u32,
    #[serde(default)]
    pub stress: u32,
    #[serde(default)]
    pub traits: Vec<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone, Default)]
#[serde(rename_all = "camelCase")]
pub struct GameState {
    /// Envelope schema version. Legacy saves omit this → 0 on deserialize.
    #[serde(default)]
    pub save_version: u32,
    /// ISO timestamp of the last successful write.
    #[serde(default)]
    pub saved_at: String,
    #[serde(default)]
    pub chapter: u32,
    #[serde(default)]
    pub turn: u32,
    #[serde(default)]
    pub phase: String,
    #[serde(default)]
    pub map_id: String,
    #[serde(default)]
    pub units: Vec<Unit>,
    #[serde(default)]
    pub gold: u32,
    /// Party inventory item IDs. Accepts legacy saves that used `inventory`.
    #[serde(default, alias = "inventory")]
    pub caravan: Vec<String>,
    #[serde(default)]
    pub story_flags: HashMap<String, bool>,
    #[serde(default)]
    pub last_autosave: String,
    #[serde(default)]
    pub world_weather: WorldWeather,
    /// Forward-compatible bag (also used when parsing a typed view of a file
    /// that still has unknown top-level keys folded by the TS normalizer).
    #[serde(default, skip_serializing_if = "HashMap::is_empty")]
    pub extensions: HashMap<String, serde_json::Value>,
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn round_trip_preserves_world_weather_and_version() {
        let raw = json!({
            "saveVersion": 1,
            "savedAt": "2026-04-01T12:00:00.000Z",
            "chapter": 2,
            "turn": 3,
            "phase": "campfire",
            "mapId": "prologue",
            "units": [],
            "gold": 100,
            "caravan": ["bandage"],
            "storyFlags": { "metLyn": true },
            "lastAutosave": "2026-04-01T12:00:00.000Z",
            "worldWeather": {
                "dayIndex": 4,
                "hour": 18.5,
                "sky": "lightRain",
                "precip01": 0.4,
                "wind01": 0.2,
                "ambientF": 55.0,
                "surfaceWet01": 0.6
            }
        });
        let state: GameState = serde_json::from_value(raw).expect("parse");
        assert_eq!(state.save_version, SAVE_VERSION);
        assert_eq!(state.world_weather.sky, "lightRain");
        assert!((state.world_weather.hour - 18.5).abs() < f64::EPSILON);
        let out = serde_json::to_value(&state).expect("serialize");
        assert_eq!(out["saveVersion"], SAVE_VERSION);
        assert_eq!(out["worldWeather"]["sky"], "lightRain");
        assert_eq!(out["mapId"], "prologue");
    }

    #[test]
    fn value_io_preserves_unknown_top_level_keys() {
        let raw = json!({
            "saveVersion": 1,
            "chapter": 1,
            "futureLabBlob": { "wounds": 3 },
            "worldWeather": { "sky": "clear" }
        });
        // Save path uses Value — unknown keys must survive untouched.
        let text = serde_json::to_string_pretty(&raw).unwrap();
        let back: serde_json::Value = serde_json::from_str(&text).unwrap();
        assert_eq!(back["futureLabBlob"]["wounds"], 3);
        assert_eq!(back["saveVersion"], 1);
    }
}
