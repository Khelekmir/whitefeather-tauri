// src/store/gameStore.ts
// Save envelope notes: ./SAVE.md and src/Coding_Notes/TAURI_NOTES/saveEnvelope.md
import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';
import type { GameState } from '../types/game';
import { SAVE_VERSION, createEmptyGameState } from '../types/game';
import { createDefaultWorldWeather, computeAmbientF } from '../utils/world/advanceWeather';
import {
  dayHourFromSeconds,
  worldSecondsFromWeather,
} from '../utils/world/worldClock';
import type { WorldWeather } from '../types/world';
import { migrateWeatherSky } from '../types/world';
import { PLACEHOLDER_CHARACTERS } from '../data/placeholderCharacters';

/** Fresh game state pre-loaded with development placeholder units. */
export const createInitialGameState = (): GameState => ({
  ...createEmptyGameState(),
  units: [...PLACEHOLDER_CHARACTERS],
});

/** First-class envelope keys — everything else folds into `extensions`. */
const KNOWN_GAME_STATE_KEYS = new Set([
  'saveVersion',
  'savedAt',
  'chapter',
  'turn',
  'phase',
  'mapId',
  'units',
  'gold',
  'caravan',
  'inventory', // legacy alias → caravan
  'storyFlags',
  'lastAutosave',
  'worldWeather',
  'worldSeconds',
  'extensions',
]);

/** Fill missing lightweight fields so older saves still type-check at runtime. */
function normalizeUnit(raw: Record<string, unknown>): GameState['units'][0] {
  const sex = raw.sex === 'M' || raw.sex === 'F' ? raw.sex : 'M';
  return {
    id: typeof raw.id === 'string' ? raw.id : `unit_${Date.now()}`,
    name: typeof raw.name === 'string' ? raw.name : 'Unknown',
    sex,
    age: typeof raw.age === 'number' ? raw.age : 0,
    description: typeof raw.description === 'string' ? raw.description : '',
    personality: typeof raw.personality === 'string' ? raw.personality : '',
    temperament: typeof raw.temperament === 'string' ? raw.temperament : '',
    note: typeof raw.note === 'string' ? raw.note : raw.note === null ? null : null,
    class: typeof raw.class === 'string' ? raw.class : 'Soldier',
    level: typeof raw.level === 'number' ? raw.level : 1,
    hp: typeof raw.hp === 'number' ? raw.hp : 20,
    maxHp: typeof raw.maxHp === 'number' ? raw.maxHp : 20,
    position:
      raw.position && typeof raw.position === 'object'
        ? {
            x: Number((raw.position as { x?: number }).x) || 0,
            y: Number((raw.position as { y?: number }).y) || 0,
          }
        : { x: 0, y: 0 },
    allegiance:
      raw.allegiance === 'enemy' || raw.allegiance === 'ally' || raw.allegiance === 'player'
        ? raw.allegiance
        : 'player',
    relationship: typeof raw.relationship === 'number' ? raw.relationship : 50,
    arousal: typeof raw.arousal === 'number' ? raw.arousal : 0,
    stress: typeof raw.stress === 'number' ? raw.stress : 0,
    traits: Array.isArray(raw.traits) ? (raw.traits as string[]) : [],
  };
}

function collectExtensions(raw: Record<string, unknown>): Record<string, unknown> | undefined {
  const extensions: Record<string, unknown> = {};
  const nested = raw.extensions;
  if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
    Object.assign(extensions, nested as Record<string, unknown>);
  }
  for (const [key, value] of Object.entries(raw)) {
    if (KNOWN_GAME_STATE_KEYS.has(key)) continue;
    extensions[key] = value;
  }
  return Object.keys(extensions).length > 0 ? extensions : undefined;
}

/** Normalize a loaded payload into a full GameState (legacy field names, missing keys). */
export function normalizeGameState(
  raw: Partial<GameState> & Record<string, unknown>
): GameState {
  const legacyInventory = raw.inventory;
  const caravan = Array.isArray(raw.caravan)
    ? raw.caravan
    : Array.isArray(legacyInventory)
      ? (legacyInventory as string[])
      : [];

  const units = Array.isArray(raw.units)
    ? raw.units.map((u) => normalizeUnit((u ?? {}) as unknown as Record<string, unknown>))
    : [];

  const savedAt =
    typeof raw.savedAt === 'string'
      ? raw.savedAt
      : typeof raw.lastAutosave === 'string'
        ? raw.lastAutosave
        : new Date().toISOString();

  const weather = normalizeWorldWeather(raw.worldWeather);
  const hasSeconds =
    typeof raw.worldSeconds === 'number' && Number.isFinite(raw.worldSeconds);
  const worldSeconds = hasSeconds
    ? Math.round(raw.worldSeconds as number)
    : worldSecondsFromWeather(weather.dayIndex, weather.hour);
  const view = dayHourFromSeconds(worldSeconds);
  const worldWeather = hasSeconds
    ? {
        ...weather,
        dayIndex: view.dayIndex,
        hour: view.hour,
        ambientF: computeAmbientF(view.hour, weather.sky, weather.wind01),
      }
    : weather;

  return {
    saveVersion: typeof raw.saveVersion === 'number' ? raw.saveVersion : 0,
    savedAt,
    chapter: typeof raw.chapter === 'number' ? raw.chapter : 1,
    turn: typeof raw.turn === 'number' ? raw.turn : 1,
    phase: (raw.phase as GameState['phase']) || 'player',
    mapId: typeof raw.mapId === 'string' ? raw.mapId : 'prologue',
    units,
    gold: typeof raw.gold === 'number' ? raw.gold : 0,
    caravan,
    storyFlags:
      raw.storyFlags && typeof raw.storyFlags === 'object'
        ? (raw.storyFlags as Record<string, boolean>)
        : {},
    lastAutosave:
      typeof raw.lastAutosave === 'string' ? raw.lastAutosave : savedAt,
    worldWeather,
    worldSeconds,
    extensions: collectExtensions(raw),
  };
}

function normalizeWorldWeather(raw: unknown): WorldWeather {
  if (!raw || typeof raw !== 'object') return createDefaultWorldWeather();
  const w = raw as Record<string, unknown>;
  const sky =
    typeof w.sky === 'string' ? migrateWeatherSky(w.sky) : 'clear';
  return createDefaultWorldWeather({
    dayIndex: typeof w.dayIndex === 'number' ? w.dayIndex : 0,
    hour: typeof w.hour === 'number' ? w.hour : 14,
    sky,
    // Refresh precip/wind/ambient from sky (migrates legacy "rain", retuned bands).
    precip01: undefined,
    wind01: undefined,
    ambientF: undefined,
    surfaceWet01: typeof w.surfaceWet01 === 'number' ? w.surfaceWet01 : undefined,
  });
}

/**
 * Flatten `extensions` to top-level for the on-disk JSON so Rust Value I/O
 * and future readers see one object; named envelope fields win on conflict.
 */
export function toSavePayload(state: GameState): Record<string, unknown> {
  const now = new Date().toISOString();
  const { extensions, ...rest } = state;
  return {
    ...(extensions ?? {}),
    ...rest,
    saveVersion: SAVE_VERSION,
    savedAt: now,
    lastAutosave: now,
  };
}

interface GameStore {
  gameState: GameState;
  /** Last save/load message for DevBuild feedback */
  lastSaveMessage: string | null;

  // Core actions
  setGameState: (state: GameState) => void;
  updateUnit: (unitId: string, updates: Partial<GameState['units'][0]>) => void;
  /** Replace roster with the built-in placeholder cast (dev convenience). */
  loadPlaceholderCharacters: () => void;
  clearSaveMessage: () => void;

  // Save / Load — return true on success
  saveGameAutosave: () => Promise<boolean>;
  saveGameManual: (filename: string) => Promise<boolean>;
  loadGame: (filename?: string) => Promise<boolean>;
  deleteGame: (filename: string) => Promise<boolean>;
  listSaves: () => Promise<string[]>;
}

export const useGameStore = create<GameStore>((set, get) => ({
  gameState: createInitialGameState(),
  lastSaveMessage: null,

  setGameState: (state) => set({ gameState: state }),

  updateUnit: (unitId, updates) => {
    set((state) => ({
      gameState: {
        ...state.gameState,
        units: state.gameState.units.map((unit) =>
          unit.id === unitId ? { ...unit, ...updates } : unit
        ),
      },
    }));
  },

  loadPlaceholderCharacters: () => {
    set((state) => ({
      gameState: {
        ...state.gameState,
        units: [...PLACEHOLDER_CHARACTERS],
      },
      lastSaveMessage: `Loaded placeholder cast (${PLACEHOLDER_CHARACTERS.length} units)`,
    }));
  },

  clearSaveMessage: () => set({ lastSaveMessage: null }),

  saveGameAutosave: async () => {
    try {
      const payload = toSavePayload(get().gameState);
      await invoke('save_game_autosave', { state: payload });
      const normalized = normalizeGameState(payload);
      set({
        gameState: normalized,
        lastSaveMessage: `Autosave successful (v${SAVE_VERSION})`,
      });
      console.log('✅ Autosave successful');
      return true;
    } catch (err) {
      const msg = `Autosave failed: ${err}`;
      console.error(msg);
      set({ lastSaveMessage: msg });
      return false;
    }
  },

  saveGameManual: async (filename: string) => {
    try {
      const payload = toSavePayload(get().gameState);
      await invoke('save_game_manual', {
        filename,
        state: payload,
      });
      const normalized = normalizeGameState(payload);
      set({
        gameState: normalized,
        lastSaveMessage: `Saved as: ${filename} (v${SAVE_VERSION})`,
      });
      console.log(`✅ Saved as: ${filename}`);
      return true;
    } catch (err) {
      const msg = `Failed to save as ${filename}: ${err}`;
      console.error(msg);
      set({ lastSaveMessage: msg });
      return false;
    }
  },

  loadGame: async (filename?: string) => {
    try {
      let loaded: Record<string, unknown>;

      if (filename) {
        loaded = await invoke<Record<string, unknown>>('load_game', { filename });
        console.log(`✅ Loaded: ${filename}`);
      } else {
        loaded = await invoke<Record<string, unknown>>('load_game');
        console.log('✅ Loaded autosave');
      }

      const normalized = normalizeGameState(loaded);
      set({
        gameState: normalized,
        lastSaveMessage: filename
          ? `Loaded: ${filename} (v${normalized.saveVersion}, ${normalized.units.length} units)`
          : `Loaded autosave (v${normalized.saveVersion}, ${normalized.units.length} units)`,
      });
      return true;
    } catch (err) {
      // No autosave yet is common on first run — keep current state
      const msg = filename
        ? `Load failed (${filename}): ${err}`
        : `Autosave load skipped: ${err}`;
      console.warn(msg);
      // Only surface as an error message when a specific file was requested
      if (filename) {
        set({ lastSaveMessage: msg });
      }
      return false;
    }
  },

  deleteGame: async (filename: string) => {
    try {
      await invoke('delete_game', { filename });
      set({ lastSaveMessage: `Deleted: ${filename}` });
      console.log(`✅ Deleted: ${filename}`);
      return true;
    } catch (err) {
      const msg = `Failed to delete ${filename}: ${err}`;
      console.error(msg);
      set({ lastSaveMessage: msg });
      return false;
    }
  },

  listSaves: async () => {
    try {
      return await invoke<string[]>('list_saves');
    } catch (err) {
      console.error('Failed to list saves:', err);
      return [];
    }
  },
}));
