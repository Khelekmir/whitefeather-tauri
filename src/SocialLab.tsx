import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getDetailedCharacter,
  listDetailedCharacters,
} from './data/detailedPlaceholderCharacters';
import { getCombatCastInventory } from './data/starters/combatCastInventory';
import { buildCastRelationshipGraph } from './data/social/castRelationshipSeeds';
import {
  SOCIAL_TASK_TEMPLATES,
  relieveSelfMinutes,
} from './data/social/socialLabScaffold';
import { useGameStore } from './store/gameStore';
import {
  WEATHER_SKIES,
  formatClockHour,
  formatWeatherSkyLabel,
  type WeatherSky,
} from './types/world';
import { forceWeatherSky } from './utils/world/advanceWeather';
import {
  advanceWorldClock,
  overworldStepHook,
  overworldSteps,
  passageSlices,
  worldSecondsFromWeather,
} from './utils/world/worldClock';
import { formatNotice } from './utils/world/timeNotice';
import {
  closeZoomed,
  noteZoomed,
  openZoomed,
  spendZoomed,
  type ZoomCloseReason,
  type ZoomedSession,
} from './utils/world/zoomedTime';
import {
  beginCombat,
  markRouted,
  resolveCombatTurn,
  type CombatClock,
} from './utils/world/combatClock';
import { roadBlockLabel } from './utils/world/roadDay';
import {
  advanceBodyTemperature,
  describeBodyTempComfort,
  feltAmbientF,
  readBodyTemp,
} from './utils/world/advanceBodyTemperature';
import {
  advanceGarmentWetness,
  assessWornGarmentWetness,
  describeEnvWet,
  dryGarmentsByFire,
  evaporativeChillFromWorn,
  readEnvWet01,
} from './utils/world/advanceGarmentWetness';
import {
  advanceColdIllness,
  applyWarmCare,
  describeColdIllness,
  illnessCombatMult,
  readColdIllness,
} from './utils/world/advanceColdIllness';
import { assessWeatherExposure } from './utils/world/weatherExposure';
import {
  equipItem,
  unequipSlot,
  unequipSlots,
  UNDRESS_ORDER_BOTTOM,
  UNDRESS_ORDER_TORSO,
} from './utils/items/equipGear';
import {
  EQUIPMENT_SLOTS,
  formatEquipmentSlotLabel,
  type Item,
  type ItemSlot,
} from './types/items';
import { GARMENT_WET_SLOTS } from './data/world/garmentWetTuning';
import {
  LONG_TERM_RELATIONSHIP_AXES,
  SHORT_TERM_RELATIONSHIP_AXES,
  type LongTermRelationshipId,
  type ShortTermRelationshipId,
} from './data/social/relationships';
import {
  applyPressureCrystalNudges,
  driftDurablePressures,
  hydrateDurablePressures,
  snapshotDurablePressures,
} from './utils/social/durablePressureState';
import {
  UNIT_EMOTIONS,
  type UnitEmotionId,
} from './data/social/emotionCatalog';
import {
  EMOTION_STATE_TUNING,
  applyPublicExposureEmotions,
  driftEmotionsAndApplyPressures,
  listSalientEmotions,
  nudgeEmotionsBiased,
  readEmbarrassmentCrystalContext,
  readEmotion,
} from './utils/social/emotionState';
import { PRESSURE_DRIFT_TUNING } from './utils/social/pressureDriftTuning';
import { RELATIONSHIP_DRIFT_TUNING } from './utils/social/relationshipDriftTuning';
import {
  driftShortTermRelationships,
  ensureBidirectional,
  getEdge,
  nudgeLongTerm,
  nudgeShortTerm,
  sexualDesireAllowed,
  sexualDesireSoftCap,
  sexualPairingHardBlocked,
  setLongTerm,
  setShortTerm,
  type RelationshipGraph,
} from './utils/social/relationshipState';
import { resolveMood, resolveMoodAsBlend } from './utils/social/resolveMood';
import { describeCycleShift } from './utils/lewd/cycleShift';
import {
  advanceReproduction,
  describeReproduction,
} from './utils/lewd/conception';
import {
  advanceFluidSoil,
  deriveSoilCues,
} from './utils/lewd/fluidSoil';
import { applySocialDampnessForPassTime } from './utils/lewd/socialDampnessPulse';
import { describeDampnessPresentation } from './utils/social/dampnessPresentation';
import {
  equipStubPeriodCloth,
  periodClothBleedThroughReport,
  unequipPeriodCloth,
} from './utils/lewd/overworldDischarge';
import { progressTaskBoard } from './utils/social/applyTaskPlan';
import { advanceBowel, bowelFillFor } from './utils/social/bowelFill';
import { bladderFillAny } from './utils/lewd/bladderFill';
import {
  errandsFrozenByRelief,
  planSelfRelief,
} from './utils/social/planSelfRelief';
import { FoodPantryStrip } from './components/FoodPantryStrip';
import {
  addTraveler,
  advancePartyHunger,
  companyIdsFor,
  createStarterPantry,
  removeTraveler,
  ROAD_START_ID,
  satietyFor,
} from './utils/social/partyPantry';
import {
  describeSocialTaskEffects,
  describeSocialTaskFlags,
  formatParticipantEffectBlurb,
} from './utils/social/describeSocialTaskEffects';
import { planSocialTask } from './utils/social/planSocialTask';
import {
  evaluateSocialBondGate,
  socialGateRequired,
} from './utils/social/socialBondGate';
import {
  actorsBusyOn,
  createAssignment,
  passHoursToTaskMinutes,
  type TaskAssignment,
} from './utils/social/taskAssignmentClock';
import { advanceStandingLust, standingLustTarget } from './utils/lewd/lustDrive';
import {
  advanceFemalePhysiology,
  formatCycleLabel,
  hormonesForUnit,
  isInFertileWindow,
} from './utils/lewd/ovulationCycle';
import type { Unit as DetailedUnit } from './types/characters';
import {
  PERSONALIZED_PRESSURES,
  type PersonalizedPressureId,
} from './data/social/durablePressures';

const DEFAULT_PRIMARY = 'unit_amberyl';
const DEFAULT_PARTNER = 'unit_sain';

const pageStyle: CSSProperties = {
  minHeight: '100vh',
  padding: '28px 32px 48px',
  fontFamily: 'system-ui, sans-serif',
  background: 'linear-gradient(180deg, #0a1218 0%, #0a1014 40%, #080c10 100%)',
  color: '#e8eef5',
  boxSizing: 'border-box',
};

const navBtn: CSSProperties = {
  padding: '8px 14px',
  background: '#1a2a3a',
  color: '#fff',
  border: '1px solid #3d5a73',
  borderRadius: 6,
  cursor: 'pointer',
};

const cardStyle: CSSProperties = {
  border: '1px solid rgba(125, 211, 252, 0.28)',
  borderRadius: 14,
  padding: 18,
  background: 'linear-gradient(180deg, rgba(20, 32, 44, 0.95) 0%, rgba(12, 18, 26, 0.98) 100%)',
  boxShadow: '0 10px 28px rgba(0,0,0,0.35)',
};

const selectStyle: CSSProperties = {
  background: '#121820',
  color: '#e8eef5',
  border: '1px solid rgba(125, 211, 252, 0.4)',
  borderRadius: 6,
  padding: '6px 10px',
  fontSize: 14,
};

const smallBtn: CSSProperties = {
  padding: '6px 10px',
  fontSize: 12,
  borderRadius: 6,
  border: '1px solid rgba(125, 211, 252, 0.35)',
  background: 'rgba(125, 211, 252, 0.1)',
  color: '#e8eef5',
  cursor: 'pointer',
};

function useSessionOpen(
  id: string,
  defaultOpen: boolean
): [boolean, (next: boolean) => void] {
  const key = `socialLab.open.${id}`;
  const [open, setOpen] = useState(() => {
    try {
      const v = sessionStorage.getItem(key);
      if (v === '1') return true;
      if (v === '0') return false;
    } catch {
      /* ignore */
    }
    return defaultOpen;
  });
  const set = (next: boolean) => {
    setOpen(next);
    try {
      sessionStorage.setItem(key, next ? '1' : '0');
    } catch {
      /* ignore */
    }
  };
  return [open, set];
}

/** Collapsible lab window; open/closed remembered for the browser session. */
function CollapsibleLabSection({
  id,
  title,
  defaultOpen,
  summary,
  children,
}: {
  id: string;
  title: string;
  defaultOpen: boolean;
  /** Shown on the header when collapsed. */
  summary?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useSessionOpen(id, defaultOpen);
  return (
    <section style={cardStyle}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        style={{
          all: 'unset',
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 12,
          width: '100%',
          cursor: 'pointer',
          boxSizing: 'border-box',
        }}
      >
        <span style={{ fontSize: '1.1rem', fontWeight: 650, color: '#7dd3fc' }}>
          <span style={{ opacity: 0.7, marginRight: 8 }}>{open ? '▼' : '▶'}</span>
          {title}
        </span>
        {!open && summary ? (
          <span
            style={{
              fontSize: 12,
              opacity: 0.55,
              textAlign: 'right',
              maxWidth: '55%',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {summary}
          </span>
        ) : null}
      </button>
      {open ? <div style={{ marginTop: 14 }}>{children}</div> : null}
    </section>
  );
}

function PassTimeBar({
  onPassHours,
}: {
  onPassHours: (
    hours: number,
    opts?: { sleeping?: boolean; totalSeconds?: number; preface?: string[]; settle?: boolean }
  ) => void;
}) {
  return (
    <section style={{ ...cardStyle, marginBottom: 0 }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: '1.1rem', color: '#7dd3fc' }}>Pass Time</h2>
          <p style={{ margin: '4px 0 0', fontSize: 12, opacity: 0.6 }}>
            Shared camp clock — weather, cloth, body, pressures, emotions, tasks, relationships.
            An open scene or battle holds this clock.
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {(
            [
              [5 / 60, '5 min'],
              [0.25, '15 min'],
              [1, '1 h'],
              [3, '3 h'],
              [8, '8 h'],
            ] as const
          ).map(([hours, label]) => (
            <button
              key={label}
              type="button"
              style={smallBtn}
              onClick={() => onPassHours(hours)}
            >
              Pass {label}
            </button>
          ))}
          <button
            type="button"
            style={{ ...smallBtn, borderColor: 'rgba(125, 211, 252, 0.45)' }}
            onClick={() => onPassHours(8, { sleeping: true })}
            title="8h sleep — leukorrhea cloth gets sleep pool mult"
          >
            Sleep 8 h
          </button>
        </div>
      </div>
    </section>
  );
}

function SceneClockStrip({
  worldSeconds,
  zoom,
  combat,
  onOccupy,
  onSpendMinute,
  onEnd,
  onCombatTurn,
  onRout,
}: {
  worldSeconds: number;
  zoom: ZoomedSession | null;
  combat: CombatClock | null;
  onOccupy: () => void;
  onSpendMinute: () => void;
  onEnd: () => void;
  onCombatTurn: () => void;
  onRout: () => void;
}) {
  const scene =
    zoom == null
      ? 'No scene is open.'
      : `Scene open · ${Math.floor(zoom.spentSeconds / 60)} min ${zoom.spentSeconds % 60} s of ${zoom.budgetSeconds / 60} min.`;
  const battle =
    combat == null
      ? 'No battle is open.'
      : `Battle ${combat.ended} · ${combat.turnsResolved} turn${combat.turnsResolved === 1 ? '' : 's'}.`;
  return (
    <section style={{ ...cardStyle, marginBottom: 0 }} data-scene-clock={worldSeconds}>
      <h2 style={{ margin: 0, fontSize: '1.1rem', color: '#7dd3fc' }}>Scene clock</h2>
      <p style={{ margin: '4px 0 10px', fontSize: 12, opacity: 0.7 }} data-world-seconds={worldSeconds}>
        World t {worldSeconds}s · {scene} {battle}
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <button type="button" style={smallBtn} onClick={onOccupy}>
          Be occupied
        </button>
        <button type="button" style={smallBtn} onClick={onSpendMinute}>
          Spend 1 min
        </button>
        <button type="button" style={smallBtn} onClick={onEnd}>
          End
        </button>
        <button type="button" style={smallBtn} onClick={onCombatTurn}>
          Combat turn
        </button>
        <button type="button" style={smallBtn} onClick={onRout}>
          Rout
        </button>
      </div>
    </section>
  );
}

function cloneWardrobe(id: string): {
  unit: DetailedUnit;
  itemsById: Record<string, Item>;
} | null {
  const base = getDetailedCharacter(id);
  if (!base) return null;
  const kit = getCombatCastInventory(id);
  const cloned = hydrateDurablePressures(structuredClone(base) as DetailedUnit);
  if (!cloned.lewdStats.dynamic.lust) {
    cloned.lewdStats.dynamic.lust = standingLustTarget(cloned);
  }
  const itemsById = structuredClone(kit?.items ?? {}) as Record<string, Item>;
  for (const item of Object.values(itemsById)) {
    item.equippedSlot = null;
  }
  for (const slot of EQUIPMENT_SLOTS) {
    const itemId = cloned.equipment[slot];
    if (itemId && itemsById[itemId]) itemsById[itemId].equippedSlot = slot;
  }
  return { unit: cloned, itemsById };
}

function StatBar({
  label,
  value,
  max = 100,
  color,
}: {
  label: string;
  value: number;
  max?: number;
  color: string;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div style={{ marginBottom: 10 }}>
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
          {value}/{max}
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

function Pill({ children }: { children: string }) {
  return (
    <span
      style={{
        display: 'inline-block',
        fontSize: 11,
        padding: '3px 8px',
        borderRadius: 999,
        border: '1px solid rgba(255,255,255,0.18)',
        background: 'rgba(255,255,255,0.04)',
        marginRight: 6,
        marginBottom: 6,
      }}
    >
      {children}
    </span>
  );
}

function PersonalityPanel({ unit }: { unit: DetailedUnit }) {
  const s = unit.socialStats.static;
  return (
    <div>
      <h3 style={{ margin: '0 0 10px', fontSize: '1rem', color: '#7dd3fc' }}>Personality</h3>
      <div style={{ fontSize: 13, lineHeight: 1.55 }}>
        <div>
          <span style={{ opacity: 0.55 }}>Personality · </span>
          {s.personality}
        </div>
        <div>
          <span style={{ opacity: 0.55 }}>Temperament · </span>
          {s.temperament}
        </div>
        {s.note ? (
          <p style={{ margin: '10px 0 0', opacity: 0.8, fontSize: 12 }}>{s.note}</p>
        ) : (
          <p style={{ margin: '10px 0 0', opacity: 0.45, fontSize: 12 }}>
            No personality note on file.
          </p>
        )}
      </div>
      <div style={{ marginTop: 12, fontSize: 11, opacity: 0.55 }}>
        Temperament sets default pressure baselines/rates; character pressureMods specialize them.
      </div>
    </div>
  );
}

function WeatherPanel({
  unit,
  itemsById,
  sheltered,
  onShelteredChange,
  onForceSky,
  onScrubHour,
  onWarmCare,
}: {
  unit: DetailedUnit;
  itemsById: Record<string, Item>;
  sheltered: boolean;
  onShelteredChange: (v: boolean) => void;
  onForceSky: (sky: WeatherSky) => void;
  onScrubHour: (hour: number) => void;
  onWarmCare: () => void;
}) {
  const weather = useGameStore((s) => s.gameState.worldWeather);
  const worldSeconds = useGameStore((s) => s.gameState.worldSeconds);
  const exposure = useMemo(
    () => assessWeatherExposure(unit, weather, { sheltered, itemsById }),
    [unit, weather, sheltered, itemsById]
  );
  const bodyTemp = useMemo(() => readBodyTemp(unit), [unit]);
  const comfort = useMemo(
    () => describeBodyTempComfort(bodyTemp),
    [bodyTemp]
  );
  const garment = useMemo(
    () => assessWornGarmentWetness(unit, exposure, itemsById),
    [unit, exposure, itemsById]
  );
  const evapChill = evaporativeChillFromWorn(garment.wornEnvWet01, {
    sheltered,
    wind01: weather.wind01,
  });
  const feltF = feltAmbientF(exposure) - evapChill;
  const coldIll = useMemo(() => readColdIllness(unit), [unit]);
  const coldDesc = useMemo(() => describeColdIllness(unit), [unit]);
  const combatIll = useMemo(() => illnessCombatMult(unit), [unit]);

  return (
    <div>
      <h3 style={{ margin: '0 0 8px', fontSize: '1rem', color: '#7dd3fc' }}>
        Weather & body temp
      </h3>
      <p style={{ margin: '0 0 12px', fontSize: 12, opacity: 0.65, lineHeight: 1.45 }}>
        Climate (°F) soaks worn cloth and drifts core / skin on Pass Time. Cloak size
        sets rain wrap coverage; once the cloak is half-soaked, 15% bleeds through.
        Wet clothes evaporate (chill in cold, relief in heat).
      </p>
      <div style={{ fontSize: 13, lineHeight: 1.55, marginBottom: 12 }}>
        Day <strong>{weather.dayIndex}</strong> · {formatClockHour(weather.hour)} (
        {weather.hour.toFixed(2)}h) · {roadBlockLabel(weather.hour)} · t {worldSeconds}s
        <br />
        Sky <strong>{formatWeatherSkyLabel(weather.sky)}</strong> · ambient{' '}
        <strong>{weather.ambientF.toFixed(1)}°F</strong> · wind{' '}
        {(weather.wind01 * 100).toFixed(0)}% · precip {(weather.precip01 * 100).toFixed(0)}%
        <br />
        Surface wet <strong>{(weather.surfaceWet01 * 100).toFixed(0)}%</strong>
        <br />
        {unit.name} exposure: effective{' '}
        <strong>{exposure.effectiveAmbientF.toFixed(1)}°F</strong> · felt{' '}
        <strong>{feltF.toFixed(1)}°F</strong>
        {evapChill >= 0.3 ? ` (evap −${evapChill.toFixed(1)}°F)` : ''} · rain hit{' '}
        {(exposure.rainExposure01 * 100).toFixed(0)}% · wet pressure{' '}
        {(exposure.wetPressure01 * 100).toFixed(0)}%
        {exposure.hasCloak
          ? ` · ${exposure.cloakName} · mean cover ${(exposure.cloakMitigation * 100).toFixed(0)}%`
          : ' · no cloak'}
        {sheltered ? ' · sheltered' : ' · outdoors'}
      </div>
      <div
        style={{
          fontSize: 13,
          lineHeight: 1.55,
          marginBottom: 12,
          padding: '8px 10px',
          borderRadius: 8,
          background: 'rgba(125, 211, 252, 0.06)',
          border: '1px solid rgba(125, 211, 252, 0.18)',
        }}
      >
        Body · core <strong>{bodyTemp.coreTempF.toFixed(1)}°F</strong> · hands{' '}
        <strong>{bodyTemp.skinHandsF.toFixed(1)}°F</strong> · face{' '}
        <strong>{bodyTemp.skinFaceF.toFixed(1)}°F</strong>
        <br />
        Comfort <strong>{comfort}</strong> · heat-stress{' '}
        <strong>{(bodyTemp.heatStress01 * 100).toFixed(0)}%</strong>
        <br />
        Clothes wet <strong>{(garment.wornEnvWet01 * 100).toFixed(0)}%</strong>
        {garment.wornDamp.length
          ? ` · ${garment.wornDamp
              .slice(0, 3)
              .map((d) => `${d.name} ${describeEnvWet(d.envWet01)}`)
              .join(', ')}`
          : ' · dry'}
        <br />
        Illness <strong>{coldDesc}</strong>
        {coldIll.respiratoryIllness !== 'none'
          ? ` · combat stam×${combatIll.stamina.toFixed(2)} / spd×${combatIll.speed.toFixed(2)}`
          : ''}
        <br />
        <span style={{ fontSize: 11, opacity: 0.6 }}>
          Rates × CON {unit.combatStats.base.constitution} · {unit.height}&quot; ·{' '}
          {unit.weight} lb · {unit.sex}
        </span>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
        <button
          type="button"
          style={{ ...smallBtn, borderColor: 'rgba(251, 191, 36, 0.55)' }}
          onClick={onWarmCare}
          title="Rest warm / dry care — cuts cold debt and speeds recovery"
        >
          Rest warm / care
        </button>
      </div>
      <label
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          fontSize: 12,
          marginBottom: 10,
          opacity: 0.85,
        }}
      >
        <input
          type="checkbox"
          checked={sheltered}
          onChange={(e) => onShelteredChange(e.target.checked)}
        />
        Sheltered (indoors / tent)
      </label>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
        {WEATHER_SKIES.map((sky) => (
          <button
            key={sky}
            type="button"
            style={{
              ...smallBtn,
              borderColor:
                weather.sky === sky
                  ? 'rgba(125, 211, 252, 0.7)'
                  : (smallBtn.border as string),
            }}
            onClick={() => onForceSky(sky)}
          >
            Force {formatWeatherSkyLabel(sky)}
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {(
          [
            [5, '5 AM'],
            [12, 'Noon'],
            [15, '3 PM'],
            [21, '9 PM'],
            [0, 'Midnight'],
          ] as const
        ).map(([hour, label]) => (
          <button
            key={label}
            type="button"
            style={smallBtn}
            onClick={() => onScrubHour(hour)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function GearWetPanel({
  unit,
  itemsById,
  onUnequip,
  onEquip,
  onPeel,
  onFireDry,
}: {
  unit: DetailedUnit;
  itemsById: Record<string, Item>;
  onUnequip: (slot: ItemSlot) => void;
  onEquip: (itemId: string) => void;
  onPeel: (slots: ItemSlot[], label: string) => void;
  onFireDry: (itemIds?: string[]) => void;
}) {
  const wornRows = useMemo(() => {
    const rows: Array<{
      slot: ItemSlot;
      item: Item;
      wet: number;
    }> = [];
    for (const slot of GARMENT_WET_SLOTS) {
      const id = unit.equipment[slot];
      if (!id) continue;
      const item = itemsById[id];
      if (!item) continue;
      rows.push({ slot, item, wet: readEnvWet01(item) });
    }
    return rows;
  }, [unit, itemsById]);

  const packDamp = useMemo(() => {
    const worn = new Set(
      Object.values(unit.equipment).filter((id): id is string => !!id)
    );
    return Object.values(itemsById)
      .filter(
        (item) =>
          !worn.has(item.id) &&
          (GARMENT_WET_SLOTS as readonly string[]).includes(item.slot) &&
          readEnvWet01(item) >= 0.04
      )
      .sort((a, b) => readEnvWet01(b) - readEnvWet01(a));
  }, [unit, itemsById]);

  const packDryWearable = useMemo(() => {
    const worn = new Set(
      Object.values(unit.equipment).filter((id): id is string => !!id)
    );
    return Object.values(itemsById).filter(
      (item) =>
        !worn.has(item.id) &&
        (GARMENT_WET_SLOTS as readonly string[]).includes(item.slot) &&
        !unit.equipment[item.slot]
    );
  }, [unit, itemsById]);

  return (
    <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
      <h3 style={{ margin: '0 0 8px', fontSize: '1rem', color: '#7dd3fc' }}>
        Clothes & damp
      </h3>
      <p style={{ margin: '0 0 12px', fontSize: 12, opacity: 0.65, lineHeight: 1.45 }}>
        Rain hits uncovered fraction of each slot (cloak size wrap). After the cloak is
        50% wet, covered cloth takes 15% through. Undershirt/underwear stay rain-dry until
        shirt or legs are over 50% damp (sweat still damps from inside). Fire-dry doffed cloth.
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <button
          type="button"
          style={smallBtn}
          onClick={() => onPeel(UNDRESS_ORDER_TORSO, 'torso')}
        >
          Peel torso
        </button>
        <button
          type="button"
          style={smallBtn}
          onClick={() => onPeel(UNDRESS_ORDER_BOTTOM, 'bottom')}
        >
          Peel bottom
        </button>
        <button
          type="button"
          style={{ ...smallBtn, borderColor: 'rgba(251, 191, 36, 0.55)' }}
          onClick={() => onFireDry()}
          title="Dry all unequipped damp garments by the fire"
        >
          Dry doffed by fire
        </button>
      </div>
      <h3 style={{ margin: '0 0 6px', fontSize: 11, opacity: 0.65, letterSpacing: 0.4 }}>
        WORN (CLOTH)
      </h3>
      {wornRows.length === 0 ? (
        <p style={{ margin: '0 0 12px', fontSize: 12, opacity: 0.55 }}>
          No cloth garments worn.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
          {wornRows.map(({ slot, item, wet }) => (
            <div
              key={slot}
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 8,
                fontSize: 12,
              }}
            >
              <span style={{ minWidth: 88, opacity: 0.6 }}>
                {formatEquipmentSlotLabel(slot)}
              </span>
              <span style={{ flex: 1 }}>
                {item.name}{' '}
                <strong style={{ opacity: wet >= 0.04 ? 1 : 0.45 }}>
                  {describeEnvWet(wet)} {(wet * 100).toFixed(0)}%
                </strong>
              </span>
              <button type="button" style={smallBtn} onClick={() => onUnequip(slot)}>
                Unequip
              </button>
            </div>
          ))}
        </div>
      )}
      <h3 style={{ margin: '0 0 6px', fontSize: 11, opacity: 0.65, letterSpacing: 0.4 }}>
        DOFFED · DAMP
      </h3>
      {packDamp.length === 0 ? (
        <p style={{ margin: '0 0 12px', fontSize: 12, opacity: 0.55 }}>
          No damp clothes in the pack.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
          {packDamp.map((item) => {
            const wet = readEnvWet01(item);
            return (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 12,
                }}
              >
                <span style={{ flex: 1 }}>
                  {item.name} · {describeEnvWet(wet)} {(wet * 100).toFixed(0)}%
                </span>
                <button
                  type="button"
                  style={smallBtn}
                  onClick={() => onFireDry([item.id])}
                >
                  Fire-dry
                </button>
                {!unit.equipment[item.slot] ? (
                  <button
                    type="button"
                    style={smallBtn}
                    onClick={() => onEquip(item.id)}
                  >
                    Equip
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
      {packDryWearable.length > 0 ? (
        <>
          <h3 style={{ margin: '0 0 6px', fontSize: 11, opacity: 0.65, letterSpacing: 0.4 }}>
            PACK · EMPTY SLOTS
          </h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {packDryWearable.slice(0, 8).map((item) => (
              <button
                key={item.id}
                type="button"
                style={smallBtn}
                onClick={() => onEquip(item.id)}
              >
                Equip {item.name}
              </button>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}

function EmotionsPanel({
  unit,
  onNudgeEmotion,
  onPublicExposure,
}: {
  unit: DetailedUnit;
  onNudgeEmotion: (id: UnitEmotionId, delta: number) => void;
  onPublicExposure: (kind: 'lover' | 'hostile') => void;
}) {
  const salient = listSalientEmotions(unit);
  const embCtx = readEmbarrassmentCrystalContext(unit);
  const colors: Record<UnitEmotionId, string> = {
    joy: '#fde047',
    sorrow: '#7dd3fc',
    anger: '#fb7185',
    fear: '#c4b5fd',
    love: '#f9a8d4',
    surprise: '#67e8f9',
    arousal: '#e879f9',
    shock: '#a5b4fc',
    triumph: '#fbbf24',
    vulnerability: '#f0abfc',
    embarrassment: '#fdba74',
  };

  return (
    <div>
      <h3 style={{ margin: '0 0 6px', fontSize: '1rem', color: '#fda4af' }}>Emotion weather</h3>
      <p style={{ margin: '0 0 12px', fontSize: 12, opacity: 0.65 }}>
        Unit-local cast (0–100). Lab nudges use expression bias from durables. Pass Time fades
        meters into pressure chips (λ={EMOTION_STATE_TUNING.lambdaPerHour}/h). Embarrassment
        crystallize frame:{' '}
        <strong>{embCtx}</strong>
        {embCtx === 'neutral' ? ' (beats can set lover / hostile)' : ''}.
      </p>
      {salient.length > 0 ? (
        <div style={{ marginBottom: 10, fontSize: 12 }}>
          {salient.map((s) => (
            <Pill key={s.id}>{`${s.id} ${s.value.toFixed(0)}`}</Pill>
          ))}
        </div>
      ) : (
        <div style={{ marginBottom: 10, fontSize: 11, opacity: 0.45 }}>None salient</div>
      )}
      {UNIT_EMOTIONS.map((row) => {
        const v = readEmotion(unit, row.id);
        return (
          <div key={row.id} style={{ marginBottom: 12 }}>
            <StatBar
              label={`${row.label}${row.crystallizeClass === 'intensifier' ? ' · intensifier' : ''}`}
              value={Math.round(v)}
              color={colors[row.id]}
            />
            <div style={{ fontSize: 10, opacity: 0.55, marginTop: -6, marginBottom: 4 }}>
              {row.blurb}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" style={smallBtn} onClick={() => onNudgeEmotion(row.id, 25)}>
                +25
              </button>
              <button type="button" style={smallBtn} onClick={() => onNudgeEmotion(row.id, 10)}>
                +10
              </button>
              <button type="button" style={smallBtn} onClick={() => onNudgeEmotion(row.id, -10)}>
                −10
              </button>
            </div>
          </div>
        );
      })}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
        <button
          type="button"
          style={smallBtn}
          onClick={() => onPublicExposure('lover')}
          title="Embarrassment + love/arousal/joy + durable pride; crystallize frame lover"
        >
          Public kiss (lover)
        </button>
        <button
          type="button"
          style={smallBtn}
          onClick={() => onPublicExposure('hostile')}
          title="Embarrassment + durable shame; crystallize frame hostile"
        >
          Public kiss (hostile)
        </button>
      </div>
    </div>
  );
}

function DurablePressuresPanel({
  unit,
  onNudge,
}: {
  unit: DetailedUnit;
  onNudge: (id: PersonalizedPressureId, delta: number) => void;
}) {
  const snap = snapshotDurablePressures(unit);
  const labels: Record<PersonalizedPressureId | 'painLoad', string> = {
    stress: 'Stress',
    energy: 'Energy',
    belonging: 'Belonging',
    agency: 'Agency',
    lust: 'Lust',
    pride: 'Pride',
    shame: 'Shame',
    painLoad: 'Pain load (derived)',
  };
  const colors: Record<string, string> = {
    stress: '#fb923c',
    energy: '#38bdf8',
    belonging: '#86efac',
    agency: '#a78bfa',
    lust: '#e879f9',
    pride: '#fbbf24',
    shame: '#f87272',
    painLoad: '#94a3b8',
  };

  return (
    <div>
      <h3 style={{ margin: '0 0 6px', fontSize: '1rem', color: '#7dd3fc' }}>
        Durable pressures
      </h3>
      <p style={{ margin: '0 0 12px', fontSize: 12, opacity: 0.65 }}>
        Meters drift toward a <strong>dynamic baseline</strong>; that baseline wanders up to ±
        {PRESSURE_DRIFT_TUNING.baselineWanderMax} from a fixed <strong>anchor</strong> (temperament ×
        mods) as lived highs/lows accumulate, then slowly settles back (follow ×
        {PRESSURE_DRIFT_TUNING.baselineFollowFraction}, anchor-return ×
        {PRESSURE_DRIFT_TUNING.baselineAnchorFraction}). λ=
        {PRESSURE_DRIFT_TUNING.idleLambdaPerHour}/h. Pain load is derived — no drift.
      </p>
      {PERSONALIZED_PRESSURES.map((id) => {
        const v = snap.values[id];
        const p = snap.profile[id];
        const anchor = snap.anchors[id];
        const baseline = snap.baselines[id];
        const wander = baseline - anchor;
        const wanderLabel =
          Math.abs(wander) < 0.5
            ? 'at anchor'
            : `${wander >= 0 ? '+' : ''}${wander.toFixed(0)} from anchor`;
        return (
          <div key={id} style={{ marginBottom: 12 }}>
            <StatBar label={labels[id]} value={Math.round(v)} color={colors[id]} />
            <div style={{ fontSize: 10, opacity: 0.55, marginTop: -6, marginBottom: 4 }}>
              baseline {baseline.toFixed(0)} · anchor {anchor.toFixed(0)} ({wanderLabel}) · growth ×
              {p.growth.toFixed(2)} · decay ×{p.decay.toFixed(2)} · band {snap.bands[id]}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" style={smallBtn} onClick={() => onNudge(id, 5)}>
                +5
              </button>
              <button type="button" style={smallBtn} onClick={() => onNudge(id, -5)}>
                −5
              </button>
            </div>
          </div>
        );
      })}
      <div style={{ marginTop: 8 }}>
        <StatBar
          label={labels.painLoad}
          value={Math.round(snap.painLoad)}
          color={colors.painLoad}
        />
        <div style={{ fontSize: 10, opacity: 0.55, marginTop: -6 }}>
          from itemized health · band {snap.bands.painLoad} · no character rate mods / no nudge
        </div>
      </div>
    </div>
  );
}

function MoodPanel({
  unit,
  compareBlend,
  onToggleCompare,
  flipSexPreview,
  onToggleFlipSex,
}: {
  unit: DetailedUnit;
  compareBlend: boolean;
  onToggleCompare: () => void;
  flipSexPreview: boolean;
  onToggleFlipSex: () => void;
}) {
  const voiceSex = flipSexPreview ? (unit.sex === 'F' ? 'M' : 'F') : unit.sex;
  const resolved = flipSexPreview
    ? resolveMoodAsBlend(unit, unit.socialStats.static.temperament, voiceSex)
    : resolveMood(unit);
  const alt = compareBlend
    ? resolveMoodAsBlend(unit, 'Melancholic-Phlegmatic', voiceSex)
    : null;

  return (
    <div>
      <div
        style={{
          marginBottom: 14,
          padding: '12px 14px',
          borderRadius: 10,
          border: '1px solid rgba(134,239,172,0.35)',
          background: 'rgba(134,239,172,0.08)',
        }}
      >
        <div style={{ fontSize: 11, opacity: 0.6, marginBottom: 4 }}>
          From durable pressures × emotion weather × temperament × sex ({voiceSex}
          {flipSexPreview ? ' preview' : ''})
        </div>
        <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#bbf7d0' }}>
          {resolved.flavor}
        </div>
        <div style={{ fontSize: 13, opacity: 0.85, marginTop: 4 }}>{resolved.tell}</div>
        <div style={{ marginTop: 8, fontSize: 12 }}>
          <Pill>{`primary: ${resolved.moodClass} (${resolved.primaryScore.toFixed(2)})`}</Pill>
          {resolved.tintClass ? (
            <Pill>{`tint: ${resolved.tintClass} ×${resolved.tintStrength.toFixed(2)} (${resolved.secondaryScore.toFixed(2)})`}</Pill>
          ) : (
            <Pill>tint: none</Pill>
          )}
          <Pill>{`${resolved.temperament.primary}→${resolved.temperament.secondary}`}</Pill>
          <Pill>{`voice: ${voiceSex}`}</Pill>
          {resolved.cycleTell ? <Pill>cycle tell</Pill> : null}
        </div>
        {resolved.cycleTell ? (
          <div style={{ marginTop: 6, fontSize: 12, opacity: 0.75, color: '#f9a8d4' }}>
            Cycle — {resolved.cycleTell}
          </div>
        ) : null}
        {resolved.tintNote ? (
          <div style={{ marginTop: 6, fontSize: 10, opacity: 0.5 }}>{resolved.tintNote}</div>
        ) : null}
        <div style={{ marginTop: 8, fontSize: 11, opacity: 0.7 }}>
          Receptivity (ST gains use bond/friction × thin stress·belonging overlay) —
          chore ×{resolved.receptivity.chore.toFixed(2)} · talk ×
          {resolved.receptivity.talk.toFixed(2)} · friction ×
          {resolved.receptivity.friction.toFixed(2)} · bond ×
          {resolved.receptivity.bond.toFixed(2)}
        </div>
        {resolved.rationale.length > 0 ? (
          <div style={{ marginTop: 6, fontSize: 10, opacity: 0.5 }}>
            {resolved.rationale.join(' · ')}
          </div>
        ) : null}
      </div>

      {alt ? (
        <div
          style={{
            marginBottom: 14,
            padding: '12px 14px',
            borderRadius: 10,
            border: '1px solid rgba(167,139,250,0.4)',
            background: 'rgba(167,139,250,0.08)',
          }}
        >
          <div style={{ fontSize: 11, opacity: 0.65, marginBottom: 4 }}>
            Same pressures as Melancholic–Phlegmatic voice ({voiceSex})
          </div>
          <div style={{ fontSize: '1.1rem', fontWeight: 650, color: '#ddd6fe' }}>
            {alt.flavor}
          </div>
          <div style={{ fontSize: 13, opacity: 0.85, marginTop: 4 }}>{alt.tell}</div>
          <div style={{ marginTop: 8, fontSize: 12 }}>
            <Pill>{`primary: ${alt.moodClass}`}</Pill>
            {alt.tintClass ? <Pill>{`tint: ${alt.tintClass}`}</Pill> : <Pill>tint: none</Pill>}
          </div>
        </div>
      ) : null}

      <label style={{ fontSize: 12, opacity: 0.8, display: 'flex', gap: 8, marginBottom: 8 }}>
        <input type="checkbox" checked={compareBlend} onChange={onToggleCompare} />
        Compare opposite blend voice (Melancholic–Phlegmatic)
      </label>
      <label style={{ fontSize: 12, opacity: 0.8, display: 'flex', gap: 8, marginBottom: 8 }}>
        <input type="checkbox" checked={flipSexPreview} onChange={onToggleFlipSex} />
        Preview opposite sex voice ({unit.sex === 'F' ? 'M' : 'F'})
      </label>
      <p style={{ margin: 0, fontSize: 11, opacity: 0.5 }}>
        Posture is primary-only; tint shows only on the tell beneath it (and/yet by valence).
        Both posture and tell are sexed. Knobs in moodResolveTuning.ts.
      </p>
    </div>
  );
}

function TasksPanel({
  primary,
  partner,
  selectedTaskId,
  onSelectTask,
  onAssignTask,
  board,
  relationships,
  log,
  primaryItemsById,
  partnerItemsById,
}: {
  primary: DetailedUnit;
  partner: DetailedUnit | null;
  selectedTaskId: string;
  onSelectTask: (id: string) => void;
  onAssignTask: () => void;
  board: TaskAssignment[];
  relationships: RelationshipGraph;
  log: string[];
  primaryItemsById?: Record<string, Item>;
  partnerItemsById?: Record<string, Item>;
}) {
  const task =
    SOCIAL_TASK_TEMPLATES.find((t) => t.id === selectedTaskId) ?? SOCIAL_TASK_TEMPLATES[0];
  const cohortIds = partner ? [primary.id, partner.id] : [primary.id];
  const busyHits = actorsBusyOn(board, cohortIds);
  const needsPartner = !!task.requiresPartner && !partner;
  const bondGate = evaluateSocialBondGate({
    taskId: task.id,
    taskLabel: task.label,
    primary,
    partner,
    relationships,
  });
  const bondBlocked = !bondGate.ok && socialGateRequired(task.id) != null;
  const assignBlocked = needsPartner || busyHits.length > 0 || bondBlocked;
  const primaryBusy = board.find((a) => a.participantIds.includes(primary.id));
  const partnerBusy = partner
    ? board.find((a) => a.participantIds.includes(partner.id))
    : null;

  const effectPreview = (() => {
    if (task.requiresPartner && !partner) {
      return {
        note: 'Add a partner to preview paired effects.',
        lines: [] as { name: string; text: string }[],
        flags: [] as string[],
      };
    }
    const planned = planSocialTask({
      taskId: task.id,
      primary,
      partner,
      relationships,
      skipBondGate: true,
      primaryItemsById,
      partnerItemsById,
    });
    if (!planned.ok) {
      return {
        note: planned.reason ?? 'Cannot preview this task.',
        lines: [] as { name: string; text: string }[],
        flags: [] as string[],
      };
    }
    const participants = partner ? [primary, partner] : [primary];
    const blurbs = describeSocialTaskEffects(planned.plan, participants);
    return {
      note: `~${planned.totalMinutes} min · formula feel × character · drips on Pass Time (mood/climate scale at apply).`,
      lines: blurbs.map((b) => ({
        name: b.name,
        text: formatParticipantEffectBlurb(b),
      })),
      flags: describeSocialTaskFlags(planned.plan),
    };
  })();

  return (
    <div>
      <h3 style={{ margin: '0 0 6px', fontSize: '1rem', color: '#7dd3fc' }}>
        Tasks, actions &amp; events
      </h3>
      <p style={{ margin: '0 0 12px', fontSize: 12, opacity: 0.65 }}>
        Assign beats onto a concurrent board; formula feel × character drips on Pass
        Time (5 min steps). Soft LT gates on intimate/vulnerable pairs. Catalog:{' '}
        {SOCIAL_TASK_TEMPLATES.length} beats. Idle defaults come later on this board.
      </p>

      {board.length > 0 ? (
        <div
          style={{
            marginBottom: 12,
            padding: '8px 10px',
            borderRadius: 8,
            background: 'rgba(125,211,252,0.08)',
            fontSize: 12,
            lineHeight: 1.45,
          }}
        >
          <div style={{ fontWeight: 650, marginBottom: 4, opacity: 0.8 }}>Active</div>
          {board.map((a) => (
            <div key={a.id} style={{ opacity: 0.9 }}>
              {a.label} · {a.remainingMinutes}m left · {a.participantIds.length} actor
              {a.participantIds.length === 1 ? '' : 's'}
            </div>
          ))}
        </div>
      ) : null}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(180px, 240px) 1fr',
          gap: 12,
          marginBottom: 12,
        }}
        className="social-tasks-grid"
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            maxHeight: 420,
            overflowY: 'auto',
            paddingRight: 4,
          }}
        >
          {[...SOCIAL_TASK_TEMPLATES]
            .sort((a, b) =>
              a.kind === b.kind
                ? a.label.localeCompare(b.label)
                : a.kind.localeCompare(b.kind)
            )
            .map((t) => {
            const active = t.id === task.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTask(t.id)}
                style={{
                  ...smallBtn,
                  textAlign: 'left',
                  borderColor: active ? 'rgba(125,211,252,0.9)' : 'rgba(125,211,252,0.25)',
                  background: active ? 'rgba(125,211,252,0.2)' : 'rgba(255,255,255,0.03)',
                }}
              >
                <div style={{ fontWeight: 600 }}>{t.label}</div>
                <div style={{ fontSize: 10, opacity: 0.55 }}>{t.kind}</div>
              </button>
            );
          })}
        </div>

        <div>
          <div style={{ fontSize: 15, fontWeight: 650, marginBottom: 6 }}>{task.label}</div>
          <p style={{ margin: '0 0 10px', fontSize: 13, opacity: 0.8, lineHeight: 1.45 }}>
            {task.blurb}
          </p>
          <div style={{ fontSize: 12, marginBottom: 10, opacity: 0.75 }}>
            Participants:{' '}
            <strong>{primary.name}</strong>
            {primaryBusy ? (
              <span style={{ color: '#fcd34d' }}>
                {' '}
                (busy {primaryBusy.remainingMinutes}m · {primaryBusy.label})
              </span>
            ) : null}
            {partner ? (
              <>
                {' '}
                + <strong>{partner.name}</strong>
                {partnerBusy ? (
                  <span style={{ color: '#fcd34d' }}>
                    {' '}
                    (busy {partnerBusy.remainingMinutes}m · {partnerBusy.label})
                  </span>
                ) : null}
              </>
            ) : (
              <span style={{ opacity: 0.55 }}> (solo / add a partner)</span>
            )}
            <span style={{ opacity: 0.5 }}>
              {' '}
              · catalog {task.minParticipants}–{task.maxParticipants}
              {task.id === 'relieve_self'
                ? ` · ${relieveSelfMinutes(primary.sex)} min`
                : task.timeCostMinutes != null
                  ? ` · ~${task.timeCostMinutes} min`
                  : ''}
              {task.requiresPartner ? ' · needs partner' : ''}
              {` · genderCode ${task.feel.genderCode.toFixed(2)}`}
            </span>
          </div>
          <div style={{ marginBottom: 12 }}>
            {task.stubEffects.map((e) => (
              <Pill key={e}>{e}</Pill>
            ))}
          </div>
          <div
            style={{
              marginBottom: 12,
              padding: '8px 10px',
              borderRadius: 8,
              border: '1px solid rgba(125,211,252,0.25)',
              background: 'rgba(15,23,42,0.35)',
              fontSize: 12,
              lineHeight: 1.45,
            }}
          >
            <div style={{ fontWeight: 650, marginBottom: 4, color: '#7dd3fc' }}>
              Planned effects
            </div>
            <div style={{ fontSize: 11, opacity: 0.6, marginBottom: 8 }}>
              {effectPreview.note}
            </div>
            {effectPreview.lines.length === 0 ? (
              <div style={{ opacity: 0.55 }}>No participant effect preview.</div>
            ) : (
              effectPreview.lines.map((line) => (
                <div key={line.name} style={{ marginBottom: 8 }}>
                  <strong>{line.name}</strong>
                  <div
                    style={{
                      opacity: 0.85,
                      marginTop: 2,
                      whiteSpace: 'pre-line',
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                      fontSize: 11,
                      lineHeight: 1.4,
                    }}
                  >
                    {line.text}
                  </div>
                </div>
              ))
            )}
            {effectPreview.flags.length > 0 ? (
              <div style={{ marginTop: 4, fontSize: 11, opacity: 0.65 }}>
                On finish · {effectPreview.flags.join(', ')}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            style={{
              ...smallBtn,
              opacity: assignBlocked ? 0.45 : 1,
            }}
            disabled={assignBlocked}
            onClick={onAssignTask}
          >
            Assign task
          </button>
          {needsPartner ? (
            <p style={{ margin: '8px 0 0', fontSize: 11, color: '#fcd34d' }}>
              Pick a partner to assign this task.
            </p>
          ) : bondBlocked ? (
            <p style={{ margin: '8px 0 0', fontSize: 11, color: '#fcd34d' }}>
              {bondGate.reason}
            </p>
          ) : busyHits.length > 0 ? (
            <p style={{ margin: '8px 0 0', fontSize: 11, color: '#fcd34d' }}>
              Busy: {busyHits.map((h) => h.unitId).join(', ')} — Pass Time to free them.
            </p>
          ) : socialGateRequired(task.id) != null && bondGate.budget != null ? (
            <p style={{ margin: '8px 0 0', fontSize: 11, opacity: 0.55 }}>
              Social bond {bondGate.budget.toFixed(0)} / need {bondGate.required}
            </p>
          ) : null}
        </div>
      </div>

      <div
        style={{
          fontFamily: 'ui-monospace, monospace',
          fontSize: 11,
          maxHeight: 120,
          overflowY: 'auto',
          opacity: 0.85,
          lineHeight: 1.45,
          background: 'rgba(0,0,0,0.25)',
          borderRadius: 8,
          padding: '8px 10px',
        }}
      >
        {log.length === 0 ? (
          <span style={{ opacity: 0.5 }}>No tasks run yet.</span>
        ) : (
          log.map((line, i) => <div key={`${i}-${line.slice(0, 18)}`}>{line}</div>)
        )}
      </div>
    </div>
  );
}

function DirectedEdgeEditor({
  from,
  to,
  graph,
  onSetLongTerm,
  onSetShortTerm,
  onNudgeLongTerm,
  onNudgeShortTerm,
}: {
  from: DetailedUnit;
  to: DetailedUnit;
  graph: RelationshipGraph;
  onSetLongTerm: (id: LongTermRelationshipId, value: number) => void;
  onSetShortTerm: (id: ShortTermRelationshipId, value: number) => void;
  onNudgeLongTerm: (id: LongTermRelationshipId, delta: number) => void;
  onNudgeShortTerm: (id: ShortTermRelationshipId, delta: number) => void;
}) {
  const edge = getEdge(graph, from.id, to.id);
  if (!edge) return null;
  const nativeDesire = sexualDesireAllowed(from, to);
  const desireCap = sexualDesireSoftCap(from, to, edge);
  const mmBlocked = sexualPairingHardBlocked(from, to);
  const desireLocked = desireCap <= 0;

  return (
    <div
      style={{
        marginBottom: 16,
        padding: '12px 14px',
        borderRadius: 10,
        border: '1px solid rgba(125,211,252,0.25)',
        background: 'rgba(0,0,0,0.2)',
      }}
    >
      <div style={{ fontSize: 14, marginBottom: 10, fontWeight: 650 }}>
        {from.name} <span style={{ opacity: 0.45 }}>→</span> {to.name}
        {mmBlocked ? (
          <span style={{ marginLeft: 8, fontSize: 11, opacity: 0.55, fontWeight: 400 }}>
            (Desire hard-locked — no M→M)
          </span>
        ) : !nativeDesire && desireCap > 0 ? (
          <span style={{ marginLeft: 8, fontSize: 11, opacity: 0.55, fontWeight: 400 }}>
            (Desire soft-capped at {desireCap} — erodable F→F)
          </span>
        ) : desireLocked ? (
          <span style={{ marginLeft: 8, fontSize: 11, opacity: 0.55, fontWeight: 400 }}>
            (Desire locked — no attraction path)
          </span>
        ) : null}
      </div>

      <div
        className="rel-st-lt-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 16,
          alignItems: 'start',
        }}
      >
        <div>
          <h3 style={{ margin: '0 0 8px', fontSize: 11, opacity: 0.65, letterSpacing: 0.4 }}>
            SHORT-TERM (decays → 0 · crystallizes →)
          </h3>
          {SHORT_TERM_RELATIONSHIP_AXES.map((axis) => {
            const locked = axis.id === 'desireHeat' && desireLocked;
            const axisMax = axis.id === 'desireHeat' ? Math.max(1, desireCap) : 100;
            const v = edge.shortTerm[axis.id];
            return (
              <div key={axis.id} style={{ marginBottom: 10, opacity: locked ? 0.45 : 1 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 12,
                    marginBottom: 3,
                    gap: 8,
                  }}
                >
                  <span>
                    {axis.label}
                    <span style={{ opacity: 0.5 }}> — {axis.blurb}</span>
                  </span>
                  <span style={{ fontVariantNumeric: 'tabular-nums' }}>{Math.round(v)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={axisMax}
                  value={v}
                  disabled={locked}
                  onChange={(e) => onSetShortTerm(axis.id, Number(e.target.value))}
                  style={{ width: '100%' }}
                />
                <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                  <button
                    type="button"
                    style={smallBtn}
                    disabled={locked}
                    onClick={() => onNudgeShortTerm(axis.id, 10)}
                  >
                    +10
                  </button>
                  <button
                    type="button"
                    style={smallBtn}
                    disabled={locked}
                    onClick={() => onNudgeShortTerm(axis.id, -10)}
                  >
                    −10
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div>
          <h3 style={{ margin: '0 0 8px', fontSize: 11, opacity: 0.65, letterSpacing: 0.4 }}>
            LONG-TERM (standing · ← from ST fade)
          </h3>
          {LONG_TERM_RELATIONSHIP_AXES.map((axis) => {
            const locked = axis.id === 'desire' && desireLocked;
            const axisMax = axis.id === 'desire' ? Math.max(1, desireCap) : 100;
            const v = edge.longTerm[axis.id];
            return (
              <div key={axis.id} style={{ marginBottom: 10, opacity: locked ? 0.45 : 1 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 12,
                    marginBottom: 3,
                    gap: 8,
                  }}
                >
                  <span>
                    {axis.label}
                    <span style={{ opacity: 0.5 }}> — {axis.blurb}</span>
                  </span>
                  <span style={{ fontVariantNumeric: 'tabular-nums' }}>{Math.round(v)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={axisMax}
                  value={v}
                  disabled={locked}
                  onChange={(e) => onSetLongTerm(axis.id, Number(e.target.value))}
                  style={{ width: '100%' }}
                />
                <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                  <button
                    type="button"
                    style={smallBtn}
                    disabled={locked}
                    onClick={() => onNudgeLongTerm(axis.id, 5)}
                  >
                    +5
                  </button>
                  <button
                    type="button"
                    style={smallBtn}
                    disabled={locked}
                    onClick={() => onNudgeLongTerm(axis.id, -5)}
                  >
                    −5
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function RelationshipsPanel({
  primary,
  partner,
  graph,
  onSetLongTerm,
  onSetShortTerm,
  onNudgeLongTerm,
  onNudgeShortTerm,
}: {
  primary: DetailedUnit;
  partner: DetailedUnit | null;
  graph: RelationshipGraph;
  onSetLongTerm: (
    from: DetailedUnit,
    to: DetailedUnit,
    id: LongTermRelationshipId,
    value: number
  ) => void;
  onSetShortTerm: (
    from: DetailedUnit,
    to: DetailedUnit,
    id: ShortTermRelationshipId,
    value: number
  ) => void;
  onNudgeLongTerm: (
    from: DetailedUnit,
    to: DetailedUnit,
    id: LongTermRelationshipId,
    delta: number
  ) => void;
  onNudgeShortTerm: (
    from: DetailedUnit,
    to: DetailedUnit,
    id: ShortTermRelationshipId,
    delta: number
  ) => void;
}) {
  return (
    <div>
      <p style={{ margin: '0 0 12px', fontSize: 12, opacity: 0.65 }}>
        Directed edges (A→B ≠ B→A). Short-term weather decays to 0 on Pass Time (λ=
        {RELATIONSHIP_DRIFT_TUNING.shortTermLambdaPerHour}/h) and crystallizes a shaved fraction into
        long-term (gain ×{RELATIONSHIP_DRIFT_TUNING.crystallizeGain}). Desire / desireHeat
        accrue under softCap (native uncapped; erodable F→F up to ~38); M→M is never allowed.
      </p>

      {!partner ? (
        <p style={{ margin: 0, opacity: 0.55, fontSize: 13 }}>
          Select a partner distinct from the primary character.
        </p>
      ) : (
        <>
          <DirectedEdgeEditor
            from={primary}
            to={partner}
            graph={graph}
            onSetLongTerm={(id, v) => onSetLongTerm(primary, partner, id, v)}
            onSetShortTerm={(id, v) => onSetShortTerm(primary, partner, id, v)}
            onNudgeLongTerm={(id, d) => onNudgeLongTerm(primary, partner, id, d)}
            onNudgeShortTerm={(id, d) => onNudgeShortTerm(primary, partner, id, d)}
          />
          <DirectedEdgeEditor
            from={partner}
            to={primary}
            graph={graph}
            onSetLongTerm={(id, v) => onSetLongTerm(partner, primary, id, v)}
            onSetShortTerm={(id, v) => onSetShortTerm(partner, primary, id, v)}
            onNudgeLongTerm={(id, d) => onNudgeLongTerm(partner, primary, id, d)}
            onNudgeShortTerm={(id, d) => onNudgeShortTerm(partner, primary, id, d)}
          />
        </>
      )}
    </div>
  );
}

function SocialLab() {
  const navigate = useNavigate();
  const cast = listDetailedCharacters();
  const gameState = useGameStore((s) => s.gameState);
  const setGameState = useGameStore((s) => s.setGameState);
  const [primaryId, setPrimaryId] = useState(DEFAULT_PRIMARY);
  const [partnerId, setPartnerId] = useState(DEFAULT_PARTNER);
  const [primary, setPrimary] = useState<DetailedUnit | null>(
    () => cloneWardrobe(DEFAULT_PRIMARY)?.unit ?? null
  );
  const [primaryItemsById, setPrimaryItemsById] = useState<Record<string, Item>>(
    () => cloneWardrobe(DEFAULT_PRIMARY)?.itemsById ?? {}
  );
  const [partner, setPartner] = useState<DetailedUnit | null>(
    () => cloneWardrobe(DEFAULT_PARTNER)?.unit ?? null
  );
  const [partnerItemsById, setPartnerItemsById] = useState<Record<string, Item>>(
    () => cloneWardrobe(DEFAULT_PARTNER)?.itemsById ?? {}
  );
  const [taskId, setTaskId] = useState(SOCIAL_TASK_TEMPLATES[0]?.id ?? 'gather_firewood');
  const [taskLog, setTaskLog] = useState<string[]>([]);
  const [taskBoard, setTaskBoard] = useState<TaskAssignment[]>([]);
  const [pantry, setPantry] = useState(() => createStarterPantry());
  const [company, setCompany] = useState<Record<string, DetailedUnit>>(() => {
    const unit = cloneWardrobe(ROAD_START_ID)?.unit;
    return unit ? { [unit.id]: unit } : {};
  });
  const [relGraph, setRelGraph] = useState<RelationshipGraph>(() =>
    buildCastRelationshipGraph(listDetailedCharacters())
  );
  const [compareBlend, setCompareBlend] = useState(true);
  const [flipSexPreview, setFlipSexPreview] = useState(false);
  const [sheltered, setSheltered] = useState(false);
  const [zoom, setZoom] = useState<ZoomedSession | null>(null);
  const [combat, setCombat] = useState<CombatClock | null>(null);

  useEffect(() => {
    const w = cloneWardrobe(primaryId);
    setPrimary(w?.unit ?? null);
    setPrimaryItemsById(w?.itemsById ?? {});
  }, [primaryId]);

  useEffect(() => {
    if (partnerId === primaryId) {
      setPartner(null);
      setPartnerItemsById({});
      return;
    }
    const w = cloneWardrobe(partnerId);
    setPartner(w?.unit ?? null);
    setPartnerItemsById(w?.itemsById ?? {});
  }, [partnerId, primaryId]);

  const syncPrimaryGear = (
    nextUnit: DetailedUnit,
    nextItems: Record<string, Item>
  ) => {
    setPrimary({ ...nextUnit, equipment: { ...nextUnit.equipment } });
    setPrimaryItemsById({ ...nextItems });
  };

  useEffect(() => {
    if (!primary || !partner || primary.id === partner.id) return;
    setRelGraph((prev) => ensureBidirectional(prev, primary, partner));
  }, [primary, partner]);

  const pushTaskLog = (line: string) => {
    const stamped = `[${new Date().toLocaleTimeString()}] ${line}`;
    setTaskLog((prev) => [stamped, ...prev].slice(0, 40));
  };

  const onNudgePressure = (id: PersonalizedPressureId, delta: number) => {
    if (!primary) return;
    if (id === 'lust') {
      const cur = primary.lewdStats.dynamic.lust ?? 0;
      const next = Math.max(0, Math.min(100, cur + delta));
      setPrimary({
        ...primary,
        lewdStats: {
          ...primary.lewdStats,
          dynamic: { ...primary.lewdStats.dynamic, lust: next },
        },
      });
      pushTaskLog(`${primary.name} lust ${delta >= 0 ? '+' : ''}${delta} → ${next}.`);
      return;
    }
    const key = id as Exclude<PersonalizedPressureId, 'lust'>;
    const cur = primary.socialStats.dynamic[key] ?? 0;
    const next = Math.max(0, Math.min(100, cur + delta));
    setPrimary({
      ...primary,
      socialStats: {
        ...primary.socialStats,
        dynamic: { ...primary.socialStats.dynamic, [key]: next },
      },
    });
    pushTaskLog(`${primary.name} ${id} ${delta >= 0 ? '+' : ''}${delta} → ${next}.`);
  };

  const onUnequipSlot = (slot: ItemSlot) => {
    if (!primary) return;
    const ctx = {
      unit: { ...primary, equipment: { ...primary.equipment } },
      itemsById: primaryItemsById,
    };
    const r = unequipSlot(ctx, slot);
    if (!r.ok) {
      pushTaskLog(r.message);
      return;
    }
    syncPrimaryGear(ctx.unit, ctx.itemsById);
    pushTaskLog(
      `Unequipped ${r.item.name} (${formatEquipmentSlotLabel(slot)}) · env wet ${(readEnvWet01(r.item) * 100).toFixed(0)}%.`
    );
  };

  const onEquipOwned = (itemId: string) => {
    if (!primary) return;
    const ctx = {
      unit: { ...primary, equipment: { ...primary.equipment } },
      itemsById: primaryItemsById,
    };
    const r = equipItem(ctx, itemId);
    if (!r.ok) {
      pushTaskLog(r.message);
      return;
    }
    syncPrimaryGear(ctx.unit, ctx.itemsById);
    pushTaskLog(
      `Equipped ${r.item.name} → ${formatEquipmentSlotLabel(r.item.equippedSlot as ItemSlot)}.`
    );
  };

  const onPeelSlots = (slots: ItemSlot[], label: string) => {
    if (!primary) return;
    const ctx = {
      unit: { ...primary, equipment: { ...primary.equipment } },
      itemsById: primaryItemsById,
    };
    const { unequipped } = unequipSlots(ctx, slots);
    syncPrimaryGear(ctx.unit, ctx.itemsById);
    if (unequipped.length === 0) {
      pushTaskLog(`Peel ${label}: nothing worn.`);
      return;
    }
    pushTaskLog(
      `Peeled ${label}: ${unequipped.map((i) => i.name).join(', ')}.`
    );
  };

  const onFireDry = (itemIds?: string[]) => {
    if (!primary) return;
    const r = dryGarmentsByFire(primary, primaryItemsById, { itemIds });
    setPrimaryItemsById({ ...r.itemsById });
    pushTaskLog(r.summary);
  };

  const onWarmCare = () => {
    if (!primary) return;
    const r = applyWarmCare(primary);
    setPrimary(r.unit);
    pushTaskLog(`${primary.name} · ${r.summary}`);
  };

  const onForceSky = (sky: WeatherSky) => {
    setGameState({
      ...gameState,
      worldWeather: forceWeatherSky(gameState.worldWeather, sky),
    });
    pushTaskLog(`Weather forced → ${formatWeatherSkyLabel(sky)}.`);
  };

  const onScrubHour = (hour: number) => {
    const w = gameState.worldWeather;
    const weather = forceWeatherSky({ ...w, hour }, w.sky);
    setGameState({
      ...gameState,
      worldWeather: weather,
      worldSeconds: worldSecondsFromWeather(weather.dayIndex, weather.hour),
    });
    pushTaskLog(`Clock scrubbed → ${formatClockHour(hour)}.`);
  };

  const onPassHours = (
    hours: number,
    opts?: { sleeping?: boolean; totalSeconds?: number; preface?: string[]; settle?: boolean }
  ) => {
    if (!primary) return;
    const sceneOpen = zoom != null;
    const battleOpen = combat != null && combat.ended === 'ongoing';
    if (!opts?.settle && (sceneOpen || battleOpen)) {
      pushTaskLog(
        sceneOpen
          ? 'A scene is open. End it before the camp clock moves.'
          : 'A battle is open. Rout it before the camp clock moves.'
      );
      return;
    }
    const totalSeconds = opts?.totalSeconds ?? Math.round(hours * 3600);
    const steps = opts?.settle ? passageSlices(totalSeconds) : overworldSteps(totalSeconds);
    const sleeping = !!opts?.sleeping;
    const exposureSheltered = sheltered || sleeping;
    const cycleAtStart = hormonesForUnit(primary);
    const pressureAtStart = snapshotDurablePressures(primary);
    const lines: string[] = [];
    const reproBits: string[] = [];
    let weather = gameState.worldWeather;
    let worldSeconds = gameState.worldSeconds;
    let lived = primary;
    let livedPartner = partner;
    let primaryGear = primaryItemsById;
    let partnerGear = partnerItemsById;
    let board = taskBoard;
    let purse = pantry;
    let graph = relGraph;
    let companyMap: Record<string, DetailedUnit> = { ...company };
    let lastCloth = '';
    let lastPartnerCloth = '';
    let lastSoil = '';
    let lastTemp = '';
    let lastPartnerTemp = '';
    let lastIllness = '';
    let lastPartnerIllness = '';

    for (let i = 0; i < steps.length; i++) {
      const stepSeconds = steps[i];
      const stepHours = stepSeconds / 3600;
      const stepHour = weather.hour;
      const skyBefore = weather.sky;
      const clock = advanceWorldClock(weather, worldSeconds, stepSeconds, {
        sleeping,
      });
      weather = clock.weather;
      worldSeconds = clock.worldSeconds;
      const exposureOpts = {
        sheltered: exposureSheltered,
        itemsById: primaryGear,
      };
      const exposure = assessWeatherExposure(lived, weather, exposureOpts);
      if (weather.sky !== skyBefore) {
        lines.push(
          `Weather → day ${weather.dayIndex} ${formatClockHour(weather.hour)} · ${formatWeatherSkyLabel(weather.sky)} · ${weather.ambientF.toFixed(0)}°F (effective ${exposure.effectiveAmbientF.toFixed(0)}°F · wet ${(exposure.wetPressure01 * 100).toFixed(0)}%).`
        );
      }

      const heatBefore = readBodyTemp(lived).heatStress01;
      const garment = advanceGarmentWetness(lived, stepHours, exposure, {
        sheltered: exposureSheltered,
        heatStress01: heatBefore,
        itemsById: primaryGear,
        precip01: weather.precip01,
        wind01: weather.wind01,
      });
      primaryGear = garment.itemsById;
      if (garment.summary && garment.summary !== lastCloth) {
        lastCloth = garment.summary;
        lines.push(`${lived.name} cloth · ${garment.summary}`);
      }

      const bodyTempResult = advanceBodyTemperature(lived, stepHours, exposure, {
        sleeping,
        evaporativeChillF: garment.evaporativeChillF,
      });
      if (bodyTempResult.summary && bodyTempResult.summary !== lastTemp) {
        lastTemp = bodyTempResult.summary;
        lines.push(`${lived.name} temp · ${bodyTempResult.summary}`);
      }

      const coldIll = advanceColdIllness(bodyTempResult.unit, stepHours, {
        sleeping,
        sheltered: exposureSheltered,
        feltAmbientF: bodyTempResult.feltAmbientF,
        wornEnvWet01: garment.wornEnvWet01,
      });
      if (coldIll.summary && coldIll.summary !== lastIllness) {
        lastIllness = coldIll.summary;
        lines.push(`${lived.name} illness · ${coldIll.summary}`);
      }

      const cycleBefore = hormonesForUnit(coldIll.unit);
      const prevCycleHour =
        coldIll.unit.lewdStats.dynamic.ovulationCycleCurrent ?? 0;
      const drifted = driftDurablePressures(coldIll.unit, stepHours);
      const physio = advanceFemalePhysiology(drifted.unit, stepHours);
      const lusted = advanceStandingLust(physio.unit, stepHours);
      const repro = advanceReproduction(lusted.unit, stepHours, {
        prevCycleHour,
      });
      let afterSoil = advanceFluidSoil(repro.unit, stepHours, { sleeping });
      if (!sleeping) {
        const damp = applySocialDampnessForPassTime(afterSoil, stepHours);
        afterSoil = damp.unit;
        if (damp.note) lines.push(`${lived.name} ${damp.note}`);
      }
      const stepShift = describeCycleShift({
        before: cycleBefore,
        after: physio.hormones,
        lengthDays: lived.lewdStats.static.ovulationCycleLength || 28,
        lustFrom: lusted.lustFrom,
        lustTo: lusted.lustTo,
      });
      if (stepShift.changed) lines.push(`${lived.name} cycle · ${stepShift.summary}`);
      const soilNow = deriveSoilCues(afterSoil).summary;
      if (soilNow !== 'clean' && soilNow !== lastSoil) {
        lastSoil = soilNow;
        lines.push(`${lived.name} soil · ${soilNow}`);
      }
      if (repro.ovumSpawned) reproBits.push('ovum released');
      if (repro.ovumExpired) reproBits.push('ovum expired');
      if (repro.conceived) reproBits.push(repro.conceptionNote ?? 'conceived');

      if (livedPartner) {
        const partnerExposure = assessWeatherExposure(livedPartner, weather, {
          sheltered: exposureSheltered,
          itemsById: partnerGear,
        });
        const partnerHeat = readBodyTemp(livedPartner).heatStress01;
        const partnerGarment = advanceGarmentWetness(
          livedPartner,
          stepHours,
          partnerExposure,
          {
            sheltered: exposureSheltered,
            heatStress01: partnerHeat,
            itemsById: partnerGear,
            precip01: weather.precip01,
            wind01: weather.wind01,
          }
        );
        partnerGear = partnerGarment.itemsById;
        if (partnerGarment.summary && partnerGarment.summary !== lastPartnerCloth) {
          lastPartnerCloth = partnerGarment.summary;
          lines.push(`${livedPartner.name} cloth · ${partnerGarment.summary}`);
        }
        const partnerTemp = advanceBodyTemperature(
          livedPartner,
          stepHours,
          partnerExposure,
          {
            sleeping,
            evaporativeChillF: partnerGarment.evaporativeChillF,
          }
        );
        if (partnerTemp.summary && partnerTemp.summary !== lastPartnerTemp) {
          lastPartnerTemp = partnerTemp.summary;
          lines.push(`${livedPartner.name} temp · ${partnerTemp.summary}`);
        }
        const partnerCold = advanceColdIllness(partnerTemp.unit, stepHours, {
          sleeping,
          sheltered: exposureSheltered,
          feltAmbientF: partnerTemp.feltAmbientF,
          wornEnvWet01: partnerGarment.wornEnvWet01,
        });
        if (partnerCold.summary && partnerCold.summary !== lastPartnerIllness) {
          lastPartnerIllness = partnerCold.summary;
          lines.push(`${livedPartner.name} illness · ${partnerCold.summary}`);
        }
        const partnerPrevHour =
          partnerCold.unit.lewdStats.dynamic.ovulationCycleCurrent ?? 0;
        const partnerDrift = driftDurablePressures(partnerCold.unit, stepHours);
        const partnerPhysio = advanceFemalePhysiology(partnerDrift.unit, stepHours);
        const partnerLust = advanceStandingLust(partnerPhysio.unit, stepHours);
        const partnerRepro = advanceReproduction(partnerLust.unit, stepHours, {
          prevCycleHour: partnerPrevHour,
        });
        livedPartner = advanceFluidSoil(partnerRepro.unit, stepHours, { sleeping });
        if (!sleeping) {
          const pDamp = applySocialDampnessForPassTime(livedPartner, stepHours);
          livedPartner = pDamp.unit;
          if (pDamp.note) lines.push(`${livedPartner.name} ${pDamp.note}`);
        }
      }

      afterSoil = advanceBowel(afterSoil, stepHours);
      if (livedPartner) livedPartner = advanceBowel(livedPartner, stepHours);
      const reliefRoster = [afterSoil];
      if (livedPartner && livedPartner.id !== afterSoil.id) reliefRoster.push(livedPartner);
      const relief = planSelfRelief({
        units: reliefRoster,
        board,
        hour: stepHour,
        sleeping,
        combat: false,
      });
      for (const line of relief.lines) lines.push(line);
      if (relief.assignments.length > 0) board = [...board, ...relief.assignments];

      const unitsById: Record<string, DetailedUnit> = { ...companyMap };
      unitsById[afterSoil.id] = afterSoil;
      if (livedPartner) unitsById[livedPartner.id] = livedPartner;

      const passMinutes = passHoursToTaskMinutes(stepHours);
      const frozenErrands = errandsFrozenByRelief(board);
      const movingBoard = board.filter((assignment) => !frozenErrands.has(assignment.id));
      const taskTick = progressTaskBoard(
        movingBoard,
        {
          unitsById,
          relationships: graph,
          pantry: purse,
          camp: {
            precip01: weather.precip01,
            surfaceWet01: weather.surfaceWet01,
          },
        },
        passMinutes
      );
      board = [
        ...taskTick.board,
        ...board.filter((assignment) => frozenErrands.has(assignment.id)),
      ];
      for (const line of taskTick.log) lines.push(line);
      if (taskTick.flags.length > 0) {
        lines.push(`Task flags: ${[...new Set(taskTick.flags)].join(', ')}`);
      }
      let afterTasks = taskTick.state.unitsById[afterSoil.id] ?? afterSoil;
      if (livedPartner) {
        livedPartner = taskTick.state.unitsById[livedPartner.id] ?? livedPartner;
      }
      purse = taskTick.state.pantry ?? purse;
      const live: Record<string, DetailedUnit> = {
        ...companyMap,
        ...taskTick.state.unitsById,
      };
      const hungerRoster = companyIdsFor(purse)
        .map((id) => live[id])
        .filter((unit): unit is DetailedUnit => !!unit);
      const hunger = advancePartyHunger(hungerRoster, purse, stepHours);
      purse = hunger.pantry;
      for (const line of hunger.notes) lines.push(line);
      for (const unit of hunger.units) companyMap[unit.id] = unit;
      if (companyMap[afterTasks.id]) afterTasks = companyMap[afterTasks.id];
      if (livedPartner && companyMap[livedPartner.id]) {
        livedPartner = companyMap[livedPartner.id];
      }

      unitsById[afterTasks.id] = afterTasks;
      if (livedPartner) unitsById[livedPartner.id] = livedPartner;
      const relResult = driftShortTermRelationships(graph, stepHours, unitsById);
      graph = relResult.graph;
      const crystalPress = applyPressureCrystalNudges(
        unitsById,
        relResult.pressureDeltas
      );
      let crystalPrimary = crystalPress.unitsById[afterTasks.id] ?? afterTasks;
      if (livedPartner) {
        livedPartner = crystalPress.unitsById[livedPartner.id] ?? livedPartner;
      }
      const emoPrimary = driftEmotionsAndApplyPressures(crystalPrimary, stepHours);
      lived = emoPrimary.unit;
      if (livedPartner) {
        livedPartner = driftEmotionsAndApplyPressures(livedPartner, stepHours).unit;
      }
      if (companyMap[lived.id]) companyMap[lived.id] = lived;
      if (livedPartner && companyMap[livedPartner.id]) {
        companyMap[livedPartner.id] = livedPartner;
      }

      const opened = overworldStepHook(i, stepSeconds);
      if (opened !== 'continue') {
        lines.push(`The skip stops. A ${opened.layer} scene takes the clock.`);
        break;
      }
    }

    setGameState({ ...gameState, worldWeather: weather, worldSeconds });
    setPrimaryItemsById(primaryGear);
    setPartnerItemsById(partnerGear);
    setTaskBoard(board);
    setPantry(purse);
    setCompany(companyMap);
    setRelGraph(graph);
    setPrimary(lived);
    if (livedPartner) setPartner(livedPartner);

    const mins = totalSeconds / 60;
    const hoursLabel = totalSeconds / 3600;
    const label =
      (sleeping ? 'sleep ' : '') +
      (mins < 1
        ? `${totalSeconds} s`
        : mins < 60
          ? `${Math.round(mins)} min`
          : Number.isInteger(hoursLabel)
            ? `${hoursLabel} h`
            : `${Math.round(mins)} min`);
    const pressureEnd = snapshotDurablePressures(lived);
    const pressureBits: string[] = [];
    for (const id of PERSONALIZED_PRESSURES) {
      const from = pressureAtStart.values[id];
      const to = pressureEnd.values[id];
      if (Math.abs(to - from) < 0.5) continue;
      const sign = to - from >= 0 ? '+' : '';
      pressureBits.push(
        `${id} ${from.toFixed(0)}→${to.toFixed(0)} (${sign}${(to - from).toFixed(1)})`
      );
    }
    const len = lived.lewdStats.static.ovulationCycleLength || 28;
    const hormonesNow = hormonesForUnit(lived);
    const shift = describeCycleShift({
      before: cycleAtStart,
      after: hormonesNow,
      lengthDays: len,
      lustFrom: cycleAtStart ? 0 : 0,
      lustTo: 0,
    });
    const cycleNote = shift.changed
      ? ` · she's different: ${shift.summary}`
      : hormonesNow
        ? ` · cycle ${formatCycleLabel(hormonesNow, len)}`
        : '';
    const soilNote =
      lastSoil && lastSoil !== 'clean' ? ` · soil ${lastSoil}` : '';
    const reproNote =
      lived.sex === 'F'
        ? (() => {
            const bits = [...reproBits];
            if (bits.length === 0) {
              const d = describeReproduction(lived);
              if (d !== 'no ovum / no cohorts') bits.push(d);
            }
            return bits.length ? ` · repro ${bits.join(' · ')}` : '';
          })()
        : '';
    for (const line of opts?.preface ?? []) pushTaskLog(line);
    for (const line of lines) pushTaskLog(line);
    pushTaskLog(
      `${lived.name}: pass ${label} — ${formatClockHour(weather.hour)} · t ${worldSeconds}s — ${pressureBits.length ? pressureBits.join(' · ') : 'pressures settled'}${cycleNote}${soilNote}${reproNote}`
    );
  };

  const settleZoom = (session: ZoomedSession, reason: ZoomCloseReason) => {
    const closed = closeZoomed(session, reason);
    setZoom(null);
    const closing = closed.notices[closed.notices.length - 1];
    const preface = closing ? [formatNotice(closing)] : [];
    if (closed.settlementSeconds <= 0) {
      for (const line of preface) pushTaskLog(line);
      return;
    }
    onPassHours(closed.settlementSeconds / 3600, {
      totalSeconds: closed.settlementSeconds,
      preface,
      settle: true,
    });
  };

  const onOccupy = () => {
    if (!primary) return;
    if (zoom) {
      pushTaskLog('A scene is already open.');
      return;
    }
    if (combat && combat.ended === 'ongoing') {
      pushTaskLog('A battle is open. Rout it before a scene.');
      return;
    }
    const session = noteZoomed(
      openZoomed({
        layer: 'social',
        budgetMinutes: 10,
        atSeconds: gameState.worldSeconds,
      }),
      { voice: 'narration', text: 'The company draws in. Ten minutes are set aside.' }
    );
    setZoom(session);
    pushTaskLog(formatNotice(session.notices[0]));
  };

  const onSpendMinute = () => {
    if (!zoom) {
      pushTaskLog('No scene is open.');
      return;
    }
    try {
      const spent = spendZoomed(zoom, 60);
      const noted = noteZoomed(spent.session, {
        voice: 'amberyl',
        text: 'A minute passes inside the scene.',
      });
      pushTaskLog(formatNotice(noted.notices[noted.notices.length - 1]));
      if (spent.exhausted) {
        settleZoom(noted, 'budget');
        return;
      }
      setZoom(noted);
    } catch (err) {
      pushTaskLog(err instanceof Error ? err.message : 'Could not spend that minute.');
    }
  };

  const onEndScene = () => {
    if (!zoom) {
      pushTaskLog('No scene is open.');
      return;
    }
    settleZoom(zoom, 'player');
  };

  const onCombatTurn = () => {
    if (!primary) return;
    if (zoom) {
      pushTaskLog('A scene is open. End it before a battle turn.');
      return;
    }
    const ids = [primary.id];
    if (partner && partner.id !== primary.id) ids.push(partner.id);
    const session =
      combat && combat.ended === 'ongoing'
        ? combat
        : beginCombat({ combatantIds: ids, openedAt: gameState.worldSeconds });
    const next = resolveCombatTurn(session, gameState.worldWeather, gameState.worldSeconds);
    setCombat(next.session);
    setGameState({
      ...gameState,
      worldWeather: next.weather,
      worldSeconds: next.worldSeconds,
    });
    const ended =
      next.session.ended === 'time' ? ' The time limit is spent.' : '';
    pushTaskLog(
      `A battle turn passes. The world advances 30 s.${ended} · t ${next.worldSeconds}s`
    );
  };

  const onRout = () => {
    if (!combat || combat.ended !== 'ongoing') {
      pushTaskLog('No battle is open.');
      return;
    }
    setCombat(markRouted(combat));
    pushTaskLog('The enemies are routed. The clock stays where the last turn left it.');
  };

  const onAssignTask = () => {
    if (!primary) return;
    const planned = planSocialTask({
      taskId,
      primary,
      partner,
      relationships: relGraph,
      primaryItemsById,
      partnerItemsById,
    });
    if (!planned.ok) {
      pushTaskLog(planned.reason ?? 'Could not assign task.');
      return;
    }
    const busy = actorsBusyOn(taskBoard, planned.participantIds);
    if (busy.length > 0) {
      pushTaskLog(
        `Busy — cannot assign “${planned.label}”: ${busy
          .map((b) => `${b.unitId} (${b.assignment.label}, ${b.assignment.remainingMinutes}m)`)
          .join('; ')}`
      );
      return;
    }
    const assignment = createAssignment({
      taskId,
      label: planned.label,
      participantIds: planned.participantIds,
      totalMinutes: planned.totalMinutes,
      plan: planned.plan,
      source: 'player',
    });
    setTaskBoard((prev) => [...prev, assignment]);
    pushTaskLog(
      `Assigned “${planned.label}” · ${planned.totalMinutes}m · ${planned.participantIds.join('+')} (effects on Pass Time).`
    );
  };

  const onSetLongTermAxis = (
    from: DetailedUnit,
    to: DetailedUnit,
    id: LongTermRelationshipId,
    value: number
  ) => {
    setRelGraph((prev) => setLongTerm(prev, from, to, id, value));
  };

  const onSetShortTermAxis = (
    from: DetailedUnit,
    to: DetailedUnit,
    id: ShortTermRelationshipId,
    value: number
  ) => {
    setRelGraph((prev) => setShortTerm(prev, from, to, id, value));
  };

  const onNudgeLongTermAxis = (
    from: DetailedUnit,
    to: DetailedUnit,
    id: LongTermRelationshipId,
    delta: number
  ) => {
    setRelGraph((prev) => nudgeLongTerm(prev, from, to, id, delta));
  };

  const onNudgeShortTermAxis = (
    from: DetailedUnit,
    to: DetailedUnit,
    id: ShortTermRelationshipId,
    delta: number
  ) => {
    setRelGraph((prev) => nudgeShortTerm(prev, from, to, id, delta));
  };

  return (
    <div style={pageStyle}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 20 }}>
        <button type="button" onClick={() => navigate('/')} style={navBtn}>
          ← Title
        </button>
        <button type="button" onClick={() => navigate('/battleground')} style={navBtn}>
          Battleground
        </button>
        <button
          type="button"
          onClick={() => navigate(`/characters/detailed/${primaryId}`)}
          style={navBtn}
        >
          Combat Detail
        </button>
      </div>

      <header style={{ marginBottom: 24, textAlign: 'center' }}>
        <p style={{ margin: '0 0 6px', opacity: 0.55, fontSize: 12, letterSpacing: 1 }}>
          SOCIAL LAB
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
              color: 'inherit',
            }}
          >
            Social Hall
          </button>
        </h1>
        <p
          style={{
            margin: 0,
            opacity: 0.75,
            maxWidth: 640,
            marginLeft: 'auto',
            marginRight: 'auto',
            fontSize: 14,
          }}
        >
          Collapsible lab windows — expand what you’re testing. Open/closed remembered this session.
        </p>
      </header>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 16,
          maxWidth: 1100,
          margin: '0 auto 14px',
        }}
      >
        <label style={{ fontSize: 12, opacity: 0.7 }}>
          Primary
          <select
            value={primaryId}
            onChange={(e) => setPrimaryId(e.target.value)}
            style={{ ...selectStyle, display: 'block', marginTop: 4, minWidth: 200 }}
          >
            {cast.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.class})
              </option>
            ))}
          </select>
        </label>
        <label style={{ fontSize: 12, opacity: 0.7 }}>
          Partner
          <select
            value={partnerId}
            onChange={(e) => setPartnerId(e.target.value)}
            style={{ ...selectStyle, display: 'block', marginTop: 4, minWidth: 200 }}
          >
            {cast.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.class})
              </option>
            ))}
          </select>
        </label>
      </div>

      {!primary ? (
        <p style={{ textAlign: 'center', opacity: 0.7 }}>Character not found.</p>
      ) : (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            maxWidth: 1100,
            margin: '0 auto',
          }}
        >
          <PassTimeBar onPassHours={onPassHours} />
          <SceneClockStrip
            worldSeconds={gameState.worldSeconds}
            zoom={zoom}
            combat={combat}
            onOccupy={onOccupy}
            onSpendMinute={onSpendMinute}
            onEnd={onEndScene}
            onCombatTurn={onCombatTurn}
            onRout={onRout}
          />
          <FoodPantryStrip
            pantry={pantry}
            travelers={companyIdsFor(pantry).map((id) => {
              const live =
                primary.id === id
                  ? primary
                  : partner?.id === id
                    ? partner
                    : company[id];
              return {
                id,
                name: live?.name ?? id.replace(/^unit_/, ''),
                satiety01: live ? satietyFor(live) : 0.72,
                bladder01: live ? bladderFillAny(live) : undefined,
                bowel01: live ? bowelFillFor(live) : undefined,
              };
            })}
            joiners={[primary, partner]
              .filter((unit): unit is DetailedUnit => !!unit)
              .filter((unit) => !companyIdsFor(pantry).includes(unit.id))
              .filter(
                (unit, index, list) => list.findIndex((other) => other.id === unit.id) === index
              )
              .map((unit) => ({ id: unit.id, name: unit.name }))}
            onJoin={(id) => {
              const unit =
                primary.id === id ? primary : partner?.id === id ? partner : company[id];
              if (!unit) return;
              setCompany((prev) => ({ ...prev, [unit.id]: unit }));
              setPantry((prev) => addTraveler(prev, unit.id));
            }}
            onLeave={(id) => {
              setPantry((prev) => removeTraveler(prev, id));
              setCompany((prev) => {
                const next = { ...prev };
                delete next[id];
                return next;
              });
            }}
            onRegion={(region) => setPantry((prev) => ({ ...prev, region }))}
          />

          <div style={cardStyle}>
              <h2 style={{ margin: '0 0 4px', fontSize: '1.35rem' }}>{primary.name}</h2>
              {(() => {
                const h = hormonesForUnit(primary);
                if (!h) return null;
                const len = primary.lewdStats.static.ovulationCycleLength;
                return (
                  <p style={{ margin: '0 0 8px', fontSize: 12, opacity: 0.65 }}>
                    {formatCycleLabel(h, len)} · E {h.estrogen.toFixed(1)} · T{' '}
                    {h.testosterone.toFixed(2)} · P {h.progesterone.toFixed(1)}
                    {isInFertileWindow(h, len) ? ' · fertile window' : ''}
                  </p>
                );
              })()}
              {(() => {
                const damp = describeDampnessPresentation(primary);
                const soil = deriveSoilCues(primary);
                const showSoil =
                  soil.summary !== 'clean' || soil.wetness.size !== 'none';
                if (!damp.applicable) return null;
                if (!damp.tell && !showSoil) {
                  return (
                    <div
                      style={{ margin: '0 0 8px', fontSize: 11, opacity: 0.45 }}
                    >
                      Dampness · dry
                    </div>
                  );
                }
                return (
                  <div style={{ margin: '0 0 8px', fontSize: 12, color: '#fcd34d' }}>
                    <div>
                      Dampness · {damp.label}
                      {showSoil ? ` · soil ${soil.summary}` : ''}
                    </div>
                    {damp.tell ? (
                      <div style={{ marginTop: 4, opacity: 0.9, lineHeight: 1.4 }}>
                        {damp.tell}
                      </div>
                    ) : showSoil && soil.wetness.size !== 'none' ? (
                      <div style={{ marginTop: 4, opacity: 0.9, lineHeight: 1.4 }}>
                        {soil.wetness.flavor}
                      </div>
                    ) : null}
                  </div>
                );
              })()}
              {primary.sex === 'F' ? (
                <div style={{ margin: '0 0 8px', fontSize: 11, opacity: 0.75 }}>
                  {(() => {
                    const pad = periodClothBleedThroughReport(primary);
                    if (!pad.equipped) {
                      return (
                        <button
                          type="button"
                          style={smallBtn}
                          onClick={() => setPrimary(equipStubPeriodCloth(primary))}
                        >
                          Equip stub period cloth
                        </button>
                      );
                    }
                    return (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                        <span>
                          Period cloth · {pad.absorbed01.toFixed(0)}/{pad.capacity01} (
                          {Math.round(pad.fill01 * 100)}%)
                          {pad.visibleBleedThrough ? ' · bleedthrough stain' : ''}
                        </span>
                        <button
                          type="button"
                          style={smallBtn}
                          onClick={() => setPrimary(unequipPeriodCloth(primary))}
                        >
                          Remove cloth
                        </button>
                        <button
                          type="button"
                          style={smallBtn}
                          onClick={() =>
                            setPrimary(equipStubPeriodCloth(unequipPeriodCloth(primary)))
                          }
                        >
                          Change cloth
                        </button>
                      </div>
                    );
                  })()}
                </div>
              ) : null}
              <p style={{ margin: 0, opacity: 0.7, fontSize: 13 }}>
                {primary.class} · {primary.sex} · age {primary.age}
              </p>
              <p style={{ margin: '8px 0 0', fontSize: 13, opacity: 0.8, lineHeight: 1.45 }}>
                {primary.description}
              </p>
          </div>

          {(() => {
            const weather = gameState.worldWeather;
            const body = readBodyTemp(primary);
            const salientEmo = listSalientEmotions(primary);
            const mood = resolveMood(primary);
            const press = snapshotDurablePressures(primary);
            const onNudgeEmotion = (id: UnitEmotionId, delta: number) => {
              const r = nudgeEmotionsBiased(primary, { [id]: delta });
              const scaled = r.scaled[id];
              setPrimary(r.unit);
              pushTaskLog(
                `${primary.name} emotion ${id} raw ${delta >= 0 ? '+' : ''}${delta}` +
                  (scaled != null && Math.abs(scaled - delta) >= 0.05
                    ? ` → biased ${scaled >= 0 ? '+' : ''}${scaled.toFixed(1)}`
                    : '')
              );
            };
            const onPublicExposure = (kind: 'lover' | 'hostile') => {
              setPrimary(applyPublicExposureEmotions(primary, kind));
              pushTaskLog(
                kind === 'lover'
                  ? `${primary.name} public kiss (lover) — emb + love/arousal/joy + pride`
                  : `${primary.name} public kiss (hostile) — emb + shame`
              );
            };
            return (
              <>
                <CollapsibleLabSection
                  id="climate-cloth"
                  title="Climate, body & cloth"
                  defaultOpen={false}
                  summary={`${formatWeatherSkyLabel(weather.sky)} · ${weather.ambientF.toFixed(0)}°F · core ${body.coreTempF.toFixed(1)}°F`}
                >
                  <WeatherPanel
                    unit={primary}
                    itemsById={primaryItemsById}
                    sheltered={sheltered}
                    onShelteredChange={setSheltered}
                    onForceSky={onForceSky}
                    onScrubHour={onScrubHour}
                    onWarmCare={onWarmCare}
                  />
                  <GearWetPanel
                    unit={primary}
                    itemsById={primaryItemsById}
                    onUnequip={onUnequipSlot}
                    onEquip={onEquipOwned}
                    onPeel={onPeelSlots}
                    onFireDry={onFireDry}
                  />
                </CollapsibleLabSection>

                <CollapsibleLabSection
                  id="emotions-pressures"
                  title="Emotions & durable pressures"
                  defaultOpen={true}
                  summary={
                    salientEmo.length > 0
                      ? salientEmo.map((s) => `${s.id} ${s.value.toFixed(0)}`).join(' · ')
                      : `stress ${press.values.stress.toFixed(0)} · belonging ${press.values.belonging.toFixed(0)}`
                  }
                >
                  <div
                    className="emotions-pressures-grid"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: 20,
                      alignItems: 'start',
                    }}
                  >
                    <EmotionsPanel
                      unit={primary}
                      onNudgeEmotion={onNudgeEmotion}
                      onPublicExposure={onPublicExposure}
                    />
                    <DurablePressuresPanel unit={primary} onNudge={onNudgePressure} />
                  </div>
                </CollapsibleLabSection>

                <CollapsibleLabSection
                  id="mood"
                  title="Mood"
                  defaultOpen={false}
                  summary={`${mood.moodClass}${mood.tintClass ? ` · ${mood.tintClass}` : ''}`}
                >
                  <MoodPanel
                    unit={primary}
                    compareBlend={compareBlend}
                    onToggleCompare={() => setCompareBlend((v) => !v)}
                    flipSexPreview={flipSexPreview}
                    onToggleFlipSex={() => setFlipSexPreview((v) => !v)}
                  />
                </CollapsibleLabSection>

                <CollapsibleLabSection
                  id="relationships"
                  title="Relationships"
                  defaultOpen={false}
                  summary={
                    partner
                      ? `${primary.name} ↔ ${partner.name}`
                      : 'Select a distinct partner'
                  }
                >
                  <RelationshipsPanel
                    primary={primary}
                    partner={partner}
                    graph={relGraph}
                    onSetLongTerm={onSetLongTermAxis}
                    onSetShortTerm={onSetShortTermAxis}
                    onNudgeLongTerm={onNudgeLongTermAxis}
                    onNudgeShortTerm={onNudgeShortTermAxis}
                  />
                </CollapsibleLabSection>

                <CollapsibleLabSection
                  id="tasks"
                  title="Tasks & log"
                  defaultOpen={true}
                  summary={
                    taskBoard.length > 0
                      ? `${taskBoard.length} active`
                      : 'Board idle'
                  }
                >
                  <TasksPanel
                    primary={primary}
                    partner={partner}
                    selectedTaskId={taskId}
                    onSelectTask={setTaskId}
                    onAssignTask={onAssignTask}
                    board={taskBoard}
                    relationships={relGraph}
                    log={taskLog}
                    primaryItemsById={primaryItemsById}
                    partnerItemsById={partnerItemsById}
                  />
                </CollapsibleLabSection>

                <CollapsibleLabSection
                  id="personality"
                  title="Personality"
                  defaultOpen={false}
                  summary={primary.socialStats.static.temperament}
                >
                  <PersonalityPanel unit={primary} />
                </CollapsibleLabSection>
              </>
            );
          })()}
        </div>
      )}

      <style>{`
        @media (max-width: 900px) {
          .social-tasks-grid { grid-template-columns: 1fr !important; }
          .emotions-pressures-grid { grid-template-columns: 1fr !important; }
          .rel-st-lt-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}

export default SocialLab;
