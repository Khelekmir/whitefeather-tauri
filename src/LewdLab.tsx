import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { readCombatLewdHandoff } from './utils/combat/forcePosture';
import {
  getDetailedCharacter,
  listDetailedCharacters,
} from './data/detailedPlaceholderCharacters';
import { getCombatCastInventory } from './data/starters/combatCastInventory';
import { filterLewdAdults } from './data/social/castAdult';
import { buildCastRelationshipGraph } from './data/social/castRelationshipSeeds';
import type { Item } from './types/items';
import {
  alcoholInhibitionBreakdown,
} from './utils/lewd/bacLewdInhibition';
import {
  intimacyBudgetFromBond,
  bondFromEdge,
  loverCoaxAffinity01,
  loverCoaxGainFloor,
  resolveMeltBudgetCredit,
} from './utils/lewd/intimacyBond';
import { intoxicationStageFromBac } from './utils/social/bloodAlcohol';
import {
  effectivePartnerRegard,
  evaluateProactivePush,
  liquidCourage01,
} from './utils/lewd/proactiveGiver';
import { physicalAttractionBreakdown } from './utils/lewd/physicalAttraction';
import {
  ensureBidirectional,
  getEdge,
  intimateEncounterAllowed,
  orientationResistance01,
  setLongTerm,
  sexualDesireAllowed,
  sexualDesireSoftCap,
  sexualPairingHardBlocked,
  type RelationshipGraph,
} from './utils/social/relationshipState';
import { hydrateItemizedLewd } from './utils/lewd/hydrateItemizedLewd';
import { requiredArousalForAct } from './utils/lewd/arousalGate';
import {
  createEncounterArousalState,
  idleEncounterArousal,
  psychDiscomfortBand,
  type EncounterArousalState,
  type EncounterPosture,
} from './utils/lewd/encounterArousal';
import { arousalSoftCapForErogenous, erogenousRank } from './utils/lewd/erogenous';
import {
  attentionLimbForActorPart,
  totalAttentionCost,
  type LewdChannel,
} from './utils/lewd/lewdChannels';
import {
  actionsForActorPart,
  getLewdAction,
  getLewdBit,
  listActorParts,
  validTargetsForAction,
} from './utils/lewd/lewdCatalogAccess';
import { LEWD_TUNING } from './utils/lewd/lewdTuning';
import { warpedPreferredIntensity } from './utils/lewd/preferredIntensityWarp';
import {
  intensityFlavorCaption,
  intensityFlavorFor,
} from './data/lewd/intensityFlavorLexicon';
import { preferenceCaption } from './data/lewd/preferenceLexicon';
import {
  effectivePreferenceForPart,
  getCoaxTrustLedger,
} from './utils/lewd/coaxTrust';
import { lewdTargetToBodyParts } from './data/lewd/lewdPartCoverage';
import { maxBruiseOnParts } from './utils/combat/bruise';
import {
  bodilyStateFromHormones,
  feltWetness,
} from './utils/lewd/cycleBodilyState';
import { describeFeltWetnessFlavor } from './utils/lewd/feltWetnessFlavor';
import {
  advanceReproduction,
  describeReproduction,
} from './utils/lewd/conception';
import {
  advanceFluidSoil,
  advanceFluidSoilDetailed,
  deriveSoilCues,
  launderCrotchLayers,
  launderUnderwear,
  removeAnalPlug,
} from './utils/lewd/fluidSoil';
import {
  advanceEroticMemory,
  clearEroticMemory,
  eroticMemoryFreshness01,
  formatEroticMemoryLabel,
  listFantasyCandidates,
  rememberEroticEvent,
} from './utils/lewd/eroticMemory';
import { advanceStandingLust } from './utils/lewd/lustDrive';
import {
  defaultSoloGenitalChannel,
  resolveMasturbationBeat,
  scoreMasturbationFantasy,
  type MasturbationFantasyFocus,
} from './utils/lewd/masturbation';
import {
  advanceFemalePhysiology,
  calcHormones,
  cycleLustTarget,
  formatCycleLabel,
  hormonesForUnit,
  isInFertileWindow,
  withHormoneSwing,
  wrapCycleHour,
} from './utils/lewd/ovulationCycle';
import { resolveLewdChannels } from './utils/lewd/resolveLewdMove';
import {
  formatPenetrationContact,
  penetrationContactFromChannels,
} from './utils/lewd/penetrationContact';
import {
  isReactionChannel,
  planOrgasmContractions,
} from './utils/lewd/lewdReactions';
import { applyOrificeOil } from './utils/lewd/actLubricantDeposit';
import {
  clearAnalSlick,
  clearHeldInsertable,
  ensureAnalBaselineSlick,
  insertDurableAnalPlug,
  readOrificePlayFromEncounter,
  writeOrificePlayToEncounter,
} from './utils/lewd/orificePlayState';
import { ANAL_PLUG_SIZE_CLASS } from './utils/lewd/insertableSize';
import { blendOrificeSlick } from './utils/lewd/orificeSlick';
import { describeUnderwearWetness } from './utils/lewd/undergarmentWetnessFlavor';
import { expandPreload } from './utils/lewd/expandPreload';
import {
  clothingBarrierForLewdTarget,
  resetGarmentDisplace,
  type ClothingAccessMode,
} from './utils/lewd/clothingAccess';
import {
  equipItem,
  listEquipped,
  listUnequippedOwned,
  unequipSlot,
  unequipSlots,
  UNDRESS_ORDER_BOTTOM,
  UNDRESS_ORDER_TORSO,
} from './utils/items/equipGear';
import {
  formatPreloadPosition,
  getLewdPreload,
  listLewdPreloads,
  preloadGenderLockLabel,
} from './data/lewd/lewdPreloads';
import type { StimExpressionFrame } from './utils/lewd/stimResponse';
import { formatGiverResponseLog } from './utils/lewd/giverEngagement';
import type { GiverResponsePacket } from './utils/lewd/giverEngagement';
import {
  applyNonHostileBondPreset,
  listNonHostileBondPresets,
  type NonHostileBondKind,
} from './data/lewd/bondPresets';
import type { Unit as DetailedUnit } from './types/characters';
import type { ItemSlot } from './types/items';

function cloneUnitItems(unitId: string): Record<string, Item> {
  const kit = getCombatCastInventory(unitId);
  return kit ? structuredClone(kit.items) : {};
}

const MAX_LAB_CHANNELS = LEWD_TUNING.channels.labVisibleChannels;

function withTiming(
  ch: Omit<LewdChannel, 'durationSeconds' | 'remainingSeconds'> &
    Partial<Pick<LewdChannel, 'durationSeconds' | 'remainingSeconds'>>,
  defaultDuration: number = LEWD_TUNING.defaultHoldSeconds
): LewdChannel {
  const durationSeconds = Math.max(1, ch.durationSeconds ?? defaultDuration);
  const remainingSeconds =
    ch.remainingSeconds != null
      ? Math.max(0, ch.remainingSeconds)
      : durationSeconds;
  return { ...ch, durationSeconds, remainingSeconds };
}

function defaultChannel(
  defaultDuration: number = LEWD_TUNING.defaultHoldSeconds
): LewdChannel {
  return withTiming(
    {
      actorPart: 'handFinger',
      actionId: 'fingerStroke',
      targetPart: 'lips',
      intensity: 5,
      clothingAccess: 'over',
    },
    defaultDuration
  );
}

function channelLabel(ch: LewdChannel): string {
  const src =
    ch.source === 'reaction' ? 'rx·' : ch.source === 'npc' ? 'npc·' : '';
  return `${src}${ch.actorPart}:${ch.actionId}→${ch.targetPart}`;
}

/**
 * Beat-header sight picture: current A vs arousal needed for the act to clear
 * the readiness gate (so the band can be adequate/attuned instead of unready).
 * Always shown (need 0 for light holds) so climb vs gate is readable every beat.
 */
function formatArousalGateNeedBit(result: {
  encounter: { arousal: number };
  arousalRequired?: number;
  arousalEffectiveForGate?: number;
  arousalSoftUnready?: boolean;
  arousalHardBlocked?: boolean;
}): string {
  const need = Math.max(0, result.arousalRequired ?? 0);
  const a = result.encounter.arousal;
  const eff = result.arousalEffectiveForGate ?? a;
  const have =
    Math.abs(eff - a) > 0.6
      ? `${a.toFixed(0)}~${eff.toFixed(0)}`
      : a.toFixed(0);
  const short =
    need > 0.4 && (result.arousalHardBlocked || result.arousalSoftUnready)
      ? ' short'
      : '';
  return ` · A${have}/need${need.toFixed(0)}${short}`;
}

const DEFAULT_PROACTIVE = 'unit_sain';
const DEFAULT_RECIPIENT = 'unit_amberyl';

const pageStyle: CSSProperties = {
  minHeight: '100vh',
  padding: '28px 32px 48px',
  fontFamily: 'system-ui, sans-serif',
  background: 'linear-gradient(180deg, #1a0814 0%, #120810 45%, #0a060c 100%)',
  color: '#f8eef4',
  boxSizing: 'border-box',
};

const navBtn: CSSProperties = {
  padding: '8px 14px',
  background: '#3a1a2e',
  color: '#fff',
  border: '1px solid #7a3d5c',
  borderRadius: 6,
  cursor: 'pointer',
};

const cardStyle: CSSProperties = {
  border: '1px solid rgba(244, 114, 182, 0.3)',
  borderRadius: 14,
  padding: 18,
  background:
    'linear-gradient(180deg, rgba(42, 16, 32, 0.95) 0%, rgba(18, 10, 16, 0.98) 100%)',
  boxShadow: '0 10px 28px rgba(0,0,0,0.35)',
};

const selectStyle: CSSProperties = {
  background: '#1a1218',
  color: '#f8eef4',
  border: '1px solid rgba(244, 114, 182, 0.4)',
  borderRadius: 6,
  padding: '6px 10px',
  fontSize: 14,
  width: '100%',
};

const smallBtn: CSSProperties = {
  padding: '6px 10px',
  fontSize: 12,
  borderRadius: 6,
  border: '1px solid rgba(244, 114, 182, 0.35)',
  background: 'rgba(244, 114, 182, 0.12)',
  color: '#f8eef4',
  cursor: 'pointer',
};

const performBtnBase: CSSProperties = {
  ...smallBtn,
  padding: '10px 16px',
  fontSize: 14,
  fontWeight: 650,
  background: 'rgba(244, 114, 182, 0.25)',
  borderColor: 'rgba(244, 114, 182, 0.55)',
};

function cloneHydrated(id: string): DetailedUnit | null {
  const base = getDetailedCharacter(id);
  if (!base) return null;
  return hydrateItemizedLewd(structuredClone(base) as DetailedUnit);
}

function Meter({
  label,
  value,
  max = 10,
  color,
}: {
  label: string;
  value: number;
  max?: number;
  color: string;
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div style={{ marginBottom: 10 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 12,
          marginBottom: 3,
        }}
      >
        <span>{label}</span>
        <span style={{ fontVariantNumeric: 'tabular-nums' }}>
          {value.toFixed(2)} / {max}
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
        <div
          style={{
            width: `${pct}%`,
            height: '100%',
            background: color,
            borderRadius: 4,
          }}
        />
      </div>
    </div>
  );
}

function LewdLab() {
  const navigate = useNavigate();
  const cast = filterLewdAdults(listDetailedCharacters());
  const combatHandoff = useMemo(() => readCombatLewdHandoff(), []);

  const [proactiveId, setProactiveId] = useState(
    () => combatHandoff?.proactiveId ?? DEFAULT_PROACTIVE
  );
  const [recipientId, setRecipientId] = useState(
    () => combatHandoff?.recipientId ?? DEFAULT_RECIPIENT
  );
  const [proactive, setProactive] = useState<DetailedUnit | null>(() =>
    cloneHydrated(combatHandoff?.proactiveId ?? DEFAULT_PROACTIVE)
  );
  const [recipient, setRecipient] = useState<DetailedUnit | null>(() =>
    cloneHydrated(combatHandoff?.recipientId ?? DEFAULT_RECIPIENT)
  );
  const [combatHandoffBanner, setCombatHandoffBanner] = useState<string | null>(
    () =>
      combatHandoff
        ? `From combat: ${combatHandoff.aggressorName} forced ${combatHandoff.victimName} into ${combatHandoff.forcedPostureLabel} (${combatHandoff.resolveKind}).`
        : null
  );

  const [defaultDuration, setDefaultDuration] = useState<number>(
    LEWD_TUNING.defaultHoldSeconds
  );
  const [channels, setChannels] = useState<LewdChannel[]>(() => [defaultChannel()]);
  const [stepPauseNote, setStepPauseNote] = useState<string | null>(null);
  const [isStepping, setIsStepping] = useState(false);
  /** Wall-clock ms per game-second while stepping (real-time playback). */
  const [stepPaceMs, setStepPaceMs] = useState(1000);
  const stepRunIdRef = useRef(0);
  const preloadList = useMemo(
    () =>
      listLewdPreloads({
        giverSex: proactive?.sex,
        recipientSex: recipient?.sex,
      }),
    [proactive?.sex, recipient?.sex]
  );
  const [preloadId, setPreloadId] = useState('flirt_embrace_kiss_squeeze');
  const [preloadVariantId, setPreloadVariantId] = useState('chaste');

  useEffect(() => {
    if (preloadList.length === 0) return;
    if (preloadList.some((p) => p.id === preloadId)) return;
    const next = preloadList[0]!;
    setPreloadId(next.id);
    setPreloadVariantId(next.defaultVariant);
  }, [preloadList, preloadId]);
  const [itemsById, setItemsById] = useState<Record<string, Item>>(() =>
    cloneUnitItems(combatHandoff?.recipientId ?? DEFAULT_RECIPIENT)
  );
  /** Giver wardrobe — presentation / desire heat must not reuse recipient cloth. */
  const [proactiveItemsById, setProactiveItemsById] = useState<
    Record<string, Item>
  >(() => cloneUnitItems(combatHandoff?.proactiveId ?? DEFAULT_PROACTIVE));

  const [encounter, setEncounter] = useState<EncounterArousalState>(() => ({
    ...createEncounterArousalState(),
    posture: combatHandoff?.posture ?? 'standing',
  }));
  const [proactiveEncounter, setProactiveEncounter] =
    useState<EncounterArousalState>(() => ({
      ...createEncounterArousalState(),
      posture: combatHandoff?.posture ?? 'standing',
    }));
  /** Stim voice: private = raw need; discreetAudience = hide heat around others. */
  const [expressionFrame, setExpressionFrame] =
    useState<StimExpressionFrame>('private');
  const [relGraph, setRelGraph] = useState<RelationshipGraph>(() =>
    buildCastRelationshipGraph(listDetailedCharacters())
  );
  const [log, setLog] = useState<string[]>([]);
  /** Partnered sandbox vs solo masturbation harness. */
  const [labMode, setLabMode] = useState<'partnered' | 'solo'>('partnered');
  /** Lab clock (hours) for erotic-memory freshness. */
  const [labClockHours, setLabClockHours] = useState(0);
  const [fantasyMemoryId, setFantasyMemoryId] = useState<string>('none');
  const [fantasyOverrideOn, setFantasyOverrideOn] = useState(false);
  const [fantasyOverridePartnerId, setFantasyOverridePartnerId] = useState(
    DEFAULT_PROACTIVE
  );
  const [fantasyOverrideIntimacy, setFantasyOverrideIntimacy] = useState(7);
  const [fantasyOverrideKind, setFantasyOverrideKind] = useState<
    'participated' | 'witnessed'
  >('participated');
  const [seedMemoryKind, setSeedMemoryKind] = useState<
    'participated' | 'witnessed'
  >('participated');
  const [seedMemoryPartnerId, setSeedMemoryPartnerId] = useState(DEFAULT_PROACTIVE);
  const [seedMemoryIntimacy, setSeedMemoryIntimacy] = useState(6.5);
  /** Orgasm → orifice clench overlay (role-flipped resolve). */
  const [reactionsEnabled, setReactionsEnabled] = useState(true);
  /** Lab seed: scene starts with anal plug held (elevated dilation). */
  /** Off | S (thumb) | M (tip) | L (avg shaft). */
  const [analPlugBand, setAnalPlugBand] = useState<'off' | 'S' | 'M' | 'L'>(
    'off'
  );

  useEffect(() => {
    setProactive(cloneHydrated(proactiveId));
    setProactiveEncounter(createEncounterArousalState());
    setProactiveItemsById(cloneUnitItems(proactiveId));
  }, [proactiveId]);

  useEffect(() => {
    const cloned = cloneHydrated(recipientId);
    if (!cloned) return;
    let next =
      cloned.sex === 'F' ? ensureAnalBaselineSlick(cloned) : cloned;
    let enc = createEncounterArousalState();
    if (analPlugBand !== 'off' && next.sex === 'F') {
      const seeded = insertDurableAnalPlug(next, {
        sizeClass: ANAL_PLUG_SIZE_CLASS[analPlugBand],
      });
      next = seeded.unit;
      enc = writeOrificePlayToEncounter(enc, seeded.orificePlay);
    }
    setRecipient(next);
    setEncounter(enc);
    setItemsById(cloneUnitItems(recipientId));
    setFantasyMemoryId('none');
    // Plug band changes while the same recipient is handled by cycleAnalPlugBand.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: reload on cast change only
  }, [recipientId]);

  const cycleAnalPlugBand = () => {
    if (!recipient || recipient.sex !== 'F') return;
    const order: Array<'off' | 'S' | 'M' | 'L'> = ['off', 'S', 'M', 'L'];
    const idx = order.indexOf(analPlugBand);
    const nextBand = order[(idx + 1) % order.length]!;
    const posture = encounter.posture ?? 'standing';

    if (analPlugBand !== 'off' && nextBand === 'off') {
      const play = readOrificePlayFromEncounter(encounter);
      const removed = removeAnalPlug(recipient, {
        posture,
        dilation01: play.anal?.dilation01,
        stretchFatigue01: play.anal?.stretchFatigue01,
      });
      setRecipient(removed.unit);
      setEncounter(
        writeOrificePlayToEncounter(
          encounter,
          clearHeldInsertable(play, 'anal')
        )
      );
      pushLog(removed.note);
      setAnalPlugBand('off');
      return;
    }

    if (nextBand !== 'off') {
      const seeded = insertDurableAnalPlug(recipient, {
        sizeClass: ANAL_PLUG_SIZE_CLASS[nextBand],
      });
      setRecipient(seeded.unit);
      setEncounter(
        writeOrificePlayToEncounter(encounter, seeded.orificePlay)
      );
      pushLog(`anal plug ${nextBand} inserted (stopper on)`);
    }
    setAnalPlugBand(nextBand);
  };

  useEffect(() => {
    if (labMode !== 'solo' || !recipient) return;
    setChannels([
      {
        ...defaultSoloGenitalChannel(recipient.sex, 5, 'underneath'),
        durationSeconds: defaultDuration,
        remainingSeconds: defaultDuration,
      },
    ]);
  }, [labMode, recipient?.id, recipient?.sex, defaultDuration]);

  useEffect(() => {
    if (!proactive || !recipient || proactive.id === recipient.id) return;
    setRelGraph((prev) => ensureBidirectional(prev, proactive, recipient));
  }, [proactive, recipient]);

  // Keep each channel's action/target valid when parts or sex change.
  // Reaction overlays are playback-only — never sanitize them as editor channels
  // (that remaps penis grips onto the Lab recipient, e.g. analContraction→tongue).
  useEffect(() => {
    if (!recipient) return;
    const actor = labMode === 'solo' ? recipient : proactive;
    if (!actor) return;
    setChannels((prev) =>
      prev
        .filter((ch) => !isReactionChannel(ch))
        .map((ch) => {
          const acts = actionsForActorPart(actor.sex, ch.actorPart);
          const actionId = acts.includes(ch.actionId) ? ch.actionId : acts[0] ?? ch.actionId;
          const targs = validTargetsForAction(actionId, recipient.sex);
          const targetPart = targs.includes(ch.targetPart)
            ? ch.targetPart
            : targs[0] ?? ch.targetPart;
          return { ...ch, actionId, targetPart };
        })
    );
  }, [proactive, recipient, labMode]);

  const pairingBlocked =
    proactive && recipient
      ? sexualPairingHardBlocked(proactive, recipient)
      : true;
  const encounterOk =
    proactive && recipient
      ? intimateEncounterAllowed(proactive, recipient)
      : false;
  const nativeDesireOk =
    proactive && recipient ? sexualDesireAllowed(proactive, recipient) : false;

  const attentionCost = totalAttentionCost(channels);
  const channelActor = labMode === 'solo' ? recipient : proactive;
  const actorParts = channelActor ? listActorParts(channelActor.sex) : [];

  /** How the recipient feels about the proactive partner (gates intimacy). */
  const recipientToProactive =
    proactive && recipient
      ? getEdge(relGraph, recipient.id, proactive.id)
      : null;
  const bond = bondFromEdge(recipientToProactive);
  const recipientOrientResist =
    proactive && recipient
      ? orientationResistance01(recipient, proactive, recipientToProactive)
      : 0;
  const desireSoftCap =
    proactive && recipient
      ? sexualDesireSoftCap(recipient, proactive, recipientToProactive)
      : 0;
  const meltCredit = resolveMeltBudgetCredit(encounter.climaxCount);
  const alcoholInhib = recipient
    ? alcoholInhibitionBreakdown(recipient)
    : null;
  const alcoholCredit = alcoholInhib?.credit ?? 0;
  const bondBudget = intimacyBudgetFromBond(
    bond,
    recipientOrientResist,
    encounter.climaxCount,
    alcoholCredit
  );
  const mindBand = psychDiscomfortBand(
    encounter.discomfortPsych ?? encounter.discomfort ?? 0
  );
  const coaxAffinity = loverCoaxAffinity01(bond);
  const coaxFloor = loverCoaxGainFloor(
    bond,
    encounter.discomfortPsych ?? encounter.discomfort ?? 0,
    encounter.discomfortPhys ?? encounter.discomfort ?? 0
  );
  const activePushChannels = channels.filter(
    (c) => (c.remainingSeconds ?? c.durationSeconds ?? 1) > 0
  );
  const giverPreview =
    proactive && recipient && labMode !== 'solo' && activePushChannels.length > 0
      ? evaluateProactivePush(
          proactive,
          recipient,
          activePushChannels,
          proactiveEncounter.arousal,
          relGraph,
          { climaxCount: encounter.climaxCount }
        )
      : null;
  const physicalAttract =
    proactive && recipient && labMode !== 'solo'
      ? physicalAttractionBreakdown(proactive, recipient)
      : null;

  const pushLog = (line: string) => {
    const stamped = `[${new Date().toLocaleTimeString()}] ${line}`;
    setLog((prev) => [stamped, ...prev].slice(0, 80));
  };

  /** Blank spacer between beat groups (newest-first log). */
  const pushLogGap = () => {
    setLog((prev) => (prev[0] === '' ? prev : ['', ...prev].slice(0, 80)));
  };

  /**
   * One stamped multi-line entry: beat context + recv / give responses, then a gap.
   */
  const pushBeatResponseLog = (
    beatHeader: string,
    opts: {
      recv?: NonNullable<
        import('./utils/lewd/resolveLewdMove').LewdMoveResult['stimResponse']
      > | null;
      give?: GiverResponsePacket | null;
      embNote?: string | null;
    }
  ) => {
    const lines: string[] = [
      `[${new Date().toLocaleTimeString()}] ${beatHeader}`,
    ];
    const sr = opts.recv;
    if (sr) {
      const drivers =
        `A${(sr.drivers.arousal01 * 100).toFixed(0)} ` +
        `P${(sr.drivers.partner01 * 100).toFixed(0)} ` +
        `Act${(sr.drivers.act01 * 100).toFixed(0)} ` +
        `V${(sr.drivers.valence01 * 100).toFixed(0)}`;
      const protest =
        sr.protestTier !== 'none'
          ? ` · protest ${sr.protestTier} (${(sr.drivers.protest01 * 100).toFixed(0)}% depth${(sr.drivers.actDepth01 * 100).toFixed(0)})`
          : '';
      const frame =
        sr.orientationFrame === 'teaseClose'
          ? ' · tease:close'
          : sr.orientationFrame === 'teaseDistant'
            ? ' · tease:distant'
            : '';
      const expr =
        sr.expressionFrame === 'discreetAudience' ? ' · expr:discreet' : '';
      const emb = opts.embNote ? ` · ${opts.embNote}` : '';
      lines.push(
        `recv · ${sr.subjectName} [${sr.valenceBand}/${sr.intensityBand}] ${drivers}${protest}${frame}${expr}${emb}`,
        `  action: ${sr.action}`,
        `  motion: ${sr.motion}`,
        `  voice: ${sr.voice}`
      );
    }
    if (opts.give) {
      lines.push(...formatGiverResponseLog(opts.give).split('\n'));
    }
    const block = lines.join('\n');
    setLog((prev) => [block, '', ...prev].slice(0, 80));
  };

  const syncRecipientGear = () => {
    if (!recipient) return;
    setRecipient({
      ...recipient,
      equipment: { ...recipient.equipment },
    });
    setItemsById({ ...itemsById });
  };

  const onUnequipSlot = (slot: ItemSlot) => {
    if (!recipient) return;
    const r = unequipSlot({ unit: recipient, itemsById }, slot);
    if (!r.ok) {
      pushLog(r.message);
      return;
    }
    syncRecipientGear();
    const cues =
      slot === 'leg' || slot === 'underwear'
        ? deriveSoilCues(recipient)
        : null;
    const smearBit =
      cues && cues.skinRegions.some((s) => s.feel === 'tacky')
        ? ` · ${cues.skinRegions
            .filter((s) => s.feel === 'tacky')
            .map((s) => {
              const where =
                s.region === 'thighInner'
                  ? 'inner thigh'
                  : s.region === 'calf'
                    ? 'calf'
                    : 'crotch';
              return `${where} ${s.label}`;
            })
            .join(' · ')}`
        : '';
    pushLog(`Unequipped ${r.item.name} (${slot}).${smearBit}`);
  };

  const onEquipOwned = (itemId: string) => {
    if (!recipient) return;
    const r = equipItem({ unit: recipient, itemsById }, itemId);
    if (!r.ok) {
      pushLog(r.message);
      return;
    }
    syncRecipientGear();
    const prev = r.previous ? ` (replaced ${r.previous.name})` : '';
    pushLog(`Equipped ${r.item.name} → ${r.item.equippedSlot}${prev}.`);
  };

  const onPeelOrder = (slots: ItemSlot[], label: string) => {
    if (!recipient) return;
    const { unequipped } = unequipSlots(
      { unit: recipient, itemsById },
      slots
    );
    syncRecipientGear();
    if (unequipped.length === 0) {
      pushLog(`Peel ${label}: nothing worn in those slots.`);
      return;
    }
    const cues = deriveSoilCues(recipient);
    const smearBit = cues.skinRegions.some((s) => s.feel === 'tacky')
      ? ` · skin ${cues.skinRegions
          .filter((s) => s.feel === 'tacky')
          .map((s) => {
            const where =
              s.region === 'thighInner'
                ? 'inner thigh'
                : s.region === 'calf'
                  ? 'calf'
                  : 'crotch';
            return `${where} ${s.label}`;
          })
          .join(' · ')}`
      : '';
    pushLog(
      `Peeled ${label}: ${unequipped.map((i) => i.name).join(', ')}.${smearBit}`
    );
  };

  const applyBondPreset = (kind: NonHostileBondKind) => {
    if (!proactive || !recipient) return;
    setRelGraph((prev) =>
      applyNonHostileBondPreset(prev, recipient, proactive, kind, {
        mirrorLt: 0.9,
        mirrorSt: 0.85,
      })
    );
    pushLog(`Bond preset “${kind}” applied (${recipient.name}→${proactive.name}).`);
  };

  const applyUnitBac = (
    who: 'recipient' | 'proactive',
    bac: number
  ) => {
    const BAC = Math.max(0, bac);
    const stage = intoxicationStageFromBac(BAC);
    const setter = who === 'recipient' ? setRecipient : setProactive;
    setter((prev) => {
      if (!prev) return prev;
      const d = prev.socialStats.dynamic;
      return {
        ...prev,
        socialStats: {
          ...prev.socialStats,
          dynamic: {
            ...d,
            BAC,
            peakBAC: Math.max(d.peakBAC ?? 0, BAC),
            intoxicationStage: stage,
          },
        },
      };
    });
    pushLog(
      `${who === 'recipient' ? 'Recipient' : 'Proactive'} BAC set to ${BAC.toFixed(3)} (${stage})${
        who === 'recipient'
          ? ' — intimacy budget uses inhibition credit.'
          : ' — liquid courage erodes partnerRegard.'
      }`
    );
  };
  const applyRecipientBac = (bac: number) => applyUnitBac('recipient', bac);

  const updateChannel = (index: number, patch: Partial<LewdChannel>) => {
    setChannels((prev) =>
      prev.map((ch, i) => {
        if (i !== index) return ch;
        const next = { ...ch, ...patch };
        if (!recipient) return next;
        const actor = labMode === 'solo' ? recipient : proactive;
        if (!actor) return next;
        if (patch.actorPart) {
          const acts = actionsForActorPart(actor.sex, next.actorPart);
          next.actionId = acts.includes(next.actionId) ? next.actionId : acts[0] ?? next.actionId;
        }
        if (patch.actorPart || patch.actionId) {
          const targs = validTargetsForAction(next.actionId, recipient.sex);
          next.targetPart = targs.includes(next.targetPart)
            ? next.targetPart
            : targs[0] ?? next.targetPart;
        }
        return next;
      })
    );
  };

  const soloFantasyFocus = (): MasturbationFantasyFocus => {
    if (fantasyOverrideOn) {
      return {
        kind: 'override',
        partnerIds: [fantasyOverridePartnerId],
        actIntimacy: fantasyOverrideIntimacy,
        memoryKind: fantasyOverrideKind,
        freshness01: 1,
      };
    }
    if (fantasyMemoryId !== 'none') {
      return { kind: 'memory', memoryId: fantasyMemoryId };
    }
    return { kind: 'none' };
  };

  const unitsByIdForFantasy = (): Record<string, DetailedUnit> => {
    const map: Record<string, DetailedUnit> = {};
    for (const u of cast) {
      const live =
        u.id === recipient?.id
          ? recipient
          : u.id === proactive?.id
            ? proactive
            : cloneHydrated(u.id);
      if (live) map[u.id] = live;
    }
    return map;
  };

  const addChannel = () => {
    if (channels.length >= MAX_LAB_CHANNELS) return;
    setChannels((prev) => [
      ...prev,
      withTiming(
        {
          actorPart: 'lips',
          actionId: 'kissLips',
          targetPart: 'neckSide',
          intensity: 4,
        },
        defaultDuration
      ),
    ]);
    setStepPauseNote(null);
  };

  const removeChannel = (index: number) => {
    if (channels.length <= 1) return;
    setChannels((prev) => prev.filter((_, i) => i !== index));
    setStepPauseNote(null);
  };

  const stopStepping = () => {
    stepRunIdRef.current += 1;
    setIsStepping(false);
    setStepPauseNote('Playback stopped.');
    pushLog('Playback stopped by player.');
  };

  /**
   * Solo masturbation playback (recipient as self).
   */
  const onPerformSolo = () => {
    if (!recipient) return;
    if (isStepping) return;
    if (channels.length < 1) return;

    let localChannels = channels.map((c) =>
      withTiming(
        { ...c, remainingSeconds: c.durationSeconds ?? defaultDuration },
        c.durationSeconds ?? defaultDuration
      )
    );
    setChannels(localChannels);

    const runId = ++stepRunIdRef.current;
    setIsStepping(true);
    setStepPauseNote('Solo playback…');
    const focus = soloFantasyFocus();
    pushLog(
      `Begin solo (${stepPaceMs}ms / s) — fantasy ${
        focus.kind === 'none' ? 'blank mind' : focus.kind
      }`
    );

    let localEncounter = encounter;
    let localUnit = recipient;
    let localItems = itemsById;
    let steps = 0;
    const maxSteps = 120;
    const unitsById = unitsByIdForFantasy();
    const delay = (ms: number) =>
      new Promise<void>((resolve) => {
        window.setTimeout(resolve, ms);
      });

    void (async () => {
      try {
        while (steps < maxSteps) {
          if (stepRunIdRef.current !== runId) return;
          const active = localChannels.filter((c) => (c.remainingSeconds ?? 0) > 0);
          if (active.length < 1) {
            const note = `Solo finished after ${steps}s.`;
            setStepPauseNote(note);
            pushLog(note);
            break;
          }
          const result = resolveMasturbationBeat({
            unit: localUnit,
            channels: active,
            holdSeconds: 1,
            encounter: localEncounter,
            fantasy: focus,
            relationships: relGraph,
            itemsById: localItems,
            nowHours: labClockHours,
            unitsById,
          });
          localEncounter = result.encounter;
          localUnit = result.unitAfter;
          steps += 1;
          localChannels = localChannels.map((c) => {
            const rem = c.remainingSeconds ?? 0;
            if (rem <= 0) return c;
            return { ...c, remainingSeconds: rem - 1 };
          });
          setChannels(localChannels);
          setEncounter(localEncounter);
          setRecipient(localUnit);
          setStepPauseNote(
            `Solo t+${steps}s · A ${result.encounter.arousal.toFixed(0)} E ${result.encounter.edge.toFixed(0)} · psych ${result.psychQuality.toFixed(2)} (solo ${result.soloPsychBase.toFixed(2)} → fantasy ${(result.fantasy.fantasy01 * 100).toFixed(0)}%)`
          );
          if (steps === 1 || steps % 5 === 0 || result.climaxed) {
            pushLog(
              `solo t+${steps}s: ${result.band.toUpperCase()} · A ${result.encounter.arousal.toFixed(0)} E ${result.encounter.edge.toFixed(0)} · ${result.fantasy.label}${
                result.lubricationNote ? ` · ${result.lubricationNote}` : ''
              }`
            );
          }
          if (result.climaxed) {
            const intensityBit = result.orgasmIntensity
              ? ` · intensity ${result.orgasmIntensity.label}`
              : '';
            const streamBit = result.climaxStreamNote
              ? ` · ${result.climaxStreamNote}`
              : '';
            pushLog(
              `Solo climax · lust ${result.lustFrom.toFixed(0)}→${result.lustTo.toFixed(0)}${intensityBit}${streamBit}`
            );
          }
          await delay(stepPaceMs);
        }
      } finally {
        if (stepRunIdRef.current === runId) {
          setIsStepping(false);
        }
      }
    })();
  };

  /**
   * Real-time playback: Play re-arms every player channel to its duration, then
   * each game-second is resolved live. Orgasm clench (and later NPC) reactions
   * live in a playback-only overlay — they never enter the channel editor, so
   * they cannot inflate the Max-4 resolve list or get sex-remapped to tongue.
   */
  const onPerform = () => {
    if (labMode === 'solo') {
      onPerformSolo();
      return;
    }
    if (!proactive || !recipient) return;
    if (isStepping) return;
    if (!encounterOk) {
      pushLog('Blocked — M→M erotic content is design-gated.');
      return;
    }

    // Player channels only — strip any leftover reaction rows from a prior bug.
    const playerSeed = channels.filter((ch) => !isReactionChannel(ch));
    if (playerSeed.length < 1) return;

    let localChannels: LewdChannel[] = playerSeed.map((ch) => {
      const durationSeconds = Math.max(1, ch.durationSeconds ?? defaultDuration);
      return { ...ch, durationSeconds, remainingSeconds: durationSeconds };
    });
    /**
     * Playback-only multi-phase reaction queue (orgasm clench curves).
     * Never written into `channels` / the Lab editor.
     */
    let reactionPhaseQueue: { label: string; channels: LewdChannel[] }[] = [];
    setChannels(localChannels);

    const runId = ++stepRunIdRef.current;
    setIsStepping(true);
    setStepPauseNote(
      `Playing out… (${localChannels.length} channel${localChannels.length === 1 ? '' : 's'})`
    );
    pushLog(
      `Begin playback (${stepPaceMs}ms / game-second) — ${localChannels
        .map((c) => `${channelLabel(c)} ${c.durationSeconds}s`)
        .join(', ')}`
    );

    let localEncounter = encounter;
    let localProEncounter = proactiveEncounter;
    let localRecipient = recipient;
    let localProactive = proactive;
    let localItems = itemsById;
    let localProactiveItems = proactiveItemsById;
    let localRelGraph = relGraph;
    let steps = 0;
    const maxSteps = 120;

    const delay = (ms: number) =>
      new Promise<void>((resolve) => {
        window.setTimeout(resolve, ms);
      });

    const tickRemaining = (list: LewdChannel[]) =>
      list.map((c) => {
        const rem = c.remainingSeconds ?? 0;
        if (rem <= 0) return c;
        return { ...c, remainingSeconds: rem - 1 };
      });

    void (async () => {
      try {
        while (steps < maxSteps) {
          if (stepRunIdRef.current !== runId) return;

          const playerActive = localChannels.filter(
            (c) => (c.remainingSeconds ?? 0) > 0
          );
          let reactionOverlay = reactionPhaseQueue[0]?.channels ?? [];
          let reactionActive = reactionOverlay.filter(
            (c) => (c.remainingSeconds ?? 0) > 0
          );
          if (playerActive.length < 1 && reactionActive.length < 1) {
            const note = `Finished after ${steps}s — click Play to re-initiate.`;
            setStepPauseNote(note);
            pushLog(note);
            break;
          }

          const edgeBeforeBeat = localEncounter.edge;
          const recipientIdForRx = localRecipient.id;

          let result =
            playerActive.length > 0
              ? resolveLewdChannels({
                  proactive: localProactive,
                  recipient: localRecipient,
                  channels: playerActive,
                  holdSeconds: 1,
                  encounter: localEncounter,
                  proactiveEncounter: localProEncounter,
                  relationships: localRelGraph,
                  itemsById: localItems,
                  proactiveItemsById: localProactiveItems,
                  unitsById: unitsByIdForFantasy(),
                  expressionFrame,
                })
              : null;

          if (result) {
            localEncounter = result.encounter;
            localProEncounter = result.proactiveEncounter;
            localRecipient = result.recipientAfterSoil;
            if (result.proactiveAfterSoil) {
              localProactive = result.proactiveAfterSoil;
            }
            if (result.relationships) {
              localRelGraph = result.relationships;
              setRelGraph(result.relationships);
            }
          }

          // Orgasm → orifice clench overlay (recipient body acts on penetrator).
          // Replace the phase queue; do not merge into editor channels.
          if (reactionsEnabled && result?.climaxed) {
            const surgeBand =
              result.discharges.find(
                (d) =>
                  d.fromId === recipientIdForRx &&
                  d.kind === 'femaleSquirt' &&
                  d.volume > 0 &&
                  d.surgeBand
              )?.surgeBand ??
              result.discharges.find(
                (d) =>
                  d.fromId === recipientIdForRx &&
                  d.kind === 'femaleEjaculate' &&
                  d.surgeBand
              )?.surgeBand;
            const plan = planOrgasmContractions(playerActive, {
              surgeBand,
              edgeAtClimax: edgeBeforeBeat,
            });
            if (plan) {
              reactionPhaseQueue = plan.phases.map((p) => ({
                label: p.label,
                channels: p.channels.map((c) => ({ ...c })),
              }));
              reactionOverlay = reactionPhaseQueue[0]?.channels ?? [];
              reactionActive = reactionOverlay.filter(
                (c) => (c.remainingSeconds ?? 0) > 0
              );
              const phaseLabels = plan.phases
                .map((p) => `${p.label} ${p.durationSeconds}s@${p.channels[0]?.intensity ?? '?'}`)
                .join(' → ');
              pushLog(
                `Reaction · ${plan.label} · ${formatPenetrationContact(plan.contact)} · ${phaseLabels}`
              );
            }
          }

          if (reactionActive.length > 0) {
            const rx = resolveLewdChannels({
              proactive: localRecipient,
              recipient: localProactive,
              channels: reactionActive,
              holdSeconds: 1,
              encounter: localProEncounter,
              proactiveEncounter: localEncounter,
              relationships: localRelGraph,
              // Role-flip: penetrator is recipient — use their wardrobe for barriers/presentation.
              itemsById: localProactiveItems,
              proactiveItemsById: localItems,
              unitsById: unitsByIdForFantasy(),
              expressionFrame,
            });
            // Flipped: rx.encounter = original proactive (penetrator receiving clench).
            localProEncounter = rx.encounter;
            localEncounter = rx.proactiveEncounter;
            localProactive = rx.recipientAfterSoil;
            if (rx.proactiveAfterSoil) {
              localRecipient = rx.proactiveAfterSoil;
            }
            if (rx.relationships) {
              localRelGraph = rx.relationships;
              setRelGraph(rx.relationships);
            }
            if (steps === 1 || steps % 5 === 0 || rx.climaxed) {
              const phaseLabel = reactionPhaseQueue[0]?.label;
              pushLog(
                `rx t+${steps}s${phaseLabel ? ` [${phaseLabel}]` : ''}: penetrator A ${rx.encounter.arousal.toFixed(0)} E ${rx.encounter.edge.toFixed(0)} · ${reactionActive.map((c) => channelLabel(c)).join(' + ')}`
              );
            }
          }

          steps += 1;
          setItemsById({ ...localItems });

          const beforePlayerRem = localChannels.map((c) => c.remainingSeconds ?? 0);
          const beforeRxRem = reactionOverlay.map((c) => c.remainingSeconds ?? 0);
          localChannels = tickRemaining(localChannels);
          if (reactionPhaseQueue.length > 0) {
            reactionPhaseQueue[0] = {
              ...reactionPhaseQueue[0]!,
              channels: tickRemaining(reactionPhaseQueue[0]!.channels),
            };
            reactionOverlay = reactionPhaseQueue[0]!.channels;
          }

          const expiredLabels = [
            ...localChannels.map((c, i) =>
              beforePlayerRem[i]! > 0 && (c.remainingSeconds ?? 0) <= 0
                ? channelLabel(c)
                : null
            ),
            ...reactionOverlay.map((c, i) =>
              beforeRxRem[i]! > 0 && (c.remainingSeconds ?? 0) <= 0
                ? channelLabel(c)
                : null
            ),
          ].filter((x): x is string => !!x);

          // Advance clench curve when the current phase is spent.
          if (
            reactionPhaseQueue.length > 0 &&
            reactionPhaseQueue[0]!.channels.every(
              (c) => (c.remainingSeconds ?? 0) <= 0
            )
          ) {
            const finishedPhase = reactionPhaseQueue[0]!.label;
            reactionPhaseQueue = reactionPhaseQueue.slice(1);
            if (reactionPhaseQueue.length > 0) {
              pushLog(
                `Reaction phase ended: ${finishedPhase} → ${reactionPhaseQueue[0]!.label}`
              );
            } else {
              pushLog(`Reaction phase ended: ${finishedPhase}`);
            }
          }

          // Paint player channels only — overlay stays local to this run.
          setChannels(localChannels);
          setEncounter(localEncounter);
          setProactiveEncounter(localProEncounter);
          setRecipient(localRecipient);
          setProactive(localProactive);
          const stillRx = (reactionPhaseQueue[0]?.channels ?? []).filter(
            (c) => (c.remainingSeconds ?? 0) > 0
          );
          setStepPauseNote(
            `Playing t+${steps}s… ${[
              ...playerActive.map((c) => channelLabel(c)),
              ...stillRx.map((c) => channelLabel(c)),
            ].join(' + ') || 'idle'}`
          );
          if (result) {
            const remBits = [
              ...localChannels.map(
                (c) => `${c.actionId}:${c.remainingSeconds ?? 0}`
              ),
              ...(reactionPhaseQueue[0]?.channels ?? []).map(
                (c) => `rx·${c.actionId}:${c.remainingSeconds ?? 0}`
              ),
            ];
            const beatSummary =
              `t+${steps}s: ${result.band.toUpperCase()} · A ${result.encounter.arousal.toFixed(0)} E ${result.encounter.edge.toFixed(0)}${formatArousalGateNeedBit(result)}${
                result.lubricationNote ? ` · ${result.lubricationNote}` : ''
              }${
                result.desireHeatNote ? ` · ${result.desireHeatNote}` : ''
              }${
                result.orificeComfortBand
                  ? ` · orifice ${result.orificeComfortBand}`
                  : ''
              }${
                result.partnerDrip01 && result.partnerDrip01 > 0.002
                  ? ` · partner drip ${(result.partnerDrip01 * 100).toFixed(0)}%`
                  : ''
              } · rem ${remBits.join(' ')}`;
            if (result.stimResponse || result.giverResponse) {
              const actBit =
                [
                  ...playerActive.map((c) => channelLabel(c)),
                  ...stillRx.map((c) => channelLabel(c)),
                ].join(' + ') || 'idle';
              pushBeatResponseLog(`${beatSummary}\n  doing: ${actBit}`, {
                recv: result.stimResponse,
                give: result.giverResponse,
                embNote: result.embarrassmentNote,
              });
            } else {
              pushLog(beatSummary);
              pushLogGap();
            }
            if (
              result.orificeComfortNote &&
              (result.orificeComfortBand === 'forcing' ||
                result.orificeComfortBand === 'dryRefuse' ||
                steps === 1 ||
                steps % 5 === 0)
            ) {
              pushLog(`orifice · ${result.orificeComfortNote}`);
            }
            if (result.analTear && result.analTearNote) {
              pushLog(`injury · ${result.analTearNote}`);
            }
            if (result.vaginalTear && result.vaginalTearNote) {
              pushLog(`injury · ${result.vaginalTearNote}`);
            }
            if (result.lubricantDepositNote) {
              pushLog(`lube · ${result.lubricantDepositNote}`);
            }
            if (result.frictionSpendNote) {
              pushLog(`lube · ${result.frictionSpendNote}`);
            }
          }
          if (result?.climaxed || result?.proactiveClimaxed) {
            if (result.climaxed && (result.orgasmIntensity || result.climaxStreamNote)) {
              pushLog(
                `Recv climax · intensity ${result.orgasmIntensity?.label ?? '—'}${
                  result.climaxStreamNote ? ` · ${result.climaxStreamNote}` : ''
                }`
              );
            }
            if (
              result.proactiveClimaxed &&
              (result.proactiveOrgasmIntensity || result.proactiveClimaxStreamNote)
            ) {
              pushLog(
                `Proactive climax · intensity ${result.proactiveOrgasmIntensity?.label ?? '—'}${
                  result.proactiveClimaxStreamNote
                    ? ` · ${result.proactiveClimaxStreamNote}`
                    : ''
                }`
              );
            }
            const actInt = Math.max(
              0,
              ...playerActive.map((c) => getLewdAction(c.actionId)?.intimacy ?? 0)
            );
            const parts = playerActive.map((c) => c.targetPart);
            const actionId = playerActive[0]?.actionId;
            localRecipient = rememberEroticEvent(localRecipient, {
              kind: 'participated',
              partnerIds: [localProactive.id],
              actionId,
              actIntimacy: actInt,
              targetParts: parts,
              recordedAtHours: labClockHours,
            });
            localProactive = rememberEroticEvent(localProactive, {
              kind: 'participated',
              partnerIds: [localRecipient.id],
              actionId,
              actIntimacy: actInt,
              targetParts: parts,
              recordedAtHours: labClockHours,
            });
            setRecipient(localRecipient);
            setProactive(localProactive);
            pushLog(
              `Erotic memory · participated (intimacy ${actInt.toFixed(1)}) written for both`
            );
          }
          if (expiredLabels.length > 0) {
            const stillPlayer = localChannels.filter(
              (c) => (c.remainingSeconds ?? 0) > 0
            );
            const stillRxAfter = (reactionPhaseQueue[0]?.channels ?? []).filter(
              (c) => (c.remainingSeconds ?? 0) > 0
            );
            const continuing = [...stillPlayer, ...stillRxAfter];
            pushLog(
              `Ended: ${expiredLabels.join(', ')}${
                continuing.length
                  ? ` · continuing: ${continuing.map((c) => channelLabel(c)).join(', ')}`
                  : ''
              }`
            );
          }

          await delay(stepPaceMs);
          if (stepRunIdRef.current !== runId) return;
        }
      } catch (e) {
        pushLog(`Error: ${e instanceof Error ? e.message : String(e)}`);
        setStepPauseNote('Playback aborted (error).');
      } finally {
        // Ensure editor never keeps a stray reaction row after the run.
        setChannels((prev) => prev.filter((ch) => !isReactionChannel(ch)));
        if (stepRunIdRef.current === runId) {
          setIsStepping(false);
        }
      }
    })();
  };

  /**
   * Play an authored preload: sequential phases rewrite channels when each
   * phase's duration elapses. Exclusive for the run (replaces lab channels).
   */
  const onPerformPreload = () => {
    if (!proactive || !recipient) return;
    if (isStepping) return;
    if (!encounterOk) {
      pushLog('Blocked — M→M erotic content is design-gated.');
      return;
    }

    const expanded = expandPreload(preloadId, preloadVariantId);
    if (!expanded || expanded.phases.length < 1) {
      pushLog(`Unknown preload: ${preloadId}`);
      return;
    }

    const savedChannels = channels.map((c) => ({ ...c }));
    let phaseIndex = 0;
    let localChannels = expanded.phases[0]!.channels.map((c) => ({ ...c }));
    setChannels(localChannels);

    const runId = ++stepRunIdRef.current;
    setIsStepping(true);
    const posLine = formatPreloadPosition(expanded.position);
    const header = `Preload ${expanded.preloadId}/${expanded.variantId} (${expanded.totalSeconds}s, ${expanded.phases.length} phases)`;
    setStepPauseNote(`Playing preload… ${expanded.variantLabel}`);
    pushLog(`Begin ${header} — ${stepPaceMs}ms / game-second.`);
    if (posLine) {
      pushLog(`Position · ${posLine}`);
    }
    pushLog(
      `Preload phase 1/${expanded.phases.length}: ${expanded.phases[0]!.label}`
    );

    let localEncounter = encounter;
    let localProEncounter = proactiveEncounter;
    let localRecipient = recipient;
    let localProactive = proactive;
    let localItems = itemsById;
    let localProactiveItems = proactiveItemsById;
    let localRelGraph = relGraph;
    let steps = 0;
    const maxSteps = 180;

    const delay = (ms: number) =>
      new Promise<void>((resolve) => {
        window.setTimeout(resolve, ms);
      });

    void (async () => {
      try {
        while (steps < maxSteps && phaseIndex < expanded.phases.length) {
          if (stepRunIdRef.current !== runId) return;

          const phase = expanded.phases[phaseIndex]!;
          const active = localChannels.filter((c) => (c.remainingSeconds ?? 0) > 0);
          if (active.length < 1) {
            phaseIndex += 1;
            if (phaseIndex >= expanded.phases.length) break;
            const nextPhase = expanded.phases[phaseIndex]!;
            localChannels = nextPhase.channels.map((c) => ({ ...c }));
            setChannels(localChannels);
            pushLog(
              `Preload phase ${phaseIndex + 1}/${expanded.phases.length}: ${nextPhase.label}`
            );
            continue;
          }

          const result = resolveLewdChannels({
            proactive: localProactive,
            recipient: localRecipient,
            channels: active,
            holdSeconds: 1,
            encounter: localEncounter,
            proactiveEncounter: localProEncounter,
            relationships: localRelGraph,
            itemsById: localItems,
            proactiveItemsById: localProactiveItems,
            unitsById: unitsByIdForFantasy(),
            expressionFrame,
          });
          localEncounter = result.encounter;
          localProEncounter = result.proactiveEncounter;
          localRecipient = result.recipientAfterSoil;
          if (result.proactiveAfterSoil) {
            localProactive = result.proactiveAfterSoil;
          }
          if (result.relationships) {
            localRelGraph = result.relationships;
            setRelGraph(result.relationships);
          }
          steps += 1;
          setItemsById({ ...localItems });
          setProactiveItemsById({ ...localProactiveItems });

          localChannels = localChannels.map((c) => {
            const rem = c.remainingSeconds ?? 0;
            if (rem <= 0) return c;
            return { ...c, remainingSeconds: rem - 1 };
          });

          setChannels(localChannels);
          setEncounter(localEncounter);
          setProactiveEncounter(localProEncounter);
          setRecipient(localRecipient);
          setProactive(localProactive);
          setStepPauseNote(
            `Preload t+${steps}s · ${phase.label} (${phaseIndex + 1}/${expanded.phases.length}) · A ${result.encounter.arousal.toFixed(0)} E ${result.encounter.edge.toFixed(0)}`
          );
          const logResponseEveryTick = expanded.totalSeconds <= 20;
          const logMeterSample =
            steps === 1 || steps % 5 === 0 || result.climaxed || result.ruined;
          const logResponse =
            !!result.stimResponse &&
            (logResponseEveryTick ||
              steps === 1 ||
              steps % 3 === 0 ||
              result.climaxed);
          const beatSummary =
            `t+${steps}s [${phase.label}]: ${result.band.toUpperCase()} · A ${result.encounter.arousal.toFixed(0)} E ${result.encounter.edge.toFixed(0)}${formatArousalGateNeedBit(result)} · mind ${(result.encounter.discomfortPsych ?? 0).toFixed(0)}${
              result.lubricationNote ? ` · ${result.lubricationNote}` : ''
            }`;
          if (
            (logResponse && result.stimResponse) ||
            (logMeterSample && result.giverResponse)
          ) {
            pushBeatResponseLog(beatSummary, {
              recv: logResponse ? result.stimResponse : null,
              give: result.giverResponse,
              embNote: result.embarrassmentNote,
            });
          } else if (logMeterSample) {
            pushLog(beatSummary);
            pushLogGap();
          }

          const phaseDone = localChannels.every((c) => (c.remainingSeconds ?? 0) <= 0);
          if (phaseDone) {
            phaseIndex += 1;
            if (phaseIndex < expanded.phases.length) {
              const nextPhase = expanded.phases[phaseIndex]!;
              localChannels = nextPhase.channels.map((c) => ({ ...c }));
              setChannels(localChannels);
              pushLog(
                `Preload phase ${phaseIndex + 1}/${expanded.phases.length}: ${nextPhase.label}`
              );
            }
          }

          await delay(stepPaceMs);
          if (stepRunIdRef.current !== runId) return;
        }

        if (stepRunIdRef.current === runId) {
          const note = `Preload finished after ${steps}s — restored prior channels.`;
          setStepPauseNote(note);
          pushLog(note);
        }
      } catch (e) {
        pushLog(`Error: ${e instanceof Error ? e.message : String(e)}`);
        setStepPauseNote('Preload aborted (error).');
      } finally {
        setChannels(savedChannels);
        if (stepRunIdRef.current === runId) {
          setIsStepping(false);
        } else {
          setStepPauseNote('Preload stopped — channels restored.');
          pushLog('Preload stopped — channels restored.');
        }
      }
    })();
  };

  const onIdle = (seconds: number) => {
    const nextRecv = idleEncounterArousal(encounter, seconds, recipient?.sex);
    const nextPro = idleEncounterArousal(
      proactiveEncounter,
      seconds,
      proactive?.sex
    );
    setEncounter(nextRecv);
    setProactiveEncounter(nextPro);
    // High encounter arousal raises felt wetness → panty wet spot without foreplay.
    if (recipient?.sex === 'F') {
      const hours = seconds / 3600;
      // Scale lab seconds into a readable drip (idle 15s ≈ a few in-world minutes).
      const dripHours = Math.max(hours, seconds / 60);
      const posture = nextRecv.posture ?? encounter.posture ?? 'standing';
      const soil = advanceFluidSoilDetailed(recipient, dripHours, {
        encounterArousal: nextRecv.arousal,
        posture,
        partner: posture === 'mounted' ? proactive ?? undefined : undefined,
      });
      const dripped = soil.unit;
      setRecipient(dripped);
      if (soil.partner) setProactive(soil.partner);
      const cues = deriveSoilCues(dripped, { posture });
      const h = hormonesForUnit(dripped);
      const body = h
        ? bodilyStateFromHormones(
            h,
            dripped.lewdStats.static.ovulationCycleLength || 28
          )
        : null;
      const wet = body
        ? feltWetness(body.wetness01, {
            lust: dripped.lewdStats.dynamic.lust ?? 0,
            orificeWet01: cues.vaginaSlick?.wet01 ?? 0,
            lubricationRate01: body.lubricationRate01,
          })
        : null;
      const wetBit = wet
        ? ` · felt ${(wet.feltWetness * 100).toFixed(0)}% (ready ${(wet.readiness01 * 100).toFixed(0)}%${wet.oversaturated ? ' · oversat' : ''} · floor ${(wet.cycleWetness * 100).toFixed(0)}% · orifice ${(wet.orificeWet01 * 100).toFixed(0)}% · rate ×${wet.lubricationRate01.toFixed(2)})`
        : '';
      const partnerBit =
        soil.partnerDrip01 > 0.002
          ? ` · partner drip ${(soil.partnerDrip01 * 100).toFixed(0)}%`
          : '';
      pushLog(
        `Idle ${seconds}s — recv A ${encounter.arousal.toFixed(0)}→${nextRecv.arousal.toFixed(0)} E ${encounter.edge.toFixed(0)}→${nextRecv.edge.toFixed(0)} · pro A ${proactiveEncounter.arousal.toFixed(0)}→${nextPro.arousal.toFixed(0)} E ${proactiveEncounter.edge.toFixed(0)}→${nextPro.edge.toFixed(0)}${wetBit}${partnerBit} · soil ${cues.summary}`
      );
    } else {
      pushLog(
        `Idle ${seconds}s — recv A ${encounter.arousal.toFixed(0)}→${nextRecv.arousal.toFixed(0)} E ${encounter.edge.toFixed(0)}→${nextRecv.edge.toFixed(0)} · pro A ${proactiveEncounter.arousal.toFixed(0)}→${nextPro.arousal.toFixed(0)} E ${proactiveEncounter.edge.toFixed(0)}→${nextPro.edge.toFixed(0)}`
      );
    }
  };

  const onResetArousal = () => {
    const posture = encounter.posture ?? 'standing';
    const proPosture = proactiveEncounter.posture ?? posture;
    let enc: EncounterArousalState = {
      ...createEncounterArousalState(),
      posture,
    };
    if (analPlugBand !== 'off' && recipient?.sex === 'F') {
      const seeded = insertDurableAnalPlug(recipient, {
        sizeClass: ANAL_PLUG_SIZE_CLASS[analPlugBand],
      });
      setRecipient(seeded.unit);
      enc = writeOrificePlayToEncounter(enc, seeded.orificePlay);
    }
    setEncounter(enc);
    setProactiveEncounter({
      ...createEncounterArousalState(),
      posture: proPosture,
    });
    if (recipient?.sex === 'F') {
      // Re-init baseline: drop anus key then ensure.
      const wiped = {
        ...recipient,
        lewdStats: {
          ...recipient.lewdStats,
          dynamic: {
            ...recipient.lewdStats.dynamic,
            orificeSlick: {
              ...recipient.lewdStats.dynamic.orificeSlick,
              anus: undefined,
            },
          },
        },
      };
      setRecipient(ensureAnalBaselineSlick(wiped as typeof recipient));
    }
    pushLog(
      `Encounter meters reset (recipient + proactive) · posture ${posture}${
        analPlugBand !== 'off' ? ` · anal plug ${analPlugBand}` : ''
      }.`
    );
  };

  const seedSoloMemory = () => {
    if (!recipient) return;
    const next = rememberEroticEvent(recipient, {
      kind: seedMemoryKind,
      partnerIds: [seedMemoryPartnerId],
      actIntimacy: seedMemoryIntimacy,
      actionId: 'seeded',
      recordedAtHours: labClockHours,
    });
    setRecipient(advanceEroticMemory(next, labClockHours));
    pushLog(
      `Seeded ${seedMemoryKind} memory of ${seedMemoryPartnerId} @ intimacy ${seedMemoryIntimacy}`
    );
  };

  const clearSoloMemory = () => {
    if (!recipient) return;
    setRecipient(clearEroticMemory(recipient));
    setFantasyMemoryId('none');
    pushLog('Cleared erotic memory.');
  };

  const ageSoloMemory = (hours: number) => {
    const nextClock = labClockHours + hours;
    setLabClockHours(nextClock);
    if (!recipient) return;
    setRecipient(advanceEroticMemory(recipient, nextClock));
    pushLog(`Lab clock +${hours}h → ${nextClock}h (memory aged).`);
  };

  const playEnabled =
    channels.length >= 1 && (labMode === 'solo' || encounterOk);

  const performButton = (opts?: { compact?: boolean }) =>
    isStepping ? (
      <button
        type="button"
        onClick={stopStepping}
        style={{
          ...performBtnBase,
          width: opts?.compact ? undefined : '100%',
          background: 'rgba(251, 191, 36, 0.25)',
          borderColor: 'rgba(251, 191, 36, 0.55)',
        }}
      >
        Stop playback
      </button>
    ) : (
      <button
        type="button"
        onClick={onPerform}
        disabled={!playEnabled}
        style={{
          ...performBtnBase,
          opacity: !playEnabled ? 0.45 : 1,
          width: opts?.compact ? undefined : '100%',
        }}
      >
        {labMode === 'solo'
          ? `Play solo (${channels.length} channel${channels.length === 1 ? '' : 's'})`
          : `Play in real time (${channels.length} channel${channels.length === 1 ? '' : 's'})`}
      </button>
    );

  return (
    <div style={pageStyle}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 20 }}>
        <button type="button" onClick={() => navigate('/')} style={navBtn}>
          ← Title
        </button>
        <button type="button" onClick={() => navigate('/social')} style={navBtn}>
          Social Hall
        </button>
        <button type="button" onClick={() => navigate('/playground')} style={navBtn}>
          Playground
        </button>
      </div>

      <header style={{ marginBottom: 22, textAlign: 'center' }}>
        <h1 style={{ margin: 0, fontSize: '2rem', letterSpacing: 1 }}>Lewd Lab</h1>
        <p style={{ margin: '8px 0 0', opacity: 0.7, fontSize: 14 }}>
          {labMode === 'solo'
            ? 'Solo masturbation — dampened self-stim; fantasy from erotic memory restores mental heat.'
            : 'Encounter sandbox — player drives the proactive partner. Wrong intensity / region / intimacy should be able to spoil the beat.'}
        </p>
        {combatHandoffBanner ? (
          <div
            style={{
              margin: '12px auto 0',
              maxWidth: 640,
              padding: '8px 12px',
              borderRadius: 8,
              border: '1px solid rgba(244,114,182,0.45)',
              background: 'rgba(244,114,182,0.12)',
              fontSize: 13,
              textAlign: 'left',
            }}
          >
            {combatHandoffBanner}{' '}
            <button
              type="button"
              style={{ ...navBtn, padding: '2px 8px', fontSize: 11 }}
              onClick={() => setCombatHandoffBanner(null)}
            >
              Dismiss
            </button>
          </div>
        ) : null}
        <div
          style={{
            display: 'inline-flex',
            gap: 8,
            marginTop: 12,
            padding: 4,
            borderRadius: 10,
            background: 'rgba(255,255,255,0.06)',
          }}
        >
          <button
            type="button"
            onClick={() => setLabMode('partnered')}
            style={{
              ...navBtn,
              background:
                labMode === 'partnered'
                  ? 'rgba(244,114,182,0.35)'
                  : 'transparent',
            }}
          >
            Partnered
          </button>
          <button
            type="button"
            onClick={() => setLabMode('solo')}
            style={{
              ...navBtn,
              background:
                labMode === 'solo' ? 'rgba(167,139,250,0.35)' : 'transparent',
            }}
          >
            Solo
          </button>
          {labMode === 'partnered' ? (
            <button
              type="button"
              onClick={() => setReactionsEnabled((v) => !v)}
              style={{
                ...navBtn,
                background: reactionsEnabled
                  ? 'rgba(52,211,153,0.28)'
                  : 'transparent',
              }}
              title="On recipient orgasm during penetration, enqueue orifice clench on the penetrator (role-flipped resolve)"
            >
              Reactions {reactionsEnabled ? 'on' : 'off'}
            </button>
          ) : null}
          {labMode === 'partnered' && recipient?.sex === 'F' ? (
            <button
              type="button"
              onClick={cycleAnalPlugBand}
              style={{
                ...navBtn,
                background:
                  analPlugBand !== 'off'
                    ? 'rgba(251,146,60,0.3)'
                    : 'transparent',
              }}
              title="Cycle durable anal plug: off → S → M → L → off (removal surges unless HK chest-down open)"
            >
              Anal plug {analPlugBand === 'off' ? 'off' : analPlugBand}
              {recipient.lewdStats.dynamic.analPlug ? ' · in' : ''}
            </button>
          ) : null}
        </div>
        {labMode === 'partnered' && reactionsEnabled ? (
          <p style={{ margin: '8px 0 0', fontSize: 12, opacity: 0.65 }}>
            Contact:{' '}
            {(() => {
              const c = penetrationContactFromChannels(channels);
              return c ? formatPenetrationContact(c) : 'no penetrative thrust/grind';
            })()}
          </p>
        ) : null}
      </header>

      {labMode === 'solo' && recipient ? (
        <section
          style={{
            ...cardStyle,
            maxWidth: 1100,
            margin: '0 auto 16px',
            borderColor: 'rgba(167,139,250,0.35)',
          }}
        >
          <h2 style={{ margin: '0 0 10px', fontSize: '1.1rem', color: '#c4b5fd' }}>
            Solo · masturbation
          </h2>
          <p style={{ margin: '0 0 12px', fontSize: 13, opacity: 0.75, lineHeight: 1.45 }}>
            Self-stim physio ×{LEWD_TUNING.masturbation.selfPhysioMult} · blank-mind psych ×
            {LEWD_TUNING.masturbation.soloPsychMult}. Fantasy restores mental eroticism from
            relationship × remembered act intimacy × freshness (physio stays dampened).
            Recipient cast row is the masturbator; channels are self-touch.
          </p>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 12,
              alignItems: 'flex-end',
              marginBottom: 12,
            }}
          >
            <label style={{ fontSize: 12, opacity: 0.8 }}>
              Lab clock (h)
              <input
                type="number"
                value={labClockHours}
                onChange={(e) => {
                  const v = Number(e.target.value) || 0;
                  setLabClockHours(v);
                  setRecipient(advanceEroticMemory(recipient, v));
                }}
                style={{ ...selectStyle, width: 90, display: 'block', marginTop: 4 }}
              />
            </label>
            <button type="button" style={navBtn} onClick={() => ageSoloMemory(6)}>
              Age +6h
            </button>
            <button type="button" style={navBtn} onClick={() => ageSoloMemory(24)}>
              Age +24h
            </button>
            <button type="button" style={navBtn} onClick={clearSoloMemory}>
              Clear memory
            </button>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 12,
              marginBottom: 12,
            }}
          >
            <div>
              <div style={{ fontSize: 12, opacity: 0.65, marginBottom: 6 }}>
                Seed erotic memory
              </div>
              <label style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
                Kind
                <select
                  value={seedMemoryKind}
                  onChange={(e) =>
                    setSeedMemoryKind(e.target.value as 'participated' | 'witnessed')
                  }
                  style={{ ...selectStyle, display: 'block', marginTop: 4 }}
                >
                  <option value="participated">participated</option>
                  <option value="witnessed">witnessed</option>
                </select>
              </label>
              <label style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
                About
                <select
                  value={seedMemoryPartnerId}
                  onChange={(e) => setSeedMemoryPartnerId(e.target.value)}
                  style={{ ...selectStyle, display: 'block', marginTop: 4 }}
                >
                  {cast.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
                Act intimacy {seedMemoryIntimacy.toFixed(1)}
                <input
                  type="range"
                  min={1}
                  max={10}
                  step={0.1}
                  value={seedMemoryIntimacy}
                  onChange={(e) => setSeedMemoryIntimacy(Number(e.target.value))}
                  style={{ width: '100%', display: 'block', marginTop: 4 }}
                />
              </label>
              <button type="button" style={navBtn} onClick={seedSoloMemory}>
                Seed memory
              </button>
            </div>
            <div>
              <div style={{ fontSize: 12, opacity: 0.65, marginBottom: 6 }}>
                Fantasy focus
              </div>
              <label style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
                Memory
                <select
                  value={fantasyMemoryId}
                  onChange={(e) => {
                    setFantasyMemoryId(e.target.value);
                    setFantasyOverrideOn(false);
                  }}
                  style={{ ...selectStyle, display: 'block', marginTop: 4 }}
                  disabled={fantasyOverrideOn}
                >
                  <option value="none">None (blank mind)</option>
                  {listFantasyCandidates(recipient, labClockHours).map((m) => (
                    <option key={m.id} value={m.id}>
                      {formatEroticMemoryLabel(m, Object.fromEntries(cast.map((u) => [u.id, u.name])))} ·{' '}
                      {(m.freshness01 * 100).toFixed(0)}%
                    </option>
                  ))}
                </select>
              </label>
              <label
                style={{
                  fontSize: 12,
                  display: 'flex',
                  gap: 8,
                  alignItems: 'center',
                  marginBottom: 6,
                }}
              >
                <input
                  type="checkbox"
                  checked={fantasyOverrideOn}
                  onChange={(e) => setFantasyOverrideOn(e.target.checked)}
                />
                Lab override (ignore memory list)
              </label>
              {fantasyOverrideOn ? (
                <>
                  <label style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
                    Partner
                    <select
                      value={fantasyOverridePartnerId}
                      onChange={(e) => setFantasyOverridePartnerId(e.target.value)}
                      style={{ ...selectStyle, display: 'block', marginTop: 4 }}
                    >
                      {cast.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
                    Kind
                    <select
                      value={fantasyOverrideKind}
                      onChange={(e) =>
                        setFantasyOverrideKind(
                          e.target.value as 'participated' | 'witnessed'
                        )
                      }
                      style={{ ...selectStyle, display: 'block', marginTop: 4 }}
                    >
                      <option value="participated">participated</option>
                      <option value="witnessed">witnessed</option>
                    </select>
                  </label>
                  <label style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
                    Imagined intimacy {fantasyOverrideIntimacy.toFixed(1)}
                    <input
                      type="range"
                      min={1}
                      max={10}
                      step={0.1}
                      value={fantasyOverrideIntimacy}
                      onChange={(e) =>
                        setFantasyOverrideIntimacy(Number(e.target.value))
                      }
                      style={{ width: '100%', display: 'block', marginTop: 4 }}
                    />
                  </label>
                </>
              ) : null}
              {(() => {
                const f = scoreMasturbationFantasy(
                  recipient,
                  soloFantasyFocus(),
                  labClockHours,
                  relGraph,
                  unitsByIdForFantasy()
                );
                return (
                  <div style={{ fontSize: 12, lineHeight: 1.5, opacity: 0.85 }}>
                    Preview: {f.label}
                    <br />
                    fantasy {(f.fantasy01 * 100).toFixed(0)}% · rel{' '}
                    {(f.relationship01 * 100).toFixed(0)}% · intimacy01{' '}
                    {f.intimacy01.toFixed(2)} · fresh {(f.freshness01 * 100).toFixed(0)}%
                    {f.orientationMult < 1
                      ? ` · orient ×${f.orientationMult}`
                      : ''}
                  </div>
                );
              })()}
            </div>
          </div>
          <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 8 }}>
            Memories ({(recipient.lewdStats.dynamic.eroticMemory ?? []).length})
          </div>
          <ul style={{ margin: '0 0 12px', paddingLeft: 18, fontSize: 12, lineHeight: 1.45 }}>
            {(recipient.lewdStats.dynamic.eroticMemory ?? []).length === 0 ? (
              <li style={{ opacity: 0.55 }}>None — seed or climax in Partnered mode</li>
            ) : (
              (recipient.lewdStats.dynamic.eroticMemory ?? []).map((m) => (
                <li key={m.id}>
                  {formatEroticMemoryLabel(
                    m,
                    Object.fromEntries(cast.map((u) => [u.id, u.name]))
                  )}{' '}
                  · fresh{' '}
                  {(eroticMemoryFreshness01(m, labClockHours) * 100).toFixed(0)}%
                </li>
              ))
            )}
          </ul>
          {performButton()}
        </section>
      ) : null}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 16,
          maxWidth: 1100,
          margin: '0 auto 16px',
        }}
        className="lewd-lab-layout"
      >
        <section style={cardStyle}>
          <h2 style={{ margin: '0 0 10px', fontSize: '1.1rem', color: '#f9a8d4' }}>
            {labMode === 'solo' ? 'Masturbator (recipient)' : 'Pairing'}
          </h2>
          <label style={{ fontSize: 12, opacity: 0.75, display: 'block', marginBottom: 10 }}>
            Proactive (player-driven)
            <select
              value={proactiveId}
              onChange={(e) => setProactiveId(e.target.value)}
              style={{ ...selectStyle, marginTop: 4 }}
            >
              {cast.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.sex})
                </option>
              ))}
            </select>
          </label>
          <label style={{ fontSize: 12, opacity: 0.75, display: 'block', marginBottom: 10 }}>
            Recipient
            <select
              value={recipientId}
              onChange={(e) => setRecipientId(e.target.value)}
              style={{ ...selectStyle, marginTop: 4 }}
            >
              {cast.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.sex})
                </option>
              ))}
            </select>
          </label>
          {pairingBlocked ? (
            <p style={{ margin: '0 0 10px', fontSize: 12, color: '#fda4af' }}>
              M→M erotic content is design-gated (hard block).
            </p>
          ) : !nativeDesireOk ? (
            <p style={{ margin: '0 0 10px', fontSize: 12, color: '#fcd34d' }}>
              Soft F→F path — not native attraction yet. Desire capped at{' '}
              {desireSoftCap}
              {recipientOrientResist > 0.05
                ? ` · psych resist ${recipientOrientResist.toFixed(2)}`
                : ' · closeness already eased psych resistance'}
              . Skinship can keep chipping; Whitefeather / attractedToGirls opens fully.
            </p>
          ) : (
            <p style={{ margin: '0 0 10px', fontSize: 12, opacity: 0.6 }}>
              Desire open · recipient lust{' '}
              {Math.round(recipient?.lewdStats.dynamic.lust ?? 0)} · libido{' '}
              {recipient?.lewdStats.static.libido}
              {recipient?.lewdStats.static.whitewing ? ' · Whitewing' : ''}
              {recipient?.lewdStats.static.whitefeather ? ' · Whitefeather' : ''}
            </p>
          )}

          <h3 style={{ margin: '0 0 6px', fontSize: 11, opacity: 0.65, letterSpacing: 0.4 }}>
            RECIPIENT → PROACTIVE BOND
          </h3>
          <p style={{ margin: '0 0 8px', fontSize: 11, opacity: 0.55 }}>
            {recipient?.name}→{proactive?.name}: trust {bond.trust} · affection {bond.affection} ·
            desire {bond.desire} · warmth {bond.warmth} · heat {bond.desireHeat} · budget{' '}
            <strong>{bondBudget.toFixed(0)}</strong>
            {meltCredit > 0 ? ` · melt +${meltCredit.toFixed(0)}` : ''}
            {alcoholCredit > 0.5
              ? ` · BAC inhib +${alcoholCredit.toFixed(0)}`
              : ''}
            {` · coax ${coaxAffinity.toFixed(2)}`}
            {recipientOrientResist > 0.05
              ? ` · resist ${recipientOrientResist.toFixed(2)}`
              : ''}
          </p>
          {recipient && alcoholInhib ? (
            <p style={{ margin: '0 0 8px', fontSize: 11, opacity: 0.5 }}>
              BAC {alcoholInhib.bac.toFixed(3)} · stage{' '}
              {recipient.socialStats.dynamic.intoxicationStage} · onset{' '}
              {alcoholInhib.onset.toFixed(3)} · gain {alcoholInhib.gain.toFixed(0)} ·
              temper ×{alcoholInhib.temperamentMult.toFixed(2)}
            </p>
          ) : null}
          {giverPreview && proactive ? (
            <p style={{ margin: '0 0 8px', fontSize: 11, opacity: 0.55 }}>
              Giver push: {giverPreview.pushReadiness} · partner hold{' '}
              <strong>{giverPreview.partnerHold}</strong> · slack{' '}
              {giverPreview.partnerSlack >= 0 ? '+' : ''}
              {giverPreview.partnerSlack.toFixed(0)} (budget{' '}
              {giverPreview.partnerBudget.toFixed(0)} vs need{' '}
              {giverPreview.partnerNeed.toFixed(0)}) · regard{' '}
              {effectivePartnerRegard(proactive).toFixed(1)}
              {liquidCourage01(proactive) > 0.05
                ? ` · liquid courage ${liquidCourage01(proactive).toFixed(2)}`
                : ''}{' '}
              · will {giverPreview.pushWillingness.toFixed(2)}
              {physicalAttract
                ? ` · phys ${physicalAttract.score.toFixed(1)} (face ${(physicalAttract.face01 * 10).toFixed(1)} hair ${(physicalAttract.hair01 * 10).toFixed(1)} body ${(physicalAttract.body01 * 10).toFixed(1)} ht ${(physicalAttract.height01 * 10).toFixed(1)})`
                : recipient
                  ? ` · clothing allure ${recipient.lewdStats.static.allure}`
                  : ''}
            </p>
          ) : null}
          {!giverPreview && physicalAttract ? (
            <p style={{ margin: '0 0 8px', fontSize: 11, opacity: 0.55 }}>
              Physical attraction (giver→recv): {physicalAttract.score.toFixed(1)}
              /10 · face {(physicalAttract.face01 * 10).toFixed(1)} · hair{' '}
              {(physicalAttract.hair01 * 10).toFixed(1)} · body{' '}
              {(physicalAttract.body01 * 10).toFixed(1)} · height{' '}
              {(physicalAttract.height01 * 10).toFixed(1)} · clothing allure{' '}
              {recipient?.lewdStats.static.allure ?? '—'}
            </p>
          ) : null}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
            {listNonHostileBondPresets().map((p) => (
              <button
                key={p.id}
                type="button"
                title={p.blurb}
                style={smallBtn}
                onClick={() => applyBondPreset(p.id)}
              >
                {p.label}
              </button>
            ))}
            <span style={{ opacity: 0.4, fontSize: 11, alignSelf: 'center' }}>· recv BAC</span>
            <button type="button" style={smallBtn} onClick={() => applyRecipientBac(0)}>
              Sober
            </button>
            <button type="button" style={smallBtn} onClick={() => applyRecipientBac(0.03)}>
              Buzzed
            </button>
            <button type="button" style={smallBtn} onClick={() => applyRecipientBac(0.06)}>
              Tipsy
            </button>
            <button type="button" style={smallBtn} onClick={() => applyRecipientBac(0.1)}>
              Drunk
            </button>
            <button type="button" style={smallBtn} onClick={() => applyRecipientBac(0.18)}>
              Wasted
            </button>
            <span style={{ opacity: 0.4, fontSize: 11, alignSelf: 'center' }}>· giver BAC</span>
            <button type="button" style={smallBtn} onClick={() => applyUnitBac('proactive', 0)}>
              Sober
            </button>
            <button type="button" style={smallBtn} onClick={() => applyUnitBac('proactive', 0.06)}>
              Tipsy
            </button>
            <button type="button" style={smallBtn} onClick={() => applyUnitBac('proactive', 0.12)}>
              Drunk
            </button>
          </div>
          {recipientToProactive && recipient && proactive ? (
            <div style={{ fontSize: 11, opacity: 0.75 }}>
              {(
                [
                  ['trust', 'Trust'],
                  ['affection', 'Affection'],
                  ['desire', 'Desire'],
                ] as const
              ).map(([id, label]) => (
                <label
                  key={id}
                  style={{ display: 'block', marginBottom: 6 }}
                >
                  {label} {Math.round(recipientToProactive.longTerm[id])}
                  <input
                    type="range"
                    min={0}
                    max={id === 'desire' ? Math.max(1, desireSoftCap) : 100}
                    value={recipientToProactive.longTerm[id]}
                    disabled={id === 'desire' && desireSoftCap <= 0}
                    onChange={(e) =>
                      setRelGraph((prev) =>
                        setLongTerm(
                          prev,
                          recipient,
                          proactive,
                          id,
                          Number(e.target.value)
                        )
                      )
                    }
                    style={{ width: '100%', display: 'block' }}
                  />
                </label>
              ))}
            </div>
          ) : null}
        </section>

        <section style={cardStyle}>
          <h2 style={{ margin: '0 0 10px', fontSize: '1.1rem', color: '#f9a8d4' }}>
            Encounter meters
          </h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 14,
              marginBottom: 12,
            }}
            className="lewd-meters-split"
          >
            <div>
              <h3 style={{ margin: '0 0 8px', fontSize: 12, opacity: 0.7, letterSpacing: 0.4 }}>
                RECIPIENT · {recipient?.name ?? '—'}
              </h3>
              <Meter label="Arousal" value={encounter.arousal} max={100} color="#f472b6" />
              <Meter label="Edge" value={encounter.edge} max={100} color="#fb7185" />
              <Meter
                label="Body (phys)"
                value={encounter.discomfortPhys ?? encounter.discomfort}
                max={100}
                color="#fb923c"
              />
              <Meter
                label="Mind (psych)"
                value={encounter.discomfortPsych ?? encounter.discomfort}
                max={100}
                color="#fbbf24"
              />
              <div style={{ fontSize: 11, opacity: 0.65 }}>
                Climaxes {encounter.climaxCount} · recv ×{encounter.receptivity.toFixed(2)}
                {' · '}
                mind {mindBand}
                {' · '}
                coaxFloor {coaxFloor.toFixed(2)}
                {' · '}
                tip-block ≥{LEWD_TUNING.encounter.psychContinuum.overwhelm}
                {(encounter.orgasmSecondsRemaining ?? 0) > 0.05
                  ? ` · hypersens ${encounter.orgasmSecondsRemaining!.toFixed(0)}s`
                  : ''}
                {recipient?.sex === 'M'
                  ? ` · erection ${Math.round((encounter.erection01 ?? 0) * 100)}%`
                  : ''}
                {recipient?.sex === 'M' &&
                (encounter.refractorySecondsRemaining ?? 0) > 0
                  ? ` · refractory ${encounter.refractorySecondsRemaining.toFixed(0)}s`
                  : ''}
              </div>
              {recipient?.sex === 'M' ? (
                <>
                  <Meter
                    label="Erection"
                    value={(encounter.erection01 ?? 0) * 100}
                    max={100}
                    color="#93c5fd"
                  />
                  <p style={{ margin: '4px 0 0', fontSize: 11, opacity: 0.65 }}>
                    {(() => {
                      const w = describeUnderwearWetness(recipient);
                      return w.size === 'none'
                        ? 'underwear dry'
                        : `underwear ${w.label}`;
                    })()}
                  </p>
                </>
              ) : null}
              {recipient?.sex === 'F' ? (
                <>
                  <Meter
                    label="Anal dilation"
                    value={
                      (readOrificePlayFromEncounter(encounter).anal?.dilation01 ??
                        0) * 100
                    }
                    max={100}
                    color="#fdba74"
                  />
                  <Meter
                    label="Anal raw"
                    value={
                      (readOrificePlayFromEncounter(encounter).anal?.raw01 ?? 0) *
                      100
                    }
                    max={100}
                    color="#f87171"
                  />
                  <Meter
                    label="Vaginal dilation"
                    value={
                      (readOrificePlayFromEncounter(encounter).vagina
                        ?.dilation01 ?? 0) * 100
                    }
                    max={100}
                    color="#f9a8d4"
                  />
                  <Meter
                    label="Vaginal raw"
                    value={
                      (readOrificePlayFromEncounter(encounter).vagina?.raw01 ??
                        0) * 100
                    }
                    max={100}
                    color="#fb7185"
                  />
                  <p style={{ margin: '4px 0 0', fontSize: 11, opacity: 0.65 }}>
                    {(() => {
                      const anus = blendOrificeSlick(
                        recipient.lewdStats.dynamic.orificeSlick?.anus
                      );
                      const vagina = blendOrificeSlick(
                        recipient.lewdStats.dynamic.orificeSlick?.vagina
                      );
                      const cleavage = blendOrificeSlick(
                        recipient.lewdStats.dynamic.orificeSlick?.cleavage
                      );
                      const thighGap = blendOrificeSlick(
                        recipient.lewdStats.dynamic.orificeSlick?.thighGap
                      );
                      const play = readOrificePlayFromEncounter(encounter);
                      const held = play.anal?.heldInsertable
                        ? ` · plug ${play.anal.heldInsertable.sizeClass}`
                        : '';
                      const analTorn =
                        play.anal?.tornThisEncounter ||
                        play.anal?.analTornThisEncounter
                          ? ' · anal torn'
                          : '';
                      const vagTorn = play.vagina?.tornThisEncounter
                        ? ' · vaginal torn'
                        : '';
                      const anusHp = recipient.combatStats.itemizedHealth.anus;
                      const groinHp = recipient.combatStats.itemizedHealth.groin;
                      const anusHpNote =
                        anusHp.health < 0.999
                          ? ` · anus HP ${(anusHp.health * 100).toFixed(0)}%`
                          : '';
                      const groinHpNote =
                        groinHp.health < 0.999
                          ? ` · groin HP ${(groinHp.health * 100).toFixed(0)}%`
                          : '';
                      return `anal slick ${(anus.wet01 * 100).toFixed(0)}% q${(anus.quality01 * 100).toFixed(0)}${held}${analTorn}${anusHpNote} · vag slick ${(vagina.wet01 * 100).toFixed(0)}% q${(vagina.quality01 * 100).toFixed(0)}${vagTorn}${groinHpNote} · cleavage ${(cleavage.wet01 * 100).toFixed(0)}% q${(cleavage.quality01 * 100).toFixed(0)} · thighGap ${(thighGap.wet01 * 100).toFixed(0)}% q${(thighGap.quality01 * 100).toFixed(0)}`;
                    })()}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (!recipient) return;
                      setRecipient(clearAnalSlick(recipient));
                      pushLog('Wiped anal slick (dry-entry test).');
                    }}
                    style={{ ...navBtn, marginTop: 6, fontSize: 11 }}
                  >
                    Wipe anal slick
                  </button>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 6,
                      marginTop: 6,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (!recipient) return;
                        const r = applyOrificeOil(
                          recipient,
                          'anus',
                          'oilRefined'
                        );
                        setRecipient(r.unit);
                        pushLog(`lube · ${r.note}`);
                      }}
                      style={{ ...navBtn, fontSize: 11 }}
                    >
                      Oil anus (refined)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!recipient) return;
                        const r = applyOrificeOil(
                          recipient,
                          'anus',
                          'oilImprovised'
                        );
                        setRecipient(r.unit);
                        pushLog(`lube · ${r.note}`);
                      }}
                      style={{ ...navBtn, fontSize: 11 }}
                    >
                      Oil anus (improvised)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!recipient) return;
                        const r = applyOrificeOil(
                          recipient,
                          'vagina',
                          'oilRefined'
                        );
                        setRecipient(r.unit);
                        pushLog(`lube · ${r.note}`);
                      }}
                      style={{ ...navBtn, fontSize: 11 }}
                    >
                      Oil vagina (refined)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!recipient) return;
                        const r = applyOrificeOil(
                          recipient,
                          'cleavage',
                          'oilRefined'
                        );
                        setRecipient(r.unit);
                        pushLog(`lube · ${r.note}`);
                      }}
                      style={{ ...navBtn, fontSize: 11 }}
                    >
                      Oil cleavage (refined)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!recipient) return;
                        const r = applyOrificeOil(
                          recipient,
                          'thighGap',
                          'oilRefined'
                        );
                        setRecipient(r.unit);
                        pushLog(`lube · ${r.note}`);
                      }}
                      style={{ ...navBtn, fontSize: 11 }}
                    >
                      Oil thigh gap (refined)
                    </button>
                  </div>
                </>
              ) : null}
            </div>
            <div>
              <h3 style={{ margin: '0 0 8px', fontSize: 12, opacity: 0.7, letterSpacing: 0.4 }}>
                PROACTIVE · {proactive?.name ?? '—'}
              </h3>
              <Meter
                label="Arousal"
                value={proactiveEncounter.arousal}
                max={100}
                color="#c084fc"
              />
              <Meter
                label="Edge"
                value={proactiveEncounter.edge}
                max={100}
                color="#a78bfa"
              />
              <Meter
                label="Body (phys)"
                value={
                  proactiveEncounter.discomfortPhys ?? proactiveEncounter.discomfort
                }
                max={100}
                color="#fb923c"
              />
              <Meter
                label="Mind (psych)"
                value={
                  proactiveEncounter.discomfortPsych ?? proactiveEncounter.discomfort
                }
                max={100}
                color="#fbbf24"
              />
              <div style={{ fontSize: 11, opacity: 0.65 }}>
                Climaxes {proactiveEncounter.climaxCount} · recv ×
                {proactiveEncounter.receptivity.toFixed(2)}
                {proactive?.sex === 'M'
                  ? ` · erection ${Math.round((proactiveEncounter.erection01 ?? 0) * 100)}%`
                  : ''}
                {proactive?.sex === 'M' &&
                (proactiveEncounter.refractorySecondsRemaining ?? 0) > 0
                  ? ` · refractory ${proactiveEncounter.refractorySecondsRemaining.toFixed(0)}s`
                  : ''}
              </div>
              {proactive?.sex === 'M' ? (
                <>
                  <Meter
                    label="Erection"
                    value={(proactiveEncounter.erection01 ?? 0) * 100}
                    max={100}
                    color="#93c5fd"
                  />
                  <p style={{ margin: '4px 0 0', fontSize: 11, opacity: 0.65 }}>
                    {(() => {
                      const w = describeUnderwearWetness(proactive);
                      return w.size === 'none'
                        ? 'underwear dry'
                        : `underwear ${w.label}`;
                    })()}
                  </p>
                </>
              ) : null}
            </div>
          </div>
          <div style={{ fontSize: 11, opacity: 0.55, marginBottom: 10 }}>
            Proactive orgasm / semen discharge stubs feed impregnation later. Male climax
            starts a refractory window (no new edge/orgasm). Erection tracks encounter
            arousal; precum beads a coin-capped damp unless he climaxes into under/underneath
            genital clothes. Cold push soft-gates deep acts.
          </div>
          <div style={{ marginBottom: 10 }}>{performButton()}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" style={smallBtn} onClick={() => onIdle(5)}>
              Idle 5s
            </button>
            <button type="button" style={smallBtn} onClick={() => onIdle(15)}>
              Idle 15s
            </button>
            <button type="button" style={smallBtn} onClick={onResetArousal}>
              Reset both
            </button>
          </div>

          {recipient?.sex === 'F' ? (
            <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid rgba(244,114,182,0.2)' }}>
              <h3 style={{ margin: '0 0 8px', fontSize: 12, opacity: 0.7, letterSpacing: 0.4 }}>
                RECIPIENT CYCLE
              </h3>
              {(() => {
                const h = hormonesForUnit(recipient);
                if (!h) return null;
                const len = recipient.lewdStats.static.ovulationCycleLength;
                const fertile = isInFertileWindow(h, len);
                const lustT = cycleLustTarget(recipient.lewdStats.static.libido, h);
                const body = bodilyStateFromHormones(h, len);
                const lustNow = recipient.lewdStats.dynamic.lust ?? 0;
                const soilCues = deriveSoilCues(recipient, {
                  posture: encounter.posture ?? 'standing',
                });
                const wet = feltWetness(body.wetness01, {
                  lust: lustNow,
                  orificeWet01: soilCues.vaginaSlick?.wet01 ?? 0,
                  lubricationRate01: body.lubricationRate01,
                });
                const wetCapPct = LEWD_TUNING.cycle.wetnessCap * 100;
                return (
                  <>
                    <p style={{ margin: '0 0 6px', fontSize: 12, opacity: 0.75 }}>
                      {formatCycleLabel(h, len)}
                      {fertile ? ' · fertile' : ''} · crest{' '}
                      {(body.fertileCrest01 * 100).toFixed(0)}% · lust→{lustT.toFixed(0)}
                    </p>
                    <p style={{ margin: '0 0 8px', fontSize: 11, opacity: 0.7, lineHeight: 1.4 }}>
                      Mucus <strong>{body.mucusKind}</strong> · floor{' '}
                      {(wet.cycleWetness * 100).toFixed(0)}% · orifice{' '}
                      {(wet.orificeWet01 * 100).toFixed(0)}% · felt{' '}
                      {(wet.feltWetness * 100).toFixed(0)}% · ready{' '}
                      {(wet.readiness01 * 100).toFixed(0)}%
                      {wet.oversaturated ? ' · oversat' : ''} · rate ×
                      {body.lubricationRate01.toFixed(2)} · genital sens ×
                      {body.genitalSensMult.toFixed(2)}
                      <br />
                      <span style={{ opacity: 0.85 }}>{body.blurb}</span>
                      <br />
                      <span style={{ opacity: 0.75 }}>
                        100% ready = penetration-ready felt slick (orifice comfort also uses
                        dilation × wet×quality). Arousal gates secretion; felt is floor + accumulation.
                      </span>
                    </p>
                    <Meter
                      label="Cycle ambient floor"
                      value={wet.cycleWetness * 100}
                      max={100}
                      color="#67e8f9"
                    />
                    <Meter
                      label="Vagina orifice slick"
                      value={wet.orificeWet01 * 100}
                      max={135}
                      color="#c4b5fd"
                    />
                    <Meter
                      label={`Felt wetness (ready@100 · cap ${wetCapPct.toFixed(0)})`}
                      value={wet.feltWetness * 100}
                      max={wetCapPct}
                      color={wet.oversaturated ? '#f472b6' : '#f9a8d4'}
                    />
                    <p
                      style={{
                        margin: '0 0 8px',
                        fontSize: 11,
                        opacity: 0.78,
                        lineHeight: 1.4,
                        color: '#f9a8d4',
                      }}
                    >
                      {describeFeltWetnessFlavor(wet.feltWetness)}
                    </p>
                    <p style={{ margin: '0 0 8px', fontSize: 11, opacity: 0.6, lineHeight: 1.4 }}>
                      Floor nudges +{(wet.arousalBoost * 100).toFixed(0)}%
                      {' · '}lust {lustNow.toFixed(0)} → +
                      {(wet.lustBoost * 100).toFixed(0)}%
                      {' · '}orifice → +{(wet.secretedFelt * 100).toFixed(0)}%
                      {' · '}enc A {encounter.arousal.toFixed(0)} gates secretion
                      {wet.desireMoodBoost > 0.001
                        ? ` · mood +${(wet.desireMoodBoost * 100).toFixed(0)}%`
                        : ''}
                    </p>
                    <p style={{ margin: '0 0 8px', fontSize: 11, opacity: 0.55 }}>
                      E {h.estrogen.toFixed(1)} · T {h.testosterone.toFixed(2)} · P{' '}
                      {h.progesterone.toFixed(1)}
                    </p>
                    <label
                      style={{
                        fontSize: 11,
                        opacity: 0.7,
                        display: 'block',
                        marginBottom: 8,
                      }}
                    >
                      Posture (cloth drip routing)
                      <select
                        value={encounter.posture ?? 'standing'}
                        onChange={(e) =>
                          setEncounter({
                            ...encounter,
                            posture: e.target.value as EncounterPosture,
                          })
                        }
                        style={{
                          ...selectStyle,
                          marginTop: 3,
                          display: 'block',
                          width: '100%',
                        }}
                      >
                        <option value="standing">Standing — thigh run possible</option>
                        <option value="seated">Seated — pool on seat</option>
                        <option value="kneeling">
                          Kneeling — thigh runoff (not seat pool)
                        </option>
                        <option value="lying">Lying — pool on seat</option>
                        <option value="handsKnees">
                          Hands &amp; knees — runoff toward knees
                        </option>
                        <option value="sideLying">
                          Side-lying — seat + lower thigh
                        </option>
                        <option value="mounted">
                          Mounted / cowgirl — partner crotch drip
                        </option>
                      </select>
                    </label>
                    <label
                      style={{
                        fontSize: 11,
                        opacity: 0.7,
                        display: 'block',
                        marginBottom: 8,
                      }}
                    >
                      Expression (stim voice)
                      <select
                        value={expressionFrame}
                        onChange={(e) =>
                          setExpressionFrame(
                            e.target.value as StimExpressionFrame
                          )
                        }
                        style={{
                          ...selectStyle,
                          marginTop: 3,
                          display: 'block',
                          width: '100%',
                        }}
                      >
                        <option value="private">
                          Private — free to show need
                        </option>
                        <option value="discreetAudience">
                          Discreet — hide heat (audience nearby)
                        </option>
                      </select>
                    </label>
                    {(() => {
                      const cues = deriveSoilCues(recipient, {
                        posture: encounter.posture ?? 'standing',
                      });
                      const w = cues.wetness;
                      return (
                        <div style={{ margin: '0 0 8px', fontSize: 11, color: '#fcd34d' }}>
                          <div>
                            Cloth · {cues.summary}
                            {cues.wantsBath ? ' · bathe?' : ''}
                          </div>
                          {w.size !== 'none' ? (
                            <div style={{ marginTop: 4, opacity: 0.9, lineHeight: 1.4, color: '#f9a8d4' }}>
                              <strong>
                                {w.size}
                              </strong>
                              {' · '}
                              {w.contents === 'arousalOnly'
                                ? 'feminine arousal only'
                                : w.contents === 'mixed'
                                  ? 'semen + feminine arousal'
                                  : w.contents === 'semenDominant'
                                    ? 'semen-dominant'
                                    : w.contents}
                              {' · '}
                              {w.freshness}
                              <br />
                              <span style={{ opacity: 0.85 }}>{w.flavor}</span>
                            </div>
                          ) : null}
                          {cues.underwearRegions.length > 0 ? (
                            <div style={{ marginTop: 4, opacity: 0.85, lineHeight: 1.4 }}>
                              Panty ·{' '}
                              {cues.underwearRegions
                                .map((r) => {
                                  const where =
                                    r.region === 'rearGusset'
                                      ? 'rear gusset'
                                      : r.region === 'seat'
                                        ? 'seat'
                                        : r.region === 'crotchCoin'
                                          ? 'coin'
                                          : r.region === 'crotchPalm'
                                            ? 'palm'
                                            : r.region === 'crotchPanel'
                                              ? 'panel'
                                              : r.region;
                                  return `${where} ${r.label} · ${r.rateLabel}`;
                                })
                                .join(' · ')}
                            </div>
                          ) : null}
                          {cues.legRegions.length > 0 ? (
                            <div style={{ marginTop: 4, opacity: 0.85, lineHeight: 1.4 }}>
                              Outer ·{' '}
                              {cues.legRegions
                                .map((r) => {
                                  const where =
                                    r.region === 'seat'
                                      ? 'seat'
                                      : r.region === 'innerThigh'
                                        ? 'inner thigh'
                                        : r.region === 'rearGusset'
                                          ? 'rear gusset'
                                          : 'crotch';
                                  const rate =
                                    r.region === 'crotch'
                                      ? ''
                                      : ` · ${r.rateLabel}`;
                                  return `${where} ${r.label}${rate}`;
                                })
                                .join(' · ')}
                            </div>
                          ) : null}
                          {cues.skinRegions.length > 0 ? (
                            <div
                              style={{
                                marginTop: 4,
                                opacity: 0.9,
                                lineHeight: 1.4,
                                color: '#fda4af',
                              }}
                            >
                              Skin ·{' '}
                              {cues.skinRegions
                                .filter(
                                  (r) =>
                                    r.feel === 'tacky' ||
                                    r.region === 'crotch' ||
                                    !!r.rangeLabel ||
                                    r.region === 'seat'
                                )
                                .map((r) => {
                                  const where =
                                    r.region === 'thighInner'
                                      ? 'inner thigh'
                                      : r.region === 'calf'
                                        ? 'calf'
                                        : r.region === 'seat'
                                          ? 'seat'
                                          : 'crotch';
                                  if (r.feel === 'tacky') {
                                    return `${where} smear ${r.label}`;
                                  }
                                  if (r.rangeLabel) {
                                    return `${r.label} ${r.rangeLabel}`;
                                  }
                                  return `${where} ${r.label}`;
                                })
                                .join(' · ')}
                            </div>
                          ) : null}
                          {cues.analVergeWet || cues.analVergeLabel ? (
                            <div
                              style={{
                                marginTop: 4,
                                opacity: 0.9,
                                lineHeight: 1.4,
                                color: '#c4b5fd',
                              }}
                            >
                              Anal verge ·{' '}
                              {cues.analVergeWet
                                ? `${(cues.analVergeWet01 * 100).toFixed(0)}%`
                                : 'trace'}
                              {cues.analVergeLabel
                                ? ` · ${cues.analVergeLabel}`
                                : ''}
                            </div>
                          ) : null}
                          {cues.vaginaSlick ? (
                            <div
                              style={{
                                marginTop: 4,
                                opacity: 0.9,
                                lineHeight: 1.4,
                                color: '#e9d5ff',
                              }}
                            >
                              Vagina slick · {cues.vaginaSlick.label}
                              {cues.vaginaSlick.layers.length > 1
                                ? ` · layers ${cues.vaginaSlick.layers
                                    .map(
                                      (l) =>
                                        `${l.kind} ${(l.amount01 * 100).toFixed(0)}%`
                                    )
                                    .join(', ')}`
                                : ''}
                            </div>
                          ) : null}
                          {cues.anusSlick ? (
                            <div
                              style={{
                                marginTop: 4,
                                opacity: 0.9,
                                lineHeight: 1.4,
                                color: '#a5b4fc',
                              }}
                            >
                              Anus slick · {cues.anusSlick.label}
                              {cues.anusSlick.layers.length > 1
                                ? ` · layers ${cues.anusSlick.layers
                                    .map(
                                      (l) =>
                                        `${l.kind} ${(l.amount01 * 100).toFixed(0)}%`
                                    )
                                    .join(', ')}`
                                : ''}
                            </div>
                          ) : null}
                          {cues.narratives.length > 0 ? (
                            <div
                              style={{
                                marginTop: 4,
                                opacity: 0.8,
                                lineHeight: 1.45,
                                color: '#fbcfe8',
                                fontStyle: 'italic',
                              }}
                            >
                              {cues.narratives.map((n, i) => (
                                <div key={`${i}-${n.slice(0, 24)}`}>{n}</div>
                              ))}
                            </div>
                          ) : null}
                          <div style={{ marginTop: 6, fontSize: 11, color: '#c4b5fd' }}>
                            Repro · {describeReproduction(recipient)}
                          </div>
                        </div>
                      );
                    })()}
                    <label style={{ fontSize: 11, opacity: 0.65, display: 'block', marginBottom: 8 }}>
                      Cycle day {Math.floor(h.day) + 1}
                      <input
                        type="range"
                        min={0}
                        max={Math.max(1, len * 24 - 1)}
                        value={Math.round(h.hour)}
                        onChange={(e) => {
                          const hour = Number(e.target.value);
                          const prevHour =
                            recipient.lewdStats.dynamic.ovulationCycleCurrent ?? 0;
                          const wrapped = wrapCycleHour(hour, len);
                          const nextH = withHormoneSwing(
                            calcHormones(wrapped, len),
                            recipient.lewdStats.static.hormoneSwing
                          );
                          let nextUnit = {
                            ...recipient,
                            lewdStats: {
                              ...recipient.lewdStats,
                              dynamic: {
                                ...recipient.lewdStats.dynamic,
                                ovulationCycleCurrent: wrapped,
                                lust: cycleLustTarget(
                                  recipient.lewdStats.static.libido,
                                  nextH
                                ),
                              },
                            },
                          };
                          // Scrubbing across ovulation release still spawns an ovum.
                          const deltaHrs = Math.max(
                            0.01,
                            Math.abs(wrapped - prevHour)
                          );
                          nextUnit = advanceReproduction(nextUnit, deltaHrs, {
                            prevCycleHour: prevHour,
                          }).unit;
                          setRecipient(nextUnit);
                        }}
                        style={{ width: '100%', display: 'block', marginTop: 4 }}
                      />
                    </label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {[1, 6, 24, 72].map((hrs) => (
                        <button
                          key={hrs}
                          type="button"
                          style={smallBtn}
                          onClick={() => {
                            const prevHour =
                              recipient.lewdStats.dynamic.ovulationCycleCurrent ?? 0;
                            const r = advanceFemalePhysiology(recipient, hrs);
                            const lusted = advanceStandingLust(r.unit, hrs);
                            const repro = advanceReproduction(lusted.unit, hrs, {
                              prevCycleHour: prevHour,
                            });
                            const soiled = advanceFluidSoil(repro.unit, hrs);
                            setRecipient(soiled);
                            const cues = deriveSoilCues(soiled);
                            const reproNote = [
                              repro.ovumSpawned ? 'ovum released' : '',
                              repro.conceived ? repro.conceptionNote : '',
                              describeReproduction(soiled),
                            ]
                              .filter(Boolean)
                              .join(' · ');
                            pushLog(
                              `Recipient +${hrs}h → ${r.hormones ? formatCycleLabel(r.hormones, len) : '?'} · lust ${lusted.lustFrom.toFixed(0)}→${lusted.lustTo.toFixed(0)} (→${lusted.lustTarget.toFixed(0)}) · soil ${cues.summary} · ${reproNote}`
                            );
                          }}
                        >
                          +{hrs}h cycle
                        </button>
                      ))}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                      <button
                        type="button"
                        style={smallBtn}
                        onClick={() => {
                          const cleaned = launderUnderwear(recipient);
                          setRecipient(cleaned);
                          const cues = deriveSoilCues(cleaned);
                          pushLog(
                            `${recipient.name} panties reset (laundry) → ${cues.summary}`
                          );
                        }}
                      >
                        Reset panties
                      </button>
                      <button
                        type="button"
                        style={smallBtn}
                        onClick={() => {
                          const cleaned = launderCrotchLayers(recipient);
                          setRecipient(cleaned);
                          const cues = deriveSoilCues(cleaned);
                          pushLog(
                            `${recipient.name} crotch layers cleaned (lab) → ${cues.summary}`
                          );
                        }}
                      >
                        Clean all crotch cloth
                      </button>
                    </div>
                  </>
                );
              })()}
            </div>
          ) : null}
        </section>
      </div>

      {recipient ? (
        <section
          style={{ ...cardStyle, maxWidth: 1100, margin: '0 auto 16px' }}
        >
          <h2 style={{ margin: '0 0 6px', fontSize: '1.1rem', color: '#f9a8d4' }}>
            Recipient gear · {recipient.name}
          </h2>
          <p style={{ margin: '0 0 10px', fontSize: 12, opacity: 0.65, lineHeight: 1.4 }}>
            Shared equip/unequip API — peel layers so clothing barriers drop for
            skin/orifice acts. Unequipped pieces stay owned (re-equip anytime).
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <button
              type="button"
              style={smallBtn}
              disabled={isStepping}
              onClick={() => onPeelOrder(UNDRESS_ORDER_TORSO, 'torso')}
            >
              Peel torso
            </button>
            <button
              type="button"
              style={smallBtn}
              disabled={isStepping}
              onClick={() => onPeelOrder(UNDRESS_ORDER_BOTTOM, 'bottom')}
            >
              Peel bottom
            </button>
            <button
              type="button"
              style={smallBtn}
              disabled={isStepping}
              onClick={() => {
                const bag = listUnequippedOwned({
                  unit: recipient,
                  itemsById,
                });
                if (bag.length === 0) {
                  pushLog('Nothing unequipped to re-equip.');
                  return;
                }
                let n = 0;
                for (const it of bag) {
                  const r = equipItem(
                    { unit: recipient, itemsById },
                    it.id
                  );
                  if (r.ok) n += 1;
                }
                syncRecipientGear();
                pushLog(`Re-equipped ${n} piece(s).`);
              }}
            >
              Re-equip all owned
            </button>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 12,
            }}
          >
            <div>
              <h3
                style={{
                  margin: '0 0 8px',
                  fontSize: 12,
                  opacity: 0.7,
                  letterSpacing: 0.4,
                }}
              >
                EQUIPPED
              </h3>
              {listEquipped({ unit: recipient, itemsById }).length === 0 ? (
                <p style={{ margin: 0, fontSize: 12, opacity: 0.55 }}>Bare.</p>
              ) : (
                <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                  {listEquipped({ unit: recipient, itemsById }).map(
                    ({ slot, item }) => (
                      <li
                        key={slot}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          marginBottom: 6,
                          fontSize: 12,
                        }}
                      >
                        <span>
                          <span style={{ opacity: 0.55 }}>{slot}</span> ·{' '}
                          {item.name}
                          {item.garmentState &&
                          Object.values(item.garmentState.displace ?? {}).some(
                            Boolean
                          )
                            ? ' · displaced'
                            : ''}
                        </span>
                        <button
                          type="button"
                          style={{ ...smallBtn, padding: '3px 8px', fontSize: 11 }}
                          disabled={isStepping}
                          onClick={() => onUnequipSlot(slot)}
                        >
                          Unequip
                        </button>
                      </li>
                    )
                  )}
                </ul>
              )}
            </div>
            <div>
              <h3
                style={{
                  margin: '0 0 8px',
                  fontSize: 12,
                  opacity: 0.7,
                  letterSpacing: 0.4,
                }}
              >
                OWNED · UNEQUIPPED
              </h3>
              {listUnequippedOwned({ unit: recipient, itemsById }).length ===
              0 ? (
                <p style={{ margin: 0, fontSize: 12, opacity: 0.55 }}>
                  None (everything worn or discarded).
                </p>
              ) : (
                <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                  {listUnequippedOwned({ unit: recipient, itemsById }).map(
                    (item) => (
                      <li
                        key={item.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          marginBottom: 6,
                          fontSize: 12,
                        }}
                      >
                        <span>
                          <span style={{ opacity: 0.55 }}>{item.slot}</span> ·{' '}
                          {item.name}
                        </span>
                        <button
                          type="button"
                          style={{ ...smallBtn, padding: '3px 8px', fontSize: 11 }}
                          disabled={isStepping}
                          onClick={() => onEquipOwned(item.id)}
                        >
                          Equip
                        </button>
                      </li>
                    )
                  )}
                </ul>
              )}
            </div>
          </div>
        </section>
      ) : null}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1.1fr 0.9fr',
          gap: 16,
          maxWidth: 1100,
          margin: '0 auto',
        }}
        className="lewd-lab-layout"
      >
        <section style={cardStyle}>
          <h2 style={{ margin: '0 0 6px', fontSize: '1.1rem', color: '#f9a8d4' }}>
            Channels (simultaneous)
          </h2>
          <p style={{ margin: '0 0 12px', fontSize: 12, opacity: 0.6 }}>
            Up to {MAX_LAB_CHANNELS} concurrent loci (engine max {LEWD_TUNING.channels.maxChannels}).
            Attention {attentionCost.toFixed(1)} / {LEWD_TUNING.channels.attentionBudget}
            {attentionCost > LEWD_TUNING.channels.attentionBudget ? ' — over budget (taxed)' : ''}.
          </p>

          {channels.map((ch, index) => {
            const acts = proactive
              ? actionsForActorPart(proactive.sex, ch.actorPart)
              : [];
            const targs = recipient
              ? validTargetsForAction(ch.actionId, recipient.sex)
              : [];
            const bit = recipient ? getLewdBit(recipient.sex, ch.targetPart) : null;
            const prefs = recipient?.lewdStats.itemizedLewd[ch.targetPart];
            const ero = bit ? erogenousRank(bit.sensitivity) : 0;
            const limb = attentionLimbForActorPart(ch.actorPart);
            const actionDef = getLewdAction(ch.actionId);
            const needA =
              actionDef && bit
                ? requiredArousalForAct(
                    actionDef.intimacy,
                    bit.intimacy,
                    bit.sensitivity,
                    { bondEase01: coaxAffinity }
                  )
                : 0;
            const intensityWarpPreview = (() => {
              if (!recipient || !prefs) return null;
              const maxI = prefs.maxIntensity ?? 8;
              const authored = prefs.prefIntensity ?? 3;
              const bruiseSev = maxBruiseOnParts(
                recipient.combatStats.itemizedHealth,
                lewdTargetToBodyParts(ch.targetPart)
              );
              const base = Math.max(
                LEWD_TUNING.intensityWarp.minPreferred,
                Math.min(
                  maxI,
                  authored -
                    bruiseSev * LEWD_TUNING.bruisePrefIntensityPenalty
                )
              );
              return warpedPreferredIntensity({
                basePreferred: base,
                maxIntensity: maxI,
                unit: recipient,
                encounterArousal: encounter.arousal,
              });
            })();
            return (
              <div
                key={`ch-${index}`}
                style={{
                  marginBottom: 14,
                  padding: '12px 12px 10px',
                  borderRadius: 10,
                  border: '1px solid rgba(244,114,182,0.22)',
                  background: 'rgba(0,0,0,0.22)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 8,
                    fontSize: 12,
                  }}
                >
                  <strong>
                    Channel {index + 1}{' '}
                    <span style={{ opacity: 0.55, fontWeight: 400 }}>({limb})</span>
                    {(ch.remainingSeconds ?? 0) <= 0 ? (
                      <span style={{ opacity: 0.55, fontWeight: 400 }}> · idle</span>
                    ) : (
                      <span style={{ opacity: 0.65, fontWeight: 400 }}>
                        {' '}
                        · {ch.remainingSeconds}s left
                      </span>
                    )}
                  </strong>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      style={smallBtn}
                      disabled={channels.length <= 1}
                      onClick={() => removeChannel(index)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
                <label style={{ fontSize: 11, opacity: 0.75, display: 'block', marginBottom: 8 }}>
                  Actor part
                  <select
                    value={ch.actorPart}
                    onChange={(e) => updateChannel(index, { actorPart: e.target.value })}
                    style={{ ...selectStyle, marginTop: 3 }}
                  >
                    {actorParts.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>
                <label style={{ fontSize: 11, opacity: 0.75, display: 'block', marginBottom: 8 }}>
                  Action
                  <select
                    value={ch.actionId}
                    onChange={(e) => updateChannel(index, { actionId: e.target.value })}
                    style={{ ...selectStyle, marginTop: 3 }}
                  >
                    {acts.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </label>
                <label style={{ fontSize: 11, opacity: 0.75, display: 'block', marginBottom: 8 }}>
                  Target
                  <select
                    value={ch.targetPart}
                    onChange={(e) => updateChannel(index, { targetPart: e.target.value })}
                    style={{ ...selectStyle, marginTop: 3 }}
                  >
                    {targs.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
                {bit && prefs ? (
                  <div style={{ fontSize: 11, opacity: 0.65, marginBottom: 8, lineHeight: 1.4 }}>
                    {bit.name}
                    {' '}
                    · pref {preferenceCaption(
                      effectivePreferenceForPart(
                        recipient,
                        ch.targetPart,
                        prefs.preference ?? 5
                      )
                    )}
                    {(() => {
                      const eff = effectivePreferenceForPart(
                        recipient,
                        ch.targetPart,
                        prefs.preference ?? 5
                      );
                      const authored = prefs.preference ?? 5;
                      const trust = getCoaxTrustLedger(recipient, 'anal').trust01;
                      return (
                        <>
                          {Math.abs(eff - authored) > 0.05 ? (
                            <span style={{ opacity: 0.85 }}>
                              {' '}
                              (authored {authored.toFixed(1)}
                              {trust > 0.01
                                ? ` · coax ${trust.toFixed(2)}`
                                : ''}
                              )
                            </span>
                          ) : null}
                          {eff < 5 ? (
                            <span style={{ color: '#fda4af' }}> · psych debt</span>
                          ) : null}
                        </>
                      );
                    })()}
                    {intensityWarpPreview ? (
                      <>
                        {' '}
                        · sweet spot {intensityWarpPreview.basePreferred.toFixed(1)}→
                        {intensityWarpPreview.preferredNow.toFixed(1)}
                        {' '}
                        (heat {(intensityWarpPreview.heat01 * 100).toFixed(0)}% · span +
                        {intensityWarpPreview.hotSpan.toFixed(1)})
                      </>
                    ) : (
                      <>
                        {' '}
                        · sweet spot {prefs.prefIntensity}
                      </>
                    )}
                    {' '}
                    · ceiling {prefs.maxIntensity} · ero {ero.toFixed(2)} · soft cap ~
                    {arousalSoftCapForErogenous(ero).toFixed(0)} · needs arousal ≥
                    {needA.toFixed(0)}
                    {encounter.arousal < needA ? (
                      <span style={{ color: '#fda4af' }}>
                        {' '}
                        (now {encounter.arousal.toFixed(0)} — unready)
                      </span>
                    ) : null}
                  </div>
                ) : null}
                <label
                  style={{ fontSize: 11, opacity: 0.75, display: 'block', marginBottom: 8 }}
                  title={intensityFlavorFor(ch.intensity).gloss}
                >
                  Intensity {intensityFlavorCaption(ch.intensity)}
                  {prefs ? (
                    <span style={{ opacity: 0.85 }}>
                      {ch.intensity > (prefs.maxIntensity ?? 10) ? (
                        <span style={{ color: '#fda4af' }}> · over ceiling</span>
                      ) : intensityWarpPreview &&
                        Math.abs(
                          ch.intensity - intensityWarpPreview.preferredNow
                        ) <= LEWD_TUNING.attunedIntensitySlop ? (
                        <span style={{ color: '#86efac' }}> · on sweet spot</span>
                      ) : intensityWarpPreview &&
                        ch.intensity >
                          intensityWarpPreview.preferredNow +
                            LEWD_TUNING.attunedIntensitySlop ? (
                        <span> · above preferred</span>
                      ) : intensityWarpPreview &&
                        ch.intensity <
                          intensityWarpPreview.preferredNow -
                            LEWD_TUNING.attunedIntensitySlop ? (
                        <span> · below preferred</span>
                      ) : null}
                    </span>
                  ) : null}
                  <input
                    type="range"
                    min={LEWD_TUNING.intensityMin}
                    max={LEWD_TUNING.intensityMax}
                    value={ch.intensity}
                    onChange={(e) =>
                      updateChannel(index, { intensity: Number(e.target.value) })
                    }
                    style={{ width: '100%', display: 'block', marginTop: 3 }}
                  />
                </label>
                <label style={{ fontSize: 11, opacity: 0.75, display: 'block', marginBottom: 8 }}>
                  Clothing access
                  <select
                    value={ch.clothingAccess ?? 'over'}
                    onChange={(e) =>
                      updateChannel(index, {
                        clothingAccess: e.target.value as ClothingAccessMode,
                      })
                    }
                    style={{ ...selectStyle, marginTop: 3 }}
                  >
                    <option value="over">Over clothes</option>
                    <option value="under">Under outer layer</option>
                    <option value="underneath">
                      Underneath (direct; cloth soils)
                    </option>
                    <option value="displace">Displace / push aside</option>
                  </select>
                </label>
                {recipient ? (
                  <div style={{ fontSize: 11, opacity: 0.65, marginBottom: 8, lineHeight: 1.4 }}>
                    {(() => {
                      const barrier = clothingBarrierForLewdTarget(
                        recipient,
                        itemsById,
                        ch.targetPart,
                        ch.clothingAccess ?? 'over',
                        { applyDisplace: false }
                      );
                      const act = getLewdAction(ch.actionId);
                      const tier = act?.access ?? 'clothOk';
                      const layers =
                        barrier.layers.length > 0
                          ? barrier.layers
                              .map(
                                (l) =>
                                  `${l.slot} ${(l.effectiveCov * 100).toFixed(0)}%${
                                    l.reachedUnder ? ' under' : ''
                                  }`
                              )
                              .join(' + ')
                          : 'bare';
                      return `Access ${tier} · barrier soft ${(barrier.softBarrier01 * 100).toFixed(0)}%${
                        barrier.hardBlocked ? ' · HARD BLOCK' : ''
                      }${barrier.skinClear ? ' · skin clear' : ''} · ${layers}`;
                    })()}
                  </div>
                ) : null}
                <label style={{ fontSize: 11, opacity: 0.75, display: 'block' }}>
                  Duration {ch.durationSeconds ?? defaultDuration}s
                  <span style={{ opacity: 0.55 }}>
                    {' '}
                    · remaining {ch.remainingSeconds ?? 0}s
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={20}
                    value={ch.durationSeconds ?? defaultDuration}
                    onChange={(e) => {
                      const durationSeconds = Number(e.target.value);
                      updateChannel(index, {
                        durationSeconds,
                        remainingSeconds: durationSeconds,
                      });
                      setStepPauseNote(null);
                    }}
                    style={{ width: '100%', display: 'block', marginTop: 3 }}
                  />
                </label>
              </div>
            );
          })}

          <div
            style={{
              marginBottom: 14,
              padding: '10px 12px',
              borderRadius: 10,
              border: '1px solid rgba(167,139,250,0.35)',
              background: 'rgba(76,29,149,0.18)',
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6, color: '#ddd6fe' }}>
              Preload sequence
            </div>
            <p style={{ margin: '0 0 8px', fontSize: 11, opacity: 0.7, lineHeight: 1.4 }}>
              Scripted multi-locus playlist. Play replaces channels for the run, then restores
              your manual setup.
            </p>
            <label style={{ fontSize: 11, opacity: 0.75, display: 'block', marginBottom: 8 }}>
              Preload
              <select
                value={preloadId}
                disabled={isStepping}
                onChange={(e) => {
                  const id = e.target.value;
                  setPreloadId(id);
                  const def = getLewdPreload(id);
                  setPreloadVariantId(def?.defaultVariant ?? 'firm');
                }}
                style={{ ...selectStyle, marginTop: 3 }}
              >
                {preloadList.map((p) => {
                  const lock = preloadGenderLockLabel(p);
                  return (
                    <option key={p.id} value={p.id}>
                      {p.label}
                      {lock ? ` (${lock})` : ''}
                    </option>
                  );
                })}
              </select>
            </label>
            {(() => {
              const def = getLewdPreload(preloadId);
              if (!def) return null;
              const expanded = expandPreload(preloadId, preloadVariantId);
              const lock = preloadGenderLockLabel(def);
              const posLine = formatPreloadPosition(def.position);
              return (
                <>
                  <p style={{ margin: '0 0 8px', fontSize: 12, opacity: 0.8, lineHeight: 1.4 }}>
                    {def.blurb}
                    {lock ? ` · lock ${lock}` : ' · any pair'}
                    {posLine ? ` · ${posLine}` : ''}
                    {expanded
                      ? ` · ${expanded.phases.length} phases · ~${expanded.totalSeconds}s`
                      : ''}
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                    {Object.entries(def.variants).map(([vid, v]) => {
                      const active = vid === preloadVariantId;
                      return (
                        <button
                          key={vid}
                          type="button"
                          disabled={isStepping}
                          onClick={() => setPreloadVariantId(vid)}
                          style={{
                            ...smallBtn,
                            borderColor: active
                              ? 'rgba(167,139,250,0.9)'
                              : 'rgba(167,139,250,0.25)',
                            background: active
                              ? 'rgba(167,139,250,0.25)'
                              : 'rgba(255,255,255,0.04)',
                          }}
                        >
                          {v.label} · int {v.intensity}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    style={{
                      ...smallBtn,
                      opacity: !encounterOk || isStepping ? 0.45 : 1,
                    }}
                    disabled={!encounterOk || isStepping}
                    onClick={onPerformPreload}
                  >
                    Play preload ({preloadVariantId})
                  </button>
                </>
              );
            })()}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <button
              type="button"
              style={smallBtn}
              disabled={channels.length >= MAX_LAB_CHANNELS}
              onClick={addChannel}
            >
              + Add channel
            </button>
            <button
              type="button"
              style={smallBtn}
              onClick={() => {
                if (!recipient) return;
                const n = resetGarmentDisplace(recipient, itemsById);
                setItemsById({ ...itemsById });
                pushLog(
                  n > 0
                    ? `Reset garment displace on ${n} piece(s).`
                    : 'No garment displace to reset.'
                );
              }}
            >
              Reset clothing displace
            </button>
            <button
              type="button"
              style={smallBtn}
              onClick={() => {
                setChannels([
                  withTiming(
                    {
                      actorPart: 'lips',
                      actionId: 'kissLips',
                      targetPart: 'neckSide',
                      intensity: 4,
                      durationSeconds: 4,
                    },
                    4
                  ),
                  withTiming(
                    {
                      actorPart: 'handPalm',
                      actionId: 'palmRub',
                      targetPart: 'hip',
                      intensity: 3,
                      durationSeconds: 8,
                    },
                    8
                  ),
                ]);
                setStepPauseNote(null);
              }}
            >
              Preset: kiss 4s + hip 8s
            </button>
          </div>

          <label style={{ fontSize: 12, opacity: 0.75, display: 'block', marginBottom: 8 }}>
            Default duration for new channels {defaultDuration}s
            <input
              type="range"
              min={1}
              max={20}
              value={defaultDuration}
              onChange={(e) => setDefaultDuration(Number(e.target.value))}
              style={{ width: '100%', display: 'block', marginTop: 4 }}
            />
          </label>
          <label style={{ fontSize: 12, opacity: 0.75, display: 'block', marginBottom: 12 }}>
            Playback pace {stepPaceMs}ms / game-second
            <input
              type="range"
              min={200}
              max={1500}
              step={100}
              value={stepPaceMs}
              disabled={isStepping}
              onChange={(e) => setStepPaceMs(Number(e.target.value))}
              style={{ width: '100%', display: 'block', marginTop: 4 }}
            />
          </label>

          {stepPauseNote ? (
            <p
              style={{
                margin: '0 0 10px',
                fontSize: 12,
                color: '#fcd34d',
                lineHeight: 1.4,
              }}
            >
              {stepPauseNote}
            </p>
          ) : null}

          {performButton({ compact: true })}
          <p style={{ margin: '10px 0 0', fontSize: 11, opacity: 0.5 }}>
            Play re-arms each channel to its duration and resolves one game-second at a time
            (live meters). Finished channels drop out; click Play again to re-initiate. Use
            Preload sequence for authored multi-locus scripts (e.g. shoulder rub).
          </p>
        </section>

        <section style={cardStyle}>
          <h2 style={{ margin: '0 0 10px', fontSize: '1.1rem', color: '#f9a8d4' }}>
            Encounter log
          </h2>
          <div
            style={{
              fontFamily: 'ui-monospace, monospace',
              fontSize: 11,
              maxHeight: 520,
              overflowY: 'auto',
              lineHeight: 1.45,
              opacity: 0.9,
            }}
          >
            {log.length === 0 ? (
              <span style={{ opacity: 0.5 }}>No moves yet.</span>
            ) : (
              log.map((line, i) =>
                line === '' ? (
                  <div
                    key={`gap-${i}`}
                    style={{ height: 12, borderBottom: '1px solid rgba(244,114,182,0.15)', margin: '4px 0 10px' }}
                    aria-hidden
                  />
                ) : (
                  <div
                    key={`${i}-${line.slice(0, 24)}`}
                    style={{ marginBottom: 8, whiteSpace: 'pre-wrap' }}
                  >
                    {line}
                  </div>
                )
              )
            )}
          </div>
        </section>
      </div>

      <style>{`
        @media (max-width: 900px) {
          .lewd-lab-layout { grid-template-columns: 1fr !important; }
          .lewd-meters-split { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}

export default LewdLab;
