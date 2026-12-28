import type { AttackTargetKey } from '../../data/combat/attackTargets';
import type { EncounterQteBeatSpec } from '../../components/EncounterRhythmQteSequence';
import {
  combinationPrimaryAim,
  getCombinationAttack,
  type CombinationAttackDef,
  type CombinationAttackId,
} from '../../data/combat/combinationAttacks';
import {
  canParryWith,
  scaleDefenseRhythmWindow,
} from './defenseRhythm';
import { calcDefenseChancesVsAttacker } from './calcDefenseChances';
import {
  qteStartTime,
  type EncounterSchedule,
} from './combatEncounterSchedule';
import type { FighterState } from './resolveBasicAttack';
import type { RhythmWindow } from './attackRhythm';
import { pickCounterAim } from './pickCounterAim';

export interface BuildEncounterQteBeatsInput {
  schedule: EncounterSchedule;
  /** Player (left) — opens the exchange. */
  attacker: FighterState;
  /** NPC (right) — counters. */
  defender: FighterState;
  /** Player’s selected aim (used when no combo; also NPC exposure fallback). */
  aim: AttackTargetKey;
  /** Player attack collapse window (stance + competence + period). */
  attackWindow: RhythmWindow;
  /** Optional combination attack — expands each attacker land into multi-aim QTEs. */
  combinationAttackId?: CombinationAttackId | null;
  rng?: () => number;
}

export interface BuildEncounterQteBeatsResult {
  beats: EncounterQteBeatSpec[];
  /** One pick per defender (NPC) counter swing, for lab logging. */
  counterPicks: Array<{
    swingIndex: number;
    aim: AttackTargetKey;
    reason: string;
    discipline: number;
  }>;
  /** Combo used for Player attack beats, if any. */
  combination: CombinationAttackDef | null;
}

function pushAttackBeat(
  beats: EncounterQteBeatSpec[],
  opts: {
    id: string;
    landTime: number;
    startAtMs: number;
    attackWindow: RhythmWindow;
    npcDefenseZones: { dodge: number; parry: number };
    swingIndex: number;
    aim: AttackTargetKey;
    combo?: CombinationAttackDef;
    comboStrikeIndex?: number;
  }
) {
  const { combo, comboStrikeIndex } = opts;
  beats.push({
    id: opts.id,
    kind: 'attack',
    side: 'friendly',
    landTime: opts.landTime,
    startAtMs: opts.startAtMs,
    rhythmWindow: opts.attackWindow,
    npcDefenseZones: opts.npcDefenseZones,
    swingIndex: opts.swingIndex,
    aim: opts.aim,
    ...(combo && comboStrikeIndex != null
      ? {
          comboId: combo.id,
          comboStrikeIndex,
          comboStrikeCount: combo.strikes.length,
        }
      : {}),
  });
}

/**
 * Build staggered physical QTE beats for one encounter overlay.
 * Friendly attacks = blue; enemy counters = red defense squares.
 * Combination attacks expand each attacker schedule land into multiple
 * aim QTEs on the same clock (delaySeconds between strikes).
 */
export function buildEncounterQteBeats(
  input: BuildEncounterQteBeatsInput
): BuildEncounterQteBeatsResult {
  const {
    schedule,
    attacker,
    defender,
    aim,
    attackWindow,
    combinationAttackId,
    rng,
  } = input;
  const combo = getCombinationAttack(combinationAttackId);
  const chances = calcDefenseChancesVsAttacker(defender, attacker);
  const canParry = canParryWith(attacker.unit, attacker.itemsById);
  const incomingPeriod = schedule.defenderPeriod;
  /** Exposure for NPC counters: combo primary aim, else lab aim. */
  const exposureAim = combo ? combinationPrimaryAim(combo) : aim;

  const dodgeBuilt = scaleDefenseRhythmWindow({
    verb: 'dodge',
    defender: attacker.unit,
    itemsById: attacker.itemsById,
    attacker: defender.unit,
    attackerItemsById: defender.itemsById,
    attackPeriodSeconds: incomingPeriod,
  });
  const parryBuilt = scaleDefenseRhythmWindow({
    verb: 'parry',
    defender: attacker.unit,
    itemsById: attacker.itemsById,
    attacker: defender.unit,
    attackerItemsById: defender.itemsById,
    attackPeriodSeconds: incomingPeriod,
  });

  const beats: EncounterQteBeatSpec[] = [];
  const counterPicks: BuildEncounterQteBeatsResult['counterPicks'] = [];
  const styleId = defender.unit.combatStats.fightingStyleId;
  const wisdom = defender.unit.combatStats.base.wisdom;
  const T = schedule.remainingSeconds;

  for (const ev of schedule.events) {
    if (ev.side === 'attacker') {
      if (combo) {
        combo.strikes.forEach((strike, strikeIndex) => {
          const landTime = ev.landTime + strike.delaySeconds;
          // Allow finishing a combo slightly past T when the parent land is in-window.
          if (landTime > T + 1.01) return;
          const startAtMs = Math.round(
            qteStartTime(landTime, attackWindow.durationMs) * 1000
          );
          pushAttackBeat(beats, {
            id: `${ev.id}-c${strikeIndex}`,
            landTime,
            startAtMs,
            attackWindow,
            npcDefenseZones: { dodge: chances.dodge, parry: chances.parry },
            swingIndex: ev.index,
            aim: strike.aim,
            combo,
            comboStrikeIndex: strikeIndex,
          });
        });
      } else {
        const startAtMs = Math.round(
          qteStartTime(ev.landTime, attackWindow.durationMs) * 1000
        );
        pushAttackBeat(beats, {
          id: ev.id,
          landTime: ev.landTime,
          startAtMs,
          attackWindow,
          npcDefenseZones: { dodge: chances.dodge, parry: chances.parry },
          swingIndex: ev.index,
          aim,
        });
      }
    } else {
      const pick = pickCounterAim({
        fightingStyleId: styleId,
        incomingAim: exposureAim,
        wisdom,
        rng,
      });
      counterPicks.push({
        swingIndex: ev.index,
        aim: pick.aim,
        reason: pick.reason,
        discipline: pick.discipline,
      });
      const defWindow = dodgeBuilt.window;
      const startAtMs = Math.round(
        qteStartTime(ev.landTime, defWindow.durationMs) * 1000
      );
      beats.push({
        id: ev.id,
        kind: 'defend',
        side: 'enemy',
        landTime: ev.landTime,
        startAtMs,
        rhythmWindow: defWindow,
        defenseInput: {
          canParry,
          dodgeWindow: dodgeBuilt.window,
          parryWindow: parryBuilt.window,
        },
        swingIndex: ev.index,
        aim: pick.aim,
      });
    }
  }

  return {
    beats: beats.sort(
      (a, b) => a.startAtMs - b.startAtMs || a.landTime - b.landTime
    ),
    counterPicks,
    combination: combo,
  };
}

/**
 * Build a lab-only combo sequence (no NPC counters) starting immediately.
 * First strike opens at t=0; later strikes stagger by delaySeconds on the same clock.
 */
export function buildComboLabBeats(opts: {
  combo: CombinationAttackDef;
  attackWindow: RhythmWindow;
  npcDefenseZones: { dodge: number; parry: number };
}): EncounterQteBeatSpec[] {
  const { combo, attackWindow, npcDefenseZones } = opts;
  const durationSec = attackWindow.durationMs / 1000;
  const beats: EncounterQteBeatSpec[] = [];
  combo.strikes.forEach((strike, strikeIndex) => {
    const landTime = durationSec + strike.delaySeconds;
    const startAtMs = Math.round(strike.delaySeconds * 1000);
    pushAttackBeat(beats, {
      id: `lab-combo-${combo.id}-${strikeIndex}`,
      landTime,
      startAtMs,
      attackWindow,
      npcDefenseZones,
      swingIndex: 0,
      aim: strike.aim,
      combo,
      comboStrikeIndex: strikeIndex,
    });
  });
  return beats;
}
