import { createDefaultWorldWeather } from '../utils/world/advanceWeather';
import { worldSecondsFromWeather } from '../utils/world/worldClock';
import type { WorldWeather } from './world';

export type { WorldWeather } from './world';
export interface Position { x: number; y: number; }

/**
 * Bump when the save envelope’s first-class fields change in a way that
 * needs load-side migration. Unknown keys still round-trip via `extensions`.
 *
 * Notes: `src/Coding_Notes/TAURI_NOTES/saveEnvelope.md`, `src/store/SAVE.md`
 */
export const SAVE_VERSION = 1;

/**
 * Lightweight roster unit (saves, Character List, DevBuild).
 * Detailed combat/social/lewd live in types/characters.ts and are **not**
 * save-backed yet — labs clone placeholders into local React state.
 */
export interface Unit {
  id: string;
  name: string;
  sex: 'M' | 'F';
  age: number;
  description: string;

  /** From social_stats.static in the old character CSV */
  personality: string;
  temperament: string;
  note: string | null;

  class: string;
  level: number;
  hp: number;
  maxHp: number;
  position: Position;
  allegiance: 'player' | 'enemy' | 'ally';
  relationship: number;
  arousal: number;
  stress: number;
  traits: string[];
}

/**
 * Save envelope persisted through Tauri (`save_game_*` / `load_game`).
 * Rust treats the file as JSON and does not strip unknown top-level keys;
 * `normalizeGameState` folds unfamiliar keys into `extensions` so they
 * survive a round-trip until promoted to first-class fields.
 */
export interface GameState {
  /** Envelope schema version (see SAVE_VERSION). Missing on legacy saves → 0. */
  saveVersion: number;
  /** ISO timestamp of the last successful write of this blob. */
  savedAt: string;
  chapter: number;
  turn: number;
  phase: 'player' | 'enemy' | 'ally' | 'cutscene' | 'campfire' | 'night';
  mapId: string;
  units: Unit[];
  gold: number;
  caravan: string[];
  storyFlags: Record<string, boolean>;
  /** @deprecated Prefer savedAt; kept for older DevBuild / save UI. */
  lastAutosave: string;
  /** World climate clock + conditions (°F). Day and hour are views of worldSeconds. */
  worldWeather: WorldWeather;
  /**
   * Overworld time in seconds from campaign start.
   * Pass Time adds as it runs. A zoomed scene adds its rounded
   * 5-minute settlement when it closes. A battle turn adds 30 seconds.
   * `turn` stays the battle's turn counter.
   */
  worldSeconds: number;
  /**
   * Forward-compatible bag for keys not yet first-class on the envelope
   * (future detailed units, lab checkpoints, etc.).
   */
  extensions?: Record<string, unknown>;
}

export const createEmptyGameState = (): GameState => {
  const now = new Date().toISOString();
  return {
    saveVersion: SAVE_VERSION,
    savedAt: now,
    chapter: 1,
    turn: 1,
    phase: 'player',
    mapId: 'prologue',
    units: [],
    gold: 500,
    caravan: [],
    storyFlags: {},
    lastAutosave: now,
    worldWeather: createDefaultWorldWeather(),
    worldSeconds: worldSecondsFromWeather(0, 14),
  };
};
