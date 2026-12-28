import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  defenseRhythmGradeLabel,
  gradeOuterScale,
  gradeOuterScaleWithNpcDefense,
  outerRotationAt,
  rhythmGradeLabel,
  type AttackTimingZone,
  type RhythmGrade,
  type RhythmMissKind,
  type RhythmWindow,
} from '../utils/combat/attackRhythm';
import type { DefenseVerb } from '../utils/combat/defenseRhythm';
import type { AttackTargetKey } from '../data/combat/attackTargets';
import {
  AIM_VIEWBOX,
  getAimRegionCenter,
  getAimRegionsForSex,
} from '../data/combat/aimRegionOverlays';
import type { Sex } from '../types/characters';
import { AIM_ZONE_LABELS } from './AimTargetPanel';
import { qteStartTime } from '../utils/combat/combatEncounterSchedule';

function attackZoneFlashLabel(zone: AttackTimingZone): string {
  switch (zone) {
    case 'dodge':
      return 'NPC DODGE';
    case 'parry':
      return 'NPC PARRY';
    case 'crit':
      return 'CRIT';
    case 'hit':
      return 'HIT';
    case 'miss':
      return 'MISS';
  }
}

/** Player attack collapses — sky blue. */
export const ENCOUNTER_FRIENDLY_ACCENT = '#38bdf8';
/** Enemy counter / incoming attack collapses — red. */
export const ENCOUNTER_ENEMY_ACCENT = '#f87171';

const SILHOUETTE_SRC: Record<Sex, string> = {
  M: '/combat/silhouette_male_front.jpg',
  F: '/combat/silhouette_female_front.jpg',
};

export type EncounterQteBeatKind = 'attack' | 'defend' | 'block';
export type EncounterQteSide = 'friendly' | 'enemy';

export interface EncounterQteBeatSpec {
  id: string;
  kind: EncounterQteBeatKind;
  side: EncounterQteSide;
  /** Logical land time (seconds from encounter start). */
  landTime: number;
  /** Collapse start delay from sequence begin (ms). */
  startAtMs: number;
  /** Visual + attack grading window (defend uses dodge window for collapse). */
  rhythmWindow: RhythmWindow;
  defenseInput?: {
    canParry: boolean;
    dodgeWindow: RhythmWindow;
    parryWindow: RhythmWindow;
  };
  /** Player→NPC attack: NPC dodge/parry zones in the hit band. */
  npcDefenseZones?: { dodge: number; parry: number };
  /** Schedule index among that side’s swings (0-based). */
  swingIndex: number;
  /** Splash aim for this beat (defaults to sequence splash). */
  aim?: AttackTargetKey;
  /** Combination attack id when this beat is one strike of a combo. */
  comboId?: string;
  /** 0-based index within the combo (0 = first strike). */
  comboStrikeIndex?: number;
  /** Total strikes in the combo (for UI “2/3”). */
  comboStrikeCount?: number;
}

export interface EncounterQteBeatResult {
  beatId: string;
  kind: EncounterQteBeatKind;
  side: EncounterQteSide;
  swingIndex: number;
  landTime: number;
  grade: RhythmGrade;
  missKind: RhythmMissKind;
  scale: number;
  verb?: DefenseVerb;
  zone?: AttackTimingZone;
  /** Aim used for this beat (player lab aim or NPC style counter pick). */
  aim?: AttackTargetKey;
  comboId?: string;
  comboStrikeIndex?: number;
  comboStrikeCount?: number;
}

export interface EncounterRhythmQteHandle {
  /** Delay the next unresolved beat of `side` after `atLandTime` (seconds). */
  applyPushBack: (
    side: EncounterQteSide,
    atLandTime: number,
    pushSeconds: number
  ) => void;
  /** Insert a follow-up beat (e.g. shield block) into the live sequence. */
  spawnBeat: (beat: EncounterQteBeatSpec) => void;
}

export interface EncounterRhythmQteSequenceProps {
  beats: EncounterQteBeatSpec[];
  /** Default splash (friendly/player-attack beats target this silhouette). */
  splash: { sex: Sex; aim: AttackTargetKey };
  /**
   * Silhouette sex for enemy/incoming beats (Player body).
   * When omitted, enemy beats reuse splash.sex.
   */
  enemySplashSex?: Sex;
  freezeRotation?: boolean;
  /** Hold flash on a resolved beat before it fades (ms). Sequence keeps running. */
  beatFlashMs?: number;
  endHoldMs?: number;
  onBeat: (result: EncounterQteBeatResult) => void;
  onComplete: () => void;
  onCancel?: () => void;
  ariaLabel?: string;
}

type LiveBeat = EncounterQteBeatSpec & {
  spawned: boolean;
  scale: number;
  rotation: number;
  resolved: boolean;
  flash: {
    grade: RhythmGrade;
    missKind: RhythmMissKind;
    verb?: DefenseVerb;
    zone?: AttackTimingZone;
  } | null;
  flashUntilMs: number | null;
};

function zoneToRhythmGrade(zone: AttackTimingZone): RhythmGrade {
  if (zone === 'crit') return 'crit';
  if (zone === 'hit') return 'hit';
  return 'miss';
}

function accentForSide(side: EncounterQteSide): string {
  return side === 'friendly'
    ? ENCOUNTER_FRIENDLY_ACCENT
    : ENCOUNTER_ENEMY_ACCENT;
}

function beatAimOrFallback(
  beat: Pick<EncounterQteBeatSpec, 'aim'>,
  fallback: AttackTargetKey
): AttackTargetKey {
  return beat.aim ?? fallback;
}

function beatBodySex(
  beat: Pick<EncounterQteBeatSpec, 'side'>,
  splashSex: Sex,
  enemySplashSex: Sex | undefined
): Sex {
  if (beat.side === 'enemy') return enemySplashSex ?? splashSex;
  return splashSex;
}

function scaleAtElapsed(ageMs: number, w: RhythmWindow): number {
  const t = Math.min(1, Math.max(0, ageMs) / Math.max(1, w.durationMs));
  return w.startScale + (w.endScale - w.startScale) * t;
}

/**
 * Multi-beat physical encounter QTE — one overlay, staggered collapsing squares
 * for Player attacks (blue) and enemy counters (red defense), like magic sequences.
 */
export const EncounterRhythmQteSequence = forwardRef<
  EncounterRhythmQteHandle,
  EncounterRhythmQteSequenceProps
>(function EncounterRhythmQteSequence(
  {
    beats: beatsProp,
    splash,
    enemySplashSex,
    freezeRotation = false,
    beatFlashMs = 420,
    endHoldMs = 500,
    onBeat,
    onComplete,
    onCancel,
    ariaLabel = 'Encounter timing sequence',
  },
  ref
) {
  const initialLive = useMemo<LiveBeat[]>(
    () =>
      beatsProp.map((b) => ({
        ...b,
        spawned: false,
        scale: b.rhythmWindow.startScale,
        rotation: 0,
        resolved: false,
        flash: null,
        flashUntilMs: null,
      })),
    // Mount-only; later spawns / push-back mutate via refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [beats, setBeats] = useState<LiveBeat[]>(initialLive);
  const [seqElapsed, setSeqElapsed] = useState(0);
  const [hintOverride, setHintOverride] = useState<string | null>(null);
  const [parryDenied, setParryDenied] = useState(false);
  const [finished, setFinished] = useState(false);

  const startMs = useRef(performance.now());
  const beatsRef = useRef(beats);
  beatsRef.current = beats;
  const finishedRef = useRef(false);
  const completingRef = useRef(false);
  const raf = useRef<number | null>(null);
  const freezeRef = useRef(freezeRotation);
  freezeRef.current = freezeRotation;
  const onBeatRef = useRef(onBeat);
  onBeatRef.current = onBeat;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const beatFlashMsRef = useRef(beatFlashMs);
  beatFlashMsRef.current = beatFlashMs;
  const endHoldMsRef = useRef(endHoldMs);
  endHoldMsRef.current = endHoldMs;

  const completeIfDone = useCallback((next: LiveBeat[]) => {
    if (completingRef.current) return;
    if (!next.every((b) => b.resolved)) return;
    completingRef.current = true;
    setFinished(true);
    window.setTimeout(() => {
      finishedRef.current = true;
      if (raf.current != null) cancelAnimationFrame(raf.current);
      onCompleteRef.current();
    }, Math.max(200, endHoldMsRef.current));
  }, []);

  const resolveBeat = useCallback(
    (
      id: string,
      grade: RhythmGrade,
      missKind: RhythmMissKind,
      scale: number,
      verb?: DefenseVerb,
      zone?: AttackTimingZone
    ) => {
      if (finishedRef.current || completingRef.current) return;
      const cur = beatsRef.current.find((b) => b.id === id);
      if (!cur || cur.resolved) return;
      // Synchronously mark resolved so RAF timeouts cannot double-fire.
      cur.resolved = true;
      const now = performance.now() - startMs.current;
      const emitted: EncounterQteBeatResult = {
        beatId: cur.id,
        kind: cur.kind,
        side: cur.side,
        swingIndex: cur.swingIndex,
        landTime: cur.landTime,
        grade,
        missKind,
        scale,
        verb,
        zone,
        aim: cur.aim,
        comboId: cur.comboId,
        comboStrikeIndex: cur.comboStrikeIndex,
        comboStrikeCount: cur.comboStrikeCount,
      };
      setBeats((prev) => {
        const next = prev.map((b) =>
          b.id === id
            ? {
                ...b,
                resolved: true,
                scale,
                flash: { grade, missKind, verb, zone },
                flashUntilMs: now + beatFlashMsRef.current,
              }
            : b
        );
        completeIfDone(next);
        return next;
      });
      onBeatRef.current(emitted);
    },
    [completeIfDone]
  );

  useImperativeHandle(
    ref,
    () => ({
      applyPushBack(side, atLandTime, pushSeconds) {
        if (finishedRef.current || pushSeconds <= 0) return;
        setBeats((prev) => {
          let targetId: string | null = null;
          let earliest = Infinity;
          for (const b of prev) {
            if (b.resolved || b.side !== side) continue;
            if (b.landTime <= atLandTime + 1e-9) continue;
            if (b.landTime < earliest) {
              earliest = b.landTime;
              targetId = b.id;
            }
          }
          if (!targetId) return prev;
          return prev.map((b) => {
            if (b.id !== targetId) return b;
            const landTime = Math.max(atLandTime, b.landTime + pushSeconds);
            const startAtMs = Math.round(
              qteStartTime(landTime, b.rhythmWindow.durationMs) * 1000
            );
            return { ...b, landTime, startAtMs };
          });
        });
      },
      spawnBeat(beat) {
        if (finishedRef.current) return;
        const elapsed = performance.now() - startMs.current;
        const startAtMs =
          beat.startAtMs < 0 ? Math.round(elapsed) : beat.startAtMs;
        setBeats((prev) => {
          if (prev.some((b) => b.id === beat.id)) return prev;
          completingRef.current = false;
          setFinished(false);
          finishedRef.current = false;
          return [
            ...prev,
            {
              ...beat,
              startAtMs,
              spawned: false,
              scale: beat.rhythmWindow.startScale,
              rotation: 0,
              resolved: false,
              flash: null,
              flashUntilMs: null,
            },
          ];
        });
      },
    }),
    []
  );

  useEffect(() => {
    startMs.current = performance.now();
    finishedRef.current = false;
    completingRef.current = false;

    const tick = (now: number) => {
      if (finishedRef.current) return;
      const elapsed = now - startMs.current;
      setSeqElapsed(elapsed);

      setBeats((prev) => {
        let changed = false;
        const next = prev.map((b) => {
          if (b.resolved) {
            if (b.flash && b.flashUntilMs != null && elapsed >= b.flashUntilMs) {
              changed = true;
              return { ...b, flash: null, flashUntilMs: null };
            }
            return b;
          }
          if (elapsed < b.startAtMs) return b;
          const age = elapsed - b.startAtMs;
          const w = b.rhythmWindow;
          const scale = scaleAtElapsed(age, w);
          const t = Math.min(1, age / Math.max(1, w.durationMs));
          const rotation = freezeRef.current ? 0 : outerRotationAt(t, w);
          const spawned = true;
          if (
            !b.spawned ||
            Math.abs(b.scale - scale) > 0.0005 ||
            Math.abs(b.rotation - rotation) > 0.05
          ) {
            changed = true;
          }
          if (t >= 1) {
            // Timeout resolve — schedule outside setState via microtask.
            changed = true;
            queueMicrotask(() => {
              if (b.kind === 'attack' && b.npcDefenseZones) {
                const zoned = gradeOuterScaleWithNpcDefense(
                  scale,
                  w,
                  b.npcDefenseZones.dodge,
                  b.npcDefenseZones.parry
                );
                resolveBeat(
                  b.id,
                  zoneToRhythmGrade(zoned.outcome),
                  zoned.missKind === 'none' ? 'late' : zoned.missKind,
                  scale,
                  undefined,
                  zoned.outcome === 'miss' ? 'miss' : zoned.outcome
                );
              } else if (b.kind === 'block') {
                resolveBeat(b.id, 'miss', 'late', scale, 'block');
              } else if (b.kind === 'defend') {
                resolveBeat(b.id, 'miss', 'late', scale);
              } else {
                resolveBeat(b.id, 'miss', 'late', scale);
              }
            });
            return {
              ...b,
              spawned,
              scale,
              rotation,
            };
          }
          return { ...b, spawned, scale, rotation };
        });
        return changed ? next : prev;
      });

      raf.current = requestAnimationFrame(tick);
    };

    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current != null) cancelAnimationFrame(raf.current);
    };
  }, [resolveBeat]);

  const activeBeats = beats.filter((b) => b.spawned && !b.resolved);
  const focusBeat = useMemo(() => {
    if (activeBeats.length === 0) return null;
    let best = activeBeats[0]!;
    let bestErr = Math.abs(best.scale - 1);
    for (let i = 1; i < activeBeats.length; i++) {
      const b = activeBeats[i]!;
      const err = Math.abs(b.scale - 1);
      if (err < bestErr) {
        best = b;
        bestErr = err;
      }
    }
    return best;
  }, [activeBeats]);

  const chromeAccent = focusBeat
    ? accentForSide(focusBeat.side)
    : activeBeats[0]
      ? accentForSide(activeBeats[0].side)
      : ENCOUNTER_FRIENDLY_ACCENT;

  const activeSplashSex =
    focusBeat?.side === 'enemy'
      ? (enemySplashSex ?? splash.sex)
      : splash.sex;
  const activeAim = focusBeat?.aim ?? splash.aim;

  const pressAttack = useCallback(
    (beat: LiveBeat) => {
      if (beat.resolved || beat.kind !== 'attack') return;
      const w = beat.rhythmWindow;
      const age =
        performance.now() - startMs.current - beat.startAtMs;
      const scale = scaleAtElapsed(age, w);
      if (beat.npcDefenseZones) {
        const zoned = gradeOuterScaleWithNpcDefense(
          scale,
          w,
          beat.npcDefenseZones.dodge,
          beat.npcDefenseZones.parry
        );
        resolveBeat(
          beat.id,
          zoneToRhythmGrade(zoned.outcome),
          zoned.missKind,
          scale,
          undefined,
          zoned.outcome
        );
        return;
      }
      const graded = gradeOuterScale(scale, w);
      resolveBeat(beat.id, graded.grade, graded.missKind, scale);
    },
    [resolveBeat]
  );

  const pressDefense = useCallback(
    (beat: LiveBeat, verb: DefenseVerb) => {
      if (beat.resolved || (beat.kind !== 'defend' && beat.kind !== 'block'))
        return;
      if (beat.kind === 'block') {
        const w = beat.rhythmWindow;
        const age =
          performance.now() - startMs.current - beat.startAtMs;
        const scale = scaleAtElapsed(age, w);
        const graded = gradeOuterScale(scale, w);
        resolveBeat(beat.id, graded.grade, graded.missKind, scale, 'block');
        return;
      }
      const def = beat.defenseInput;
      if (!def) return;
      if (verb === 'parry' && !def.canParry) {
        setParryDenied(true);
        window.setTimeout(() => setParryDenied(false), 700);
        return;
      }
      const age =
        performance.now() - startMs.current - beat.startAtMs;
      const scale = scaleAtElapsed(age, beat.rhythmWindow);
      const bands =
        verb === 'dodge'
          ? def.dodgeWindow
          : {
              ...beat.rhythmWindow,
              critBand: def.parryWindow.critBand,
              hitBand: def.parryWindow.hitBand,
            };
      const graded = gradeOuterScale(scale, bands);
      resolveBeat(beat.id, graded.grade, graded.missKind, scale, verb);
    },
    [resolveBeat]
  );

  const pressPrimary = useCallback(() => {
    if (finishedRef.current || finished) return;
    const focus = focusBeat;
    if (!focus) return;
    if (focus.kind === 'defend' || focus.kind === 'block') {
      pressDefense(focus, focus.kind === 'block' ? 'block' : 'dodge');
      return;
    }
    pressAttack(focus);
  }, [finished, focusBeat, pressAttack, pressDefense]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel?.();
        return;
      }
      const focus = beatsRef.current.find(
        (b) => b.spawned && !b.resolved
      );
      // Prefer beat closest to eclipse among active.
      const actives = beatsRef.current.filter(
        (b) => b.spawned && !b.resolved
      );
      let best: LiveBeat | null = null;
      let bestErr = Infinity;
      for (const b of actives) {
        const err = Math.abs(b.scale - 1);
        if (err < bestErr) {
          best = b;
          bestErr = err;
        }
      }
      const target = best ?? focus ?? null;
      if (!target) return;

      if (target.kind === 'defend') {
        if (
          e.key === ' ' ||
          e.key === 'Enter' ||
          e.key === 'd' ||
          e.key === 'D'
        ) {
          e.preventDefault();
          pressDefense(target, 'dodge');
          return;
        }
        if (e.key === 'p' || e.key === 'P') {
          e.preventDefault();
          pressDefense(target, 'parry');
          return;
        }
        return;
      }
      if (target.kind === 'block') {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          pressDefense(target, 'block');
        }
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        pressAttack(target);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel, pressAttack, pressDefense]);

  useEffect(() => {
    if (parryDenied) {
      setHintOverride('No weapon to parry — LMB / Space to dodge');
      return;
    }
    if (!focusBeat) {
      const pending = beats.some((b) => !b.resolved);
      setHintOverride(
        pending ? 'Next beat incoming…' : 'Sequence complete'
      );
      return;
    }
    if (focusBeat.kind === 'defend') {
      setHintOverride(
        'INCOMING — LMB / Space dodge · RMB / P parry'
      );
    } else if (focusBeat.kind === 'block') {
      setHintOverride('Raise the shield — time the overlap');
    } else if (
      focusBeat.comboId &&
      focusBeat.comboStrikeCount != null &&
      focusBeat.comboStrikeIndex != null
    ) {
      setHintOverride(
        `COMBO ${focusBeat.comboStrikeIndex + 1}/${focusBeat.comboStrikeCount} · attack #${focusBeat.swingIndex + 1} — time the overlap`
      );
    } else {
      setHintOverride(
        `ATTACK #${focusBeat.swingIndex + 1} — time the overlap`
      );
    }
  }, [focusBeat, beats, parryDenied]);

  const hasFriendlyBeats = beats.some((b) => b.side === 'friendly');
  const hasEnemyBeats = beats.some((b) => b.side === 'enemy');
  const dualStages =
    hasFriendlyBeats && hasEnemyBeats && enemySplashSex != null;

  const splashMaxWidth = dualStages ? 320 : 400;
  const stageHeightGuess = splashMaxWidth * 1.5;
  const innerPx = Math.round(stageHeightGuess * 0.11);

  const latestFlash = [...beats]
    .reverse()
    .find((b) => b.flash != null)?.flash;

  const flashColor =
    latestFlash?.grade === 'crit'
      ? '#fde68a'
      : latestFlash?.grade === 'hit'
        ? '#ffffff'
        : latestFlash?.missKind === 'early'
          ? '#9ca3af'
          : '#60a5fa';

  const flashLabel = latestFlash
    ? `${
        latestFlash.verb
          ? defenseRhythmGradeLabel(latestFlash.verb, latestFlash.grade)
          : latestFlash.zone
            ? attackZoneFlashLabel(latestFlash.zone)
            : rhythmGradeLabel(latestFlash.grade)
      }${latestFlash.missKind !== 'none' ? ` (${latestFlash.missKind})` : ''}`
    : null;

  const renderStage = (
    stageBeats: LiveBeat[],
    sex: Sex,
    stageAccent: string,
    label: string
  ) => {
    const stageRegions = getAimRegionsForSex(sex);
    const highlightAims = new Set(
      stageBeats
        .filter((b) => b.spawned && !b.resolved)
        .map((b) => beatAimOrFallback(b, splash.aim))
    );
    // Keep focus aim highlighted even between spawn gaps.
    if (
      focusBeat &&
      beatBodySex(focusBeat, splash.sex, enemySplashSex) === sex
    ) {
      highlightAims.add(beatAimOrFallback(focusBeat, splash.aim));
    }
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 6,
        }}
      >
        <div
          style={{
            fontSize: 11,
            letterSpacing: 0.6,
            color: stageAccent,
            opacity: 0.85,
            height: 16,
            lineHeight: '16px',
          }}
        >
          {label}
        </div>
        <div
          style={{
            position: 'relative',
            width: `min(${splashMaxWidth}px, ${dualStages ? '42vh' : '52vh'})`,
            aspectRatio: '2 / 3',
            borderRadius: 14,
            overflow: 'hidden',
            border: `1px solid ${stageAccent}66`,
            background: '#050508',
            boxShadow: `0 0 0 1px ${stageAccent}22, 0 18px 48px rgba(0,0,0,0.55)`,
          }}
        >
          <img
            src={SILHOUETTE_SRC[sex]}
            alt={`${sex === 'M' ? 'Male' : 'Female'} combat silhouette`}
            draggable={false}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              objectPosition: 'center bottom',
              pointerEvents: 'none',
            }}
          />
          <svg
            viewBox={`0 0 ${AIM_VIEWBOX.width} ${AIM_VIEWBOX.height}`}
            preserveAspectRatio="xMidYMax meet"
            aria-hidden
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
            }}
          >
            {stageRegions.map(({ key, d }) => {
              const selected = highlightAims.has(key);
              return (
                <path
                  key={key}
                  d={d}
                  fill={selected ? `${stageAccent}44` : 'transparent'}
                  stroke={
                    selected ? stageAccent : 'rgba(255,255,255,0.08)'
                  }
                  strokeWidth={selected ? 2.4 : 1}
                />
              );
            })}
          </svg>

          {stageBeats
            .filter((b) => b.spawned && (b.flash || !b.resolved))
            .map((b) => {
              const accent = accentForSide(b.side);
              const aim = beatAimOrFallback(b, splash.aim);
              const center = getAimRegionCenter(sex, aim);
              const leftPct = (center.x / AIM_VIEWBOX.width) * 100;
              const topPct = (center.y / AIM_VIEWBOX.height) * 100;
              const w = b.rhythmWindow;
              const outerPx = innerPx * b.scale;
              const flash = b.flash;
              const fc =
                flash?.grade === 'crit'
                  ? '#fde68a'
                  : flash?.grade === 'hit'
                    ? '#ffffff'
                    : flash?.missKind === 'early'
                      ? '#9ca3af'
                      : accent;
              return (
                <div
                  key={b.id}
                  aria-hidden
                  style={{
                    position: 'absolute',
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    width: 0,
                    height: 0,
                    transform: 'translate(-50%, -50%)',
                    pointerEvents: 'none',
                    zIndex: 3,
                    opacity: flash ? 1 : b.resolved ? 0 : 1,
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      width: innerPx * (1 + w.hitBand),
                      height: innerPx * (1 + w.hitBand),
                      marginLeft: -(innerPx * (1 + w.hitBand)) / 2,
                      marginTop: -(innerPx * (1 + w.hitBand)) / 2,
                      border: '1px dashed rgba(255,255,255,0.14)',
                      borderRadius: 4,
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      width: innerPx * (1 + w.critBand),
                      height: innerPx * (1 + w.critBand),
                      marginLeft: -(innerPx * (1 + w.critBand)) / 2,
                      marginTop: -(innerPx * (1 + w.critBand)) / 2,
                      border: `1px solid ${accent}55`,
                      borderRadius: 3,
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      width: outerPx,
                      height: outerPx,
                      marginLeft: -outerPx / 2,
                      marginTop: -outerPx / 2,
                      border: `3px solid ${flash ? fc : accent}`,
                      borderRadius: 4,
                      transform: `rotate(${b.rotation}deg)`,
                      boxShadow: flash
                        ? `0 0 24px ${fc}aa, 0 0 48px ${fc}55`
                        : `0 0 14px ${accent}66`,
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      width: innerPx,
                      height: innerPx,
                      marginLeft: -innerPx / 2,
                      marginTop: -innerPx / 2,
                      border: `2px solid ${
                        flash ? fc : 'rgba(255,255,255,0.9)'
                      }`,
                      borderRadius: 3,
                      background: flash
                        ? `${fc}33`
                        : 'rgba(255,255,255,0.06)',
                    }}
                  />
                </div>
              );
            })}
        </div>
      </div>
    );
  };

  const friendlyBeats = beats.filter((b) => b.side === 'friendly');
  const enemyBeats = beats.filter((b) => b.side === 'enemy');

  return (
    <div
      role="dialog"
      aria-label={ariaLabel}
      aria-modal="true"
      onClick={(e) => {
        if (finished) return;
        e.preventDefault();
        pressPrimary();
      }}
      onContextMenu={(e) => e.preventDefault()}
      onMouseDown={(e) => {
        if (e.button !== 2 || finished) return;
        e.preventDefault();
        const actives = beatsRef.current.filter(
          (b) => b.spawned && !b.resolved && b.kind === 'defend'
        );
        if (actives.length === 0) return;
        let best = actives[0]!;
        let bestErr = Math.abs(best.scale - 1);
        for (let i = 1; i < actives.length; i++) {
          const b = actives[i]!;
          const err = Math.abs(b.scale - 1);
          if (err < bestErr) {
            best = b;
            bestErr = err;
          }
        }
        pressDefense(best, 'parry');
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 14,
        background: 'rgba(4, 6, 12, 0.82)',
        cursor: finished ? 'default' : 'pointer',
        userSelect: 'none',
        padding: 16,
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: 'center',
          gap: dualStages ? 18 : 0,
          flexWrap: 'wrap',
        }}
      >
        {dualStages ? (
          <>
            {renderStage(
              enemyBeats,
              enemySplashSex!,
              ENCOUNTER_ENEMY_ACCENT,
              'Player · incoming (red)'
            )}
            {renderStage(
              friendlyBeats,
              splash.sex,
              ENCOUNTER_FRIENDLY_ACCENT,
              'NPC · your strikes (blue)'
            )}
          </>
        ) : (
          renderStage(
            beats,
            activeSplashSex,
            chromeAccent,
            focusBeat?.side === 'enemy'
              ? 'Incoming (red)'
              : 'Strikes (blue)'
          )
        )}
      </div>

      <div
        style={{
          textAlign: 'center',
          color: latestFlash ? flashColor : '#e5e7eb',
          fontWeight: 700,
          letterSpacing: 1,
          fontSize: '1.05rem',
          height: 32,
          lineHeight: '32px',
          overflow: 'hidden',
          whiteSpace: 'nowrap',
          maxWidth: 'min(720px, 94vw)',
        }}
      >
        {flashLabel ?? hintOverride ?? '—'}
      </div>

      <div
        style={{
          fontSize: 12,
          opacity: 0.7,
          color: chromeAccent,
          height: 18,
          lineHeight: '18px',
        }}
      >
        Aim · {AIM_ZONE_LABELS[activeAim]} ·{' '}
        {focusBeat?.side === 'enemy'
          ? 'enemy (red)'
          : focusBeat
            ? 'friendly (blue)'
            : 'waiting'}
      </div>

      <div
        style={{
          fontSize: 11,
          opacity: 0.55,
          color: '#e5e7eb',
          height: 16,
          lineHeight: '16px',
        }}
      >
        Esc cancel · beats {beats.filter((b) => b.resolved).length}/
        {beats.length} · t={(seqElapsed / 1000).toFixed(1)}s
      </div>

      <button
        type="button"
        disabled={!onCancel || finished}
        onClick={(e) => {
          e.stopPropagation();
          if (onCancel && !finished) onCancel();
        }}
        style={{
          marginTop: 4,
          padding: '6px 12px',
          borderRadius: 6,
          border: '1px solid rgba(255,255,255,0.2)',
          background: 'rgba(0,0,0,0.35)',
          color: '#e5e7eb',
          cursor: onCancel && !finished ? 'pointer' : 'default',
          fontSize: 12,
          height: 32,
          boxSizing: 'border-box',
          opacity: !finished && onCancel ? 1 : 0.35,
          pointerEvents: !finished && onCancel ? 'auto' : 'none',
        }}
      >
        Cancel
      </button>
    </div>
  );
});
