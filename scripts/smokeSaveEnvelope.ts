/**
 * Smoke: save envelope normalize + toSavePayload round-trip
 * (no Tauri — pure TS). Run: npx tsx scripts/smokeSaveEnvelope.ts
 */
import assert from 'node:assert/strict';
import { SAVE_VERSION } from '../src/types/game';
import {
  normalizeGameState,
  toSavePayload,
} from '../src/store/gameStore';

function main() {
  // Legacy save (no version, inventory alias, no weather)
  const legacy = normalizeGameState({
    chapter: 2,
    turn: 5,
    phase: 'campfire',
    mapId: 'prologue',
    units: [{ id: 'unit_lyn', name: 'Lyn', sex: 'F', class: 'Lord', level: 1, hp: 20, maxHp: 20, allegiance: 'player' }],
    gold: 50,
    inventory: ['old-item'],
    storyFlags: { intro: true },
    lastAutosave: '2025-01-01T00:00:00.000Z',
  } as never);

  assert.equal(legacy.saveVersion, 0, 'legacy → saveVersion 0');
  assert.equal(legacy.savedAt, '2025-01-01T00:00:00.000Z');
  assert.deepEqual(legacy.caravan, ['old-item']);
  assert.ok(legacy.worldWeather, 'default weather filled');
  assert.equal(legacy.units[0]?.name, 'Lyn');

  // Unknown top-level keys fold into extensions
  const withFuture = normalizeGameState({
    ...legacy,
    saveVersion: 1,
    futureLabBlob: { wounds: 3 },
    detailedScratch: ['a'],
  } as never);
  assert.deepEqual(withFuture.extensions?.futureLabBlob, { wounds: 3 });
  assert.deepEqual(withFuture.extensions?.detailedScratch, ['a']);

  // Payload flattens extensions + stamps current version
  const payload = toSavePayload(withFuture);
  assert.equal(payload.saveVersion, SAVE_VERSION);
  assert.equal(typeof payload.savedAt, 'string');
  assert.deepEqual(payload.futureLabBlob, { wounds: 3 });
  assert.equal(payload.extensions, undefined, 'extensions flattened away on write');
  assert.ok(
    payload.worldWeather && typeof payload.worldWeather === 'object',
    'worldWeather on disk'
  );

  // Round-trip through normalize again
  const again = normalizeGameState(payload as never);
  assert.equal(again.saveVersion, SAVE_VERSION);
  assert.deepEqual(again.extensions?.futureLabBlob, { wounds: 3 });
  assert.equal(again.chapter, 2);

  // Nested extensions bag merges with top-level unknowns
  const nested = normalizeGameState({
    chapter: 1,
    extensions: { keepMe: true },
    alsoTop: 9,
  } as never);
  assert.equal(nested.extensions?.keepMe, true);
  assert.equal(nested.extensions?.alsoTop, 9);

  console.log('smokeSaveEnvelope: ok');
}

main();
