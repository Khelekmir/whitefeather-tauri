/**
 * Session XP + giver technique (oral / penisPitch / fingerPitch).
 *
 * Usage: npx tsx scripts/smokeSexualTechnique.ts
 */

import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import type { LewdChannel } from '../src/utils/lewd/lewdChannels.ts';
import {
  practice01FromSessions,
  techniqueKeyForGiverChannel,
  techniqueMult,
  techniquePractice01,
} from '../src/utils/lewd/sexualTechnique.ts';
import { LEWD_TUNING as T } from '../src/utils/lewd/lewdTuning.ts';

function main(): void {
  console.log('=== Sexual technique / session XP smoke ===\n');

  const S = T.orificePlay.sexualTechnique;
  const half = S.halfLifeSessions;
  console.log('Session curve (half-life', half, '):');
  for (const n of [0, 4, 8, 12, 16, 24, 40]) {
    const p = practice01FromSessions(n, half);
    const m = S.multAtZero + (S.multAtFull - S.multAtZero) * p;
    console.log(
      `  ${String(n).padStart(2)} sessions → practice01=${p.toFixed(3)}  tech×${m.toFixed(3)}${n === 16 ? '  ← “significant”' : ''}`
    );
  }

  const florina = getDetailedCharacter('unit_florina')!;
  const amberyl = getDetailedCharacter('unit_amberyl')!;
  const dorcas = getDetailedCharacter('unit_dorcas')!;
  const sain = getDetailedCharacter('unit_sain')!;

  const fOral = florina.lewdStats.static.experience.oralPitchFemale.encounters;
  const aOral = amberyl.lewdStats.static.experience.oralPitchFemale.encounters;
  console.log(`\nFlorina oralPitchFemale sessions=${fOral}`);
  console.log(`Amberyl oralPitchFemale sessions=${aOral}`);
  console.log(
    `Florina tech×${techniqueMult(florina, 'oralPitchFemale').toFixed(3)}  practice01=${techniquePractice01(florina, 'oralPitchFemale').toFixed(3)}`
  );
  console.log(
    `Amberyl tech×${techniqueMult(amberyl, 'oralPitchFemale').toFixed(3)}  practice01=${techniquePractice01(amberyl, 'oralPitchFemale').toFixed(3)}`
  );

  const fTech = techniqueMult(florina, 'oralPitchFemale');
  const aTech = techniqueMult(amberyl, 'oralPitchFemale');
  console.log(`\nPleasure mult gap (tech×): Florina ${fTech.toFixed(3)} vs Amberyl ${aTech.toFixed(3)}`);
  console.log(`  relative ${(fTech / Math.max(0.01, aTech)).toFixed(2)}×`);

  const dPenis = dorcas.lewdStats.static.experience.penisPitch.encounters;
  const sPenis = sain.lewdStats.static.experience.penisPitch.encounters;
  const aPenis = amberyl.lewdStats.static.experience.penisPitch.encounters;
  console.log(`\nDorcas penisPitch sessions=${dPenis} tech×${techniqueMult(dorcas, 'penisPitch').toFixed(3)}`);
  console.log(`Sain   penisPitch sessions=${sPenis} tech×${techniqueMult(sain, 'penisPitch').toFixed(3)}`);
  console.log(`Amberyl penisPitch sessions=${aPenis} tech×${techniqueMult(amberyl, 'penisPitch').toFixed(3)}`);
  console.log(
    `Florina fingerPitch sessions=${florina.lewdStats.static.experience.fingerPitch.encounters} tech×${techniqueMult(florina, 'fingerPitch').toFixed(3)}`
  );

  const shaftVaginal: LewdChannel = {
    actorPart: 'penisShaft',
    actionId: 'thrust',
    targetPart: 'vaginaDeep',
    intensity: 5,
  };
  const fingerClit: LewdChannel = {
    actorPart: 'handFinger',
    actionId: 'fingerStroke',
    targetPart: 'clitoris',
    intensity: 4,
  };
  const lickClit: LewdChannel = {
    actorPart: 'tongue',
    actionId: 'lick',
    targetPart: 'clitoris',
    intensity: 4,
  };

  console.log('\nChannel → technique key:');
  console.log(
    `  penisShaft thrust vaginaDeep (F) → ${techniqueKeyForGiverChannel(shaftVaginal, 'F')}`
  );
  console.log(
    `  handFinger stroke clitoris (F) → ${techniqueKeyForGiverChannel(fingerClit, 'F')}`
  );
  console.log(
    `  tongue lick clitoris (F) → ${techniqueKeyForGiverChannel(lickClit, 'F')}`
  );

  let fail = false;
  if (!(fOral >= 12)) {
    console.error('FAIL: Florina should have significant oralPitchFemale sessions (≥12).');
    fail = true;
  }
  if (!(fTech > aTech + 0.15)) {
    console.error('FAIL: Florina technique mult should clearly beat Amberyl.');
    fail = true;
  }
  if (!(fTech >= 1.1)) {
    console.error('FAIL: “significant” (~16 sessions) should land tech× ≥ 1.10.');
    fail = true;
  }
  if (!(dPenis >= 16 && techniqueMult(dorcas, 'penisPitch') > techniqueMult(sain, 'penisPitch'))) {
    console.error('FAIL: Dorcas penisPitch should be significant and beat Sain.');
    fail = true;
  }
  if (!(sPenis >= 8 && techniqueMult(sain, 'penisPitch') > techniqueMult(amberyl, 'penisPitch') + 0.1)) {
    console.error('FAIL: Sain penisPitch should beat novice Amberyl.');
    fail = true;
  }
  if (techniqueKeyForGiverChannel(shaftVaginal, 'F') !== 'penisPitch') {
    console.error('FAIL: shaft thrust should map to penisPitch.');
    fail = true;
  }
  if (techniqueKeyForGiverChannel(fingerClit, 'F') !== 'fingerPitch') {
    console.error('FAIL: finger on clitoris should map to fingerPitch (subsumed manual).');
    fail = true;
  }
  if (techniqueKeyForGiverChannel(lickClit, 'F') !== 'oralPitchFemale') {
    console.error('FAIL: oral on clitoris should map to oralPitchFemale.');
    fail = true;
  }
  if (!(florina.lewdStats.static.experience.fingerPitch.encounters >= 8)) {
    console.error('FAIL: Florina should have authored fingerPitch from Whitewing digital play.');
    fail = true;
  }
  // Nested merge: partial experience authoring must still supply defaults.
  if (amberyl.lewdStats.static.experience.penisPitch == null) {
    console.error('FAIL: default units must have penisPitch ledger.');
    fail = true;
  }

  console.log(fail ? '\nDone with FAIL.' : '\nDone (assertions passed).');
  if (fail) process.exitCode = 1;
}

main();
