/**
 * Combat status snapshot + diff → narrative events.
 * Gameplay mutates units; narrative derives from before/after snapshots.
 */
import {
  BODY_PARTS,
  formatBodyPartLabel,
  type BodyPartId,
  type Unit as DetailedUnit,
} from '../../types/characters';
import {
  getBloodStatus,
  type BloodLossClass,
} from './bloodVolume';
import { COMBAT_TUNING } from './combatTuning';
import {
  getExternalBleedIntensity,
  getInternalBleedIntensity,
} from './deriveHealthPool';
import { assessBrokenLegs } from './effectiveMovement';
import { highestTrauma, type TraumaLevel } from './traumaFlags';

export interface CombatStatusSnapshot {
  bloodLossClass: BloodLossClass;
  incapacitated: boolean;
  leftLegBroken: boolean;
  rightLegBroken: boolean;
  brokenLegCount: 0 | 1 | 2;
  cannotStand: boolean;
  mounted: boolean;
  /** Parts currently at trauma `broken`. */
  brokenParts: BodyPartId[];
  /** Parts at/above heavy-bleed intensity (ext or int). */
  heavyBleedParts: BodyPartId[];
  traumaByPart: Partial<Record<BodyPartId, TraumaLevel>>;
}

export type CombatStatusEventKind =
  | 'partBroken'
  | 'partHeavyBleed'
  | 'bloodLossClass'
  | 'cannotStand'
  | 'incapacitated';

export type CombatStatusActorSide = 'player' | 'npc';

export interface CombatStatusEvent {
  side: CombatStatusActorSide;
  kind: CombatStatusEventKind;
  /** Body part for partBroken / partHeavyBleed. */
  part?: BodyPartId;
  /** True when partBroken coincides with (or already has) heavy bleed. */
  heavyBleed?: boolean;
  fromClass?: BloodLossClass;
  toClass?: BloodLossClass;
  /** Swing index that produced this change (optional ordering hint). */
  afterSwingIndex?: number;
}

const BLOOD_CLASS_ORDER: BloodLossClass[] = [
  'none',
  'slight',
  'mild',
  'moderate',
  'severe',
  'critical',
];

/** Classes worth narrating when newly entered (worsening). */
const NARRATED_BLOOD_CLASSES: ReadonlySet<BloodLossClass> = new Set([
  'moderate',
  'severe',
  'critical',
]);

function bloodClassRank(c: BloodLossClass): number {
  return BLOOD_CLASS_ORDER.indexOf(c);
}

function partBleedIntensity(
  unit: Pick<DetailedUnit, 'combatStats'>,
  part: BodyPartId
): number {
  const s = unit.combatStats.itemizedHealth[part];
  if (!s) return 0;
  return Math.max(getExternalBleedIntensity(s), getInternalBleedIntensity(s));
}

export function takeCombatStatusSnapshot(
  unit: Pick<DetailedUnit, 'combatStats'>
): CombatStatusSnapshot {
  const blood = getBloodStatus(unit as DetailedUnit);
  const legs = assessBrokenLegs(unit);
  const heavyThresh = COMBAT_TUNING.brokenLegMovement.heavyBleedIntensity;
  const brokenParts: BodyPartId[] = [];
  const heavyBleedParts: BodyPartId[] = [];
  const traumaByPart: Partial<Record<BodyPartId, TraumaLevel>> = {};

  for (const part of BODY_PARTS) {
    const level = highestTrauma(unit.combatStats.itemizedHealth[part]);
    if (level !== 'none') traumaByPart[part] = level;
    if (level === 'broken') brokenParts.push(part);
    if (partBleedIntensity(unit, part) >= heavyThresh) {
      heavyBleedParts.push(part);
    }
  }

  return {
    bloodLossClass: blood.lossClass,
    incapacitated: !!unit.combatStats.incapacitated,
    leftLegBroken: legs.leftBroken,
    rightLegBroken: legs.rightBroken,
    brokenLegCount: legs.brokenCount,
    cannotStand: legs.cannotStand,
    mounted: legs.mounted,
    brokenParts,
    heavyBleedParts,
    traumaByPart,
  };
}

/**
 * Diff two snapshots into narrative-worthy status events (worsening / newly applied).
 */
export function diffCombatStatus(
  before: CombatStatusSnapshot,
  after: CombatStatusSnapshot,
  side: CombatStatusActorSide,
  afterSwingIndex?: number
): CombatStatusEvent[] {
  const events: CombatStatusEvent[] = [];
  const beforeBroken = new Set(before.brokenParts);
  const beforeHeavy = new Set(before.heavyBleedParts);
  const afterHeavy = new Set(after.heavyBleedParts);

  for (const part of after.brokenParts) {
    if (beforeBroken.has(part)) continue;
    events.push({
      side,
      kind: 'partBroken',
      part,
      heavyBleed: afterHeavy.has(part),
      afterSwingIndex,
    });
  }

  for (const part of after.heavyBleedParts) {
    if (beforeHeavy.has(part)) continue;
    // Already covered in partBroken line when both new.
    if (!beforeBroken.has(part) && after.brokenParts.includes(part)) continue;
    events.push({
      side,
      kind: 'partHeavyBleed',
      part,
      heavyBleed: true,
      afterSwingIndex,
    });
  }

  if (
    bloodClassRank(after.bloodLossClass) > bloodClassRank(before.bloodLossClass) &&
    NARRATED_BLOOD_CLASSES.has(after.bloodLossClass)
  ) {
    events.push({
      side,
      kind: 'bloodLossClass',
      fromClass: before.bloodLossClass,
      toClass: after.bloodLossClass,
      afterSwingIndex,
    });
  }

  if (!before.cannotStand && after.cannotStand) {
    events.push({
      side,
      kind: 'cannotStand',
      afterSwingIndex,
    });
  }

  if (!before.incapacitated && after.incapacitated) {
    events.push({
      side,
      kind: 'incapacitated',
      afterSwingIndex,
    });
  }

  return events;
}

/** "hand left" → "left hand"; "upper arm right" → "right upper arm". */
export function partProseLabel(part: BodyPartId): string {
  const raw = formatBodyPartLabel(part).toLowerCase();
  const m = raw.match(/^(.*) (left|right)$/);
  if (m) return `${m[2]} ${m[1]}`;
  return raw;
}

export function proseForStatusEvent(
  event: CombatStatusEvent,
  name: string,
  pronoun: { subject: string; object: string; possessive: string }
): string {
  switch (event.kind) {
    case 'partBroken': {
      const part = event.part ? partProseLabel(event.part) : 'limb';
      if (event.heavyBleed) {
        return `${name}'s ${part} is now broken and bleeding heavily`;
      }
      return `${name}'s ${part} is now broken`;
    }
    case 'partHeavyBleed': {
      const part = event.part ? partProseLabel(event.part) : 'wound';
      return `${name}'s ${part} is bleeding heavily`;
    }
    case 'bloodLossClass': {
      const cls = event.toClass ?? 'severe';
      if (cls === 'severe') {
        return `${name} sways on ${pronoun.possessive} feet as ${pronoun.possessive} blood loss becomes severe`;
      }
      if (cls === 'critical') {
        return `${name} reels as ${pronoun.possessive} blood loss turns critical`;
      }
      return `${name}'s blood loss becomes ${cls}`;
    }
    case 'cannotStand':
      return `${name} falls to the ground as ${pronoun.possessive} broken legs can no longer support ${pronoun.possessive} weight`;
    case 'incapacitated':
      return `${name} collapses, unable to continue fighting`;
    default:
      return '';
  }
}
