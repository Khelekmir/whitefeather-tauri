import type { AttackTargetKey } from '../../data/combat/attackTargets';
import {
  AIM_TARGET_LINE,
  ALL_AIM_TARGETS,
  getFightingStyle,
  type FightingStyleId,
} from '../../data/combat/fightingStyles';
import { COMBAT_TUNING } from './combatTuning';
import { roundToThousandths } from './penalties';

export interface PickCounterAimInput {
  fightingStyleId?: FightingStyleId | null;
  /** Aim currently landing on this defender (Player’s selected target). */
  incomingAim: AttackTargetKey;
  /**
   * Optional wisdom — lightly raises effective discipline for tactical styles.
   * Ignored when style discipline is already near floor (hopeless / brigand).
   */
  wisdom?: number;
  rng?: () => number;
}

export interface PickCounterAimResult {
  aim: AttackTargetKey;
  incomingLine: 'high' | 'mid' | 'low';
  styleId: FightingStyleId;
  discipline: number;
  /** Final sampling weights after discipline blend. */
  weights: Record<AttackTargetKey, number>;
  reason: string;
}

function effectiveDiscipline(
  styleDiscipline: number,
  wisdom: number | undefined
): number {
  const t = COMBAT_TUNING.fightingStyle;
  let d = Math.max(0, Math.min(1, styleDiscipline));
  if (wisdom != null && d >= t.wisdomDisciplineFloor) {
    const w = Math.max(1, wisdom);
    const pivot = Math.max(1, t.wisdomPivot);
    const wisdomEase = 0.75 + 0.35 * Math.min(1.25, w / pivot);
    d = Math.max(0, Math.min(1, d * wisdomEase));
  }
  return roundToThousandths(d);
}

/**
 * Weighted pick of a counter-attack aim from fighting style + exposure react.
 * High discipline → style/exposure matrix; low → near-uniform haphazard.
 */
export function pickCounterAim(
  input: PickCounterAimInput
): PickCounterAimResult {
  const style = getFightingStyle(input.fightingStyleId);
  const incomingLine = AIM_TARGET_LINE[input.incomingAim] ?? 'mid';
  const react = style.exposureReact[incomingLine] ?? {};
  const reactScale = COMBAT_TUNING.fightingStyle.exposureReactScale;
  const floor = COMBAT_TUNING.fightingStyle.aimWeightFloor;
  const discipline = effectiveDiscipline(style.discipline, input.wisdom);
  const rng = input.rng ?? Math.random;

  const styleWeights: Record<AttackTargetKey, number> = {
    head: 0,
    chest: 0,
    stomach: 0,
    armLeft: 0,
    armRight: 0,
    groin: 0,
    legLeft: 0,
    legRight: 0,
  };

  for (const aim of ALL_AIM_TARGETS) {
    const bias = style.counterBias[aim] ?? 0;
    const exposure = (react[aim] ?? 0) * reactScale;
    styleWeights[aim] = Math.max(floor, bias + exposure);
  }

  const uniform = 1;
  const weights: Record<AttackTargetKey, number> = { ...styleWeights };
  let sum = 0;
  for (const aim of ALL_AIM_TARGETS) {
    const blended =
      (1 - discipline) * uniform + discipline * styleWeights[aim];
    weights[aim] = Math.max(floor, blended);
    sum += weights[aim];
  }

  let roll = rng() * sum;
  let picked: AttackTargetKey = 'chest';
  for (const aim of ALL_AIM_TARGETS) {
    roll -= weights[aim];
    if (roll <= 0) {
      picked = aim;
      break;
    }
  }

  const top = [...ALL_AIM_TARGETS].sort(
    (a, b) => weights[b] - weights[a]
  )[0];
  const reason =
    discipline < 0.25
      ? `${style.label} haphazard counter → ${picked}`
      : `${style.label} vs ${input.incomingAim} (${incomingLine}) → ${picked}` +
        (top === picked ? ' (favored)' : ` (favored ${top})`);

  return {
    aim: picked,
    incomingLine,
    styleId: style.id,
    discipline,
    weights,
    reason,
  };
}

/** Additive miss-chance from style boon/bane for a chosen aim. */
export function fightingStyleAimMissMod(
  fightingStyleId: FightingStyleId | null | undefined,
  aim: AttackTargetKey
): number {
  const style = getFightingStyle(fightingStyleId);
  const raw = style.aimMissMod[aim] ?? 0;
  const t = COMBAT_TUNING.fightingStyle;
  return roundToThousandths(
    Math.max(t.aimMissModMin, Math.min(t.aimMissModMax, raw))
  );
}
