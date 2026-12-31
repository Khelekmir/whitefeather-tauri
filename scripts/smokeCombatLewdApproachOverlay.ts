/**
 * Smoke: synthesized combat-lewd approach victim overlay tones.
 * Run: npx tsx scripts/smokeCombatLewdApproachOverlay.ts
 */
import { expandCombatApproachStyle } from '../src/data/combat/combatLewdApproaches.ts';
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import {
  pickApproachOverlayTone,
  synthesizeCombatApproachVictimOverlay,
  compileApproachOverlayDrivers,
} from '../src/utils/combat/combatLewdApproachOverlay.ts';
import { createEncounterArousalState } from '../src/utils/lewd/encounterArousal.ts';
import type { BondSnapshot } from '../src/utils/lewd/intimacyBond.ts';
import { setEmotion } from '../src/utils/social/emotionState.ts';
import {
  createCombatLewdSession,
  telegraphCombatLewdIntent,
} from '../src/utils/combat/combatLewdSession.ts';
import { resolveCombatLewdAccommodate } from '../src/utils/combat/combatLewdResolve.ts';
import {
  beginForcePostureAttempt,
  resolveForcePostureAccommodate,
} from '../src/utils/combat/forcePosture.ts';
import { buildSubdueHold } from '../src/utils/combat/subdueHold.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById };
}

function expose(f: ReturnType<typeof fighter>) {
  const next = structuredClone(f);
  for (const slot of ['underwear', 'leg', 'shirt', 'undershirt'] as const) {
    const id = next.unit.equipment?.[slot];
    if (!id || !next.itemsById[id]) continue;
    const item = next.itemsById[id];
    item.garmentState = {
      ...(item.garmentState ?? {}),
      macros: {
        ...(item.garmentState?.macros ?? {}),
        crotchAside: true,
        hemRaised: true,
        pulledDown: true,
      },
      displace: {
        ...(item.garmentState?.displace ?? {}),
        groin: 0.9,
        anus: 0.9,
      },
    };
    next.itemsById[id] = item;
  }
  return next;
}

const coldBond: BondSnapshot = {
  trust: 12,
  affection: 5,
  desire: 0,
  familiarity: 8,
  respect: 20,
  warmth: 0,
  desireHeat: 0,
  hurt: 10,
  irritation: 8,
  suspicion: 40,
  guilt: 0,
};

const warmBond: BondSnapshot = {
  trust: 70,
  affection: 65,
  desire: 40,
  familiarity: 50,
  respect: 55,
  warmth: 50,
  desireHeat: 20,
  hurt: 0,
  irritation: 0,
  suspicion: 0,
  guilt: 0,
};

const ambBase = fighter('unit_amberyl');
const expandCunni = expandCombatApproachStyle({
  styleId: 'cunni_intermittent_clit',
  intensity: 6,
});
assert(expandCunni && expandCunni.channels.length >= 2, 'expand cunni');

console.log('— loathing (cold + mid-high fear, low A; not total freeze) —');
{
  let victim = ambBase.unit;
  victim = setEmotion(victim, 'fear', 52);
  const arousal = createEncounterArousalState();
  arousal.arousal = 12;
  const overlay = synthesizeCombatApproachVictimOverlay({
    styleId: 'cunni_intermittent_clit',
    channels: expandCunni!.channels,
    victim,
    victimArousal: arousal,
    bond: coldBond,
    aggressorIsEnemy: true,
    pickSalt: 1,
  });
  assert(overlay, 'loathing overlay');
  assert(overlay!.tone === 'loathing', `loathing got ${overlay!.tone}`);
  assert(!overlay!.hitch, 'loathing no hitch');
  assert(!/loved|yes—|don’t stop/i.test(overlay!.prose), 'no pleasure claim');
  console.log(overlay!.tone, overlay!.prose);
}

console.log('— terror (extreme fear, low A) —');
{
  let victim = ambBase.unit;
  victim = setEmotion(victim, 'fear', 85);
  const arousal = createEncounterArousalState();
  arousal.arousal = 8;
  const overlay = synthesizeCombatApproachVictimOverlay({
    styleId: 'miss_steady_thrust',
    channels:
      expandCombatApproachStyle({ styleId: 'miss_steady_thrust', intensity: 7 })
        ?.channels ?? [],
    victim,
    victimArousal: arousal,
    bond: coldBond,
    aggressorIsEnemy: true,
    pickSalt: 2,
  });
  assert(overlay?.tone === 'terror', `terror got ${overlay?.tone}`);
  console.log(overlay!.tone, overlay!.prose);
}

console.log('— conflicted (half-afraid / half-excited) —');
{
  let victim = ambBase.unit;
  victim = setEmotion(victim, 'fear', 48);
  const arousal = createEncounterArousalState();
  arousal.arousal = 46;
  const overlay = synthesizeCombatApproachVictimOverlay({
    styleId: 'cunni_intermittent_clit',
    channels: expandCunni!.channels,
    victim,
    victimArousal: arousal,
    bond: warmBond,
    trustedAccommodate: false,
    aggressorBerserk: true,
    pickSalt: 3,
  });
  assert(overlay?.tone === 'conflicted', `conflicted got ${overlay?.tone}`);
  console.log(overlay!.tone, overlay!.prose);
}

console.log('— cruelFrustration (deny, low answered heat) —');
{
  let victim = ambBase.unit;
  victim = setEmotion(victim, 'fear', 25);
  const arousal = createEncounterArousalState();
  arousal.arousal = 30;
  const denyExpand = expandCombatApproachStyle({
    styleId: 'cunni_mean_deny',
    intensity: 5,
  });
  assert(denyExpand, 'deny expand');
  const overlay = synthesizeCombatApproachVictimOverlay({
    styleId: 'cunni_mean_deny',
    channels: denyExpand!.channels,
    victim,
    victimArousal: arousal,
    bond: warmBond,
    pickSalt: 4,
  });
  assert(
    overlay?.tone === 'cruelFrustration',
    `cruelFrustration got ${overlay?.tone}`
  );
  assert(!/don’t stop|ahh— yes/i.test(overlay!.prose), 'deny not seek');
  console.log(overlay!.tone, overlay!.prose);
}

console.log('— hitch (surprise anal + heat) —');
{
  let victim = ambBase.unit;
  victim = setEmotion(victim, 'fear', 22);
  const arousal = createEncounterArousalState();
  arousal.arousal = 52;
  const surprise = expandCombatApproachStyle({
    styleId: 'cunni_surprise_anal',
    intensity: 7,
  });
  assert(surprise, 'surprise expand');
  const overlay = synthesizeCombatApproachVictimOverlay({
    styleId: 'cunni_surprise_anal',
    channels: surprise!.channels,
    victim,
    victimArousal: arousal,
    bond: warmBond,
    trustedAccommodate: true,
    pickSalt: 5,
  });
  assert(overlay, 'hitch overlay');
  assert(
    overlay!.tone === 'reluctantHeat' || overlay!.tone === 'conflicted',
    `hitch tone ${overlay!.tone}`
  );
  assert(overlay!.hitch, 'expects hitch');
  // Single sentence — hitch replaces motion/voice, no second verdict line.
  assert(
    !overlay!.prose.includes('\n'),
    'single prose line'
  );
  console.log(overlay!.tone, '+hitch', overlay!.prose);
}

console.log('— endure default (forced, mid fear, low A) —');
{
  let victim = ambBase.unit;
  victim = setEmotion(victim, 'fear', 35);
  const arousal = createEncounterArousalState();
  arousal.arousal = 18;
  const drivers = compileApproachOverlayDrivers({
    style: expandCunni!.style,
    channels: expandCunni!.channels,
    victim,
    victimArousal: arousal,
    bond: coldBond,
    aggressorIsEnemy: false,
  });
  const tone = pickApproachOverlayTone(drivers);
  assert(tone === 'endure' || tone === 'loathing', `endure-ish got ${tone}`);
  console.log('drivers→', tone, {
    fear: drivers.fear01,
    A: drivers.arousal01,
    protest: drivers.protest01,
  });
}

console.log('— resolve path attaches overlay prose —');
{
  const amb = expose(fighter('unit_amberyl'));
  const sain = fighter('unit_sain');
  amb.unit = setEmotion(amb.unit, 'fear', 50);
  const hold = buildSubdueHold(amb, sain, 'chest');
  const attempt = beginForcePostureAttempt({
    aggressor: sain,
    victim: amb,
    aggressorSide: 'left',
    victimSide: 'right',
    intent: 'pinSupine',
    hold,
  });
  const fp = resolveForcePostureAccommodate(attempt);
  let session = createCombatLewdSession({
    attempt,
    resolve: fp,
    aggressorStance: 'supineCunniLower',
    aggressorSex: 'M',
    victimSex: 'F',
  });
  session = {
    ...session,
    victimArousal: {
      ...session.victimArousal,
      arousal: 44,
    },
  };
  session = telegraphCombatLewdIntent(session, {
    family: 'approach',
    styleId: 'cunni_surprise_anal',
    label: 'Surprise finger',
    intensity: 7,
    durationSeconds: 4,
    costSeconds: 4,
  });
  const out = resolveCombatLewdAccommodate({
    session,
    aggressor: sain,
    victim: amb,
    remainingSeconds: 10,
    bond: warmBond,
    trustedAccommodateArousal: true,
    aggressorBerserk: true,
  });
  assert(
    out.log.some((l) => l.includes('[victim-overlay]')),
    `overlay log: ${out.log.join(' | ')}`
  );
  assert(
    /Amberyl /.test(
      out.session.narrativeFacts.map((f) => f.text).join(' ')
    ),
    'narrative carries victim overlay prose'
  );
  console.log(
    out.log.filter((l) => l.includes('victim-overlay')).join('\n')
  );
}

console.log(
  JSON.stringify({
    ok: true,
  })
);
console.log('smokeCombatLewdApproachOverlay OK');
