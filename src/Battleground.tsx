import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  getDetailedCharacter,
  listDetailedCharacters,
} from './data/detailedPlaceholderCharacters';
import { getCombatCastInventory } from './data/starters/combatCastInventory';
import type { AttackTargetKey } from './data/combat/attackTargets';
import type { Item } from './types/items';
import {
  BODY_PARTS,
  COVER_STANCES,
  STRIKE_STANCES,
  formatBodyPartLabel,
  formatStanceLabel,
  type BodyPartId,
  type CombatStance,
  type CoverStanceId,
  type StrikeStanceId,
  type Unit as DetailedUnit,
} from './types/characters';
import {
  evaluateStanceMatchupFromSkills,
  summarizeRemappedAim,
} from './utils/combat/calcStanceMatchup';
import { formatAimSpillPreview } from './utils/combat/aimSpill';
import { compileCombatant, type CombatantSnapshot } from './utils/combat/compileCombatant';
import {
  calcBloodCombatPenalties,
  getBloodStatus,
} from './utils/combat/bloodVolume';
import { summarizeBleed } from './utils/combat/deriveHealthPool';
import { syncCombatIncapacitation } from './utils/combat/syncCombatIncapacitation';
import {
  calcPerformanceFromItemized,
  mobilityProblemParts,
} from './utils/combat/performanceFromItemized';
import { calcTraumaPenalties, highestTrauma } from './utils/combat/traumaFlags';
import {
  resolveBasicAttack,
  type FighterState,
} from './utils/combat/resolveBasicAttack';
import { tickBleed } from './utils/combat/tickBleed';
import {
  calcDefenseChancesVsAttacker,
  type DefenseChances,
} from './utils/combat/calcDefenseChances';
import {
  applyNpcDefenseOutcome,
  resolveNpcDefense,
} from './utils/combat/resolveNpcDefense';
import { AimTargetPanel, AIM_ZONE_LABELS } from './components/AimTargetPanel';
import { CombatMap } from './components/CombatMap';
import { AttackRhythmQte } from './components/AttackRhythmQte';
import { MagicDirectionalQteSequence } from './components/MagicDirectionalQteSequence';
import {
  EncounterRhythmQteSequence,
  ENCOUNTER_ENEMY_ACCENT,
  ENCOUNTER_FRIENDLY_ACCENT,
  type EncounterQteBeatResult,
  type EncounterQteBeatSpec,
  type EncounterRhythmQteHandle,
} from './components/EncounterRhythmQteSequence';
import {
  buildComboLabBeats,
  buildEncounterQteBeats,
} from './utils/combat/buildEncounterQteBeats';
import {
  combinationPrimaryAim,
  getCombinationAttack,
  listCombinationAttacksForUnit,
  type CombinationAttackId,
} from './data/combat/combinationAttacks';
import {
  canBlockWith,
  canParryWith,
  scaleBlockRhythmWindow,
  scaleDefenseRhythmWindow,
  type BlockPriorAttempt,
  type DefenseVerb,
} from './utils/combat/defenseRhythm';
import {
  ATTACK_MODE_LABELS,
  clampAttackMode,
  weaponAttackModes,
  type AttackMode,
} from './utils/combat/damageTypes';
import type { UnarmedKind } from './utils/combat/calcAttackValue';
import {
  assessUnarmedMelee,
  kickReachHeightMult,
} from './utils/combat/unarmedMelee';
import {
  applyWeaponDropToGround,
  buildPryStruggleSequence,
  findHeldWeaponSlot,
  pickupGroundWeapon,
  pryStruggleDefenderKept,
  rollNpcPryEvade,
  rollNpcPryStruggle,
  transferWeaponHand,
  type GroundWeaponDrop,
} from './utils/combat/weaponDisarm';
import {
  applySubdueParryHandWound,
  applySubdueStaminaTax,
  buildEscapeStruggleSequence,
  buildSubdueHold,
  buildWeaponWristHold,
  classifySubdueParryWeapon,
  escapeStruggleSuccess01,
  evaluateSubdueActions,
  gateCaughtAttack,
  resolveStruggleAttempt,
  rollNpcStruggleEscape,
  rollStunGripBreak,
  weaponHandCaughtFromHold,
  type SubdueHold,
} from './utils/combat/subdueHold';
import {
  evaluatePredatoryIntent,
  formatPredatoryIntentLog,
  scorePredatoryInterest,
} from './utils/combat/predatoryAi';
import {
  beginEncounterNarrativeSession,
  composeEncounterNarrative,
  damageBandFromPercent,
  ENCOUNTER_NARRATIVE_EMPTY,
  fighterWeaponDisplayName,
  recordEncounterStatusDiff,
  recordEncounterSwing,
  swingFromAttackResult,
  type EncounterNarrativeSession,
  type EncounterNarrativeSwing,
} from './utils/combat/encounterNarrative';
import {
  assessBrokenLegs,
  getEffectiveMovement,
} from './utils/combat/effectiveMovement';
import { buildCastRelationshipGraph } from './data/social/castRelationshipSeeds';
import type { MagicQteSequenceSpec } from './utils/combat/magicDirectionalQte';
import { rollAttackerMiss } from './utils/combat/attackerMiss';
import { pickCounterAim } from './utils/combat/pickCounterAim';
import { formatFightingStyleLabel } from './data/combat/fightingStyles';
import {
  assessDraw,
  bandToMeters,
  calcChestFringeShare,
  calcRangedAccuracy,
  calcRangedAimPrecisionMult,
  bowReleaseRhythmWindow,
  calcRangedQteBandScale,
  canEngageAtBand,
  isBowItem,
  listOwnedArrows,
} from './utils/combat/calcRangedAttack';
import { resolveRangedAttack } from './utils/combat/resolveRangedAttack';
import {
  aggravateLodgedArrows,
  extractLodgedArrow,
  listLodgedArrowParts,
} from './utils/combat/lodgedArrow';
import { formatArrowComposition } from './data/combat/arrowHeadStyles';
import { CombatPosePair } from './components/CombatPosePair';
import {
  bandDurationsMs,
  scaleRhythmWindow,
  scaleRhythmWindowFromCompetence,
  type AttackTimingZone,
  type RhythmGrade,
  type RhythmWindow,
} from './utils/combat/attackRhythm';
import { calcRhythmCompetence } from './utils/combat/rhythmCompetence';
import { COMBAT_TUNING } from './utils/combat/combatTuning';
import { COMBAT_LOG_TAG } from './utils/combat/combatLogTags';
import {
  applyPushBack,
  buildEncounterSchedule,
  previewSwingTimes,
  type EncounterSchedule,
  type EncounterSide,
} from './utils/combat/combatEncounterSchedule';
import { fighterAttackPeriod } from './utils/combat/fighterEncounterPeriod';
import {
  calcAttackerSwingStamina,
  calcDodgeStamina,
  calcParryStamina,
} from './utils/combat/calcStaminaLoss';
import { getItemTemplate } from './data/catalog/itemTemplates';
import { calcItemWeight } from './utils/items/resolveItem';
import { discardEquipped } from './utils/items/equipGear';
import { roundToThousandths } from './utils/combat/penalties';
import type { ItemSlot } from './types/items';
import {
  findOwnedConsumable,
  hasFreeHandForPressure,
  removeBandage,
  removeVulnerary,
  syncDirectPressureHold,
  useBandageOnPart,
  useVulneraryOnPart,
  BANDAGE_TEMPLATE_ID,
  VULNERARY_TEMPLATE_ID,
} from './utils/combat/woundCare';

const DEFAULT_LEFT = 'unit_amberyl';
const DEFAULT_RIGHT = 'unit_sain';

type AttackDirection = 'leftToRight' | 'rightToLeft';

interface PendingRhythmAttack {
  direction: AttackDirection;
  rhythmWindow: RhythmWindow;
  /** Override lab aim (NPC style pick on rightToLeft). */
  aim?: AttackTargetKey;
  aimReason?: string;
  /** Player bow release. Distance scale is already in the window. */
  ranged?: {
    distanceBand: number;
    arrowTemplateId: string;
    bandScale: number;
  };
}

/** Player (left) defense QTE — LMB dodge / RMB parry. */
interface PendingPlayerDefense {
  direction: AttackDirection;
  critMultiplier: number;
  aim: AttackTargetKey;
  tag: string;
  dodgeWindow: RhythmWindow;
  parryWindow: RhythmWindow;
  canParry: boolean;
  attackMode: AttackMode;
}

/** Player shield-block QTE — after dodge/parry fail with offhand shield. */
interface PendingPlayerBlock {
  direction: AttackDirection;
  critMultiplier: number;
  aim: AttackTargetKey;
  tag: string;
  attackMode: AttackMode;
  blockWindow: RhythmWindow;
  adjustedChance: number;
  baseChance: number;
  blockValue: number;
  priorAttempt: BlockPriorAttempt;
}

function resolveAttackerWeaponType(snap: CombatantSnapshot | null): string {
  if (!snap) return 'unequipped';
  return (
    snap.mainhand?.template.weaponType ??
    snap.mainhand?.instance.weaponType ??
    (snap.mainhand?.instance.itemType === 'weapon' ? 'dagger' : 'unequipped')
  );
}
const pageStyle: CSSProperties = {
  minHeight: '100vh',
  padding: '28px 32px 48px',
  fontFamily: 'system-ui, sans-serif',
  background: 'linear-gradient(180deg, #1a0a12 0%, #0a0a12 35%, #0a1018 100%)',
  color: '#f0f0f5',
  boxSizing: 'border-box',
};

function cloneFighter(unitId: string): FighterState | null {
  const unit = getDetailedCharacter(unitId);
  if (!unit) return null;
  const kit = getCombatCastInventory(unitId);
  const cloned = structuredClone(unit) as DetailedUnit;
  if (cloned.combatStats.base.bloodLoss === undefined) {
    cloned.combatStats.base.bloodLoss = 0;
  }
  if (!cloned.combatStats.organs) {
    cloned.combatStats.organs = { heart: 1, lungLeft: 1, lungRight: 1 };
  }
  if (cloned.combatStats.incapacitated == null) {
    cloned.combatStats.incapacitated = false;
  }
  syncCombatIncapacitation(cloned);
  return {
    unit: cloned,
    itemsById: structuredClone(kit?.items ?? {}) as Record<string, Item>,
  };
}

function StatBar({
  label,
  value,
  max,
  color,
}: {
  label: string;
  value: number;
  max: number;
  color: string;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div style={{ marginBottom: 8 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 12,
          marginBottom: 3,
          opacity: 0.9,
        }}
      >
        <span>{label}</span>
        <span style={{ fontVariantNumeric: 'tabular-nums' }}>
          {typeof value === 'number' && !Number.isInteger(value) ? value.toFixed(1) : value}/{max}
        </span>
      </div>
      <div
        style={{
          height: 8,
          borderRadius: 4,
          background: 'rgba(255,255,255,0.08)',
          overflow: 'hidden',
        }}
      >
        <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 4 }} />
      </div>
    </div>
  );
}

function PortraitPlaceholder({
  name,
  className,
  side,
}: {
  name: string;
  className?: string;
  side: 'left' | 'right';
}) {
  const accent = side === 'left' ? '#7dd3fc' : '#fca5a5';
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      style={{
        width: '100%',
        aspectRatio: '3 / 4',
        maxHeight: 280,
        borderRadius: 12,
        border: `2px solid ${accent}55`,
        background: `linear-gradient(160deg, ${accent}22 0%, #12121a 55%, #0a0a10 100%)`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
      }}
    >
      <div
        style={{
          width: 88,
          height: 88,
          borderRadius: '50%',
          border: `2px dashed ${accent}66`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '1.75rem',
          fontWeight: 700,
          color: accent,
        }}
      >
        {initials}
      </div>
      <div style={{ fontSize: 12, opacity: 0.55, textAlign: 'center', padding: '0 12px' }}>
        Portrait placeholder
        {className ? (
          <>
            <br />
            <span style={{ opacity: 0.8 }}>{className}</span>
          </>
        ) : null}
      </div>
    </div>
  );
}

function ItemizedHealthLabList({
  itemized,
  onExtractArrow,
}: {
  itemized: DetailedUnit['combatStats']['itemizedHealth'];
  onExtractArrow?: (part: BodyPartId) => void;
}) {
  const rows = BODY_PARTS.map((part) => {
    const s = itemized[part];
    const trauma = highestTrauma(s);
    const notable =
      s.health < 0.999 ||
      s.bleed > 0 ||
      s.internalBleed > 0 ||
      (s.bruise ?? 0) > 0.05 ||
      trauma !== 'none' ||
      s.dressed ||
      s.vulnerary ||
      s.directPressure ||
      !!s.lodgedArrow;
    return { part, s, trauma, notable };
  });
  const show = rows.filter((r) => r.notable);

  if (show.length === 0) {
    return (
      <p style={{ margin: 0, fontSize: 12, opacity: 0.55 }}>
        All parts healthy · no bleed / trauma / care flags.
      </p>
    );
  }

  return (
    <ul
      style={{
        margin: 0,
        padding: 0,
        listStyle: 'none',
        fontSize: 11,
        lineHeight: 1.45,
        maxHeight: 220,
        overflowY: 'auto',
      }}
    >
      {show.map(({ part, s, trauma }) => {
        const bits: string[] = [`${(s.health * 100).toFixed(0)}%`];
        if (s.bleed > 0) bits.push(`ext ${(s.bleed * 100).toFixed(0)}%`);
        if (s.internalBleed > 0)
          bits.push(`int ${(s.internalBleed * 100).toFixed(0)}%`);
        if ((s.bruise ?? 0) > 0.05)
          bits.push(`bruise ${(s.bruise * 100).toFixed(0)}%`);
        if (s.lodgedArrow)
          bits.push(`shaft:${s.lodgedArrow.headStyle}`);
        if (trauma !== 'none') bits.push(trauma);
        if (s.dressed) bits.push('dressed');
        if (s.vulnerary) bits.push('vulnerary');
        if (s.directPressure) bits.push('pressure');
        const hurt =
          s.health < 0.85 ||
          s.bleed > 0 ||
          s.internalBleed > 0 ||
          !!s.lodgedArrow;
        return (
          <li
            key={part}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 8,
              padding: '3px 0',
              borderBottom: '1px solid rgba(255,255,255,0.05)',
              color: hurt ? '#fecaca' : '#e5e7eb',
              opacity: hurt ? 1 : 0.85,
            }}
          >
            <span style={{ opacity: 0.75 }}>{formatBodyPartLabel(part)}</span>
            <span
              style={{
                fontVariantNumeric: 'tabular-nums',
                textAlign: 'right',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-end',
                gap: 2,
              }}
            >
              <span>{bits.join(' · ')}</span>
              {s.lodgedArrow && onExtractArrow ? (
                <button
                  type="button"
                  onClick={() => onExtractArrow(part)}
                  title={`Extract ${formatArrowComposition(s.lodgedArrow)} — spikes bleed`}
                  style={{
                    fontSize: 10,
                    padding: '1px 6px',
                    borderRadius: 4,
                    border: '1px solid rgba(251, 191, 36, 0.5)',
                    background: 'rgba(251, 191, 36, 0.12)',
                    color: '#fde68a',
                    cursor: 'pointer',
                  }}
                >
                  Extract arrow
                </button>
              ) : null}
            </span>
          </li>
        );
      })}
      <li style={{ marginTop: 4, opacity: 0.45, fontSize: 10 }}>
        Showing {show.length} notable / {BODY_PARTS.length} parts
      </li>
    </ul>
  );
}

function FighterCard({
  snapshot,
  side,
  selectedId,
  onSelect,
  onStanceChange,
  onDiscardRuined,
  defenseChances,
  onToggleBandage,
  onToggleVulnerary,
  onExtractArrow,
}: {
  snapshot: CombatantSnapshot | null;
  side: 'left' | 'right';
  selectedId: string;
  onSelect: (id: string) => void;
  onStanceChange: (patch: Partial<CombatStance>) => void;
  onDiscardRuined?: (slot: ItemSlot) => void;
  /** Live NPC dodge/parry % vs current opponent (stance-aware). */
  defenseChances?: DefenseChances | null;
  onExtractArrow?: (part: BodyPartId) => void;
  onToggleBandage?: (part: BodyPartId) => void;
  onToggleVulnerary?: (part: BodyPartId) => void;
}) {
  const cast = listDetailedCharacters();
  const accent = side === 'left' ? '#7dd3fc' : '#fca5a5';
  const label = side === 'left' ? 'Player' : 'NPC';

  if (!snapshot) {
    return (
      <div style={{ border: '1px solid #444', borderRadius: 12, padding: 16 }}>
        <p>Character not found.</p>
        <select value={selectedId} onChange={(e) => onSelect(e.target.value)} style={selectStyle}>
          {cast.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
      </div>
    );
  }

  const {
    unit,
    mainhand,
    offhand,
    gearWeight,
    avgArmorDurability,
    trainedWeaponSkills,
    trainedStanceSkills,
  } = snapshot;
  const { currentStance } = unit.combatStats;
  const { base } = unit.combatStats;
  const blood = getBloodStatus(unit);
  const bloodPen = calcBloodCombatPenalties(blood.remainingFraction);
  const bleed = summarizeBleed(
    unit.combatStats.itemizedHealth,
    blood.lostFraction
  );
  const performance = calcPerformanceFromItemized(
    unit.combatStats.itemizedHealth,
    unit.combatStats.organs
  );
  const mobilityIssues = mobilityProblemParts(unit.combatStats.itemizedHealth);
  const trauma = calcTraumaPenalties(
    unit.combatStats.itemizedHealth,
    unit.combatStats.organs
  );
  const mobilityEffective = performance.mobility * bloodPen.mobility;
  const dodgeEffective = performance.dodge * bloodPen.dodge;
  const npcDodge = defenseChances?.dodge ?? null;
  const npcParry = defenseChances?.parry ?? null;
  const npcBlock = defenseChances?.block ?? null;
  const npcBlockValue = defenseChances?.blockValue ?? null;

  const primaryStats: { key: keyof typeof base; label: string }[] = [
    { key: 'strength', label: 'STR' },
    { key: 'skill', label: 'SKL' },
    { key: 'speed', label: 'SPD' },
    { key: 'luck', label: 'LCK' },
    { key: 'defense', label: 'DEF' },
    { key: 'resistance', label: 'RES' },
    { key: 'magic', label: 'MAG' },
    { key: 'intelligence', label: 'INT' },
    { key: 'wisdom', label: 'WIS' },
    { key: 'agility', label: 'AGI' },
    { key: 'reflex', label: 'RFX' },
    { key: 'constitution', label: 'CON' },
    { key: 'flexibility', label: 'FLX' },
    { key: 'movement', label: 'MOV' },
  ];

  return (
    <div
      style={{
        border: `1px solid ${accent}44`,
        borderRadius: 12,
        padding: 16,
        background: 'linear-gradient(180deg, rgba(30,30,40,0.95) 0%, rgba(16,16,22,0.98) 100%)',
        boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          marginBottom: 12,
        }}
      >
        <span style={{ fontSize: 11, letterSpacing: 0.8, color: accent, textTransform: 'uppercase' }}>
          {label}
        </span>
        <select
          value={selectedId}
          onChange={(e) => onSelect(e.target.value)}
          style={{ ...selectStyle, borderColor: `${accent}66` }}
        >
          {cast.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name} ({u.class})
            </option>
          ))}
        </select>
      </div>

      <PortraitPlaceholder name={unit.name} className={unit.class} side={side} />

      <div style={{ marginTop: 14 }}>
        <h2 style={{ margin: '0 0 4px', fontSize: '1.45rem' }}>{unit.name}</h2>
        <p style={{ margin: 0, opacity: 0.75, fontSize: 13 }}>
          {unit.class} · Lv. {unit.level ?? 1} · {unit.sex} · age {unit.age}
          {unit.combatStats.incapacitated ? (
            <span style={{ color: '#f87171', fontWeight: 600 }}> · INCAPACITATED</span>
          ) : null}
        </p>
        {(() => {
          const o = unit.combatStats.organs;
          if (!o) return null;
          const bits: string[] = [];
          if (o.heart < 0.999) bits.push(`heart ${(o.heart * 100).toFixed(0)}%`);
          if (o.lungLeft < 0.999)
            bits.push(`L lung ${(o.lungLeft * 100).toFixed(0)}%`);
          if (o.lungRight < 0.999)
            bits.push(`R lung ${(o.lungRight * 100).toFixed(0)}%`);
          if (bits.length === 0) return null;
          return (
            <p style={{ margin: '6px 0 0', fontSize: 12, color: '#fca5a5' }}>
              Organs · {bits.join(' · ')}
            </p>
          );
        })()}
      </div>

      <div style={{ marginTop: 16 }}>
        <StatBar label="HP" value={base.healthCurrent} max={base.health} color="#f87171" />
        <StatBar
          label="Stamina"
          value={base.staminaCurrent}
          max={base.staminaCap}
          color="#38bdf8"
        />
        <StatBar
          label="Armor durability (avg)"
          value={Math.round(avgArmorDurability * 100)}
          max={100}
          color="#a78bfa"
        />
        <StatBar
          label={`Blood volume (${blood.lossClass})`}
          value={Number(blood.remainingLiters.toFixed(2))}
          max={Number(blood.volumeLiters.toFixed(2))}
          color={
            blood.remainingFraction > 0.92
              ? '#f87171'
              : blood.remainingFraction > 0.7
                ? '#fb7185'
                : blood.remainingFraction > 0.55
                  ? '#e11d48'
                  : '#7f1d1d'
          }
        />
        <div style={{ marginTop: 4, fontSize: 12, opacity: 0.85 }}>
          <div>
            {blood.lostLiters.toFixed(2)} L lost ·{' '}
            {(blood.remainingFraction * 100).toFixed(0)}% remaining
          </div>
          <div style={{ marginTop: 2 }}>
            Stamina factor {(bloodPen.stamina * 100).toFixed(0)}%
            <span style={{ opacity: 0.55 }}> (from blood)</span>
            {' · '}
            Mobility {(mobilityEffective * 100).toFixed(0)}% · Parts dodge{' '}
            {(dodgeEffective * 100).toFixed(0)}%
            <span style={{ opacity: 0.55 }}> (perf × blood)</span>
          </div>
          {npcDodge != null && npcParry != null ? (
            <div style={{ marginTop: 2, color: '#86efac' }}>
              NPC defense · dodge {(npcDodge * 100).toFixed(0)}% · parry{' '}
              {(npcParry * 100).toFixed(0)}%
              {npcBlock != null && npcBlock > 0 ? (
                <>
                  {' '}
                  · block {(npcBlock * 100).toFixed(0)}% (absorb{' '}
                  {npcBlockValue?.toFixed(1)})
                </>
              ) : null}
              <span style={{ opacity: 0.65 }}>
                {' '}
                (health×stam×weight
                {defenseChances?.breakdown.avoidanceDelta
                  ? ` +stance`
                  : ''}
                )
              </span>
            </div>
          ) : null}
          {mobilityIssues.length > 0 && (
            <div style={{ color: '#fbbf24', marginTop: 2 }}>
              Limping:{' '}
              {mobilityIssues
                .slice(0, 3)
                .map(
                  (p) =>
                    `${formatBodyPartLabel(p.part)} ${(p.health * 100).toFixed(0)}%`
                )
                .join(', ')}
            </div>
          )}
          {trauma.flagged.length > 0 && (
            <div style={{ color: '#fda4af', marginTop: 2 }}>
              Trauma:{' '}
              {trauma.flagged
                .slice(0, 4)
                .map((t) => `${formatBodyPartLabel(t.part)} ${t.level}`)
                .join(' · ')}
              {trauma.flagged.length > 4 ? '…' : ''}
              {trauma.chestBroken ? ' · breathing!' : ''}
            </div>
          )}
        </div>
        {bleed.totalBleedRate > 0 && (
          <div style={{ marginTop: 8, fontSize: 12, color: '#fca5a5' }}>
            Bleed rate: {bleed.totalBleedRate.toFixed(2)}
            {' · '}
            ≈
            {(
              bleed.totalBleedRate * COMBAT_TUNING.bleedToBloodLossScale
            ).toFixed(3)}{' '}
            L/min
            <ul style={{ margin: '4px 0 0', paddingLeft: 0, listStyle: 'none', opacity: 0.9 }}>
              {bleed.partsBleeding
                .filter((p) => p.rate > 0)
                .slice(0, 6)
                .map((p) => {
                  const st = unit.combatStats.itemizedHealth[p.part];
                  const dressed = !!st?.dressed;
                  const salved = !!st?.vulnerary;
                  const tinyBtn: CSSProperties = {
                    padding: '2px 6px',
                    fontSize: 10,
                    borderRadius: 4,
                    cursor: 'pointer',
                    border: '1px solid rgba(255,255,255,0.25)',
                    background: 'rgba(255,255,255,0.06)',
                    color: '#f8fafc',
                  };
                  return (
                    <li
                      key={p.part}
                      style={{
                        marginBottom: 6,
                        paddingBottom: 4,
                        borderBottom: '1px solid rgba(248,113,113,0.15)',
                      }}
                    >
                      <div>
                        {formatBodyPartLabel(p.part)} · health{' '}
                        {(p.health * 100).toFixed(0)}% · ext{' '}
                        {(p.bleedIntensity * 100).toFixed(0)}%
                        {p.internalBleedIntensity > 0
                          ? ` · int ${(p.internalBleedIntensity * 100).toFixed(0)}%`
                          : ''}{' '}
                        · {p.criticality} · rate {p.rate.toFixed(2)}
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: 4,
                          marginTop: 3,
                        }}
                      >
                        <button
                          type="button"
                          style={{
                            ...tinyBtn,
                            background: dressed
                              ? 'rgba(74,222,128,0.25)'
                              : tinyBtn.background,
                            borderColor: dressed
                              ? 'rgba(74,222,128,0.55)'
                              : 'rgba(255,255,255,0.25)',
                          }}
                          disabled={!onToggleBandage}
                          onClick={() => onToggleBandage?.(p.part)}
                        >
                          {dressed ? 'Remove bandage' : 'Bandage'}
                        </button>
                        <button
                          type="button"
                          style={{
                            ...tinyBtn,
                            background: salved
                              ? 'rgba(167,139,250,0.3)'
                              : tinyBtn.background,
                            borderColor: salved
                              ? 'rgba(196,181,253,0.6)'
                              : 'rgba(255,255,255,0.25)',
                          }}
                          disabled={!onToggleVulnerary}
                          onClick={() => onToggleVulnerary?.(p.part)}
                        >
                          {salved ? 'Remove vulnerary' : 'Vulnerary'}
                        </button>
                      </div>
                    </li>
                  );
                })}
            </ul>
          </div>
        )}
      </div>

      <h3 style={{ margin: '18px 0 8px', fontSize: 13, opacity: 0.7, letterSpacing: 0.4 }}>
        ITEMIZED HEALTH
      </h3>
      <ItemizedHealthLabList
        itemized={unit.combatStats.itemizedHealth}
        onExtractArrow={onExtractArrow}
      />

      <h3 style={{ margin: '18px 0 8px', fontSize: 13, opacity: 0.7, letterSpacing: 0.4 }}>
        BASE COMBAT STATS
      </h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
        {primaryStats.map(({ key, label: lab }) => {
          const legs = key === 'movement' ? assessBrokenLegs(unit) : null;
          const effMov = key === 'movement' ? getEffectiveMovement(unit) : null;
          const capped =
            key === 'movement' &&
            legs != null &&
            legs.movementCap != null &&
            effMov != null &&
            effMov < (base.movement ?? 0);
          return (
            <div
              key={key}
              style={{
                background: 'rgba(255,255,255,0.04)',
                borderRadius: 6,
                padding: '6px 8px',
                textAlign: 'center',
              }}
              title={
                key === 'movement' && legs
                  ? legs.mounted
                    ? 'Mounted — broken-leg MOV caps ignored'
                    : legs.brokenCount === 0
                      ? 'Base movement'
                      : `Broken legs ${legs.brokenCount} · cap ${legs.movementCap}`
                  : undefined
              }
            >
              <div style={{ fontSize: 10, opacity: 0.55 }}>{lab}</div>
              <div
                style={{
                  fontSize: 16,
                  fontWeight: 600,
                  fontVariantNumeric: 'tabular-nums',
                  color: capped ? '#fbbf24' : undefined,
                }}
              >
                {key === 'movement' && effMov != null ? effMov : base[key]}
              </div>
              {key === 'movement' && capped ? (
                <div style={{ fontSize: 9, opacity: 0.65, marginTop: 2 }}>
                  base {base.movement}
                  {legs?.mounted ? ' · mtd' : ''}
                </div>
              ) : key === 'movement' && unit.combatStats.mounted ? (
                <div style={{ fontSize: 9, opacity: 0.65, marginTop: 2 }}>mounted</div>
              ) : null}
            </div>
          );
        })}
      </div>

      <h3 style={{ margin: '18px 0 8px', fontSize: 13, opacity: 0.7, letterSpacing: 0.4 }}>
        LOADOUT
      </h3>
      <div style={{ fontSize: 13, lineHeight: 1.55 }}>
        <div>
          <span style={{ opacity: 0.55 }}>Main-hand · </span>
          {mainhand
            ? `${mainhand.instance.name}${mainhand.instance.weaponType ? ` (${mainhand.instance.weaponType})` : ''} · dur ${(mainhand.durabilityRatio * 100).toFixed(0)}%`
            : '— empty / punch'}
        </div>
        <div>
          <span style={{ opacity: 0.55 }}>Off-hand · </span>
          {offhand
            ? `${offhand.instance.name} · dur ${(offhand.durabilityRatio * 100).toFixed(0)}%`
            : '— empty'}
        </div>
        <div>
          <span style={{ opacity: 0.55 }}>Gear weight · </span>
          {gearWeight.toFixed(2)}
        </div>
        <div style={{ marginTop: 6, fontSize: 12, opacity: 0.75 }}>
          {snapshot.equipped
            .filter(
              (e) =>
                e.resolved.durabilityRatio <= 0 &&
                e.resolved.instance.itemType === 'armor'
            )
            .map((e) => (
              <div
                key={e.slot}
                style={{
                  color: '#f9a8d4',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  marginBottom: 4,
                }}
              >
                <span>
                  Ruined: {e.resolved.instance.name}{' '}
                  <span style={{ opacity: 0.6 }}>({e.slot})</span>
                </span>
                {onDiscardRuined ? (
                  <button
                    type="button"
                    onClick={() => onDiscardRuined(e.slot)}
                    style={{
                      padding: '2px 8px',
                      fontSize: 11,
                      background: 'rgba(244,114,182,0.15)',
                      color: '#fbcfe8',
                      border: '1px solid rgba(244,114,182,0.45)',
                      borderRadius: 4,
                      cursor: 'pointer',
                    }}
                  >
                    Discard
                  </button>
                ) : null}
              </div>
            ))}
        </div>
      </div>

      <h3 style={{ margin: '18px 0 8px', fontSize: 13, opacity: 0.7, letterSpacing: 0.4 }}>
        STANCE
      </h3>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <label style={{ fontSize: 12, opacity: 0.75 }}>
          Cover
          <select
            value={currentStance.cover}
            onChange={(e) =>
              onStanceChange({ cover: e.target.value as CoverStanceId })
            }
            style={{ ...selectStyle, width: '100%', marginTop: 4, borderColor: `${accent}66` }}
          >
            {COVER_STANCES.map((id) => (
              <option key={id} value={id}>
                {formatStanceLabel(id)}
              </option>
            ))}
          </select>
        </label>
        <label style={{ fontSize: 12, opacity: 0.75 }}>
          Strike
          <select
            value={currentStance.strike}
            onChange={(e) =>
              onStanceChange({ strike: e.target.value as StrikeStanceId })
            }
            style={{ ...selectStyle, width: '100%', marginTop: 4, borderColor: `${accent}66` }}
          >
            {STRIKE_STANCES.map((id) => (
              <option key={id} value={id}>
                {formatStanceLabel(id)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p style={{ margin: '8px 0 0', fontSize: 11, opacity: 0.6 }}>
        Preferred {formatStanceLabel(unit.combatStats.preferredCover)} /{' '}
        {formatStanceLabel(unit.combatStats.preferredStrike)}
        <br />
        Style{' '}
        <strong>
          {formatFightingStyleLabel(unit.combatStats.fightingStyleId)}
        </strong>
      </p>
      {trainedStanceSkills.length > 0 && (
        <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12, opacity: 0.85 }}>
          {trainedStanceSkills.map((s) => (
            <li key={s.id}>
              {formatStanceLabel(s.id)}: {s.rank}
            </li>
          ))}
        </ul>
      )}

      <h3 style={{ margin: '18px 0 8px', fontSize: 13, opacity: 0.7, letterSpacing: 0.4 }}>
        TRAINED WEAPON SKILLS
      </h3>
      {trainedWeaponSkills.length === 0 ? (
        <p style={{ margin: 0, fontSize: 12, opacity: 0.55 }}>None above baseline.</p>
      ) : (
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
          {trainedWeaponSkills.slice(0, 6).map((s) => (
            <li key={s.type}>
              <code>{s.type}</code>: {s.rank}
            </li>
          ))}
        </ul>
      )}

      <div style={{ marginTop: 14 }}>
        <Link to={`/characters/detailed/${unit.id}`} style={{ fontSize: 12, color: accent }}>
          Open full detail →
        </Link>
      </div>
    </div>
  );
}

const selectStyle: CSSProperties = {
  background: '#1a1a24',
  color: '#eee',
  border: '1px solid #555',
  borderRadius: 6,
  padding: '4px 8px',
  fontSize: 13,
  maxWidth: '100%',
};

function MatchupPreview({
  attacker,
  defender,
  aim,
  label,
  distanceBand = 1,
  shotKind = 'melee',
}: {
  attacker: CombatantSnapshot | null;
  defender: CombatantSnapshot | null;
  aim: AttackTargetKey;
  label: string;
  distanceBand?: number;
  /** Player bow release uses the distance-scaled QTE. NPC bows stay on the accuracy roll. */
  shotKind?: 'melee' | 'player-bow' | 'npc-bow';
}) {
  if (!attacker || !defender) return null;
  const strike = attacker.unit.combatStats.currentStance.strike;
  const cover = defender.unit.combatStats.currentStance.cover;
  const weaponType = resolveAttackerWeaponType(attacker);
  const matchup = evaluateStanceMatchupFromSkills(
    strike,
    cover,
    attacker.unit.combatStats.stanceSkill,
    defender.unit.combatStats.stanceSkill,
    weaponType
  );
  const spillSkills = {
    attackerWeaponSkill:
      (attacker.unit.combatStats.weaponSkill as Record<string, number>)[
        weaponType
      ] ?? 1,
    attackerSkill: attacker.unit.combatStats.base.skill,
    defenderCoverSkill:
      (defender.unit.combatStats.stanceSkill as Record<string, number>)[
        cover
      ] ?? 1,
  };
  const presented = summarizeRemappedAim(aim, cover, 4, undefined, spillSkills);
  const competence = calcRhythmCompetence(attacker.unit, weaponType, strike, {
    itemsById: attacker.itemsById,
  });
  const weaponSkill =
    (attacker.unit.combatStats.weaponSkill as Record<string, number>)[
      weaponType
    ] ?? 1;
  const attackPeriodSeconds = fighterAttackPeriod(
    { unit: attacker.unit, itemsById: attacker.itemsById },
    'attacker'
  ).period;
  const bowRelease =
    shotKind === 'player-bow'
      ? bowReleaseRhythmWindow({
          competence,
          distanceBand,
          weaponSkill,
          attackPeriodSeconds,
        })
      : null;
  const rhythmWindow =
    bowRelease?.window ??
    scaleRhythmWindowFromCompetence(matchup.windowFactor, competence, {
      attackPeriodSeconds,
    });
  const bands = bandDurationsMs(rhythmWindow);
  const relationColor =
    matchup.relation === 'opposite'
      ? '#86efac'
      : matchup.relation === 'same'
        ? '#fca5a5'
        : '#fde68a';
  return (
    <div
      style={{
        width: '100%',
        fontSize: 11,
        lineHeight: 1.45,
        background: 'rgba(255,255,255,0.04)',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: 8,
        padding: '8px 10px',
        textAlign: 'left',
      }}
    >
      <div style={{ opacity: 0.55, marginBottom: 4 }}>{label}</div>
      <div>
        {formatStanceLabel(strike)} vs {formatStanceLabel(cover)}
      </div>
      <div style={{ color: relationColor, fontWeight: 600 }}>
        {matchup.relation}
        {matchup.relation === 'same'
          ? ' (guarded)'
          : matchup.relation === 'opposite'
            ? ' (exposed)'
            : ''}
      </div>
      <div style={{ opacity: 0.8 }}>
        net guard {matchup.netGuard.toFixed(2)} · attack window ×{matchup.windowFactor.toFixed(2)} ·
        parry window ×{matchup.parryWindowFactor.toFixed(2)}
        <span style={{ opacity: 0.55 }}> preview</span>
      </div>
      <div style={{ opacity: 0.8, marginTop: 2 }}>
        {formatAimSpillPreview(spillSkills)}
      </div>
      <div style={{ opacity: 0.75, marginTop: 2 }}>
        {aim} presents:{' '}
        {presented
          .map((p) => `${formatBodyPartLabel(p.part)} ${(p.ratio * 100).toFixed(0)}%`)
          .join(', ')}
      </div>
      <div style={{ opacity: 0.8, marginTop: 2 }}>
        competence {competence.competence.toFixed(2)} (weapon {competence.weaponEff.toFixed(2)} ·
        strike {competence.strikeEff.toFixed(2)})
      </div>
      <div style={{ opacity: 0.75 }}>
        {weaponType} skill → specific {competence.weaponSpecific.toFixed(2)} · family{' '}
        {competence.weaponFamily.toFixed(2)} · general {competence.weaponGeneral.toFixed(2)}
      </div>
      <div style={{ opacity: 0.8, marginTop: 2 }}>
        {shotKind === 'npc-bow' ? (
          <>
            NPC loose uses the accuracy roll
            <span style={{ opacity: 0.55 }}>
              {' '}
              (player release at this band would be ×
              {calcRangedQteBandScale({ distanceBand, weaponSkill }).toFixed(2)})
            </span>
          </>
        ) : bowRelease ? (
          <>
            release QTE: collapse {bands.totalMs} ms · hit band ~{bands.hitMs} ms ·
            crit band ~{bands.critMs} ms · distance ×{bowRelease.bandScale.toFixed(2)}
          </>
        ) : (
          <>
            rhythm QTE: collapse {bands.totalMs} ms · hit band ~{bands.hitMs} ms · crit
            band ~{bands.critMs} ms
            <span style={{ opacity: 0.55 }}> (if rhythm on)</span>
          </>
        )}
      </div>
      {!matchup.weaponOnPreferredLine && (
        <div style={{ opacity: 0.7 }}>
          {weaponType} prefers {formatStanceLabel(matchup.weaponPreferredStrike)} (affinity{' '}
          {matchup.weaponAffinity})
        </div>
      )}
      <div style={{ marginTop: 4, opacity: 0.75 }}>
        {aim} vs {formatStanceLabel(cover)}:{' '}
        {presented
          .map((p) => `${formatBodyPartLabel(p.part)} ${(p.ratio * 100).toFixed(0)}%`)
          .join(' · ')}
      </div>
    </div>
  );
}

function Battleground() {
  const navigate = useNavigate();
  const [leftId, setLeftId] = useState(DEFAULT_LEFT);
  const [rightId, setRightId] = useState(DEFAULT_RIGHT);
  const [left, setLeft] = useState<FighterState | null>(() => cloneFighter(DEFAULT_LEFT));
  const [right, setRight] = useState<FighterState | null>(() => cloneFighter(DEFAULT_RIGHT));
  const [aim, setAim] = useState<AttackTargetKey>('chest');
  const [attackMode, setAttackMode] = useState<AttackMode>('slash');
  /**
   * Lab override: ignore equipped weapon for the swing (punch/kick).
   * Does not strip inventory — resolve uses unequipped skill + unarmed typeInfo.
   */
  const [forceUnarmed, setForceUnarmed] = useState(false);
  const [unarmedKind, setUnarmedKind] = useState<UnarmedKind>('punch');
  /** Weapons dropped to the fight tile (stun-drop or pry). */
  const [groundDrops, setGroundDrops] = useState<GroundWeaponDrop[]>([]);
  /** Hold currently restraining the left (Player) fighter. */
  const [leftHold, setLeftHold] = useState<SubdueHold | null>(null);
  /** Hold currently restraining the right (NPC) fighter. */
  const [rightHold, setRightHold] = useState<SubdueHold | null>(null);
  /** Lab stub — bypasses predatory health gate; lifts lust to floor. */
  const [leftBerserk, setLeftBerserk] = useState(false);
  const [rightBerserk, setRightBerserk] = useState(false);
  const relationshipGraph = useMemo(
    () => buildCastRelationshipGraph(listDetailedCharacters()),
    []
  );
  const [pendingPry, setPendingPry] = useState<{
    direction: AttackDirection;
    phase: 'evade' | 'struggle';
    struggleSpec: MagicQteSequenceSpec;
  } | null>(null);
  /** Player escape Struggle (arrow sequence) while Caught. */
  const [pendingStruggle, setPendingStruggle] = useState<{
    victimSide: 'left' | 'right';
    spec: MagicQteSequenceSpec;
  } | null>(null);
  /** NPC→Player Subdue: defense QTE before the grab lands. */
  const [pendingSubdueDefense, setPendingSubdueDefense] = useState<{
    direction: AttackDirection;
    aim: AttackTargetKey;
    dodgeWindow: RhythmWindow;
    parryWindow: RhythmWindow;
    canParry: boolean;
  } | null>(null);
  /** Null = free lab aim; otherwise a cast-locked combination attack. */
  const [combinationAttackId, setCombinationAttackId] =
    useState<CombinationAttackId | null>(null);
  /** Engagement band 1–5 (melee only at 1; bows use draw-limited max). */
  const [engagementBand, setEngagementBand] = useState(1);
  const [arrowTemplateId, setArrowTemplateId] = useState('arrow-hunting');
  /** Lab/gameplay: hold direct pressure on worst bleed (needs free hand). */
  const [leftPressureHold, setLeftPressureHold] = useState(false);
  const [rightPressureHold, setRightPressureHold] = useState(false);
  /** Which side is currently being aimed at (drives silhouette sex + attack buttons). */
  const [attackDir, setAttackDir] = useState<AttackDirection>('leftToRight');
  /** Lab toggle: off = instant 100% hit; on = LoD shrinking-square QTE. */
  const [useRhythm, setUseRhythm] = useState(false);
  /** Lab: axis-align QTE squares (no spin) for easier eclipse reading. */
  const [freezeQteSpin, setFreezeQteSpin] = useState(false);
  const [pendingRhythm, setPendingRhythm] = useState<PendingRhythmAttack | null>(
    null
  );
  const [pendingPlayerDefense, setPendingPlayerDefense] =
    useState<PendingPlayerDefense | null>(null);
  const [pendingPlayerBlock, setPendingPlayerBlock] =
    useState<PendingPlayerBlock | null>(null);
  const [log, setLog] = useState<string[]>([
    'Battleground ready. Left = Player (defense QTE → shield block QTE). Right = NPC (chance dodge/parry/block). Attack rhythm optional. Log tags: [wound] [glance] [dodge] [parry] [miss] [block] — explain no/low HP change.',
  ]);
  /** Prose summary of the last finished Run encounter (from structured swing facts). */
  const [encounterNarrative, setEncounterNarrative] = useState(
    ENCOUNTER_NARRATIVE_EMPTY
  );
  /** Lab stub for map move-spend: remaining combat seconds in the turn. */
  const [remainingCombatSeconds, setRemainingCombatSeconds] = useState<number>(
    COMBAT_TUNING.encounter.remainingSecondsDefault
  );
  const remainingCombatSecondsRef = useRef(remainingCombatSeconds);
  remainingCombatSecondsRef.current = remainingCombatSeconds;
  const [encounterRunning, setEncounterRunning] = useState(false);
  const [pendingEncounterQte, setPendingEncounterQte] = useState<
    EncounterQteBeatSpec[] | null
  >(null);
  const encounterRef = useRef<{
    schedule: EncounterSchedule;
    blockMeta: Record<
      string,
      {
        critMultiplier: number;
        attackMode: AttackMode;
        adjustedChance: number;
        blockValue: number;
        aim: AttackTargetKey;
      }
    >;
    narrative: EncounterNarrativeSession;
  } | null>(null);
  const encounterQteRef = useRef<EncounterRhythmQteHandle | null>(null);
  const fightersRef = useRef({ left, right });
  const holdsRef = useRef({ leftHold, rightHold });
  const runAttackRef = useRef<(direction: AttackDirection) => void>(() => {});

  useEffect(() => {
    setLeft(cloneFighter(leftId));
    setLeftHold(null);
  }, [leftId]);

  useEffect(() => {
    setRight(cloneFighter(rightId));
    setRightHold(null);
  }, [rightId]);

  useEffect(() => {
    fightersRef.current = { left, right };
  }, [left, right]);

  useEffect(() => {
    holdsRef.current = { leftHold, rightHold };
  }, [leftHold, rightHold]);

  const fighterWeaponType = (f: FighterState | null): string => {
    if (!f) return 'punch';
    const mainId = f.unit.equipment.mainhand;
    const main = mainId ? f.itemsById[mainId] : null;
    if (!main || main.itemType !== 'weapon') return 'punch';
    return (
      main.weaponType ??
      getItemTemplate(main.templateId)?.weaponType ??
      'punch'
    );
  };

  /** Equipped type, or punch/kick when the lab Unarmed override is on. */
  const effectiveWeaponType = (f: FighterState | null): string =>
    forceUnarmed ? unarmedKind : fighterWeaponType(f);

  const forceUnarmedOpt = forceUnarmed ? unarmedKind : undefined;

  const activeAttacker = attackDir === 'leftToRight' ? left : right;
  const activeWeaponType = effectiveWeaponType(activeAttacker);
  const availableAttackModes = weaponAttackModes(activeWeaponType);
  const activeMainhand = activeAttacker
    ? (() => {
        const id = activeAttacker.unit.equipment.mainhand;
        return id ? activeAttacker.itemsById[id] ?? null : null;
      })()
    : null;
  const activeIsBow = !forceUnarmed && isBowItem(activeMainhand);
  const activeDraw = useMemo(() => {
    if (!activeAttacker || !activeIsBow || !activeMainhand?.weaponType) return null;
    return assessDraw(
      activeAttacker.unit.combatStats.base.strength,
      activeMainhand.weaponType
    );
  }, [activeAttacker, activeIsBow, activeMainhand]);
  const activeArrows = useMemo(
    () => (activeAttacker ? listOwnedArrows(activeAttacker.itemsById) : []),
    [activeAttacker]
  );
  const activeWeaponSkill = useMemo(() => {
    if (!activeAttacker || !activeMainhand?.weaponType) return 1;
    return (
      (activeAttacker.unit.combatStats.weaponSkill as Record<string, number>)[
        activeMainhand.weaponType
      ] ?? 1
    );
  }, [activeAttacker, activeMainhand]);
  const activeAimPrecision = useMemo(() => {
    if (!activeIsBow) return 1;
    return calcRangedAimPrecisionMult({
      aim,
      weaponSkill: activeWeaponSkill,
      distanceBand: engagementBand,
    });
  }, [activeIsBow, aim, activeWeaponSkill, engagementBand]);
  const activeChestFringe = useMemo(() => {
    if (!activeIsBow || aim !== 'chest') return null;
    return calcChestFringeShare({
      weaponSkill: activeWeaponSkill,
      distanceBand: engagementBand,
    });
  }, [activeIsBow, aim, activeWeaponSkill, engagementBand]);
  const activeReleaseScale = useMemo(() => {
    if (!activeIsBow) return null;
    return calcRangedQteBandScale({
      distanceBand: engagementBand,
      weaponSkill: activeWeaponSkill,
    });
  }, [activeIsBow, engagementBand, activeWeaponSkill]);
  const activeAccuracyPreview = useMemo(() => {
    if (!activeAttacker || !activeDraw || !activeMainhand?.weaponType) return null;
    return calcRangedAccuracy({
      unit: activeAttacker.unit,
      weaponType: activeMainhand.weaponType,
      distanceBand: engagementBand,
      drawFrac: activeDraw.drawFrac,
      maxEngageBand: activeDraw.maxEngageBand,
      aim,
    });
  }, [activeAttacker, activeDraw, activeMainhand, engagementBand, aim]);

  /** Player (left) initiates; NPC (right) counters after first land. */
  const encounterPreview = useMemo(() => {
    if (!left || !right) return null;
    const att = fighterAttackPeriod(left, 'attacker');
    const def = fighterAttackPeriod(right, 'defender');
    const schedule = buildEncounterSchedule({
      remainingSeconds: remainingCombatSeconds,
      attackerPeriod: att.period,
      defenderPeriod: def.period,
    });
    return {
      att,
      def,
      schedule,
      times: previewSwingTimes(schedule),
    };
  }, [left, right, remainingCombatSeconds]);

  useEffect(() => {
    setAttackMode((prev) => clampAttackMode(activeWeaponType, prev));
  }, [activeWeaponType, attackDir, leftId, rightId]);

  useEffect(() => {
    if (forceUnarmed && unarmedKind === 'knee' && aim !== 'groin') {
      setAim('groin');
    }
  }, [forceUnarmed, unarmedKind, aim]);

  const availableCombinationAttacks = useMemo(
    () => listCombinationAttacksForUnit(leftId),
    [leftId]
  );

  useEffect(() => {
    if (!combinationAttackId) return;
    if (
      availableCombinationAttacks.some((c) => c.id === combinationAttackId)
    ) {
      return;
    }
    setCombinationAttackId(null);
  }, [availableCombinationAttacks, combinationAttackId]);

  const activeCombination = getCombinationAttack(combinationAttackId);

  // Keep arrow selection valid for the active shooter's owned stock.
  useEffect(() => {
    if (activeArrows.length === 0) return;
    if (activeArrows.some((a) => a.templateId === arrowTemplateId)) return;
    setArrowTemplateId(activeArrows[0]!.templateId);
  }, [activeArrows, arrowTemplateId]);

  const leftSnap = useMemo(
    () => (left ? compileCombatant(left.unit, left.itemsById) : null),
    [left]
  );
  const rightSnap = useMemo(
    () => (right ? compileCombatant(right.unit, right.itemsById) : null),
    [right]
  );

  /** Defense % for each fighter vs the other as attacker (stance-aware). */
  const leftDefense = useMemo(
    () => (left && right ? calcDefenseChancesVsAttacker(left, right) : null),
    [left, right]
  );
  const rightDefense = useMemo(
    () => (right && left ? calcDefenseChancesVsAttacker(right, left) : null),
    [left, right]
  );

  const pushLog = (lines: string | string[]) => {
    const batch = Array.isArray(lines) ? lines : [lines];
    const stamped = batch.map((line) => `[${new Date().toLocaleTimeString()}] ${line}`);
    setLog((prev) => [...stamped.reverse(), ...prev].slice(0, 80));
  };

  const noteEncounterNarrativeSwing = (swing: EncounterNarrativeSwing) => {
    const run = encounterRef.current;
    if (!run?.narrative) return;
    recordEncounterSwing(run.narrative, swing);
  };

  /** After a resolve mutates fighters, record newly applied / transitioned statuses. */
  const noteEncounterStatusFromFighters = (
    playerUnit: DetailedUnit | undefined,
    npcUnit: DetailedUnit | undefined,
    afterSwingIndex?: number
  ) => {
    const run = encounterRef.current;
    if (!run?.narrative) return;
    if (playerUnit) {
      recordEncounterStatusDiff(
        run.narrative,
        'player',
        playerUnit,
        afterSwingIndex
      );
    }
    if (npcUnit) {
      recordEncounterStatusDiff(
        run.narrative,
        'npc',
        npcUnit,
        afterSwingIndex
      );
    }
  };

  const setMountedOnSide = (side: 'left' | 'right', mounted: boolean) => {
    const fighter = side === 'left' ? left : right;
    const setFighter = side === 'left' ? setLeft : setRight;
    if (!fighter) return;
    const next: FighterState = {
      unit: {
        ...fighter.unit,
        combatStats: {
          ...fighter.unit.combatStats,
          mounted,
        },
      },
      itemsById: fighter.itemsById,
    };
    setFighter(next);
    const legs = assessBrokenLegs(next.unit);
    const eff = getEffectiveMovement(next.unit);
    pushLog(
      `${next.unit.name} ${mounted ? 'mounted' : 'dismounted'} · MOV ${eff}${
        legs.brokenCount > 0
          ? ` (broken legs ${legs.brokenCount}${mounted ? ', mount ignores cap' : ''})`
          : ''
      }.`
    );
  };

  const finishEncounterNarrative = (opts?: {
    aborted?: boolean;
    reason?: string;
  }) => {
    const run = encounterRef.current;
    if (!run?.narrative) return;
    if (opts?.aborted) {
      run.narrative.aborted = true;
      run.narrative.abortReason = opts.reason;
    }
    setEncounterNarrative(composeEncounterNarrative(run.narrative));
  };

  const noteGroundDrop = (drop: GroundWeaponDrop | null | undefined) => {
    if (!drop) return;
    setGroundDrops((prev) => [...prev, drop]);
  };

  /**
   * Face/groin shock on a Subdue holder can pry their grip free (same stun
   * thresholds as weapon-drop). Victim or rescuer both work — feasibility of
   * the strike is whatever resolve already allowed.
   */
  const maybeBreakSubdueGripFromHit = (input: {
    defender: FighterState;
    bodypart?: BodyPartId;
    damagePercent: number;
    blocked?: boolean;
  }) => {
    if (input.blocked || !input.bodypart || !(input.damagePercent > 0)) return;
    const defenderId = input.defender.unit.id;
    const { leftHold: lh, rightHold: rh } = holdsRef.current;
    const attempts: Array<{
      hold: SubdueHold | null;
      clear: () => void;
    }> = [
      { hold: lh, clear: () => setLeftHold(null) },
      { hold: rh, clear: () => setRightHold(null) },
    ];
    for (const { hold, clear } of attempts) {
      if (!hold || hold.holderUnitId !== defenderId) continue;
      const rolled = rollStunGripBreak(
        input.defender,
        hold,
        input.bodypart,
        input.damagePercent
      );
      if (rolled.log.length > 0) pushLog(rolled.log);
      if (rolled.released) {
        clear();
        // Keep holdsRef current for same-tick follow-up resolves.
        if (hold === lh) holdsRef.current.leftHold = null;
        if (hold === rh) holdsRef.current.rightHold = null;
      }
    }
  };

  const spendActionSeconds = (seconds: number) => {
    if (seconds <= 0) return;
    setRemainingCombatSeconds((s) =>
      Math.max(
        COMBAT_TUNING.encounter.remainingSecondsMin,
        roundToThousandths(s - seconds)
      )
    );
  };

  const discardRuinedOnSide = (side: 'left' | 'right', slot: ItemSlot) => {
    const fighter = side === 'left' ? left : right;
    const setFighter = side === 'left' ? setLeft : setRight;
    if (!fighter) return;
    const next: FighterState = {
      unit: {
        ...fighter.unit,
        equipment: { ...fighter.unit.equipment },
      },
      itemsById: { ...fighter.itemsById },
    };
    const r = discardEquipped(
      { unit: next.unit, itemsById: next.itemsById },
      slot
    );
    if (!r.ok) {
      pushLog(r.message);
      return;
    }
    setFighter(next);
    pushLog(
      `${next.unit.name} discards ruined ${r.item.name} (${slot}) — removed from loadout.`
    );
  };

  const toggleBandageOnSide = (side: 'left' | 'right', part: BodyPartId) => {
    const fighter = side === 'left' ? left : right;
    const setFighter = side === 'left' ? setLeft : setRight;
    if (!fighter) return;
    const unit = structuredClone(fighter.unit) as DetailedUnit;
    const itemsById = { ...fighter.itemsById };
    const dressed = !!unit.combatStats.itemizedHealth[part]?.dressed;
    if (dressed) {
      const r = removeBandage(unit.combatStats.itemizedHealth, part);
      if (!r.ok) {
        pushLog(r.message);
        return;
      }
      setFighter({ unit, itemsById });
      pushLog(
        `${unit.name}: removed bandage from ${formatBodyPartLabel(part)}.`
      );
      return;
    }
    const had = !!findOwnedConsumable(itemsById, BANDAGE_TEMPLATE_ID);
    const r = useBandageOnPart(unit.combatStats.itemizedHealth, part, itemsById, {
      allowLabFree: true,
    });
    if (!r.ok) {
      pushLog(r.message);
      return;
    }
    setFighter({ unit, itemsById });
    pushLog(
      `${unit.name}: bandage → ${formatBodyPartLabel(part)}${
        r.labFree || !had ? ' · lab free' : ' · consumed'
      }.`
    );
  };

  const toggleVulneraryOnSide = (side: 'left' | 'right', part: BodyPartId) => {
    const fighter = side === 'left' ? left : right;
    const setFighter = side === 'left' ? setLeft : setRight;
    if (!fighter) return;
    const unit = structuredClone(fighter.unit) as DetailedUnit;
    const itemsById = { ...fighter.itemsById };
    const salved = !!unit.combatStats.itemizedHealth[part]?.vulnerary;
    if (salved) {
      const r = removeVulnerary(unit.combatStats.itemizedHealth, part);
      if (!r.ok) {
        pushLog(r.message);
        return;
      }
      setFighter({ unit, itemsById });
      pushLog(
        `${unit.name}: removed vulnerary from ${formatBodyPartLabel(part)}.`
      );
      return;
    }
    const had = !!findOwnedConsumable(itemsById, VULNERARY_TEMPLATE_ID);
    const r = useVulneraryOnPart(
      unit.combatStats.itemizedHealth,
      part,
      itemsById,
      { allowLabFree: true }
    );
    if (!r.ok) {
      pushLog(r.message);
      return;
    }
    setFighter({ unit, itemsById });
    pushLog(
      `${unit.name}: vulnerary → ${formatBodyPartLabel(part)}${
        r.labFree || !had ? ' · lab free' : ' · consumed'
      }.`
    );
    if (r.warning) pushLog(r.warning);
  };

  /** Movement while shafts are lodged — bumps internal bleed. */
  const applyLodgedActionAggravation = (
    fighter: FighterState,
    label = 'action'
  ): { fighter: FighterState; log: string[] } => {
    const lodged = listLodgedArrowParts(fighter.unit.combatStats.itemizedHealth);
    if (lodged.length === 0) return { fighter, log: [] };
    const next: FighterState = {
      unit: structuredClone(fighter.unit) as DetailedUnit,
      itemsById: fighter.itemsById,
    };
    const r = aggravateLodgedArrows(next.unit.combatStats.itemizedHealth, {
      actions: 1,
    });
    if (r.parts.length === 0) return { fighter, log: [] };
    return {
      fighter: next,
      log: [
        `${next.unit.name}: lodged shaft wriggle (${label}) on ${r.parts
          .map((p) => formatBodyPartLabel(p))
          .join(', ')}.`,
      ],
    };
  };

  const extractArrowOnSide = (side: 'left' | 'right', part: BodyPartId) => {
    const fighter = side === 'left' ? left : right;
    const setFighter = side === 'left' ? setLeft : setRight;
    if (!fighter) return;
    const unit = structuredClone(fighter.unit) as DetailedUnit;
    const r = extractLodgedArrow(unit.combatStats.itemizedHealth, part);
    if (!r.ok) {
      pushLog(r.message);
      return;
    }
    setFighter({ unit, itemsById: fighter.itemsById });
    pushLog(
      `${unit.name}: extracted ${r.removed.name} (${formatArrowComposition(r.removed)}) from ${formatBodyPartLabel(part)} — ext +${(r.externalSpike * 100).toFixed(0)}% · int +${(r.internalSpike * 100).toFixed(0)}%.`
    );
  };

  const defenderSnap = attackDir === 'leftToRight' ? rightSnap : leftSnap;
  const defenderLabel =
    attackDir === 'leftToRight'
      ? `Targeting ${rightSnap?.unit.name ?? 'NPC'} (NPC)`
      : `Targeting ${leftSnap?.unit.name ?? 'Player'} (Player)`;
  const defenderSex = defenderSnap?.unit.sex ?? 'M';
  const aimAccent = attackDir === 'leftToRight' ? '#fca5a5' : '#7dd3fc';

  const buildRhythmWindow = (
    attackerSnap: CombatantSnapshot | null,
    defenderSnapLocal: CombatantSnapshot | null,
    attackPeriodSeconds?: number
  ): RhythmWindow => {
    if (!attackerSnap || !defenderSnapLocal) {
      return scaleRhythmWindow({
        windowFactor: 1,
        competence: 0.5,
        attackPeriodSeconds,
      });
    }
    const weaponType = resolveAttackerWeaponType(attackerSnap);
    const strike = attackerSnap.unit.combatStats.currentStance.strike;
    const m = evaluateStanceMatchupFromSkills(
      strike,
      defenderSnapLocal.unit.combatStats.currentStance.cover,
      attackerSnap.unit.combatStats.stanceSkill,
      defenderSnapLocal.unit.combatStats.stanceSkill,
      weaponType
    );
    const competence = calcRhythmCompetence(
      attackerSnap.unit,
      weaponType,
      strike,
      { itemsById: attackerSnap.itemsById }
    );
    const period =
      attackPeriodSeconds ??
      fighterAttackPeriod(
        { unit: attackerSnap.unit, itemsById: attackerSnap.itemsById },
        'attacker'
      ).period;
    return scaleRhythmWindowFromCompetence(m.windowFactor, competence, {
      attackPeriodSeconds: period,
    });
  };

  const applyConnectedAttack = (
    direction: AttackDirection,
    grade: RhythmGrade | 'bypass',
    opts?: { skipNpcDefense?: boolean; aim?: AttackTargetKey; aimReason?: string }
  ) => {
    if (!left || !right) {
      pushLog('Cannot attack — pick two valid fighters.');
      return;
    }
    const attacker = direction === 'leftToRight' ? left : right;
    const defender = direction === 'leftToRight' ? right : left;
    const tag =
      grade === 'bypass'
        ? '[bypass:swing connects]'
        : `[rhythm:${grade}]`;
    const critMultiplier =
      grade === 'crit' ? COMBAT_TUNING.rhythm.critAttackMultiplier : 1;
    const mode = clampAttackMode(effectiveWeaponType(attacker), attackMode);

    // Player is left: NPC→Player uses defense QTE (LMB dodge / RMB parry).
    if (direction === 'rightToLeft') {
      const incomingPeriod = fighterAttackPeriod(attacker, 'attacker').period;
      // Proactive NPC aim: style matrix with neutral mid exposure (not lab mirror).
      // Prefer aim already picked when the rhythm QTE opened.
      const npcAim = opts?.aim
        ? {
            aim: opts.aim,
            reason:
              opts.aimReason ??
              `${formatFightingStyleLabel(attacker.unit.combatStats.fightingStyleId)} → ${opts.aim}`,
          }
        : pickCounterAim({
            fightingStyleId: attacker.unit.combatStats.fightingStyleId,
            incomingAim: 'chest',
            wisdom: attacker.unit.combatStats.base.wisdom,
          });
      const dodgeBuilt = scaleDefenseRhythmWindow({
        verb: 'dodge',
        defender: defender.unit,
        itemsById: defender.itemsById,
        attacker: attacker.unit,
        attackerItemsById: attacker.itemsById,
        attackPeriodSeconds: incomingPeriod,
      });
      const parryBuilt = scaleDefenseRhythmWindow({
        verb: 'parry',
        defender: defender.unit,
        itemsById: defender.itemsById,
        attacker: attacker.unit,
        attackerItemsById: attacker.itemsById,
        attackPeriodSeconds: incomingPeriod,
      });
      setPendingPlayerDefense({
        direction,
        critMultiplier,
        aim: npcAim.aim,
        tag,
        dodgeWindow: dodgeBuilt.window,
        parryWindow: parryBuilt.window,
        canParry: canParryWith(defender.unit, defender.itemsById),
        attackMode: mode,
      });
      pushLog([
        tag,
        `Incoming on Player (${ATTACK_MODE_LABELS[mode]}) · ${npcAim.reason} — LMB/Space dodge, RMB/P parry.`,
      ]);
      return;
    }

    // Player→NPC: RNG defense only when not already resolved via QTE band zones
    // (rhythm ON uses hit/crit edge zoning instead).
    let defenseDefender = defender;
    let defenseLog: string[] = [];
    if (!opts?.skipNpcDefense) {
      const defense = resolveNpcDefense(attacker, defender);
      if (defense.outcome !== 'none') {
        // Defender moved (dodge/parry); attacker also exerted.
        const defAgg = applyLodgedActionAggravation(
          defense.defender,
          defense.outcome
        );
        const atkAgg = applyLodgedActionAggravation(attacker, 'attack');
        setRight(defAgg.fighter);
        setLeft(atkAgg.fighter);
        pushLog([tag, ...defense.log, ...defAgg.log, ...atkAgg.log]);
        return;
      }
      defenseDefender = defense.defender;
      defenseLog = defense.log;
    }

    const result = resolveBasicAttack(attacker, defenseDefender, aim, {
      critMultiplier,
      attackMode: mode,
      forceUnarmed: forceUnarmedOpt,
      disarmBankSide: 'right',
    });
    const atkAgg = applyLodgedActionAggravation(result.attacker, 'attack');
    setLeft(atkAgg.fighter);
    setRight(result.defender);
    noteGroundDrop(result.groundDrop);
    pushLog([tag, ...defenseLog, ...result.log, ...atkAgg.log]);
    maybeBreakSubdueGripFromHit({
      defender: result.defender,
      bodypart: result.bodypart,
      damagePercent: result.damagePercent,
      blocked: result.blocked,
    });
  };

  const clearPlayerDefense = () => {
    setPendingPlayerDefense(null);
  };

  const finishEncounterBeatRef = useRef<
    (pushBackSide: EncounterSide | null) => void
  >(() => {});

  const applyPlayerDefenseSuccess = (
    verb: 'dodge' | 'parry',
    grade: RhythmGrade
  ) => {
    if (!pendingPlayerDefense || !left || !right) return;
    const defender = {
      unit: structuredClone(left.unit) as DetailedUnit,
      itemsById: structuredClone(left.itemsById),
    };
    const attacker = right;
    let cost = 0;
    let qualityNote = '';
    const traumaStam = calcTraumaPenalties(
      defender.unit.combatStats.itemizedHealth,
      defender.unit.combatStats.organs
    ).staminaDrainMult;
    if (verb === 'dodge') {
      const quality = grade === 'crit' ? 'precise' : 'sloppy';
      cost = calcDodgeStamina(quality, traumaStam);
      qualityNote = `${quality} dodge`;
    } else {
      const quality = grade === 'crit' ? 'clean' : 'edge';
      cost = calcParryStamina({
        quality,
        attackerCon: attacker.unit.combatStats.base.constitution,
        defenderCon: defender.unit.combatStats.base.constitution,
        staminaDrainMult: traumaStam,
      });
      qualityNote = `${quality} parry`;
    }
    const b = defender.unit.combatStats.base;
    b.staminaCurrent = Math.max(
      0,
      roundToThousandths(b.staminaCurrent - cost)
    );
    const defAgg = applyLodgedActionAggravation(defender, qualityNote);
    // Attacker also completed the swing attempt.
    const atkAgg = applyLodgedActionAggravation(attacker, 'attack');
    setLeft(defAgg.fighter);
    setRight(atkAgg.fighter);
    const outcomeTag =
      verb === 'dodge' ? COMBAT_LOG_TAG.dodge : COMBAT_LOG_TAG.parry;
    pushLog([
      pendingPlayerDefense.tag,
      `${outcomeTag} ${defender.unit.name} ${qualityNote}. Stamina −${cost} → ${b.staminaCurrent}. · no wound`,
      ...defAgg.log,
      ...atkAgg.log,
    ]);
    clearPlayerDefense();
    // Clean dodge/parry — no push-back; advance encounter.
    finishEncounterBeatRef.current(null);
  };

  const clearPlayerBlock = () => {
    setPendingPlayerBlock(null);
  };

  const landPlayerHitAfterDefense = (
    blockOutcome: 'force' | 'skip',
    meta: {
      critMultiplier: number;
      tag: string;
      aim: AttackTargetKey;
      attackMode: AttackMode;
      preface?: string[];
      /** Crit-band → redirect; hit-band → flat. */
      blockStyle?: 'flat' | 'redirect';
    }
  ) => {
    if (!left || !right) return;
    const result = resolveBasicAttack(right, left, meta.aim, {
      critMultiplier: meta.critMultiplier,
      attackMode: meta.attackMode,
      blockOutcome,
      blockStyle: meta.blockStyle,
      forceUnarmed: forceUnarmedOpt,
      disarmBankSide: 'left',
    });
    setRight(result.attacker);
    setLeft(result.defender);
    noteGroundDrop(result.groundDrop);
    pushLog([meta.tag, ...(meta.preface ?? []), ...result.log]);
    maybeBreakSubdueGripFromHit({
      defender: result.defender,
      bodypart: result.bodypart,
      damagePercent: result.damagePercent,
      blocked: result.blocked,
    });
    // Unresolved connect on Player → push-back Player’s next land.
    finishEncounterBeatRef.current('attacker');
  };

  /**
   * Dodge/parry mistimed or cancelled. If the player has a shield, open the
   * block QTE; otherwise resolve the connecting hit (after attacker miss roll).
   */
  const applyPlayerDefenseFail = (
    priorAttempt: BlockPriorAttempt = 'none',
    source: 'fail' | 'cancel' = 'fail'
  ) => {
    if (!pendingPlayerDefense || !left || !right) return;
    const { critMultiplier, tag, aim: defAim, attackMode: mode } =
      pendingPlayerDefense;
    const failVerb =
      source === 'cancel' ? 'cancels dodge/parry' : 'mistimes defense';

    // After failed dodge/parry: attacker-only miss roll (competence → 4–33% + style aim).
    const weaponType = effectiveWeaponType(right);
    const unarmedMissAdd = forceUnarmedOpt
      ? assessUnarmedMelee({
          kind: forceUnarmedOpt,
          attacker: right.unit,
          defender: left.unit,
          itemsById: right.itemsById,
          aim: defAim,
        }).missChanceAdd
      : 0;
    const miss = rollAttackerMiss(
      right.unit,
      weaponType,
      Math.random,
      right.itemsById,
      defAim,
      unarmedMissAdd
    );
    if (miss.missed) {
      const styleNote =
        miss.styleAimMod !== 0
          ? `, style aim ${miss.styleAimMod > 0 ? '+' : ''}${miss.styleAimMod.toFixed(2)}`
          : '';
      const detail = `${left.unit.name} ${failVerb}, but ${right.unit.name} misses ${AIM_ZONE_LABELS[defAim]} (p=${miss.chance.toFixed(2)}, roll=${miss.roll.toFixed(2)}, competence ${miss.competence.toFixed(2)}${styleNote}).`;
      clearPlayerDefense();
      applyMissedAttack('rightToLeft', { tag, detail });
      finishEncounterBeatRef.current(null);
      return;
    }

    if (canBlockWith(left.unit, left.itemsById)) {
      const built = scaleBlockRhythmWindow({
        defender: left.unit,
        itemsById: left.itemsById,
        attacker: right.unit,
        attackerItemsById: right.itemsById,
        priorAttempt,
        aim: defAim,
        attackPeriodSeconds: fighterAttackPeriod(right, 'attacker').period,
      });
      clearPlayerDefense();
      setPendingPlayerBlock({
        direction: 'rightToLeft',
        critMultiplier,
        aim: defAim,
        tag,
        attackMode: mode,
        blockWindow: built.window,
        adjustedChance: built.adjustedChance,
        baseChance: built.baseChance,
        blockValue: built.blockValue,
        priorAttempt,
      });
      const attemptNote =
        source === 'cancel'
          ? 'after cancel'
          : priorAttempt === 'none'
            ? 'no dodge/parry press'
            : priorAttempt === 'dodge'
              ? 'after mistimed dodge'
              : built.shieldTypeId === 'buckler'
                ? 'after mistimed parry (buckler: no attempt tax)'
                : 'after mistimed parry';
      const legsNote =
        defAim === 'legLeft' || defAim === 'legRight' ? ' · legs aim tax' : '';
      const stanceNote = ` · ${built.matchup.strike} vs ${built.matchup.cover} (block stance ×${built.stanceBandMult.toFixed(2)})`;
      pushLog([
        tag,
        `${left.unit.name} ${failVerb} — raise shield (${attemptNote}${legsNote}${stanceNote}). Block window from p=${built.adjustedChance.toFixed(2)} (base ${built.baseChance.toFixed(2)}, absorb ${built.blockValue.toFixed(2)}, ${built.window.durationMs} ms).`,
      ]);
      return;
    }

    landPlayerHitAfterDefense('skip', {
      critMultiplier,
      tag,
      aim: defAim,
      attackMode: mode,
      preface: [
        `${left.unit.name} ${failVerb} — hit lands (attacker miss p=${miss.chance.toFixed(2)}, roll=${miss.roll.toFixed(2)}).`,
      ],
    });
    clearPlayerDefense();
  };

  const applyPlayerBlockSuccess = (grade: RhythmGrade) => {
    if (!pendingPlayerBlock || !left || !right) return;
    const { critMultiplier, tag, aim: defAim, attackMode: mode, adjustedChance } =
      pendingPlayerBlock;
    const blockStyle = grade === 'crit' ? 'redirect' : 'flat';
    const quality = blockStyle === 'redirect' ? 'redirecting' : 'flat';
    clearPlayerBlock();
    landPlayerHitAfterDefense('force', {
      critMultiplier,
      tag,
      aim: defAim,
      attackMode: mode,
      blockStyle,
      preface: [
        `${COMBAT_LOG_TAG.block} ${left.unit.name} ${quality} blocks (QTE · window p=${adjustedChance.toFixed(2)}).`,
      ],
    });
  };

  const applyPlayerBlockFail = () => {
    if (!pendingPlayerBlock || !left || !right) return;
    const { critMultiplier, tag, aim: defAim, attackMode: mode, adjustedChance } =
      pendingPlayerBlock;
    clearPlayerBlock();
    landPlayerHitAfterDefense('skip', {
      critMultiplier,
      tag,
      aim: defAim,
      attackMode: mode,
      preface: [
        `${COMBAT_LOG_TAG.blockFail} ${left.unit.name} mistimes the shield (window p=${adjustedChance.toFixed(2)}) — blow gets through.`,
      ],
    });
  };

  const onDefenseRhythmResult = (
    grade: RhythmGrade,
    detail: { verb?: DefenseVerb }
  ) => {
    if (grade === 'miss' || !detail.verb || detail.verb === 'block') {
      const prior: BlockPriorAttempt =
        detail.verb === 'dodge' || detail.verb === 'parry'
          ? detail.verb
          : 'none';
      applyPlayerDefenseFail(prior);
      return;
    }
    applyPlayerDefenseSuccess(detail.verb, grade);
  };

  const onBlockRhythmResult = (grade: RhythmGrade) => {
    if (grade === 'miss') {
      applyPlayerBlockFail();
      return;
    }
    applyPlayerBlockSuccess(grade);
  };

  const applyMissedAttack = (
    direction: AttackDirection,
    opts?: { tag?: string; detail?: string; aim?: AttackTargetKey }
  ) => {
    if (!left || !right) return;
    const attackerIn = direction === 'leftToRight' ? left : right;
    const attacker = {
      unit: structuredClone(attackerIn.unit),
      itemsById: structuredClone(attackerIn.itemsById),
    };
    const strikeAim = opts?.aim ?? aim;
    const mainId = attacker.unit.equipment.mainhand;
    const offId = attacker.unit.equipment.offhand;
    const mainhand = mainId ? attacker.itemsById[mainId] ?? null : null;
    const offhand = offId ? attacker.itemsById[offId] ?? null : null;
    const offhandIsShield = offhand?.itemType === 'shield';
    const offTemplate = offhand ? getItemTemplate(offhand.templateId) : null;
    const offhandWeight =
      offhand && offTemplate ? calcItemWeight(offTemplate) : 0;
    const twoHanding =
      !!(
        mainhand &&
        getItemTemplate(mainhand.templateId)?.flags?.twoHandOptional
      ) &&
      !offhandIsShield &&
      offhandWeight <= 0;
    const fullSwing = calcAttackerSwingStamina({
      attacker: attacker.unit,
      mainhand,
      offhandWeight,
      twoHanding,
    });
    const loss = roundToThousandths(
      fullSwing * COMBAT_TUNING.rhythm.missStaminaFraction
    );
    attacker.unit.combatStats.base.staminaCurrent = Math.max(
      0,
      roundToThousandths(attacker.unit.combatStats.base.staminaCurrent - loss)
    );
    const atkAgg = applyLodgedActionAggravation(attacker, 'missed swing');
    if (direction === 'leftToRight') setLeft(atkAgg.fighter);
    else setRight(atkAgg.fighter);
    const missDetail =
      opts?.detail ??
      `${attacker.unit.name} mistimes the strike (${AIM_ZONE_LABELS[strikeAim]} aim) — miss. Swing stamina −${loss} → ${attacker.unit.combatStats.base.staminaCurrent}.`;
    pushLog([
      opts?.tag ?? '[rhythm:miss]',
      missDetail.startsWith('[')
        ? missDetail
        : `${COMBAT_LOG_TAG.miss} ${missDetail} · no wound`,
      ...(opts?.detail
        ? [
            `${COMBAT_LOG_TAG.miss} ${attacker.unit.name} swing stamina −${loss} → ${attacker.unit.combatStats.base.staminaCurrent}. · no wound`,
          ]
        : []),
      ...atkAgg.log,
    ]);
  };

  const fireRangedShot = (
    direction: AttackDirection,
    shot?: {
      releaseGrade: RhythmGrade;
      distanceBand: number;
      arrowTemplateId: string;
      bandScale: number;
    }
  ) => {
    if (!left || !right) return;
    const attacker = direction === 'leftToRight' ? left : right;
    const defender = direction === 'leftToRight' ? right : left;
    const result = resolveRangedAttack(attacker, defender, {
      distanceBand: shot?.distanceBand ?? engagementBand,
      arrowTemplateId: shot?.arrowTemplateId ?? arrowTemplateId,
      aim,
      releaseGrade: shot?.releaseGrade,
      distanceWindowScale: shot?.bandScale,
      critMultiplier:
        shot?.releaseGrade === 'crit'
          ? COMBAT_TUNING.rhythm.critAttackMultiplier
          : undefined,
    });
    const atkAgg = applyLodgedActionAggravation(result.attacker, 'loose');
    if (direction === 'leftToRight') {
      setLeft(atkAgg.fighter);
      if (result.kind === 'hit') setRight(result.defender);
    } else {
      setRight(atkAgg.fighter);
      if (result.kind === 'hit') setLeft(result.defender);
    }
    pushLog([`[ranged:${result.kind}]`, ...result.log, ...atkAgg.log]);
    if (result.kind === 'hit') {
      maybeBreakSubdueGripFromHit({
        defender: result.defender,
        bodypart: result.bodypart,
        damagePercent: result.damagePercent,
        blocked: result.blocked,
      });
    }
  };

  const runAttack = (direction: AttackDirection) => {
    if (!left || !right) {
      pushLog('Cannot attack — pick two valid fighters.');
      return;
    }
    if (
      pendingRhythm ||
      pendingPlayerDefense ||
      pendingPlayerBlock ||
      pendingPry ||
      pendingStruggle ||
      pendingSubdueDefense
    )
      return;
    setAttackDir(direction);
    const attacker = direction === 'leftToRight' ? left : right;
    if (attacker.unit.combatStats.incapacitated) {
      pushLog(
        `${attacker.unit.name} is incapacitated and cannot attack.`
      );
      return;
    }
    const attackerHold = direction === 'leftToRight' ? leftHold : rightHold;
    const caughtGate = gateCaughtAttack({
      hold: attackerHold,
      forceUnarmed: forceUnarmedOpt,
    });
    if (!caughtGate.ok) {
      pushLog(caughtGate.message ?? 'Caught — cannot attack that way.');
      return;
    }
    const mainId = attacker.unit.equipment.mainhand;
    const mainhand = mainId ? attacker.itemsById[mainId] : null;
    // Lab Unarmed override forces melee fist/kick even if a bow is equipped.
    const rangedBow = !forceUnarmed && isBowItem(mainhand);

    if (engagementBand > 1 && !rangedBow) {
      pushLog(
        `Out of melee reach at band ${engagementBand} — close to band 1 or use a bow.`
      );
      return;
    }

    if (rangedBow) {
      // Player release QTE is always on. The melee rhythm toggle does not gate it.
      // NPC shots stay on the accuracy roll.
      if (direction === 'leftToRight') {
        const weaponType = fighterWeaponType(attacker);
        const engage = canEngageAtBand(
          attacker.unit.combatStats.base.strength,
          weaponType,
          engagementBand
        );
        if (!engage.ok) {
          pushLog(engage.message);
          return;
        }
        const stock = listOwnedArrows(attacker.itemsById).find(
          (a) => a.templateId === arrowTemplateId
        );
        if (!stock || stock.count < 1) {
          pushLog(`${attacker.unit.name} has no ${arrowTemplateId} left.`);
          return;
        }
        const atkSnap = leftSnap;
        if (!atkSnap) return;
        const strike = attacker.unit.combatStats.currentStance.strike;
        const competence = calcRhythmCompetence(attacker.unit, weaponType, strike, {
          itemsById: attacker.itemsById,
        });
        const weaponSkill =
          (attacker.unit.combatStats.weaponSkill as Record<string, number>)[
            weaponType
          ] ?? 1;
        const release = bowReleaseRhythmWindow({
          competence,
          distanceBand: engagementBand,
          weaponSkill,
          attackPeriodSeconds: fighterAttackPeriod(attacker, 'attacker')
            .period,
        });
        setPendingRhythm({
          direction,
          rhythmWindow: release.window,
          ranged: {
            distanceBand: engagementBand,
            arrowTemplateId,
            bandScale: release.bandScale,
          },
        });
        pushLog(
          `Drawing at band ${engagementBand} — time the release (hit window ×${release.bandScale.toFixed(2)} vs close range).`
        );
        return;
      }
      fireRangedShot(direction);
      return;
    }

    // Combination attacks always open a multi-beat QTE sequence (lab or encounter).
    if (direction === 'leftToRight' && activeCombination) {
      if (pendingEncounterQte || encounterRunning) return;
      const atkSnapCombo = leftSnap;
      const defSnapCombo = rightSnap;
      if (!atkSnapCombo || !defSnapCombo) return;
      const attackWindow = buildRhythmWindow(atkSnapCombo, defSnapCombo);
      const chances = calcDefenseChancesVsAttacker(right, left);
      const beats = buildComboLabBeats({
        combo: activeCombination,
        attackWindow,
        npcDefenseZones: { dodge: chances.dodge, parry: chances.parry },
      });
      encounterRef.current = null;
      setPendingEncounterQte(beats);
      setEncounterRunning(true);
      setUseRhythm(true);
      setAttackDir('leftToRight');
      pushLog([
        `Combo ${activeCombination.label} · ${activeCombination.strikes
          .map(
            (s) =>
              `${AIM_ZONE_LABELS[s.aim]}@+${s.delaySeconds.toFixed(1)}s`
          )
          .join(' → ')} · ${beats.length} QTEs`,
      ]);
      return;
    }

    // Encounter runs always use the collapsing-square QTE.
    if (!useRhythm && !encounterRef.current) {
      applyConnectedAttack(direction, 'bypass');
      return;
    }
    const atkSnap = direction === 'leftToRight' ? leftSnap : rightSnap;
    const defSnap = direction === 'leftToRight' ? rightSnap : leftSnap;
    let npcPick: { aim: AttackTargetKey; reason: string } | undefined;
    if (direction === 'rightToLeft') {
      const pick = pickCounterAim({
        fightingStyleId: attacker.unit.combatStats.fightingStyleId,
        incomingAim: 'chest',
        wisdom: attacker.unit.combatStats.base.wisdom,
      });
      npcPick = { aim: pick.aim, reason: pick.reason };
      pushLog(`NPC aims ${AIM_ZONE_LABELS[pick.aim]} · ${pick.reason}`);
    }
    setPendingRhythm({
      direction,
      rhythmWindow: buildRhythmWindow(atkSnap, defSnap),
      aim: npcPick?.aim,
      aimReason: npcPick?.reason,
    });
  };
  runAttackRef.current = runAttack;

  const abortEncounter = (reason: string) => {
    const had =
      !!encounterRef.current || !!pendingEncounterQte || encounterRunning;
    if (encounterRef.current?.narrative) {
      finishEncounterNarrative({ aborted: true, reason });
    }
    encounterRef.current = null;
    setPendingEncounterQte(null);
    setEncounterRunning(false);
    if (had) pushLog(`Encounter aborted — ${reason}`);
  };

  /** Legacy single-swing encounter hooks — no-op when using the multi-beat overlay. */
  const finishEncounterBeat = (_pushBackSide: EncounterSide | null) => {
    /* sequence-driven encounters advance inside EncounterRhythmQteSequence */
  };
  finishEncounterBeatRef.current = finishEncounterBeat;

  const noteEncounterPushBack = (
    qteSide: 'friendly' | 'enemy',
    landTime: number
  ) => {
    const run = encounterRef.current;
    if (!run) return;
    const scheduleSide: EncounterSide =
      qteSide === 'friendly' ? 'attacker' : 'defender';
    const push = COMBAT_TUNING.encounter.pushBackSeconds;
    run.schedule = applyPushBack(run.schedule, scheduleSide, landTime, push);
    encounterQteRef.current?.applyPushBack(qteSide, landTime, push);
    const after = previewSwingTimes(run.schedule);
    const victim = qteSide === 'friendly' ? 'Player' : 'NPC';
    pushLog(
      `t=${landTime.toFixed(1)} · push-back ${victim} · att [${after.attacker
        .map((t) => t.toFixed(1))
        .join(', ')}] def [${after.defender.map((t) => t.toFixed(1)).join(', ')}]`
    );
  };

  const onEncounterQteBeat = (result: EncounterQteBeatResult) => {
    const { left: L, right: R } = fightersRef.current;
    if (!L || !R) return;
    const tag = `[enc:t=${result.landTime.toFixed(1)}]`;
    const beatAim = result.aim ?? aim;

    if (result.kind === 'attack') {
      const comboNote =
        result.comboId &&
        result.comboStrikeCount != null &&
        result.comboStrikeIndex != null
          ? ` · combo ${result.comboStrikeIndex + 1}/${result.comboStrikeCount}`
          : '';
      pushLog(
        `${tag} Player attack #${result.swingIndex + 1}${comboNote} · ${
          result.zone ?? result.grade
        } · ${AIM_ZONE_LABELS[beatAim]}`
      );
      const playerMode = clampAttackMode(effectiveWeaponType(L), attackMode);
      const playerWeapon = fighterWeaponDisplayName(L);
      if (result.zone === 'miss' || result.grade === 'miss') {
        noteEncounterNarrativeSwing({
          attackerSide: 'player',
          swingIndex: result.swingIndex,
          aim: beatAim,
          attackMode: playerMode,
          weaponName: playerWeapon,
          outcome: 'miss',
        });
        applyMissedAttack('leftToRight', { tag });
        return;
      }
      if (result.zone === 'dodge' || result.zone === 'parry') {
        const chances = calcDefenseChancesVsAttacker(R, L);
        const defense = applyNpcDefenseOutcome(
          L,
          R,
          result.zone,
          chances
        );
        const defAgg = applyLodgedActionAggravation(
          defense.defender,
          result.zone
        );
        const atkAgg = applyLodgedActionAggravation(L, 'attack');
        setRight(defAgg.fighter);
        setLeft(atkAgg.fighter);
        noteEncounterNarrativeSwing({
          attackerSide: 'player',
          swingIndex: result.swingIndex,
          aim: beatAim,
          attackMode: playerMode,
          weaponName: playerWeapon,
          outcome: result.zone === 'dodge' ? 'dodged' : 'parried',
        });
        pushLog([...defense.log, ...defAgg.log, ...atkAgg.log]);
        return;
      }
      const critMultiplier =
        result.grade === 'crit' || result.zone === 'crit'
          ? COMBAT_TUNING.rhythm.critAttackMultiplier
          : 1;
      const mode = playerMode;
      const resolved = resolveBasicAttack(L, R, beatAim, {
        critMultiplier,
        attackMode: mode,
        forceUnarmed: forceUnarmedOpt,
        disarmBankSide: 'right',
      });
      const atkAgg = applyLodgedActionAggravation(resolved.attacker, 'attack');
      setLeft(atkAgg.fighter);
      setRight(resolved.defender);
      noteGroundDrop(resolved.groundDrop);
      noteEncounterNarrativeSwing(
        swingFromAttackResult({
          attackerSide: 'player',
          swingIndex: result.swingIndex,
          aim: beatAim,
          attackMode: mode,
          weaponName: playerWeapon,
          result: resolved,
        })
      );
      noteEncounterStatusFromFighters(
        atkAgg.fighter.unit,
        resolved.defender.unit,
        result.swingIndex
      );
      pushLog([...resolved.log, ...atkAgg.log]);
      maybeBreakSubdueGripFromHit({
        defender: resolved.defender,
        bodypart: resolved.bodypart,
        damagePercent: resolved.damagePercent,
        blocked: resolved.blocked,
      });
      noteEncounterPushBack('enemy', result.landTime);
      return;
    }

    if (result.kind === 'defend') {
      pushLog(
        `${tag} NPC counter #${result.swingIndex + 1} · ${
          result.verb ?? result.grade
        } · ${AIM_ZONE_LABELS[beatAim]}`
      );
      const npcMode = clampAttackMode(effectiveWeaponType(R), attackMode);
      const npcWeapon = fighterWeaponDisplayName(R);
      if (
        result.grade !== 'miss' &&
        (result.verb === 'dodge' || result.verb === 'parry')
      ) {
        const defender = {
          unit: structuredClone(L.unit),
          itemsById: structuredClone(L.itemsById),
        };
        const traumaStam = calcTraumaPenalties(
          defender.unit.combatStats.itemizedHealth,
          defender.unit.combatStats.organs
        ).staminaDrainMult;
        let cost = 0;
        let qualityNote = '';
        if (result.verb === 'dodge') {
          const quality = result.grade === 'crit' ? 'precise' : 'sloppy';
          cost = calcDodgeStamina(quality, traumaStam);
          qualityNote = `${quality} dodge`;
        } else {
          const quality = result.grade === 'crit' ? 'clean' : 'edge';
          cost = calcParryStamina({
            quality,
            attackerCon: R.unit.combatStats.base.constitution,
            defenderCon: defender.unit.combatStats.base.constitution,
            staminaDrainMult: traumaStam,
          });
          qualityNote = `${quality} parry`;
        }
        const b = defender.unit.combatStats.base;
        b.staminaCurrent = Math.max(
          0,
          roundToThousandths(b.staminaCurrent - cost)
        );
        const defAgg = applyLodgedActionAggravation(defender, qualityNote);
        const atkAgg = applyLodgedActionAggravation(R, 'attack');
        setLeft(defAgg.fighter);
        setRight(atkAgg.fighter);
        noteEncounterNarrativeSwing({
          attackerSide: 'npc',
          swingIndex: result.swingIndex,
          aim: beatAim,
          attackMode: npcMode,
          weaponName: npcWeapon,
          outcome: result.verb === 'dodge' ? 'dodged' : 'parried',
        });
        const outcomeTag =
          result.verb === 'dodge' ? COMBAT_LOG_TAG.dodge : COMBAT_LOG_TAG.parry;
        pushLog([
          `${outcomeTag} ${L.unit.name} ${qualityNote}. Stamina −${cost} → ${b.staminaCurrent}. · no wound`,
          ...defAgg.log,
          ...atkAgg.log,
        ]);
        return;
      }

      // Failed / timed-out defense.
      const weaponType = effectiveWeaponType(R);
      const unarmedMissAdd = forceUnarmedOpt
        ? assessUnarmedMelee({
            kind: forceUnarmedOpt,
            attacker: R.unit,
            defender: L.unit,
            itemsById: R.itemsById,
            aim: beatAim,
          }).missChanceAdd
        : 0;
      const miss = rollAttackerMiss(
        R.unit,
        weaponType,
        Math.random,
        R.itemsById,
        beatAim,
        unarmedMissAdd
      );
      if (miss.missed) {
        const styleNote =
          miss.styleAimMod !== 0
            ? `, style ${miss.styleAimMod > 0 ? '+' : ''}${miss.styleAimMod.toFixed(2)}`
            : '';
        noteEncounterNarrativeSwing({
          attackerSide: 'npc',
          swingIndex: result.swingIndex,
          aim: beatAim,
          attackMode: npcMode,
          weaponName: npcWeapon,
          outcome: 'miss',
        });
        applyMissedAttack('rightToLeft', {
          tag,
          detail: `${L.unit.name} mistimes defense, but ${R.unit.name} misses ${AIM_ZONE_LABELS[beatAim]} (p=${miss.chance.toFixed(2)}${styleNote}).`,
        });
        return;
      }

      if (canBlockWith(L.unit, L.itemsById)) {
        const built = scaleBlockRhythmWindow({
          defender: L.unit,
          itemsById: L.itemsById,
          attacker: R.unit,
          attackerItemsById: R.itemsById,
          priorAttempt:
            result.verb === 'dodge' || result.verb === 'parry'
              ? result.verb
              : 'none',
          aim: beatAim,
          attackPeriodSeconds:
            encounterRef.current?.schedule.defenderPeriod ??
            fighterAttackPeriod(R, 'defender').period,
        });
        const mode = npcMode;
        const critMultiplier =
          result.grade === 'crit'
            ? COMBAT_TUNING.rhythm.critAttackMultiplier
            : 1;
        const blockId = `block-${result.beatId}`;
        if (encounterRef.current) {
          encounterRef.current.blockMeta[blockId] = {
            critMultiplier,
            attackMode: mode,
            adjustedChance: built.adjustedChance,
            blockValue: built.blockValue,
            aim: beatAim,
          };
        }
        encounterQteRef.current?.spawnBeat({
          id: blockId,
          kind: 'block',
          side: 'enemy',
          landTime: result.landTime + 0.05,
          startAtMs: -1,
          rhythmWindow: built.window,
          swingIndex: result.swingIndex,
          aim: beatAim,
        });
        pushLog(
          `${L.unit.name} mistimes defense — raise shield vs ${AIM_ZONE_LABELS[beatAim]} (block window p=${built.adjustedChance.toFixed(2)}).`
        );
        return;
      }

      const mode = npcMode;
      const hit = resolveBasicAttack(R, L, beatAim, {
        critMultiplier: 1,
        attackMode: mode,
        forceUnarmed: forceUnarmedOpt,
        disarmBankSide: 'left',
      });
      setRight(hit.attacker);
      setLeft(hit.defender);
      noteGroundDrop(hit.groundDrop);
      noteEncounterNarrativeSwing(
        swingFromAttackResult({
          attackerSide: 'npc',
          swingIndex: result.swingIndex,
          aim: beatAim,
          attackMode: mode,
          weaponName: npcWeapon,
          result: hit,
        })
      );
      noteEncounterStatusFromFighters(
        hit.defender.unit,
        hit.attacker.unit,
        result.swingIndex
      );
      pushLog([
        `${L.unit.name} mistimes defense — ${AIM_ZONE_LABELS[beatAim]} hit lands.`,
        ...hit.log,
      ]);
      maybeBreakSubdueGripFromHit({
        defender: hit.defender,
        bodypart: hit.bodypart,
        damagePercent: hit.damagePercent,
        blocked: hit.blocked,
      });
      noteEncounterPushBack('friendly', result.landTime);
      return;
    }

    if (result.kind === 'block') {
      const meta = encounterRef.current?.blockMeta[result.beatId];
      const mode =
        meta?.attackMode ??
        clampAttackMode(effectiveWeaponType(R), attackMode);
      const critMultiplier = meta?.critMultiplier ?? 1;
      const blockAim = meta?.aim ?? result.aim ?? aim;
      const npcWeapon = fighterWeaponDisplayName(R);
      if (result.grade === 'miss') {
        const hit = resolveBasicAttack(R, L, blockAim, {
          critMultiplier,
          attackMode: mode,
          blockOutcome: 'skip',
          forceUnarmed: forceUnarmedOpt,
          disarmBankSide: 'left',
        });
        setRight(hit.attacker);
        setLeft(hit.defender);
        noteGroundDrop(hit.groundDrop);
        noteEncounterNarrativeSwing(
          swingFromAttackResult({
            attackerSide: 'npc',
            swingIndex: result.swingIndex,
            aim: blockAim,
            attackMode: mode,
            weaponName: npcWeapon,
            result: hit,
          })
        );
        // Mark as getting past shield for prose.
        const run = encounterRef.current;
        if (run?.narrative) {
          const last = run.narrative.swings[run.narrative.swings.length - 1];
          if (last) last.outcome = 'blockFail';
        }
        noteEncounterStatusFromFighters(
          hit.defender.unit,
          hit.attacker.unit,
          result.swingIndex
        );
        pushLog([
          `${L.unit.name} mistimes the shield — blow gets through.`,
          ...hit.log,
        ]);
        maybeBreakSubdueGripFromHit({
          defender: hit.defender,
          bodypart: hit.bodypart,
          damagePercent: hit.damagePercent,
          blocked: hit.blocked,
        });
        noteEncounterPushBack('friendly', result.landTime);
        return;
      }
      const blockStyle = result.grade === 'crit' ? 'redirect' : 'flat';
      const hit = resolveBasicAttack(R, L, blockAim, {
        critMultiplier,
        attackMode: mode,
        blockOutcome: 'force',
        blockStyle,
        forceUnarmed: forceUnarmedOpt,
        disarmBankSide: 'left',
      });
      setRight(hit.attacker);
      setLeft(hit.defender);
      noteGroundDrop(hit.groundDrop);
      noteEncounterNarrativeSwing({
        attackerSide: 'npc',
        swingIndex: result.swingIndex,
        aim: blockAim,
        attackMode: mode,
        weaponName: npcWeapon,
        outcome: 'blocked',
        bodypart: hit.bodypart,
        damagePercent: hit.damagePercent,
        damageBand: damageBandFromPercent(hit.damagePercent),
        blocked: true,
      });
      noteEncounterStatusFromFighters(
        hit.defender.unit,
        hit.attacker.unit,
        result.swingIndex
      );
      pushLog([
        `${L.unit.name} ${blockStyle === 'redirect' ? 'redirecting' : 'flat'} blocks.`,
        ...hit.log,
      ]);
      maybeBreakSubdueGripFromHit({
        defender: hit.defender,
        bodypart: hit.bodypart,
        damagePercent: hit.damagePercent,
        blocked: hit.blocked,
      });
      noteEncounterPushBack('friendly', result.landTime);
    }
  };

  const startEncounter = () => {
    if (!left || !right) {
      pushLog('Cannot start encounter — pick two valid fighters.');
      return;
    }
    if (
      encounterRunning ||
      pendingRhythm ||
      pendingPlayerDefense ||
      pendingPlayerBlock ||
      pendingEncounterQte
    ) {
      return;
    }
    if (engagementBand > 1) {
      const mainId = left.unit.equipment.mainhand;
      const main = mainId ? left.itemsById[mainId] : null;
      if (!isBowItem(main)) {
        pushLog(
          'Encounter needs melee band 1 (or a bow on Player) — close distance first.'
        );
        return;
      }
    }
    const att = fighterAttackPeriod(left, 'attacker');
    const def = fighterAttackPeriod(right, 'defender');
    const encounterRng = Math.random;
    const schedule = buildEncounterSchedule({
      remainingSeconds: remainingCombatSeconds,
      attackerPeriod: att.period,
      defenderPeriod: def.period,
      rng: encounterRng,
    });
    const times = previewSwingTimes(schedule);
    const atkSnap = compileCombatant(left.unit, left.itemsById);
    const defSnap = compileCombatant(right.unit, right.itemsById);
    const attackWindow = buildRhythmWindow(atkSnap, defSnap);
    const built = buildEncounterQteBeats({
      schedule,
      attacker: left,
      defender: right,
      aim,
      attackWindow,
      combinationAttackId,
      rng: encounterRng,
    });
    const playerMode = clampAttackMode(effectiveWeaponType(left), attackMode);
    const npcMode = clampAttackMode(effectiveWeaponType(right), attackMode);
    encounterRef.current = {
      schedule,
      blockMeta: {},
      narrative: beginEncounterNarrativeSession({
        player: left,
        npc: right,
        playerAttackMode: playerMode,
        npcAttackMode: npcMode,
        remainingSeconds: remainingCombatSeconds,
      }),
    };
    setEncounterNarrative('Encounter in progress…');
    setPendingEncounterQte(built.beats);
    setEncounterRunning(true);
    setUseRhythm(true);
    setAttackDir('leftToRight');
    const styleLabel = formatFightingStyleLabel(
      right.unit.combatStats.fightingStyleId
    );
    const counterLines =
      built.counterPicks.length === 0
        ? [`NPC counters: none · style ${styleLabel}`]
        : built.counterPicks.map(
            (p) =>
              `NPC counter #${p.swingIndex + 1}: ${AIM_ZONE_LABELS[p.aim]} · ${p.reason} (discipline ${p.discipline.toFixed(2)})`
          );
    const comboLine = built.combination
      ? `Player combo ${built.combination.label}: ${built.combination.strikes
          .map(
            (s) =>
              `${AIM_ZONE_LABELS[s.aim]}@+${s.delaySeconds.toFixed(1)}s`
          )
          .join(' → ')}`
      : `Player aim ${AIM_ZONE_LABELS[aim]}`;
    pushLog([
      `Encounter start · T=${schedule.remainingSeconds}s · P_att ${att.period.toFixed(2)}s (${att.weaponType}, SPD-heavy) · P_def ${def.period.toFixed(2)}s (${def.weaponType}, Reflex-heavy)`,
      `${comboLine} · NPC style ${styleLabel}`,
      `Lands (up to ±${Math.round(COMBAT_TUNING.encounter.periodJitter * 100)}% per swing) att [${times.attacker.map((t) => t.toFixed(1)).join(', ')}] · def [${times.defender.map((t) => t.toFixed(1)).join(', ')}] · ${built.beats.length} QTE beats (blue attack / red counter)`,
      ...counterLines,
    ]);
  };

  const onRhythmResult = (
    grade: RhythmGrade,
    detail?: { scale?: number; zone?: AttackTimingZone }
  ) => {
    if (!pendingRhythm || !left || !right) return;
    const { direction, ranged, aim: rhythmAim, aimReason } = pendingRhythm;
    setPendingRhythm(null);

    if (ranged) {
      fireRangedShot(direction, {
        releaseGrade: grade,
        distanceBand: ranged.distanceBand,
        arrowTemplateId: ranged.arrowTemplateId,
        bandScale: ranged.bandScale,
      });
      return;
    }

    // Player→NPC: QTE already zoned (flash shows NPC DODGE / PARRY / HIT / CRIT).
    if (direction === 'leftToRight' && detail?.zone) {
      const chances = calcDefenseChancesVsAttacker(right, left);
      const zone = detail.zone;
      if (zone === 'miss') {
        applyMissedAttack(direction);
        finishEncounterBeat(null);
        return;
      }
      if (zone === 'dodge' || zone === 'parry') {
        const defense = applyNpcDefenseOutcome(
          left,
          right,
          zone,
          chances
        );
        const defAgg = applyLodgedActionAggravation(defense.defender, zone);
        const atkAgg = applyLodgedActionAggravation(left, 'attack');
        setRight(defAgg.fighter);
        setLeft(atkAgg.fighter);
        pushLog([`[rhythm:${zone}]`, ...defense.log, ...defAgg.log, ...atkAgg.log]);
        finishEncounterBeat(null);
        return;
      }
      applyConnectedAttack(direction, zone, { skipNpcDefense: true });
      finishEncounterBeat('defender');
      return;
    }

    if (grade === 'miss') {
      applyMissedAttack(direction, { aim: rhythmAim });
      finishEncounterBeat(null);
      return;
    }
    applyConnectedAttack(direction, grade, {
      aim: rhythmAim,
      aimReason,
    });
    // rightToLeft opens defense QTE — encounter advances after defense resolves.
    if (direction === 'leftToRight') {
      finishEncounterBeat('defender');
    }
  };

  const swapSides = () => {
    setLeftId(rightId);
    setRightId(leftId);
    pushLog('Swapped fighter sides (fresh clones).');
  };

  const resetPair = () => {
    setLeftId(DEFAULT_LEFT);
    setRightId(DEFAULT_RIGHT);
    setLeft(cloneFighter(DEFAULT_LEFT));
    setRight(cloneFighter(DEFAULT_RIGHT));
    setLeftPressureHold(false);
    setRightPressureHold(false);
    setGroundDrops([]);
    setPendingPry(null);
    setLeftHold(null);
    setRightHold(null);
    setLeftBerserk(false);
    setRightBerserk(false);
    setPendingStruggle(null);
    setPendingSubdueDefense(null);
    const tDefault = COMBAT_TUNING.encounter.remainingSecondsDefault;
    remainingCombatSecondsRef.current = tDefault;
    setRemainingCombatSeconds(tDefault);
    pushLog(
      `Reset to Amberyl vs Sain (fresh gear, health, preferred stances) · T=${tDefault}s.`
    );
  };

  const holdOnSide = (side: 'left' | 'right') =>
    side === 'left' ? leftHold : rightHold;

  const setHoldOnSide = (side: 'left' | 'right', hold: SubdueHold | null) => {
    if (side === 'left') setLeftHold(hold);
    else setRightHold(hold);
  };

  const fighterWeaponTypeId = (f: FighterState): string | null => {
    const held = findHeldWeaponSlot(f);
    if (!held) return null;
    return (
      held.item.weaponType ??
      getItemTemplate(held.item.templateId)?.weaponType ??
      null
    );
  };

  /** Apply a landed Subdue hold onto the victim side. */
  const landSubdueHold = (
    holder: FighterState,
    victim: FighterState,
    victimSide: 'left' | 'right',
    holderSide: 'left' | 'right',
    nextHold: SubdueHold,
    preface: string[] = []
  ) => {
    const taxed = applySubdueStaminaTax(victim, nextHold);
    if (victimSide === 'left') setLeft(taxed.fighter);
    else setRight(taxed.fighter);
    setHoldOnSide(victimSide, nextHold);
    const gate = evaluateSubdueActions(taxed.fighter, nextHold);
    pushLog([
      ...preface,
      `[subdue] ${holder.unit.name} seizes ${victim.unit.name} — ${nextHold.label}.`,
      ...taxed.log,
      ...gate.notes,
    ]);
    void holderSide;
  };

  /** Resolve a successful parry against a Subdue grab. */
  const resolveSubdueParry = (
    attacker: FighterState,
    defender: FighterState,
    attackerSide: 'left' | 'right',
    defenderSide: 'left' | 'right',
    preface: string[] = []
  ) => {
    const wType = fighterWeaponTypeId(defender);
    const kind = classifySubdueParryWeapon(wType);
    if (kind === 'blade') {
      const wound = applySubdueParryHandWound(attacker, defender);
      if (attackerSide === 'left') setLeft(wound.attacker);
      else setRight(wound.attacker);
      // Defender still spent the parry — mirror stamina via resolveNpcDefense path is skipped here;
      // apply a light note only (parry stamina already logged when defense QTE succeeded).
      pushLog([
        ...preface,
        ...wound.log,
        `Grab denied — blade edge meets the reaching hand.`,
      ]);
      return;
    }
    if (kind === 'grabWeapon') {
      const hold = buildWeaponWristHold(attacker, defender);
      landSubdueHold(
        attacker,
        defender,
        defenderSide,
        attackerSide,
        hold,
        [
          ...preface,
          `${COMBAT_LOG_TAG.parry} ${defender.unit.name} presents the ${wType ?? 'weapon'} — ${attacker.unit.name} clamps the weapon wrist instead.`,
        ]
      );
      return;
    }
    pushLog([
      ...preface,
      `${COMBAT_LOG_TAG.parry} ${defender.unit.name} bats the grab aside (${wType ?? 'empty hands'}) — no hold.`,
    ]);
  };

  const startSubdue = (
    direction: AttackDirection,
    aimOverride?: AttackTargetKey
  ) => {
    if (!left || !right || pendingPry || pendingStruggle || pendingSubdueDefense)
      return;
    if (encounterRunning || pendingRhythm || pendingPlayerDefense || pendingPlayerBlock)
      return;
    const attacker = direction === 'leftToRight' ? left : right;
    const defender = direction === 'leftToRight' ? right : left;
    const attackerSide: 'left' | 'right' =
      direction === 'leftToRight' ? 'left' : 'right';
    const defenderSide: 'left' | 'right' =
      direction === 'leftToRight' ? 'right' : 'left';
    const grabAim = aimOverride ?? aim;
    if (attacker.unit.combatStats.incapacitated) {
      pushLog(`${attacker.unit.name} is incapacitated and cannot Subdue.`);
      return;
    }
    if (engagementBand > 1) {
      pushLog(`Out of melee reach at band ${engagementBand} — close to band 1 to Subdue.`);
      return;
    }
    setAttackDir(direction);
    if (aimOverride) setAim(aimOverride);

    // NPC → Player: defense QTE (dodge denies; parry → blade nick or weapon grab).
    if (direction === 'rightToLeft') {
      const incomingPeriod = fighterAttackPeriod(attacker, 'attacker').period;
      const npcAim = aimOverride
        ? { aim: aimOverride, reason: 'predatory aim' }
        : pickCounterAim({
            fightingStyleId: attacker.unit.combatStats.fightingStyleId,
            incomingAim: aim,
            wisdom: attacker.unit.combatStats.base.wisdom,
          });
      const dodgeBuilt = scaleDefenseRhythmWindow({
        verb: 'dodge',
        defender: defender.unit,
        itemsById: defender.itemsById,
        attacker: attacker.unit,
        attackerItemsById: attacker.itemsById,
        attackPeriodSeconds: incomingPeriod,
      });
      const parryBuilt = scaleDefenseRhythmWindow({
        verb: 'parry',
        defender: defender.unit,
        itemsById: defender.itemsById,
        attacker: attacker.unit,
        attackerItemsById: attacker.itemsById,
        attackPeriodSeconds: incomingPeriod,
      });
      setPendingSubdueDefense({
        direction,
        aim: npcAim.aim,
        dodgeWindow: dodgeBuilt.window,
        parryWindow: parryBuilt.window,
        canParry: canParryWith(defender.unit, defender.itemsById),
      });
      pushLog([
        `[subdue] Incoming grab on Player · ${npcAim.reason} → ${AIM_ZONE_LABELS[npcAim.aim]} — LMB/Space dodge, RMB/P parry.`,
      ]);
      return;
    }

    // Player → NPC: chance dodge/parry, then hold (instant connect).
    const defense = resolveNpcDefense(attacker, defender);
    if (defense.outcome === 'dodge') {
      setRight(defense.defender);
      pushLog([`[subdue]`, ...defense.log, `Grab slips — no hold.`]);
      return;
    }
    if (defense.outcome === 'parry') {
      setRight(defense.defender);
      resolveSubdueParry(attacker, defense.defender, attackerSide, defenderSide, [
        `[subdue]`,
        ...defense.log,
      ]);
      return;
    }
    const hold = buildSubdueHold(attacker, defender, grabAim);
    landSubdueHold(
      attacker,
      defender,
      defenderSide,
      attackerSide,
      hold,
      [`[subdue]`, ...defense.log]
    );
  };

  const runPredatoryAiAct = (side: 'left' | 'right') => {
    if (!left || !right) return;
    if (
      pendingPry ||
      pendingStruggle ||
      pendingSubdueDefense ||
      pendingRhythm ||
      pendingPlayerDefense ||
      pendingPlayerBlock ||
      encounterRunning
    ) {
      pushLog('[predatory] Busy — finish the open QTE / encounter first.');
      return;
    }
    const predator = side === 'left' ? left : right;
    const prey = side === 'left' ? right : left;
    const berserk = side === 'left' ? leftBerserk : rightBerserk;
    const predatorHold = side === 'left' ? leftHold : rightHold;
    const preySide: 'left' | 'right' = side === 'left' ? 'right' : 'left';
    const preyHold = holdOnSide(preySide);
    const holdingPrey =
      preyHold && preyHold.holderUnitId === predator.unit.id ? preyHold : null;
    const direction: AttackDirection =
      side === 'left' ? 'leftToRight' : 'rightToLeft';

    const intent = evaluatePredatoryIntent(predator, prey, {
      graph: relationshipGraph,
      berserk,
      predatorHold,
      holdingPrey,
    });
    pushLog(formatPredatoryIntentLog(predator.unit.name, prey.unit.name, intent));
    if (intent.reasons.length) {
      pushLog(`[predatory] ${intent.reasons.join(' · ')}`);
    }

    if (intent.kind === 'struggle') {
      startStruggle(side);
      return;
    }
    if (intent.kind === 'forcePosture') {
      pushLog(
        '[predatory] Force Posture is Combat Lewd Lab only — skipped.'
      );
      return;
    }
    if (intent.kind === 'subdue') {
      startSubdue(direction, intent.aim);
      return;
    }
    setAttackDir(direction);
    runAttack(direction);
  };

  const npcPredatoryPreview = useMemo(() => {
    if (!left || !right) return null;
    return scorePredatoryInterest(right, left, {
      graph: relationshipGraph,
      berserk: rightBerserk,
    });
  }, [left, right, relationshipGraph, rightBerserk]);

  const startStruggle = (victimSide: 'left' | 'right') => {
    if (!left || !right || pendingStruggle || pendingPry || pendingSubdueDefense)
      return;
    const hold = holdOnSide(victimSide);
    if (!hold) {
      pushLog('No hold to Struggle against.');
      return;
    }
    const victim = victimSide === 'left' ? left : right;

    // Player: arrow-sequence Struggle QTE.
    if (victimSide === 'left') {
      const spec = buildEscapeStruggleSequence(hold);
      setPendingStruggle({ victimSide, spec });
      pushLog(
        `[struggle] ${victim.unit.name} twists against ${hold.holderName}'s ${hold.label} — arrow sequence.`
      );
      return;
    }

    // NPC: chance-based escape.
    const roll = rollNpcStruggleEscape(victim, hold);
    const result = resolveStruggleAttempt({
      victim,
      hold,
      success01: roll.success01,
    });
    setRight(result.victim);
    setRightHold(result.hold);
    pushLog([
      `[struggle] NPC escape p=${roll.chance.toFixed(2)} roll=${roll.roll.toFixed(2)}.`,
      ...result.log,
    ]);
  };

  const onStruggleComplete = (hitCount: number, totalBeats: number) => {
    if (!pendingStruggle || !left || !right) return;
    const { victimSide } = pendingStruggle;
    const hold = holdOnSide(victimSide);
    const victim = victimSide === 'left' ? left : right;
    setPendingStruggle(null);
    if (!hold || !victim) return;
    const success01 = escapeStruggleSuccess01(hitCount, totalBeats);
    const result = resolveStruggleAttempt({ victim, hold, success01 });
    if (victimSide === 'left') {
      setLeft(result.victim);
      setLeftHold(result.hold);
    } else {
      setRight(result.victim);
      setRightHold(result.hold);
    }
    pushLog([
      `[struggle] timed ${hitCount}/${totalBeats} (${(success01 * 100).toFixed(0)}%).`,
      ...result.log,
    ]);
  };

  const onSubdueDefenseResult = (
    grade: RhythmGrade,
    detail?: { verb?: 'dodge' | 'parry' }
  ) => {
    if (!pendingSubdueDefense || !left || !right) return;
    const pending = pendingSubdueDefense;
    setPendingSubdueDefense(null);
    const attacker = right;
    const defender = left;
    const verb = detail?.verb;

    if ((grade === 'hit' || grade === 'crit') && verb === 'dodge') {
      pushLog(
        `[subdue:dodge] Player slips the grab (${grade === 'crit' ? 'precise' : 'sloppy'}).`
      );
      return;
    }
    if ((grade === 'hit' || grade === 'crit') && verb === 'parry') {
      resolveSubdueParry(attacker, defender, 'right', 'left', [
        `[subdue:parry]`,
      ]);
      return;
    }

    // Mistimed / wrong verb → grab lands on the aimed locus.
    const hold = buildSubdueHold(attacker, defender, pending.aim);
    landSubdueHold(attacker, defender, 'left', 'right', hold, [
      `[subdue:defense-fail] Grab connects on ${AIM_ZONE_LABELS[pending.aim]}.`,
    ]);
  };

  const finishPryDisarm = (direction: AttackDirection) => {
    if (!left || !right) return;
    const defender = direction === 'leftToRight' ? right : left;
    const defenderSide: 'left' | 'right' =
      direction === 'leftToRight' ? 'right' : 'left';
    const held = findHeldWeaponSlot(defender);
    if (!held) {
      pushLog(`${defender.unit.name} has no weapon left to pry.`);
      setPendingPry(null);
      return;
    }
    const dropped = applyWeaponDropToGround(defender, held.slot, defenderSide);
    if (direction === 'leftToRight') setRight(dropped.fighter);
    else setLeft(dropped.fighter);
    noteGroundDrop(dropped.drop);
    pushLog(['[pry:disarm]', ...dropped.log]);
    setPendingPry(null);
  };

  const startPry = (direction: AttackDirection) => {
    if (!left || !right || pendingPry || pendingStruggle || pendingSubdueDefense)
      return;
    const attacker = direction === 'leftToRight' ? left : right;
    const defender = direction === 'leftToRight' ? right : left;
    const held = findHeldWeaponSlot(defender);
    if (!held) {
      pushLog(`${defender.unit.name} has no weapon to pry.`);
      return;
    }
    const defenderHold =
      direction === 'leftToRight' ? rightHold : leftHold;
    const weaponHandCaught = weaponHandCaughtFromHold(defenderHold);
    const caught = defenderHold != null;
    const evade = rollNpcPryEvade({
      defender,
      caught,
      weaponHandCaught,
    });

    if (direction === 'leftToRight') {
      if (evade.bypassed) {
        pushLog(
          `${attacker.unit.name} pries ${held.item.name} — weapon-hand catch bypasses evade.`
        );
      } else if (evade.evaded) {
        pushLog(
          `${defender.unit.name} slips the pry on ${held.item.name} (p=${evade.chance.toFixed(2)}, roll=${evade.roll.toFixed(2)}).`
        );
        return;
      } else {
        pushLog(
          `${defender.unit.name} fails to evade the pry (p=${evade.chance.toFixed(2)}${caught ? ', caught' : ''}).`
        );
      }
      const struggle = rollNpcPryStruggle(defender);
      if (struggle.kept) {
        pushLog(
          `${defender.unit.name} keeps ${held.item.name} in the grip fight (p=${struggle.chance.toFixed(2)}, roll=${struggle.roll.toFixed(2)}).`
        );
        return;
      }
      pushLog(
        `${attacker.unit.name} wrenches ${held.item.name} free (keep p=${struggle.chance.toFixed(2)}, roll=${struggle.roll.toFixed(2)}).`
      );
      finishPryDisarm(direction);
      return;
    }

    const struggleSpec = buildPryStruggleSequence();
    if (evade.bypassed) {
      pushLog(
        `${attacker.unit.name} pries ${held.item.name} — weapon-hand catch; no evade window.`
      );
      setPendingPry({ direction, phase: 'struggle', struggleSpec });
      return;
    }
    pushLog(
      `${attacker.unit.name} reaches for ${held.item.name} — evade the pry (square)${caught ? ' · caught (hard)' : ''}.`
    );
    setPendingPry({ direction, phase: 'evade', struggleSpec });
  };

  const onPryEvadeResult = (grade: RhythmGrade) => {
    if (!pendingPry || pendingPry.phase !== 'evade') return;
    if (grade === 'hit' || grade === 'crit') {
      pushLog(`[pry:evade:${grade}] Player keeps the weapon — pry fails.`);
      setPendingPry(null);
      return;
    }
    pushLog(`[pry:evade:miss] Pry engages — struggle (arrow sequence).`);
    setPendingPry({ ...pendingPry, phase: 'struggle' });
  };

  const onPryStruggleComplete = (hitCount: number, totalBeats: number) => {
    if (!pendingPry) return;
    if (pryStruggleDefenderKept(hitCount, totalBeats)) {
      pushLog(
        `[pry:struggle] Player keeps the weapon (${hitCount}/${totalBeats} timed).`
      );
      setPendingPry(null);
      return;
    }
    pushLog(
      `[pry:struggle] Grip breaks (${hitCount}/${totalBeats} timed) — weapon drops.`
    );
    finishPryDisarm(pendingPry.direction);
  };

  const doPickup = (dropId: string, pickerSide: 'left' | 'right') => {
    if (!left || !right) return;
    const drop = groundDrops.find((d) => d.id === dropId);
    if (!drop) return;
    const picker = pickerSide === 'left' ? left : right;
    const donor = drop.bankSide === 'left' ? left : right;
    const result = pickupGroundWeapon({
      picker,
      pickerSide,
      donor,
      drop,
    });
    pushLog(result.log);
    if (!result.ok) return;
    if (result.donor && drop.bankSide !== pickerSide) {
      if (drop.bankSide === 'left') setLeft(result.donor);
      else setRight(result.donor);
    }
    if (pickerSide === 'left') setLeft(result.picker);
    else setRight(result.picker);
    setGroundDrops((prev) =>
      prev.filter((d) => d.id !== result.consumedDropId)
    );
    spendActionSeconds(result.secondsCost);
  };

  const doTransfer = (side: 'left' | 'right') => {
    const fighter = side === 'left' ? left : right;
    if (!fighter) return;
    const result = transferWeaponHand(fighter);
    pushLog(result.log);
    if (!result.ok) return;
    if (side === 'left') setLeft(result.fighter);
    else setRight(result.fighter);
    spendActionSeconds(result.secondsCost);
  };

  const attackButtonLabel = (direction: AttackDirection) => {
    const who = direction === 'leftToRight' ? 'Player → NPC' : 'NPC → Player';
    const shooter = direction === 'leftToRight' ? left : right;
    const id = shooter?.unit.equipment.mainhand;
    const item = id && shooter ? shooter.itemsById[id] ?? null : null;
    if (!forceUnarmed && isBowItem(item)) {
      const qte = direction === 'leftToRight' ? ' (QTE)' : '';
      return `${who} · LOOSE band ${engagementBand}${qte}`;
    }
    const qte = useRhythm ? ' (QTE)' : '';
    const mode =
      ATTACK_MODE_LABELS[
        direction === attackDir
          ? attackMode
          : clampAttackMode(effectiveWeaponType(shooter), attackMode)
      ];
    const unarmedBit = forceUnarmed ? ` · ${unarmedKind}` : '';
    return `${who}${qte} · ${mode}${unarmedBit}`;
  };

  const patchStance = (side: 'left' | 'right', patch: Partial<CombatStance>) => {
    const setter = side === 'left' ? setLeft : setRight;
    setter((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        unit: {
          ...prev.unit,
          combatStats: {
            ...prev.unit.combatStats,
            currentStance: { ...prev.unit.combatStats.currentStance, ...patch },
          },
        },
      };
    });
  };

  return (
    <div style={pageStyle}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 20 }}>
        <button type="button" onClick={() => navigate('/')} style={navBtn}>
          ← Title
        </button>
        <button type="button" onClick={() => navigate('/characters')} style={navBtn}>
          Character List
        </button>
        <button
          type="button"
          onClick={() => navigate('/characters/detailed/unit_amberyl')}
          style={navBtn}
        >
          Character Detail
        </button>
        <button type="button" onClick={() => navigate('/combat-lewd')} style={navBtn}>
          Combat Lewd Lab
        </button>
      </div>

      <header style={{ marginBottom: 24, textAlign: 'center' }}>
        <p style={{ margin: '0 0 6px', opacity: 0.55, fontSize: 12, letterSpacing: 1 }}>
          COMBAT LAB
        </p>
        <h1 style={{ margin: '0 0 8px', fontSize: '2rem' }}>
          <button
            type="button"
            onClick={() => navigate('/playground')}
            title="…"
            style={{
              all: 'unset',
              cursor: 'pointer',
              font: 'inherit',
              fontSize: 'inherit',
              fontWeight: 'inherit',
              letterSpacing: 'inherit',
              color: 'inherit',
            }}
          >
            Battleground
          </button>
        </h1>
        <p
          style={{
            margin: 0,
            opacity: 0.75,
            maxWidth: 640,
            marginLeft: 'auto',
            marginRight: 'auto',
          }}
        >
          Click the defender silhouette to pick an aim zone (8 regions). Optional attack-rhythm
          QTE (Legend of Dragoon–style square) gates melee; toggle it off for instant melee hits.
          A player bow always uses that square: farther bands shrink the hit window, and bow skill widens it back.
          Player→NPC melee: NPC dodge/parry carve attack QTE band edges. NPC→Player: dodge/parry QTE, then shield-block QTE if equipped.
          NPC bows stay on the accuracy roll. Run encounter plays one multi-beat QTE (blue Player attacks, red enemy counters) without remounting between swings.
        </p>
      </header>

      <CombatMap />

      {pendingEncounterQte && left ? (
        <EncounterRhythmQteSequence
          key={pendingEncounterQte.map((b) => b.id).join('|')}
          ref={encounterQteRef}
          beats={pendingEncounterQte}
          freezeRotation={freezeQteSpin}
          splash={{
            sex: rightSnap?.unit.sex ?? 'M',
            aim: activeCombination
              ? combinationPrimaryAim(activeCombination)
              : aim,
          }}
          enemySplashSex={left.unit.sex}
          onBeat={onEncounterQteBeat}
          onComplete={() => {
            const run = encounterRef.current;
            finishEncounterNarrative();
            pushLog(
              run
                ? `Encounter complete · T=${run.schedule.remainingSeconds}s · P_att ${run.schedule.attackerPeriod.toFixed(2)} / P_def ${run.schedule.defenderPeriod.toFixed(2)}.`
                : activeCombination
                  ? `Combo ${activeCombination.label} complete.`
                  : 'Sequence complete.'
            );
            encounterRef.current = null;
            setPendingEncounterQte(null);
            setEncounterRunning(false);
          }}
          onCancel={() => {
            setPendingEncounterQte(null);
            abortEncounter('sequence cancelled');
          }}
        />
      ) : null}

      {pendingRhythm && !pendingEncounterQte ? (
        <AttackRhythmQte
          rhythmWindow={pendingRhythm.rhythmWindow}
          accent={
            pendingRhythm.direction === 'leftToRight'
              ? ENCOUNTER_FRIENDLY_ACCENT
              : ENCOUNTER_ENEMY_ACCENT
          }
          freezeRotation={freezeQteSpin}
          splash={{
            sex:
              (pendingRhythm.direction === 'leftToRight'
                ? rightSnap?.unit.sex
                : leftSnap?.unit.sex) ?? 'M',
            aim: pendingRhythm.aim ?? aim,
          }}
          hint={
            pendingRhythm.ranged
              ? `Loose the arrow — band ${pendingRhythm.ranged.distanceBand} window ×${pendingRhythm.ranged.bandScale.toFixed(2)}`
              : pendingRhythm.direction === 'leftToRight'
                ? 'Time the strike — hit-band edges can be NPC dodge/parry'
                : `NPC strike · ${AIM_ZONE_LABELS[pendingRhythm.aim ?? aim]}`
          }
          npcDefenseZones={
            pendingRhythm.ranged
              ? undefined
              : pendingRhythm.direction === 'leftToRight' && right && left
                ? (() => {
                    const c = calcDefenseChancesVsAttacker(right, left);
                    return { dodge: c.dodge, parry: c.parry };
                  })()
                : undefined
          }
          onResult={(grade, detail) => onRhythmResult(grade, detail)}
          onCancel={() => {
            pushLog('[rhythm:cancel] Attack timing cancelled.');
            setPendingRhythm(null);
          }}
        />
      ) : null}

      {pendingPlayerDefense && left && !pendingEncounterQte ? (
        <AttackRhythmQte
          rhythmWindow={pendingPlayerDefense.dodgeWindow}
          accent={ENCOUNTER_ENEMY_ACCENT}
          ariaLabel="Defense timing"
          hint="LMB / Space = dodge · RMB / P = parry — time the overlap"
          resultHoldMs={1100}
          freezeRotation={freezeQteSpin}
          splash={{
            sex: left.unit.sex,
            aim: pendingPlayerDefense.aim,
          }}
          defenseInput={{
            canParry: pendingPlayerDefense.canParry,
            dodgeWindow: pendingPlayerDefense.dodgeWindow,
            parryWindow: pendingPlayerDefense.parryWindow,
          }}
          onResult={(grade, detail) => onDefenseRhythmResult(grade, detail)}
          onCancel={() => {
            // Cancel skips dodge/parry with no attempt tax; shielded PCs still get block QTE.
            applyPlayerDefenseFail('none', 'cancel');
          }}
        />
      ) : null}

      {pendingSubdueDefense && left ? (
        <AttackRhythmQte
          rhythmWindow={pendingSubdueDefense.dodgeWindow}
          accent="#c084fc"
          ariaLabel="Subdue defense timing"
          hint="LMB / Space = dodge grab · RMB / P = parry — blade nicks hand, shaft/bow may be seized"
          resultHoldMs={1100}
          freezeRotation={freezeQteSpin}
          splash={{
            sex: left.unit.sex,
            aim: pendingSubdueDefense.aim,
          }}
          defenseInput={{
            canParry: pendingSubdueDefense.canParry,
            dodgeWindow: pendingSubdueDefense.dodgeWindow,
            parryWindow: pendingSubdueDefense.parryWindow,
          }}
          onResult={(grade, detail) =>
            onSubdueDefenseResult(grade, {
              verb:
                detail.verb === 'dodge' || detail.verb === 'parry'
                  ? detail.verb
                  : undefined,
            })
          }
          onCancel={() => {
            if (!pendingSubdueDefense || !left || !right) return;
            const pending = pendingSubdueDefense;
            setPendingSubdueDefense(null);
            const hold = buildSubdueHold(right, left, pending.aim);
            landSubdueHold(right, left, 'left', 'right', hold, [
              '[subdue:cancel] Defense skipped — grab connects.',
            ]);
          }}
        />
      ) : null}

      {pendingPry?.phase === 'evade' && left ? (
        <AttackRhythmQte
          rhythmWindow={scaleRhythmWindow({
            windowFactor: leftHold ? 0.55 : 0.9,
          })}
          accent="#fb923c"
          ariaLabel="Pry evade timing"
          hint={
            leftHold
              ? 'Caught — tight window to slip the pry'
              : 'Evade the pry — time the collapsing square'
          }
          resultHoldMs={900}
          freezeRotation={freezeQteSpin}
          splash={{ sex: left.unit.sex, aim: 'armRight' }}
          onResult={(grade) => onPryEvadeResult(grade)}
          onCancel={() => {
            pushLog('[pry:cancel] Evade cancelled — pry engages.');
            setPendingPry((p) => (p ? { ...p, phase: 'struggle' } : p));
          }}
        />
      ) : null}

      {pendingPry?.phase === 'struggle' ? (
        <MagicDirectionalQteSequence
          spec={pendingPry.struggleSpec}
          accent="#fb923c"
          ariaLabel="Pry grip struggle"
          onComplete={(result) => {
            onPryStruggleComplete(result.hitCount, result.beats.length);
          }}
          onCancel={() => {
            pushLog('[pry:cancel] Struggle abandoned — weapon drops.');
            if (pendingPry) finishPryDisarm(pendingPry.direction);
          }}
        />
      ) : null}

      {pendingStruggle ? (
        <MagicDirectionalQteSequence
          spec={pendingStruggle.spec}
          accent="#c084fc"
          ariaLabel="Escape struggle"
          onComplete={(result) => {
            onStruggleComplete(result.hitCount, result.beats.length);
          }}
          onCancel={() => {
            pushLog('[struggle:cancel] Escape abandoned — grip holds.');
            setPendingStruggle(null);
          }}
        />
      ) : null}

      {pendingPlayerBlock && left ? (
        <AttackRhythmQte
          rhythmWindow={pendingPlayerBlock.blockWindow}
          accent="#fbbf24"
          ariaLabel="Shield block timing"
          hint={`Raise the shield — window p=${(pendingPlayerBlock.adjustedChance * 100).toFixed(0)}% · absorb ${pendingPlayerBlock.blockValue.toFixed(1)}`}
          resultHoldMs={1100}
          blockMode
          freezeRotation={freezeQteSpin}
          splash={{
            sex: left.unit.sex,
            aim: pendingPlayerBlock.aim,
          }}
          onResult={(grade) => onBlockRhythmResult(grade)}
          onCancel={() => {
            pushLog('Block cancelled — blow gets through.');
            applyPlayerBlockFail();
          }}
        />
      ) : null}

      <div
        className="bg-grid"
        style={{
          display: 'grid',
          gridTemplateColumns:
            'minmax(220px, 300px) minmax(0, 1fr) minmax(220px, 300px)',
          gap: 16,
          alignItems: 'start',
          width: '100%',
          maxWidth: 1680,
          margin: '0 auto',
          boxSizing: 'border-box',
          padding: '0 12px',
        }}
      >
        <FighterCard
          snapshot={leftSnap}
          side="left"
          selectedId={leftId}
          onSelect={setLeftId}
          onStanceChange={(patch) => patchStance('left', patch)}
          onDiscardRuined={(slot) => discardRuinedOnSide('left', slot)}
          defenseChances={leftDefense}
          onToggleBandage={(part) => toggleBandageOnSide('left', part)}
          onToggleVulnerary={(part) => toggleVulneraryOnSide('left', part)}
          onExtractArrow={(part) => extractArrowOnSide('left', part)}
        />

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'stretch',
            gap: 10,
            paddingTop: 12,
            minWidth: 0,
            width: '100%',
          }}
        >
          {(() => {
            const atkSnap = attackDir === 'leftToRight' ? leftSnap : rightSnap;
            const defSnapLocal = attackDir === 'leftToRight' ? rightSnap : leftSnap;
            if (!atkSnap || !defSnapLocal) return null;
            const atkWeapon = resolveAttackerWeaponType(atkSnap);
            const defWeapon = resolveAttackerWeaponType(defSnapLocal);
            return (
              <CombatPosePair
                attacker={{
                  name: atkSnap.unit.name,
                  sex: atkSnap.unit.sex,
                  weaponType: atkWeapon,
                  strike: atkSnap.unit.combatStats.currentStance.strike,
                  cover: atkSnap.unit.combatStats.currentStance.cover,
                }}
                defender={{
                  name: defSnapLocal.unit.name,
                  sex: defSnapLocal.unit.sex,
                  weaponType: defWeapon,
                  strike: defSnapLocal.unit.combatStats.currentStance.strike,
                  cover: defSnapLocal.unit.combatStats.currentStance.cover,
                }}
                attackerAccent={
                  attackDir === 'leftToRight' ? '#7dd3fc' : '#fca5a5'
                }
                defenderAccent={
                  attackDir === 'leftToRight' ? '#fca5a5' : '#7dd3fc'
                }
              />
            );
          })()}

          <div style={{ fontSize: '1.5rem', fontWeight: 800, letterSpacing: 2, opacity: 0.85 }}>
            VS
          </div>

          <div
            style={{
              display: 'flex',
              gap: 6,
              width: '100%',
              justifyContent: 'center',
            }}
          >
            <button
              type="button"
              onClick={() => setAttackDir('leftToRight')}
              style={{
                ...simBtn,
                flex: 1,
                opacity: attackDir === 'leftToRight' ? 1 : 0.55,
                borderColor: attackDir === 'leftToRight' ? '#fca5a588' : undefined,
                boxShadow:
                  attackDir === 'leftToRight' ? '0 0 0 1px #fca5a544' : undefined,
              }}
            >
              Aim B
            </button>
            <button
              type="button"
              onClick={() => setAttackDir('rightToLeft')}
              style={{
                ...simBtn,
                flex: 1,
                opacity: attackDir === 'rightToLeft' ? 1 : 0.55,
                borderColor: attackDir === 'rightToLeft' ? '#7dd3fc88' : undefined,
                boxShadow:
                  attackDir === 'rightToLeft' ? '0 0 0 1px #7dd3fc44' : undefined,
              }}
            >
              Aim A
            </button>
          </div>

          <AimTargetPanel
            sex={defenderSex}
            aim={
              attackDir === 'leftToRight' && activeCombination
                ? combinationPrimaryAim(activeCombination)
                : aim
            }
            onAimChange={(next) => {
              if (attackDir === 'leftToRight' && activeCombination) return;
              setAim(next);
            }}
            title={defenderLabel}
            accent={aimAccent}
          />

          <div style={{ fontSize: 11, opacity: 0.55, textAlign: 'center' }}>
            {attackDir === 'leftToRight' && activeCombination
              ? `Combo aims: ${activeCombination.strikes
                  .map((s) => AIM_ZONE_LABELS[s.aim])
                  .join(' → ')}`
              : `Selected zone: ${AIM_ZONE_LABELS[aim]}`}
          </div>

          <MatchupPreview
            attacker={attackDir === 'leftToRight' ? leftSnap : rightSnap}
            defender={defenderSnap}
            aim={
              attackDir === 'leftToRight' && activeCombination
                ? combinationPrimaryAim(activeCombination)
                : aim
            }
            label={attackDir === 'leftToRight' ? 'Player → NPC' : 'NPC → Player'}
            distanceBand={engagementBand}
            shotKind={
              activeIsBow
                ? attackDir === 'leftToRight'
                  ? 'player-bow'
                  : 'npc-bow'
                : 'melee'
            }
          />

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 12,
              opacity: 0.9,
              width: '100%',
              padding: '8px 10px',
              borderRadius: 8,
              border: useRhythm
                ? '1px solid rgba(251, 191, 36, 0.45)'
                : '1px solid rgba(255,255,255,0.12)',
              background: useRhythm ? 'rgba(251, 191, 36, 0.08)' : 'rgba(255,255,255,0.03)',
              cursor: 'pointer',
              boxSizing: 'border-box',
            }}
          >
            <input
              type="checkbox"
              checked={useRhythm}
              onChange={(e) => setUseRhythm(e.target.checked)}
              style={{ margin: 0, cursor: 'pointer' }}
            />
            <span>
              Use attack rhythm
              <span style={{ display: 'block', opacity: 0.6, fontSize: 10, marginTop: 2 }}>
                {useRhythm
                  ? 'ON — melee uses the shrinking square. Player bow releases always do.'
                  : 'OFF — melee connects. Player bow releases still use the square.'}
              </span>
            </span>
          </label>

          <div
            style={{
              width: '100%',
              padding: '8px 10px',
              borderRadius: 8,
              border: forceUnarmed
                ? '1px solid rgba(251, 146, 60, 0.55)'
                : '1px solid rgba(255,255,255,0.12)',
              background: forceUnarmed
                ? 'rgba(251, 146, 60, 0.1)'
                : 'rgba(255,255,255,0.03)',
              boxSizing: 'border-box',
              fontSize: 12,
            }}
          >
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                cursor: 'pointer',
                opacity: 0.9,
              }}
            >
              <input
                type="checkbox"
                checked={forceUnarmed}
                onChange={(e) => {
                  const on = e.target.checked;
                  setForceUnarmed(on);
                  if (on) {
                    setAttackMode('unarmed');
                    setCombinationAttackId(null);
                  }
                }}
                style={{ margin: 0, cursor: 'pointer' }}
              />
              <span>
                Unarmed
                <span
                  style={{
                    display: 'block',
                    opacity: 0.6,
                    fontSize: 10,
                    marginTop: 2,
                  }}
                >
                  {forceUnarmed
                    ? 'ON — ignores equipped weapon; uses unequipped skill.'
                    : 'OFF — swing with equipped mainhand / bow.'}
                </span>
              </span>
            </label>
            {forceUnarmed ? (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 6,
                  marginTop: 8,
                }}
              >
                {(['punch', 'kick', 'knee'] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => {
                      setUnarmedKind(kind);
                      if (kind === 'knee') setAim('groin');
                    }}
                    style={{
                      ...simBtn,
                      padding: '4px 10px',
                      fontSize: 12,
                      background:
                        unarmedKind === kind
                          ? 'rgba(251, 146, 60, 0.4)'
                          : 'rgba(255,255,255,0.06)',
                      borderColor:
                        unarmedKind === kind
                          ? 'rgba(253, 186, 116, 0.8)'
                          : 'rgba(255,255,255,0.15)',
                    }}
                  >
                    {kind === 'punch'
                      ? 'Punch'
                      : kind === 'kick'
                        ? 'Kick'
                        : 'Knee'}
                  </button>
                ))}
              </div>
            ) : null}
            {forceUnarmed && activeAttacker ? (
              <div
                style={{
                  marginTop: 8,
                  fontSize: 10,
                  opacity: 0.7,
                  lineHeight: 1.35,
                }}
              >
                {(() => {
                  const flex =
                    activeAttacker.unit.combatStats.base.flexibility ?? 8;
                  const reachMult = kickReachHeightMult(flex);
                  const reachIn =
                    activeAttacker.unit.height * reachMult;
                  const preview =
                    left && right
                      ? assessUnarmedMelee({
                          kind: unarmedKind,
                          attacker: activeAttacker.unit,
                          defender: (attackDir === 'leftToRight'
                            ? right
                            : left
                          ).unit,
                          itemsById: activeAttacker.itemsById,
                          aim,
                        })
                      : null;
                  return (
                    <>
                      FLX {flex} · kick reach ~{reachIn.toFixed(0)}" (
                      {(reachMult * 100).toFixed(0)}% of own height)
                      {preview?.hem.restricts
                        ? ` · hem tax (${preview.hem.reason})`
                        : ''}
                      {unarmedKind === 'knee'
                        ? ' · knee → groin only'
                        : ''}
                      {preview &&
                      unarmedKind === 'kick' &&
                      preview.clamped
                        ? ` · aim clamps → ${preview.effectiveAim}`
                        : ''}
                    </>
                  );
                })()}
              </div>
            ) : null}
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 12,
              opacity: 0.9,
              width: '100%',
              padding: '8px 10px',
              borderRadius: 8,
              border: freezeQteSpin
                ? '1px solid rgba(125, 211, 252, 0.45)'
                : '1px solid rgba(255,255,255,0.12)',
              background: freezeQteSpin
                ? 'rgba(125, 211, 252, 0.08)'
                : 'rgba(255,255,255,0.03)',
              cursor: 'pointer',
              boxSizing: 'border-box',
            }}
          >
            <input
              type="checkbox"
              checked={freezeQteSpin}
              onChange={(e) => setFreezeQteSpin(e.target.checked)}
              style={{ margin: 0, cursor: 'pointer' }}
            />
            <span>
              Freeze QTE spin
              <span style={{ display: 'block', opacity: 0.6, fontSize: 10, marginTop: 2 }}>
                {freezeQteSpin
                  ? 'ON — outer square stays axis-aligned (easier eclipse read)'
                  : 'OFF — outer square rotates while collapsing'}
              </span>
            </span>
          </label>

          <div
            style={{
              width: '100%',
              padding: '8px 10px',
              borderRadius: 8,
              border: activeIsBow
                ? '1px solid rgba(52, 211, 153, 0.45)'
                : '1px solid rgba(255,255,255,0.12)',
              background: activeIsBow
                ? 'rgba(16, 185, 129, 0.08)'
                : 'rgba(255,255,255,0.03)',
              boxSizing: 'border-box',
              fontSize: 12,
            }}
          >
            <div style={{ opacity: 0.7, marginBottom: 6 }}>
              Engagement band {engagementBand}
              <span style={{ opacity: 0.55 }}>
                {' '}
                · ~{bandToMeters(engagementBand)} m
                {engagementBand === 1 ? ' · melee ok' : ' · bow only'}
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={5}
              step={1}
              value={engagementBand}
              onChange={(e) => setEngagementBand(Number(e.target.value))}
              style={{ width: '100%', margin: '0 0 6px' }}
            />
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 10,
                opacity: 0.55,
                marginBottom: activeIsBow ? 8 : 0,
              }}
            >
              {[1, 2, 3, 4, 5].map((b) => (
                <span
                  key={b}
                  style={{
                    color:
                      engagementBand === b ? '#6ee7b7' : undefined,
                    fontWeight: engagementBand === b ? 600 : undefined,
                  }}
                >
                  {b}
                </span>
              ))}
            </div>
            {activeIsBow && activeDraw ? (
              <div style={{ fontSize: 11, lineHeight: 1.45 }}>
                <div>
                  Draw {(activeDraw.drawFrac * 100).toFixed(0)}% · STR{' '}
                  {activeAttacker?.unit.combatStats.base.strength} / opt{' '}
                  {activeDraw.optimalDrawStr} · rated {activeDraw.drawWeightRated}
                </div>
                <div style={{ opacity: 0.8 }}>
                  Max reach band {activeDraw.maxEngageBand} / bow{' '}
                  {activeDraw.bowMaxBand}
                  {engagementBand > activeDraw.maxEngageBand ? (
                    <span style={{ color: '#fca5a5' }}> — out of draw reach</span>
                  ) : null}
                </div>
                {activeReleaseScale != null && attackDir === 'leftToRight' ? (
                  <div style={{ opacity: 0.8 }}>
                    Release window ×{activeReleaseScale.toFixed(2)} vs close range · QTE
                  </div>
                ) : null}
                {activeAccuracyPreview != null ? (
                  <div style={{ opacity: 0.75 }}>
                    Acc preview {(activeAccuracyPreview * 100).toFixed(0)}% ·{' '}
                    {AIM_ZONE_LABELS[aim]} @ band {engagementBand}
                    {activeAimPrecision < 1 ? (
                      <span style={{ color: '#fcd34d' }}>
                        {' '}
                        · aim tax ×{activeAimPrecision.toFixed(2)}
                      </span>
                    ) : null}
                    {activeChestFringe != null ? (
                      <span style={{ opacity: 0.7 }}>
                        {' '}
                        · splash {(activeChestFringe * 100).toFixed(0)}%
                      </span>
                    ) : null}
                  </div>
                ) : null}
                <div style={{ marginTop: 8, opacity: 0.65, marginBottom: 4 }}>
                  Arrow
                </div>
                {activeArrows.length === 0 ? (
                  <div style={{ color: '#fca5a5' }}>No arrows in owned bank</div>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {activeArrows.map((a) => (
                      <button
                        key={a.templateId}
                        type="button"
                        onClick={() => setArrowTemplateId(a.templateId)}
                        style={{
                          ...simBtn,
                          padding: '4px 10px',
                          fontSize: 11,
                          background:
                            arrowTemplateId === a.templateId
                              ? 'rgba(52, 211, 153, 0.3)'
                              : 'rgba(255,255,255,0.06)',
                          borderColor:
                            arrowTemplateId === a.templateId
                              ? 'rgba(110, 231, 183, 0.7)'
                              : 'rgba(255,255,255,0.15)',
                        }}
                        title={formatArrowComposition({
                          shaftGrade: a.sample.shaftGrade,
                          arrowHeadStyle: a.sample.arrowHeadStyle,
                          material: a.sample.material,
                        })}
                      >
                        {a.name} ×{a.count}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : engagementBand > 1 ? (
              <div style={{ fontSize: 11, color: '#fcd34d', marginTop: 4 }}>
                Melee cannot reach past band 1 — equip a bow or close distance.
              </div>
            ) : null}
          </div>

          <div
            style={{
              width: '100%',
              padding: '8px 10px',
              borderRadius: 8,
              border: '1px solid rgba(255,255,255,0.12)',
              background: 'rgba(255,255,255,0.03)',
              boxSizing: 'border-box',
              fontSize: 12,
            }}
          >
            <div style={{ opacity: 0.65, marginBottom: 6 }}>
              Attack mode · {activeWeaponType}
              {forceUnarmed ? ' (lab unarmed)' : ''}
            </div>
            {availableAttackModes.length > 1 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {availableAttackModes.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setAttackMode(m)}
                    style={{
                      ...simBtn,
                      padding: '4px 10px',
                      fontSize: 12,
                      background:
                        attackMode === m
                          ? 'rgba(167,139,250,0.35)'
                          : 'rgba(255,255,255,0.06)',
                      borderColor:
                        attackMode === m
                          ? 'rgba(196,181,253,0.7)'
                          : 'rgba(255,255,255,0.15)',
                    }}
                  >
                    {ATTACK_MODE_LABELS[m]}
                  </button>
                ))}
              </div>
            ) : (
              <div style={{ color: '#c4b5fd' }}>
                {ATTACK_MODE_LABELS[availableAttackModes[0] ?? attackMode]}
                <span style={{ opacity: 0.55 }}> (only)</span>
              </div>
            )}
            {!forceUnarmed && availableCombinationAttacks.length > 0 ? (
              <div style={{ marginTop: 10 }}>
                <div style={{ opacity: 0.65, marginBottom: 6 }}>
                  Combination attack · Player
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => setCombinationAttackId(null)}
                    style={{
                      ...simBtn,
                      padding: '4px 10px',
                      fontSize: 12,
                      background:
                        combinationAttackId == null
                          ? 'rgba(110,231,183,0.28)'
                          : 'rgba(255,255,255,0.06)',
                      borderColor:
                        combinationAttackId == null
                          ? 'rgba(110,231,183,0.7)'
                          : 'rgba(255,255,255,0.15)',
                    }}
                  >
                    Normal
                  </button>
                  {availableCombinationAttacks.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      title={c.description}
                      onClick={() =>
                        setCombinationAttackId(c.id as CombinationAttackId)
                      }
                      style={{
                        ...simBtn,
                        padding: '4px 10px',
                        fontSize: 12,
                        background:
                          combinationAttackId === c.id
                            ? 'rgba(251,191,36,0.35)'
                            : 'rgba(255,255,255,0.06)',
                        borderColor:
                          combinationAttackId === c.id
                            ? 'rgba(252,211,77,0.75)'
                            : 'rgba(255,255,255,0.15)',
                      }}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
                {activeCombination ? (
                  <div
                    style={{
                      marginTop: 6,
                      fontSize: 11,
                      color: '#fde68a',
                      opacity: 0.9,
                    }}
                  >
                    {activeCombination.description} Aims locked to combo zones
                    (lab silhouette aim ignored).
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          <div
            style={{
              width: '100%',
              padding: '10px 10px',
              borderRadius: 8,
              border: '1px solid rgba(110,231,183,0.35)',
              background: 'rgba(16,185,129,0.08)',
              boxSizing: 'border-box',
              fontSize: 12,
            }}
          >
            <div style={{ opacity: 0.7, marginBottom: 6 }}>
              ≤10s encounter · remaining combat seconds
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                marginBottom: 8,
              }}
            >
              <input
                type="range"
                min={COMBAT_TUNING.encounter.remainingSecondsMin}
                max={COMBAT_TUNING.encounter.remainingSecondsMax}
                step={1}
                value={remainingCombatSeconds}
                disabled={encounterRunning}
                onChange={(e) =>
                  setRemainingCombatSeconds(Number(e.target.value))
                }
                style={{ flex: 1 }}
              />
              <strong style={{ minWidth: 28, textAlign: 'right' }}>
                {remainingCombatSeconds}s
              </strong>
            </div>
            {encounterPreview ? (
              <div style={{ lineHeight: 1.45, opacity: 0.9, marginBottom: 8 }}>
                <div>
                  P_att {encounterPreview.att.period.toFixed(2)}s (
                  {encounterPreview.att.weaponType}) ·{' '}
                  {encounterPreview.times.attacker.length} lands [
                  {encounterPreview.times.attacker
                    .map((t) => t.toFixed(1))
                    .join(', ')}
                  ]
                </div>
                <div>
                  P_def {encounterPreview.def.period.toFixed(2)}s (
                  {encounterPreview.def.weaponType}) ·{' '}
                  {encounterPreview.times.defender.length} counters [
                  {encounterPreview.times.defender
                    .map((t) => t.toFixed(1))
                    .join(', ')}
                  ]
                </div>
                <div style={{ opacity: 0.65, fontSize: 11, marginTop: 4 }}>
                  First land at P · defender first at P+max(1s,0.3P) · push-back{' '}
                  {COMBAT_TUNING.encounter.pushBackSeconds}s on connect
                </div>
              </div>
            ) : (
              <div style={{ opacity: 0.55, marginBottom: 8 }}>
                Load Player + NPC to preview cadence.
              </div>
            )}
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                style={{
                  ...simBtn,
                  flex: 1,
                  background: encounterRunning
                    ? 'rgba(248,113,113,0.25)'
                    : 'linear-gradient(180deg, #064e3b 0%, #022c22 100%)',
                }}
                disabled={
                  !left ||
                  !right ||
                  !!pendingRhythm ||
                  !!pendingPlayerDefense ||
                  !!pendingPlayerBlock
                }
                onClick={() => {
                  if (encounterRunning || pendingEncounterQte) {
                    setPendingRhythm(null);
                    setPendingPlayerDefense(null);
                    setPendingPlayerBlock(null);
                    abortEncounter('stopped from lab');
                    return;
                  }
                  startEncounter();
                }}
              >
                {encounterRunning || pendingEncounterQte
                  ? 'Stop encounter'
                  : 'Run encounter'}
              </button>
            </div>
          </div>

          <button
            type="button"
            style={{
              ...simBtn,
              width: '100%',
              background:
                attackDir === 'leftToRight'
                  ? 'linear-gradient(180deg, #3f1d24 0%, #2a1218 100%)'
                  : 'linear-gradient(180deg, #1d2a3f 0%, #121a2a 100%)',
            }}
            onClick={() => runAttack(attackDir)}
            disabled={
              encounterRunning ||
              !!pendingRhythm ||
              !!pendingPlayerDefense ||
              !!pendingPlayerBlock ||
              !!pendingPry ||
              !!pendingStruggle ||
              !!pendingSubdueDefense
            }
          >
            {attackButtonLabel(attackDir)}
          </button>
          <button
            type="button"
            style={{ ...simBtn, width: '100%', opacity: 0.75 }}
            onClick={() =>
              runAttack(attackDir === 'leftToRight' ? 'rightToLeft' : 'leftToRight')
            }
            disabled={
              encounterRunning ||
              !!pendingRhythm ||
              !!pendingPlayerDefense ||
              !!pendingPlayerBlock ||
              !!pendingPry ||
              !!pendingStruggle ||
              !!pendingSubdueDefense
            }
          >
            {attackButtonLabel(
              attackDir === 'leftToRight' ? 'rightToLeft' : 'leftToRight'
            )}
          </button>

          <div
            style={{
              width: '100%',
              padding: '8px 10px',
              borderRadius: 8,
              border: '1px solid rgba(192,132,252,0.4)',
              background: 'rgba(192,132,252,0.07)',
              boxSizing: 'border-box',
              fontSize: 12,
            }}
          >
            <div style={{ opacity: 0.7, marginBottom: 6 }}>Subdue</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              <button
                type="button"
                style={simBtn}
                disabled={
                  !left ||
                  !right ||
                  !!pendingPry ||
                  !!pendingStruggle ||
                  !!pendingSubdueDefense ||
                  encounterRunning
                }
                onClick={() => startSubdue('leftToRight')}
              >
                Subdue NPC
              </button>
              <button
                type="button"
                style={simBtn}
                disabled={
                  !left ||
                  !right ||
                  !!pendingPry ||
                  !!pendingStruggle ||
                  !!pendingSubdueDefense ||
                  encounterRunning
                }
                onClick={() => startSubdue('rightToLeft')}
              >
                NPC Subdues Player
              </button>
              <button
                type="button"
                style={simBtn}
                disabled={!leftHold || !!pendingStruggle || !!pendingPry}
                onClick={() => startStruggle('left')}
              >
                Player Struggle
              </button>
              <button
                type="button"
                style={simBtn}
                disabled={!rightHold || !!pendingStruggle || !!pendingPry}
                onClick={() => startStruggle('right')}
              >
                NPC Struggle
              </button>
            </div>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 8,
                marginTop: 8,
                alignItems: 'center',
                fontSize: 11,
              }}
            >
              <label style={{ display: 'flex', gap: 4, alignItems: 'center', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={leftBerserk}
                  onChange={(e) => setLeftBerserk(e.target.checked)}
                />
                Player Berserk
              </label>
              <label style={{ display: 'flex', gap: 4, alignItems: 'center', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={rightBerserk}
                  onChange={(e) => setRightBerserk(e.target.checked)}
                />
                NPC Berserk
              </label>
              <label style={{ display: 'flex', gap: 4, alignItems: 'center', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={!!left?.unit.combatStats.mounted}
                  disabled={!left || encounterRunning}
                  onChange={(e) => setMountedOnSide('left', e.target.checked)}
                />
                Player Mounted
              </label>
              <label style={{ display: 'flex', gap: 4, alignItems: 'center', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={!!right?.unit.combatStats.mounted}
                  disabled={!right || encounterRunning}
                  onChange={(e) => setMountedOnSide('right', e.target.checked)}
                />
                NPC Mounted
              </label>
              <button
                type="button"
                style={simBtn}
                disabled={
                  !left ||
                  !right ||
                  !!pendingPry ||
                  !!pendingStruggle ||
                  !!pendingSubdueDefense ||
                  encounterRunning
                }
                onClick={() => runPredatoryAiAct('right')}
              >
                NPC AI act
              </button>
              <button
                type="button"
                style={{ ...simBtn, opacity: 0.85 }}
                disabled={
                  !left ||
                  !right ||
                  !!pendingPry ||
                  !!pendingStruggle ||
                  !!pendingSubdueDefense ||
                  encounterRunning
                }
                onClick={() => runPredatoryAiAct('left')}
              >
                Player AI act
              </button>
            </div>
            {npcPredatoryPreview ? (
              <div style={{ marginTop: 6, fontSize: 10, opacity: 0.75 }}>
                NPC preview vs Player: score {npcPredatoryPreview.score.toFixed(2)}
                {npcPredatoryPreview.preferSubdue ? ' · prefer Subdue' : ' · Attack'}
                {' · '}lust {(npcPredatoryPreview.lust01 * 100).toFixed(0)}
                {' · '}heat {(npcPredatoryPreview.heat01 * 100).toFixed(0)}
                {' · '}phys {(npcPredatoryPreview.phys01 * 10).toFixed(1)}
                {' · '}allure {(npcPredatoryPreview.presentation01 * 10).toFixed(1)}
                {npcPredatoryPreview.berserk ? ' · berserk' : ''}
                {!npcPredatoryPreview.healthOk ? ' · unhealthy' : ''}
                {!npcPredatoryPreview.lustFloorMet ? ' · lust floor' : ''}
              </div>
            ) : null}
            <div style={{ marginTop: 8, fontSize: 11, opacity: 0.8 }}>
              {rightHold ? (
                <div>
                  NPC Caught — {rightHold.label} by {rightHold.holderName} (grip{' '}
                  {(rightHold.grip * 100).toFixed(0)}%)
                  {weaponHandCaughtFromHold(rightHold)
                    ? ' · weapon wrist (pry skips evade)'
                    : ''}
                </div>
              ) : (
                <div style={{ opacity: 0.5 }}>NPC free</div>
              )}
              {leftHold ? (
                <div>
                  Player Caught — {leftHold.label} by {leftHold.holderName} (grip{' '}
                  {(leftHold.grip * 100).toFixed(0)}%)
                  {weaponHandCaughtFromHold(leftHold)
                    ? ' · weapon wrist (pry skips evade)'
                    : ''}
                </div>
              ) : (
                <div style={{ opacity: 0.5 }}>Player free</div>
              )}
            </div>
            <div style={{ marginTop: 6, fontSize: 10, opacity: 0.55 }}>
              Aim picks locus (arms → wrist, legs → leg, torso/head → clothing).
              Instant connect; dodge denies; blade parry nicks grabber hand;
              bow/spear parry → weapon-wrist catch. Face/groin shock on the
              holder can break their grip (same stun thresholds as weapon-drop;
              victim or rescuer). Force Posture and mid-combat lewd sessions
              live in Combat Lewd Lab. Mounted ignores broken-leg MOV caps.
            </div>
          </div>

          <div
            style={{
              width: '100%',
              padding: '8px 10px',
              borderRadius: 8,
              border: '1px solid rgba(251,146,60,0.35)',
              background: 'rgba(251,146,60,0.06)',
              boxSizing: 'border-box',
              fontSize: 12,
            }}
          >
            <div style={{ opacity: 0.7, marginBottom: 6 }}>Disarm</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              <button
                type="button"
                style={simBtn}
                disabled={
                  !left ||
                  !right ||
                  !!pendingPry ||
                  !!pendingStruggle ||
                  !!pendingSubdueDefense ||
                  encounterRunning
                }
                onClick={() => startPry('leftToRight')}
              >
                Pry NPC weapon
              </button>
              <button
                type="button"
                style={simBtn}
                disabled={
                  !left ||
                  !right ||
                  !!pendingPry ||
                  !!pendingStruggle ||
                  !!pendingSubdueDefense ||
                  encounterRunning
                }
                onClick={() => startPry('rightToLeft')}
              >
                NPC pries Player
              </button>
              <button
                type="button"
                style={simBtn}
                disabled={!left}
                onClick={() => doTransfer('left')}
              >
                Player transfer hand
              </button>
              <button
                type="button"
                style={simBtn}
                disabled={!right}
                onClick={() => doTransfer('right')}
              >
                NPC transfer hand
              </button>
            </div>
            <div style={{ marginTop: 8, opacity: 0.7, fontSize: 11 }}>
              Ground ({groundDrops.length}) · pickup −
              {COMBAT_TUNING.disarm.pickupSeconds}s
            </div>
            {groundDrops.length === 0 ? (
              <div style={{ fontSize: 11, opacity: 0.5 }}>No weapons on the tile.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {groundDrops.map((d) => (
                  <div
                    key={d.id}
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 6,
                      alignItems: 'center',
                      fontSize: 11,
                    }}
                  >
                    <span>
                      {d.name}{' '}
                      <span style={{ opacity: 0.55 }}>
                        (from {d.droppedByName})
                      </span>
                    </span>
                    <button
                      type="button"
                      style={{ ...simBtn, padding: '2px 8px', fontSize: 11 }}
                      disabled={!left || !!pendingPry}
                      onClick={() => doPickup(d.id, 'left')}
                    >
                      Player pick up
                    </button>
                    <button
                      type="button"
                      style={{ ...simBtn, padding: '2px 8px', fontSize: 11 }}
                      disabled={!right || !!pendingPry}
                      onClick={() => doPickup(d.id, 'right')}
                    >
                      NPC pick up
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            style={{
              ...simBtn,
              background: leftPressureHold
                ? 'rgba(248,113,113,0.25)'
                : undefined,
              borderColor: leftPressureHold
                ? 'rgba(252,165,165,0.6)'
                : undefined,
            }}
            disabled={
              !left ||
              (!leftPressureHold &&
                !hasFreeHandForPressure(left.unit, left.itemsById))
            }
            title={
              left && !hasFreeHandForPressure(left.unit, left.itemsById)
                ? 'Needs a free hand (empty offhand, not two-handing)'
                : 'Hold pressure on worst active bleed'
            }
            onClick={() => {
              if (!left) return;
              const nextHold = !leftPressureHold;
              const unit = structuredClone(left.unit) as DetailedUnit;
              const sync = syncDirectPressureHold(
                unit,
                left.itemsById,
                nextHold
              );
              if (!sync.ok && nextHold) {
                pushLog(sync.message);
                setLeftPressureHold(false);
                return;
              }
              setLeftPressureHold(nextHold);
              setLeft({ unit, itemsById: left.itemsById });
              pushLog(
                sync.part
                  ? `${unit.name} presses on ${formatBodyPartLabel(sync.part)}.`
                  : sync.message
              );
            }}
          >
            {leftPressureHold
              ? 'Player: release pressure'
              : 'Player: direct pressure'}
          </button>
          <button
            type="button"
            style={{
              ...simBtn,
              background: rightPressureHold
                ? 'rgba(248,113,113,0.25)'
                : undefined,
              borderColor: rightPressureHold
                ? 'rgba(252,165,165,0.6)'
                : undefined,
            }}
            disabled={
              !right ||
              (!rightPressureHold &&
                !hasFreeHandForPressure(right.unit, right.itemsById))
            }
            title={
              right && !hasFreeHandForPressure(right.unit, right.itemsById)
                ? 'Needs a free hand (empty offhand, not two-handing)'
                : 'Hold pressure on worst active bleed'
            }
            onClick={() => {
              if (!right) return;
              const nextHold = !rightPressureHold;
              const unit = structuredClone(right.unit) as DetailedUnit;
              const sync = syncDirectPressureHold(
                unit,
                right.itemsById,
                nextHold
              );
              if (!sync.ok && nextHold) {
                pushLog(sync.message);
                setRightPressureHold(false);
                return;
              }
              setRightPressureHold(nextHold);
              setRight({ unit, itemsById: right.itemsById });
              pushLog(
                sync.part
                  ? `${unit.name} presses on ${formatBodyPartLabel(sync.part)}.`
                  : sync.message
              );
            }}
          >
            {rightPressureHold
              ? 'NPC: release pressure'
              : 'NPC: direct pressure'}
          </button>
          <p
            style={{
              margin: '0 0 8px',
              fontSize: 11,
              opacity: 0.7,
              maxWidth: 420,
              lineHeight: 1.35,
            }}
          >
            Blood volume drops over time from bleed rate (hits also advance ~
            {COMBAT_TUNING.acuteBleedTickMinutes} min of bleed). Use Pass 1/5
            min to see larger volume / heal / clot swings. Wound HP is injury
            shock; it barely moves on armored glances.
          </p>
          <button
            type="button"
            style={simBtn}
            onClick={() => {
              if (!left || !right) return;
              let leftF = left;
              let rightF = right;
              if (leftPressureHold) {
                const unit = structuredClone(left.unit) as DetailedUnit;
                syncDirectPressureHold(unit, left.itemsById, true);
                leftF = { unit, itemsById: left.itemsById };
              }
              if (rightPressureHold) {
                const unit = structuredClone(right.unit) as DetailedUnit;
                syncDirectPressureHold(unit, right.itemsById, true);
                rightF = { unit, itemsById: right.itemsById };
              }
              const a = tickBleed(leftF, 1);
              const b = tickBleed(rightF, 1);
              setLeft(a.fighter);
              setRight(b.fighter);
              pushLog([...a.log, ...b.log]);
            }}
          >
            Pass 1 min (bleed/heal)
          </button>
          <button
            type="button"
            style={simBtn}
            onClick={() => {
              if (!left || !right) return;
              let leftF = left;
              let rightF = right;
              if (leftPressureHold) {
                const unit = structuredClone(left.unit) as DetailedUnit;
                syncDirectPressureHold(unit, left.itemsById, true);
                leftF = { unit, itemsById: left.itemsById };
              }
              if (rightPressureHold) {
                const unit = structuredClone(right.unit) as DetailedUnit;
                syncDirectPressureHold(unit, right.itemsById, true);
                rightF = { unit, itemsById: right.itemsById };
              }
              const a = tickBleed(leftF, 5);
              const b = tickBleed(rightF, 5);
              setLeft(a.fighter);
              setRight(b.fighter);
              pushLog([...a.log, ...b.log]);
            }}
          >
            Pass 5 min (bleed/heal)
          </button>
          <button type="button" style={simBtn} onClick={swapSides}>
            Swap sides
          </button>
          <button type="button" style={simBtn} onClick={resetPair}>
            Reset Lyn / Kent
          </button>
          <button
            type="button"
            style={simBtn}
            onClick={() => {
              if (!left) return;
              const itemsById = { ...left.itemsById };
              let n = 0;
              for (const [id, item] of Object.entries(itemsById)) {
                if (item.itemType !== 'armor') continue;
                itemsById[id] = { ...item, durability: 0 };
                n += 1;
              }
              setLeft({ unit: left.unit, itemsById });
              pushLog(
                `Lab: zeroed durability on ${n} armor piece(s) for ${left.unit.name}.`
              );
            }}
          >
            Lab: ruin armor (Player)
          </button>
        </div>

        <FighterCard
          snapshot={rightSnap}
          side="right"
          selectedId={rightId}
          onSelect={setRightId}
          onStanceChange={(patch) => patchStance('right', patch)}
          onDiscardRuined={(slot) => discardRuinedOnSide('right', slot)}
          defenseChances={rightDefense}
          onToggleBandage={(part) => toggleBandageOnSide('right', part)}
          onToggleVulnerary={(part) => toggleVulneraryOnSide('right', part)}
          onExtractArrow={(part) => extractArrowOnSide('right', part)}
        />
      </div>

      <style>{`
        @media (max-width: 960px) {
          .bg-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>

      <section
        style={{
          maxWidth: 1680,
          width: '100%',
          margin: '28px auto 0',
          boxSizing: 'border-box',
          padding: '14px 12px',
          background: 'rgba(88, 28, 135, 0.18)',
          border: '1px solid rgba(192, 132, 252, 0.35)',
          borderRadius: 10,
        }}
      >
        <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>Encounter narrative</h3>
        <p
          style={{
            margin: '0 0 10px',
            fontSize: 11,
            opacity: 0.65,
            lineHeight: 1.4,
          }}
        >
          Prose summary after Run encounter finishes — derived from recorded swing
          outcomes (hits, misses, dodges), not live QTE chatter.
        </p>
        <div
          style={{
            fontFamily: 'Georgia, "Times New Roman", serif',
            fontSize: 15,
            lineHeight: 1.55,
            opacity: 0.95,
            whiteSpace: 'pre-wrap',
            minHeight: 72,
          }}
        >
          {encounterNarrative}
        </div>
      </section>

      <section
        style={{
          maxWidth: 1680,
          width: '100%',
          margin: '16px auto 0',
          boxSizing: 'border-box',
          padding: '14px 12px',
          background: 'rgba(0,0,0,0.35)',
          border: '1px solid #333',
          borderRadius: 10,
        }}
      >
        <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>Combat log</h3>
        <div
          style={{
            fontFamily: 'ui-monospace, monospace',
            fontSize: 12,
            maxHeight: 240,
            overflowY: 'auto',
            opacity: 0.9,
            lineHeight: 1.55,
          }}
        >
          {log.map((line, i) => (
            <div key={`${i}-${line.slice(0, 28)}`}>{line}</div>
          ))}
        </div>
      </section>
    </div>
  );
}

const navBtn: CSSProperties = {
  padding: '8px 14px',
  background: '#2a1a4a',
  color: '#fff',
  border: '1px solid #5b3d9a',
  borderRadius: 6,
  cursor: 'pointer',
};

const simBtn: CSSProperties = {
  padding: '10px 14px',
  width: '100%',
  background: '#3b1d6d',
  color: '#fff',
  border: '1px solid #7c3aed',
  borderRadius: 8,
  cursor: 'pointer',
  fontSize: 13,
};

export default Battleground;
