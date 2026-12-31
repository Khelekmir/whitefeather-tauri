/**
 * Sexual appetite helpers — ideal-encounter desire by agency role.
 * Combat-lewd aggressor/victim labels map onto asDominant / asSubmissive at use time.
 */
import type {
  Sex,
  SexualAppetiteId,
  SexualAppetiteRole,
  SexualAppetites,
  SexualAppetiteScore,
  Unit,
} from '../../types/characters';
import type {
  CombatLewdFinishSiteId,
  CombatLewdPendingIntent,
  CombatLewdPenetrateModeId,
} from '../../data/combat/combatLewdActions';
import { combatApproachStyle } from '../../data/combat/combatLewdApproaches';
import { sexualAppetitesForCastId } from '../../data/lewd/castSexualAppetites';

export function finishSiteToAppetiteId(
  site: CombatLewdFinishSiteId
): SexualAppetiteId {
  switch (site) {
    case 'vaginal':
      return 'finishVaginal';
    case 'anal':
      return 'finishAnal';
    case 'oral':
      return 'finishOral';
    case 'breasts':
      return 'finishBreasts';
    case 'face':
      return 'finishFace';
    case 'body':
      return 'finishBody';
  }
}

export type { SexualAppetiteId };

/** Peak penetrative appetite → preferred escalate mode for NPC aggressors. */
export function preferPenetrateModeFromAppetites(
  unit: Pick<Unit, 'id' | 'sex' | 'lewdStats'>,
  victimSex: Sex
): CombatLewdPenetrateModeId {
  const aggressorSex: Sex = unit.sex === 'F' ? 'F' : 'M';
  type Cand = { mode: CombatLewdPenetrateModeId; id: SexualAppetiteId };
  const cands: Cand[] = [];
  if (aggressorSex === 'M' && victimSex === 'F') {
    cands.push(
      { mode: 'vaginal', id: 'vaginal' },
      { mode: 'anal', id: 'anal' },
      { mode: 'digitalVaginal', id: 'digitalVaginal' },
      { mode: 'oralGive', id: 'cunnilingusGive' }
    );
  } else if (aggressorSex === 'F' && victimSex === 'M') {
    cands.push(
      { mode: 'sheathe', id: 'sheathe' },
      { mode: 'oralTake', id: 'fellatioGive' },
      { mode: 'digitalAnal', id: 'digitalAnal' }
    );
  } else if (aggressorSex === 'F' && victimSex === 'F') {
    cands.push(
      { mode: 'digitalVaginal', id: 'digitalVaginal' },
      { mode: 'oralGive', id: 'cunnilingusGive' },
      { mode: 'digitalAnal', id: 'digitalAnal' }
    );
  } else {
    cands.push(
      { mode: 'anal', id: 'anal' },
      { mode: 'digitalAnal', id: 'digitalAnal' }
    );
  }

  let best = cands[0]!;
  let bestScore = -1;
  for (const c of cands) {
    if (!appetiteApplicable(unit, 'asDominant', c.id, victimSex)) continue;
    const s = appetiteScore(unit, 'asDominant', c.id);
    if (s > bestScore) {
      bestScore = s;
      best = c;
    }
  }
  return best.mode;
}

export const SEXUAL_APPETITE_NEUTRAL: SexualAppetiteScore = 5;

/** Resolve authored appetites from unit static or cast table. */
export function resolveSexualAppetites(
  unit: Pick<Unit, 'id' | 'lewdStats'>
): SexualAppetites | undefined {
  return (
    unit.lewdStats.static.sexualAppetites ?? sexualAppetitesForCastId(unit.id)
  );
}

/** 0–10; omitted keys → 5. */
export function appetiteScore(
  unit: Pick<Unit, 'id' | 'lewdStats'>,
  role: SexualAppetiteRole,
  id: SexualAppetiteId
): SexualAppetiteScore {
  const apps = resolveSexualAppetites(unit);
  const raw = apps?.[role]?.[id];
  if (raw == null || Number.isNaN(raw)) return SEXUAL_APPETITE_NEUTRAL;
  return Math.max(0, Math.min(10, raw));
}

/**
 * Anatomical / design gates (orientation checked separately when partner known).
 * Men do not give fellatio; men do not receive cunnilingus; women do not receive fellatio.
 */
export function appetiteAnatomicallyApplicable(
  actorSex: Sex,
  id: SexualAppetiteId,
  role?: SexualAppetiteRole
): boolean {
  if (actorSex === 'M') {
    if (id === 'fellatioGive' || id === 'cunnilingusReceive') return false;
    // Men do not lead sheathe; yielding to her mount is fine.
    if (id === 'sheathe' && role === 'asDominant') return false;
  }
  if (actorSex === 'F') {
    if (id === 'fellatioReceive') return false;
  }
  return true;
}

/** Orientation gate for acts that imply a partner sex. */
export function appetiteOrientationOk(
  unit: Pick<Unit, 'sex' | 'lewdStats'>,
  id: SexualAppetiteId,
  partnerSex: Sex | undefined
): boolean {
  if (!partnerSex) return true;
  const s = unit.lewdStats.static;
  const likesF =
    s.attractedToGirls || s.whitewing || s.whitefeather || s.sapphicSideNorm01 > 0;
  const likesM = s.attractedToBoys;

  // Soft: only hard-block clear genital-target mismatches by orientation.
  if (
    (id === 'cunnilingusGive' || id === 'cunnilingusReceive') &&
    partnerSex === 'F' &&
    !likesF
  ) {
    return false;
  }
  if (
    (id === 'fellatioGive' || id === 'fellatioReceive') &&
    partnerSex === 'M' &&
    !likesM
  ) {
    return false;
  }
  if (id === 'vaginal' && unit.sex === 'M' && partnerSex === 'F' && !likesF) {
    return false;
  }
  if (id === 'vaginal' && unit.sex === 'F' && partnerSex === 'M' && !likesM) {
    return false;
  }
  return true;
}

export function appetiteApplicable(
  unit: Pick<Unit, 'id' | 'sex' | 'lewdStats'>,
  role: SexualAppetiteRole,
  id: SexualAppetiteId,
  partnerSex?: Sex
): boolean {
  if (!appetiteAnatomicallyApplicable(unit.sex, id, role)) return false;
  return appetiteOrientationOk(unit, id, partnerSex);
}

/**
 * Map 0–10 desire → weight multiplier for RNG act picks.
 * 5 → ×1; 9 → ~×1.6; 2 → ~×0.35; 0 → ~×0.15; 10 → ~×1.8
 */
export function mapDesireToWeight(score: SexualAppetiteScore): number {
  const s = Math.max(0, Math.min(10, score));
  if (s === 5) return 1;
  if (s > 5) return 1 + ((s - 5) / 5) * 0.8;
  return 0.15 + (s / 5) * 0.85;
}

/** Inverse-ish mult for resist when appetite is high (less resist) or low (more resist). */
export function mapDesireToResistWeight(score: SexualAppetiteScore): number {
  const desireW = mapDesireToWeight(score);
  // High desire → lower resist weight; low desire → higher resist.
  return 1 / Math.max(0.25, desireW);
}

/**
 * Map a combat-lewd pending intent to the aggressor's dominant appetite key
 * (what they are choosing to do).
 */
export function aggressorIntentToAppetiteId(
  intent: CombatLewdPendingIntent,
  aggressorSex: Sex,
  victimSex: Sex
): SexualAppetiteId | null {
  switch (intent.family) {
    case 'hit':
      return 'impact';
    case 'strip':
      return 'strip';
    case 'touch': {
      const a = intent.actionId;
      if (a === 'caressBreast' || a === 'squeezeBreast') return 'breastPlay';
      if (a === 'lickNipple' || a === 'suckNipple') return 'nippleOralGive';
      if (a === 'rubMons' || a === 'palmMons') return 'monsPlay';
      if (
        a === 'squeezeButtock' ||
        a === 'gropeButt' ||
        a === 'spankButt'
      ) {
        return 'buttockPlay';
      }
      if (a === 'kissLips' || a === 'kissNeck' || a === 'kiss') return 'kiss';
      if (
        a === 'gripThroatSoft' ||
        a === 'throatHold' ||
        a === 'gripThroat'
      ) {
        return 'throatControl';
      }
      if (a === 'mammaryIntercourse') return 'mammary';
      if (a === 'intercrural') return 'intercrural';
      if (a === 'tribadism') return 'monsPlay';
      if (a === 'forcedHandjob') return 'manual';
      if (a === 'biteShoulderSoft') return 'impact';
      // pinWrist / foot tease: no dedicated appetite — leave unscaled.
      return null;
    }
    case 'approach': {
      const style = combatApproachStyle(intent.styleId);
      const id = intent.styleId;
      const tags = style?.tags ?? [];
      if (tags.includes('digitalA') || tags.includes('surpriseAnal')) {
        return 'digitalAnal';
      }
      if (
        tags.includes('digitalV') ||
        style?.penetrateMode === 'digitalVaginal'
      ) {
        return 'digitalVaginal';
      }
      if (tags.includes('intercrural') || style?.primaryFamily === 'intercrural') {
        return 'intercrural';
      }
      if (
        style?.primaryFamily === 'tribadism' ||
        tags.includes('tribadism') ||
        id.startsWith('triba_')
      ) {
        return 'monsPlay';
      }
      if (
        style?.primaryFamily === 'touchBundle' ||
        id.startsWith('press_')
      ) {
        if (tags.includes('kiss') || style?.touchActionId === 'kissLips') {
          return 'kiss';
        }
        if (tags.includes('breastTease')) return 'breastPlay';
        return 'monsPlay';
      }
      if (
        style?.penetrateMode === 'sheathe' ||
        id.startsWith('sheathe_')
      ) {
        return style?.tags.includes('rearOnly') ? 'anal' : 'sheathe';
      }
      if (
        style?.primaryFamily === 'sixtyNine' ||
        id.startsWith('sn_')
      ) {
        // Aggressor is giving oral; pair sex picks the give appetite.
        if (victimSex === 'F') return 'cunnilingusGive';
        if (victimSex === 'M') return 'fellatioGive';
        return 'cunnilingusGive';
      }
      if (
        style?.primaryFamily === 'oralGive' ||
        id.startsWith('cunni_') ||
        id.startsWith('ff_cunni_') ||
        id.startsWith('hk_oral_') ||
        id.startsWith('prone_oral_')
      ) {
        return 'cunnilingusGive';
      }
      if (
        style?.primaryFamily === 'oralTake' ||
        id.startsWith('forceoral_') ||
        id.startsWith('facemount_')
      ) {
        return aggressorSex === 'F' ? 'cunnilingusReceive' : 'fellatioReceive';
      }
      if (
        style?.penetrateMode === 'anal' ||
        id.includes('anal') ||
        id.includes('rim') ||
        id.includes('dryish')
      ) {
        return 'anal';
      }
      if (
        style?.primaryFamily === 'penetrate' ||
        id.startsWith('miss_') ||
        id.startsWith('hk_rear_') ||
        id.startsWith('prone_press_') ||
        id.startsWith('prone_body_')
      ) {
        // digital* / anal already returned above when tagged or mode-matched
        return id.includes('anal') ? 'anal' : 'vaginal';
      }
      return null;
    }
    case 'prep':
      return intent.prepKind === 'lick' ? 'prepLick' : 'prepLick';
    case 'penetrate':
      return penetrateModeToGiverAppetite(intent.mode, aggressorSex, victimSex);
    case 'finish':
      return finishSiteToAppetiteId(intent.site);
    case 'bringOver':
      // Thin pass — no dedicated appetite yet; unscaled.
      return null;
    case 'selfFinish':
      return null;
    case 'shift':
      return null;
    default:
      return null;
  }
}

/**
 * Map pending intent to the victim's submissive participation key
 * (what is being done to/through them under aggressor lead).
 */
export function victimIntentToAppetiteId(
  intent: CombatLewdPendingIntent,
  aggressorSex: Sex,
  victimSex: Sex
): SexualAppetiteId | null {
  switch (intent.family) {
    case 'hit':
      return 'impact';
    case 'strip':
      return 'strip';
    case 'touch': {
      const a = intent.actionId;
      if (a === 'caressBreast' || a === 'squeezeBreast') return 'breastPlay';
      if (a === 'lickNipple' || a === 'suckNipple') return 'nippleOralReceive';
      if (a === 'rubMons' || a === 'palmMons') return 'monsPlay';
      if (
        a === 'squeezeButtock' ||
        a === 'gropeButt' ||
        a === 'spankButt'
      ) {
        return 'buttockPlay';
      }
      if (a === 'kissLips' || a === 'kissNeck' || a === 'kiss') return 'kiss';
      if (
        a === 'gripThroatSoft' ||
        a === 'throatHold' ||
        a === 'gripThroat'
      ) {
        return 'throatControl';
      }
      if (a === 'mammaryIntercourse') return 'mammary';
      if (a === 'intercrural') return 'intercrural';
      if (a === 'tribadism') return 'monsPlay';
      if (a === 'forcedHandjob') return 'manual';
      if (a === 'biteShoulderSoft') return 'impact';
      return null;
    }
    case 'approach': {
      const style = combatApproachStyle(intent.styleId);
      const id = intent.styleId;
      const tags = style?.tags ?? [];
      if (tags.includes('digitalA') || tags.includes('surpriseAnal')) {
        return 'digitalAnal';
      }
      if (
        tags.includes('digitalV') ||
        style?.penetrateMode === 'digitalVaginal'
      ) {
        return 'digitalVaginal';
      }
      if (tags.includes('intercrural') || style?.primaryFamily === 'intercrural') {
        return 'intercrural';
      }
      if (
        style?.primaryFamily === 'tribadism' ||
        tags.includes('tribadism') ||
        id.startsWith('triba_')
      ) {
        return 'monsPlay';
      }
      if (
        style?.primaryFamily === 'touchBundle' ||
        id.startsWith('press_')
      ) {
        if (tags.includes('kiss') || style?.touchActionId === 'kissLips') {
          return 'kiss';
        }
        if (tags.includes('breastTease')) return 'breastPlay';
        return 'monsPlay';
      }
      if (
        style?.penetrateMode === 'sheathe' ||
        id.startsWith('sheathe_')
      ) {
        // Male victim being mounted — sheathe appetite; anal tag → anal.
        return style?.tags.includes('rearOnly') ? 'anal' : 'sheathe';
      }
      if (
        style?.primaryFamily === 'sixtyNine' ||
        id.startsWith('sn_')
      ) {
        // Victim receives oral from aggressor.
        if (victimSex === 'F') return 'cunnilingusReceive';
        if (victimSex === 'M') return 'fellatioReceive';
        return 'cunnilingusReceive';
      }
      if (
        style?.primaryFamily === 'oralGive' ||
        id.startsWith('cunni_') ||
        id.startsWith('ff_cunni_') ||
        id.startsWith('hk_oral_') ||
        id.startsWith('prone_oral_')
      ) {
        return 'cunnilingusReceive';
      }
      if (
        style?.primaryFamily === 'oralTake' ||
        id.startsWith('forceoral_') ||
        id.startsWith('facemount_')
      ) {
        return aggressorSex === 'F' ? 'cunnilingusGive' : 'fellatioGive';
      }
      if (
        style?.penetrateMode === 'anal' ||
        id.includes('anal') ||
        id.includes('rim') ||
        id.includes('dryish')
      ) {
        return 'anal';
      }
      if (
        style?.primaryFamily === 'penetrate' ||
        id.startsWith('miss_') ||
        id.startsWith('hk_rear_') ||
        id.startsWith('prone_press_') ||
        id.startsWith('prone_body_')
      ) {
        return id.includes('anal') ? 'anal' : 'vaginal';
      }
      return null;
    }
    case 'prep':
      // Being licked as prep ≈ receive oral on that orifice region.
      if (intent.prepKind === 'lick') {
        if (victimSex === 'F') return 'cunnilingusReceive';
        return 'fellatioReceive';
      }
      return 'prepLick';
    case 'penetrate':
      return penetrateModeToVictimAppetite(intent.mode, aggressorSex, victimSex);
    case 'finish':
      // Being finished on/in under their lead.
      return finishSiteToAppetiteId(intent.site);
    case 'bringOver':
      return null;
    case 'selfFinish':
      return null;
    case 'shift':
      return null;
    default:
      return null;
  }
}

function penetrateModeToGiverAppetite(
  mode: string,
  aggressorSex: Sex,
  victimSex: Sex
): SexualAppetiteId | null {
  switch (mode) {
    case 'vaginal':
      return 'vaginal';
    case 'anal':
      return 'anal';
    case 'sheathe':
      return 'sheathe';
    case 'digitalVaginal':
      return 'digitalVaginal';
    case 'digitalAnal':
      return 'digitalAnal';
    case 'oralGive':
      // Aggressor mouth on victim genitals.
      if (victimSex === 'F') return 'cunnilingusGive';
      if (victimSex === 'M') return 'fellatioGive';
      return null;
    case 'oralTake':
      // Aggressor takes victim orally (typically ♀ takes ♂).
      if (victimSex === 'M') return 'fellatioGive';
      if (victimSex === 'F') return 'cunnilingusGive';
      return null;
    default:
      void aggressorSex;
      return null;
  }
}

function penetrateModeToVictimAppetite(
  mode: string,
  aggressorSex: Sex,
  victimSex: Sex
): SexualAppetiteId | null {
  switch (mode) {
    case 'vaginal':
      return 'vaginal';
    case 'anal':
      return 'anal';
    case 'sheathe':
      // Victim is male being mounted.
      return 'sheathe';
    case 'digitalVaginal':
      return 'digitalVaginal';
    case 'digitalAnal':
      return 'digitalAnal';
    case 'oralGive':
      // Aggressor mouth on victim → victim receives oral.
      if (victimSex === 'F') return 'cunnilingusReceive';
      if (victimSex === 'M') return 'fellatioReceive';
      return null;
    case 'oralTake':
      // Aggressor takes victim's penis → victim receives fellatio.
      // If framing is victim mouth on aggressor, that would be fellatioGive on victim —
      // combat oralTake is aggressor taking victim orally (aggressor is giver).
      if (victimSex === 'M') return 'fellatioReceive';
      if (victimSex === 'F') return 'cunnilingusReceive';
      return null;
    default:
      void aggressorSex;
      return null;
  }
}
