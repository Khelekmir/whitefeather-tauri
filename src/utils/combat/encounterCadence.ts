import { getWeaponTypeInfo } from '../../data/combat/weaponTypes';
import { COMBAT_TUNING } from './combatTuning';
import { roundToThousandths } from './penalties';

const E = () => COMBAT_TUNING.encounter;

export type EncounterCadenceRole = 'attacker' | 'defender';

export interface EncounterCadenceInput {
  speed: number;
  reflex: number;
  weaponType: string;
  /** 0–1 weapon-arm integrity (limbAttack). */
  armIntegrity: number;
  /** staminaCurrent / staminaCap (0–1). */
  staminaRatio: number;
  /** Blood→stamina effectiveness mult (1 = full). */
  bloodStamina: number;
  twoHanded?: boolean;
  sizeFactor?: number;
  /**
   * Cannot-stand period mult (both legs broken, unmounted). Default 1.
   * Lengthens cadence when the fighter has no standing leverage.
   */
  cannotStandPeriodMult?: number;
}

export interface AttackPeriodBreakdown {
  basePeriod: number;
  statMult: number;
  conditionMult: number;
  weightMult: number;
  cannotStandMult: number;
  period: number;
  role: EncounterCadenceRole;
  weaponType: string;
}

export function basePeriodForWeapon(weaponType: string): number {
  const table = E().basePeriodByWeaponType;
  return table[weaponType] ?? E().basePeriodDefault;
}

/**
 * Higher SPD/Reflex → lower mult (faster cadence).
 * Attacker is SPD-heavy; defender counter period is Reflex-heavy.
 */
export function encounterStatMult(
  speed: number,
  reflex: number,
  role: EncounterCadenceRole
): number {
  const e = E();
  const w = role === 'attacker' ? e.attacker : e.defender;
  const pivot = Math.max(1, e.statPivot);
  const spd = Math.max(1, speed) / pivot;
  const ref = Math.max(1, reflex) / pivot;
  const effective = Math.max(
    0.35,
    w.speedWeight * spd + w.reflexWeight * ref
  );
  const raw = 1 / effective;
  return roundToThousandths(
    Math.max(e.statMultMin, Math.min(e.statMultMax, raw))
  );
}

/**
 * Injury / fatigue lengthens period. Healthy score ≈ 1 → mult 1.
 */
export function encounterConditionMult(
  armIntegrity: number,
  staminaRatio: number,
  bloodStamina: number
): number {
  const c = E().condition;
  const arm = Math.max(0, Math.min(1, armIntegrity));
  const stam = Math.max(0, Math.min(1, staminaRatio));
  const blood = Math.max(0, Math.min(1, bloodStamina));
  const score = Math.max(
    c.scoreFloor,
    Math.pow(arm, c.armExp) *
      Math.pow(stam, c.staminaExp) *
      Math.pow(blood, c.bloodExp)
  );
  // score 1 → 1; score → 0 → maxSlowdown
  const mult = 1 + (c.maxSlowdown - 1) * (1 - score);
  return roundToThousandths(Math.max(1, mult));
}

export function encounterWeightMult(
  sizeFactor: number,
  twoHanded: boolean
): number {
  const e = E();
  const size = Math.max(0.25, sizeFactor);
  let mult = 1 + (size - 1) * e.weightScale;
  if (twoHanded) mult += e.twoHandBonus;
  return roundToThousandths(Math.max(0.75, mult));
}

export function calcAttackPeriod(
  input: EncounterCadenceInput,
  role: EncounterCadenceRole
): AttackPeriodBreakdown {
  const e = E();
  const weaponType = input.weaponType || 'unequipped';
  const info = getWeaponTypeInfo(weaponType);
  const sizeFactor = input.sizeFactor ?? info.sizeFactor ?? 1;
  const twoHanded = input.twoHanded ?? info.twoHanded ?? false;

  const basePeriod = basePeriodForWeapon(weaponType);
  const statMult = encounterStatMult(input.speed, input.reflex, role);
  const conditionMult = encounterConditionMult(
    input.armIntegrity,
    input.staminaRatio,
    input.bloodStamina
  );
  const weightMult = encounterWeightMult(sizeFactor, twoHanded);
  const cannotStandMult = Math.max(
    1,
    input.cannotStandPeriodMult ?? 1
  );

  let period =
    basePeriod * statMult * conditionMult * weightMult * cannotStandMult;
  const typeFloor = e.periodFloorByWeaponType[weaponType];
  const floor = Math.max(e.periodMin, typeFloor ?? e.periodMin);
  period = Math.max(floor, Math.min(e.periodMax, period));

  return {
    basePeriod,
    statMult,
    conditionMult,
    weightMult,
    cannotStandMult: roundToThousandths(cannotStandMult),
    period: roundToThousandths(period),
    role,
    weaponType,
  };
}

/**
 * How many lands fit in T with period P.
 * Lands at P, 2P, … nP with n = floor(T/P); always at least 1.
 */
export function countLandsInWindow(
  remainingSeconds: number,
  period: number
): number {
  const T = Math.max(0, remainingSeconds);
  const P = Math.max(1e-6, period);
  return Math.max(1, Math.floor(T / P));
}

/**
 * Per-swing period mult in [1−jitter, 1+jitter] (up to ±periodJitter).
 * Interval = P × mult. No rng (or jitter ≤ 0) → 1 (metronomic).
 */
export function encounterSwingPeriodMult(rng?: () => number): number {
  const jitter = E().periodJitter;
  if (!rng || !(jitter > 0)) return 1;
  const u = rng() * 2 - 1; // [-1, 1]
  return roundToThousandths(1 + u * jitter);
}

/** Next gap: P × (1 ± up to periodJitter), independent per attack. */
export function encounterSwingInterval(
  period: number,
  rng?: () => number
): number {
  const P = Math.max(1e-6, period);
  const mult = Math.max(0.05, encounterSwingPeriodMult(rng));
  return roundToThousandths(P * mult);
}

/**
 * Logical land times for an opener whose clock starts at 0:
 * k·P for k = 1..n (includes T when T/P is exact).
 * If floor(T/P) === 0, still returns one land at min(P, T).
 * With `rng`, each gap is P × (1 ± up to periodJitter) so offsets stay irregular.
 */
export function landTimesInWindow(
  remainingSeconds: number,
  period: number,
  rng?: () => number
): number[] {
  const T = Math.max(0, remainingSeconds);
  const P = Math.max(1e-6, period);
  if (!rng || !(E().periodJitter > 0)) {
    const n = Math.floor(T / P);
    if (n <= 0) {
      return [roundToThousandths(Math.min(P, T > 0 ? T : P))];
    }
    const times: number[] = [];
    for (let k = 1; k <= n; k++) {
      times.push(roundToThousandths(k * P));
    }
    return times;
  }

  const times: number[] = [];
  let t = 0;
  for (let i = 0; i < 64; i++) {
    t = roundToThousandths(t + encounterSwingInterval(P, rng));
    if (t > T + 1e-9) break;
    times.push(t);
  }
  if (times.length === 0) {
    return [roundToThousandths(Math.min(P, T > 0 ? T : P))];
  }
  return times;
}

/**
 * Defender (or any side) lands after `origin` with their own period:
 * origin + k·P for k = 1.. while ≤ T.
 */
export function landTimesAfterOrigin(
  remainingSeconds: number,
  period: number,
  origin: number
): number[] {
  const T = Math.max(0, remainingSeconds);
  const P = Math.max(1e-6, period);
  const times: number[] = [];
  if (origin >= T) return times;
  let k = 1;
  while (true) {
    const t = roundToThousandths(origin + k * P);
    if (t > T + 1e-9) break;
    times.push(t);
    k += 1;
    if (k > 64) break;
  }
  return times;
}

/**
 * Extra delay before a defender’s first land: max(minSeconds, fraction × P).
 * P=4 → 1.2; P=2 → 1.0 (minSeconds floor).
 */
export function defenderFirstDelaySeconds(period: number): number {
  const d = E().defenderFirstDelay;
  const P = Math.max(1e-6, period);
  return roundToThousandths(
    Math.max(d.minSeconds, d.periodFraction * P)
  );
}

/**
 * Defender lands from encounter start: k·P + delay for k = 1.. while ≤ T
 * (first land at P + delay). If that first land is past T, returns [].
 * With `rng`, each gap after the fixed first-delay offset is
 * P × (1 ± up to periodJitter).
 */
export function landTimesWithFirstDelay(
  remainingSeconds: number,
  period: number,
  firstDelaySeconds: number,
  rng?: () => number
): number[] {
  const T = Math.max(0, remainingSeconds);
  const P = Math.max(1e-6, period);
  const delay = Math.max(0, firstDelaySeconds);
  if (!rng || !(E().periodJitter > 0)) {
    const times: number[] = [];
    let k = 1;
    while (true) {
      const t = roundToThousandths(k * P + delay);
      if (t > T + 1e-9) break;
      times.push(t);
      k += 1;
      if (k > 64) break;
    }
    return times;
  }

  const times: number[] = [];
  // First gap still includes the opener delay: delay + jittered P.
  let t = roundToThousandths(delay + encounterSwingInterval(P, rng));
  for (let i = 0; i < 64; i++) {
    if (t > T + 1e-9) break;
    times.push(t);
    t = roundToThousandths(t + encounterSwingInterval(P, rng));
  }
  return times;
}
