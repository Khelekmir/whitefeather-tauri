/**
 * Lab develop-a-style: compose mouth/L/R/hips slots into a named custom style
 * (npcUsable false, Lab-owned, in-memory).
 */
import { useMemo, useState, type CSSProperties } from 'react';
import {
  COMBAT_APPROACH_PRONGS,
  COMBAT_APPROACH_STYLES,
  type CombatApproachPrimaryFamily,
  type CombatApproachTag,
  type CombatApproachLimb,
} from '../data/combat/combatLewdApproaches';
import {
  clearLabCustomApproachStyles,
  listLabCustomApproachStyles,
  removeLabCustomApproachStyle,
  slugLabApproachStyleId,
  upsertLabCustomApproachStyle,
} from '../data/combat/combatLewdApproachCustomStyles';
import {
  AGGRESSOR_RELATIVE_STANCES,
  type AggressorRelativeStanceId,
} from '../data/combat/combatLewdAggressorStances';
import type { CombatLewdPenetrateModeId } from '../data/combat/combatLewdActions';
import type { Sex } from '../types/characters';

const FAMILIES: CombatApproachPrimaryFamily[] = [
  'oralGive',
  'oralTake',
  'penetrate',
  'intercrural',
  'prep',
  'tribadism',
  'touchBundle',
  'sixtyNine',
];

const PEN_MODES: CombatLewdPenetrateModeId[] = [
  'oralGive',
  'oralTake',
  'vaginal',
  'anal',
  'sheathe',
  'digitalVaginal',
  'digitalAnal',
];

const TAG_OPTS: CombatApproachTag[] = [
  'gentle',
  'teasing',
  'hungry',
  'cruel',
  'deny',
  'teeth',
  'clitFocus',
  'clitAvoid',
  'deepTongue',
  'digitalV',
  'digitalA',
  'buttockHold',
  'breastTease',
  'wristPin',
  'throatSoft',
  'thrust',
  'grind',
  'shallow',
  'reachAround',
  'surpriseAnal',
  'dryRisk',
  'intercrural',
  'prep',
  'rearOnly',
  'noChest',
  'kiss',
  'tribadism',
  'sixtyNine',
  'mutualOral',
  'sheathe',
];

function prongsForSlot(
  slot: 'mouth' | 'left' | 'right' | 'hips'
): { id: string; label: string }[] {
  const limbs: CombatApproachLimb[] =
    slot === 'mouth'
      ? ['mouth']
      : slot === 'hips'
        ? ['hips', 'penis', 'vulva']
        : ['leftHand', 'rightHand'];
  return COMBAT_APPROACH_PRONGS.filter((p) => limbs.includes(p.limb)).map(
    (p) => ({ id: p.id, label: p.label })
  );
}

const card: CSSProperties = {
  borderRadius: 10,
  border: '1px solid rgba(244,114,182,0.35)',
  background: 'rgba(24,12,20,0.9)',
  padding: 12,
};

const btn: CSSProperties = {
  fontSize: 12,
  padding: '6px 10px',
  borderRadius: 6,
  border: '1px solid rgba(244,114,182,0.45)',
  background: 'rgba(88,28,68,0.55)',
  color: '#fce7f3',
  cursor: 'pointer',
};

const selectStyle: CSSProperties = {
  fontSize: 12,
  padding: '4px 6px',
  borderRadius: 6,
  border: '1px solid rgba(244,114,182,0.35)',
  background: 'rgba(15,8,12,0.9)',
  color: '#fce7f3',
};

export function CombatLewdApproachStyleComposer(props: {
  onLog?: (line: string) => void;
  /** Bump when customs change so parent can refresh Approach lists. */
  onCustomsChanged?: () => void;
}) {
  const [label, setLabel] = useState('Lab custom');
  const [blurb, setBlurb] = useState('Lab-authored approach style.');
  const [stanceId, setStanceId] = useState<AggressorRelativeStanceId>(
    'supineBodyPress'
  );
  const [primaryFamily, setPrimaryFamily] =
    useState<CombatApproachPrimaryFamily>('touchBundle');
  const [penetrateMode, setPenetrateMode] = useState<
    CombatLewdPenetrateModeId | ''
  >('');
  const [touchActionId, setTouchActionId] = useState('kissLips');
  const [aggressorSex, setAggressorSex] = useState<Sex | 'any'>('F');
  const [victimSex, setVictimSex] = useState<Sex | 'any'>('F');
  const [tags, setTags] = useState<CombatApproachTag[]>(['gentle']);
  const [mouth, setMouth] = useState('');
  const [left, setLeft] = useState('');
  const [right, setRight] = useState('');
  const [hips, setHips] = useState('');
  const [rev, setRev] = useState(0);

  const customs = useMemo(
    () => listLabCustomApproachStyles(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rev]
  );

  const bump = () => {
    setRev((n) => n + 1);
    props.onCustomsChanged?.();
  };

  const toggleTag = (t: CombatApproachTag) => {
    setTags((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]
    );
  };

  const save = () => {
    const id = slugLabApproachStyleId(label);
    if (!label.trim()) {
      props.onLog?.('[lab:style] Need a label.');
      return;
    }
    if (!mouth && !left && !right && !hips) {
      props.onLog?.('[lab:style] Pick at least one slot prong.');
      return;
    }
    if (COMBAT_APPROACH_STYLES.some((s) => s.id === id)) {
      props.onLog?.(
        `[lab:style] Id ${id} collides with authored catalog — rename.`
      );
      return;
    }
    const needsPen =
      primaryFamily === 'penetrate' ||
      primaryFamily === 'oralGive' ||
      primaryFamily === 'oralTake' ||
      primaryFamily === 'prep' ||
      primaryFamily === 'sixtyNine';
    upsertLabCustomApproachStyle({
      id,
      label: label.trim(),
      blurb: blurb.trim() || 'Lab custom style.',
      stanceIds: [stanceId],
      primaryFamily,
      penetrateMode: needsPen
        ? penetrateMode ||
          (primaryFamily === 'oralTake'
            ? 'oralTake'
            : primaryFamily === 'oralGive' ||
                primaryFamily === 'prep' ||
                primaryFamily === 'sixtyNine'
              ? 'oralGive'
              : 'digitalVaginal')
        : undefined,
      touchActionId:
        primaryFamily === 'tribadism'
          ? touchActionId || 'tribadism'
          : primaryFamily === 'touchBundle' ||
              primaryFamily === 'intercrural'
            ? touchActionId || 'rubMons'
            : undefined,
      aggressorSex: aggressorSex === 'any' ? 'any' : aggressorSex,
      victimSex: victimSex === 'any' ? 'any' : victimSex,
      tags,
      slots: {
        ...(mouth ? { mouth } : {}),
        ...(left ? { left } : {}),
        ...(right ? { right } : {}),
        ...(hips ? { hips } : {}),
      },
    });
    bump();
    props.onLog?.(
      `[lab:style] Saved ${id} · ${primaryFamily} · stance ${stanceId} (npcUsable false).`
    );
  };

  const loadIntoForm = (id: string) => {
    const s = customs.find((c) => c.id === id);
    if (!s) return;
    setLabel(s.label);
    setBlurb(s.blurb);
    setStanceId(s.stanceIds[0] ?? 'supineBodyPress');
    setPrimaryFamily(s.primaryFamily);
    setPenetrateMode(s.penetrateMode ?? '');
    setTouchActionId(s.touchActionId ?? 'rubMons');
    setAggressorSex(s.aggressorSex ?? 'any');
    setVictimSex(s.victimSex ?? 'any');
    setTags([...s.tags]);
    setMouth(s.slots.mouth ?? '');
    setLeft(s.slots.left ?? '');
    setRight(s.slots.right ?? '');
    setHips(s.slots.hips ?? '');
  };

  const slotSelect = (
    slot: 'mouth' | 'left' | 'right' | 'hips',
    value: string,
    set: (v: string) => void
  ) => (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11 }}>
      <span style={{ opacity: 0.7 }}>{slot}</span>
      <select
        style={selectStyle}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        <option value="">—</option>
        {prongsForSlot(slot).map((p) => (
          <option key={p.id} value={p.id}>
            {p.label} ({p.id})
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <section style={{ ...card, marginBottom: 14, fontSize: 12 }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          alignItems: 'baseline',
          marginBottom: 10,
        }}
      >
        <strong style={{ color: '#fbcfe8', fontSize: 13 }}>
          Develop a style
        </strong>
        <span style={{ opacity: 0.65 }}>
          Lab-owned · npcUsable false · session memory only
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
          gap: 8,
          marginBottom: 10,
        }}
      >
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ opacity: 0.7 }}>Label</span>
          <input
            style={{ ...selectStyle, width: '100%' }}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ opacity: 0.7 }}>Stance</span>
          <select
            style={selectStyle}
            value={stanceId}
            onChange={(e) =>
              setStanceId(e.target.value as AggressorRelativeStanceId)
            }
          >
            {AGGRESSOR_RELATIVE_STANCES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ opacity: 0.7 }}>Primary family</span>
          <select
            style={selectStyle}
            value={primaryFamily}
            onChange={(e) =>
              setPrimaryFamily(e.target.value as CombatApproachPrimaryFamily)
            }
          >
            {FAMILIES.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ opacity: 0.7 }}>Penetrate mode</span>
          <select
            style={selectStyle}
            value={penetrateMode}
            onChange={(e) =>
              setPenetrateMode(
                e.target.value as CombatLewdPenetrateModeId | ''
              )
            }
          >
            <option value="">—</option>
            {PEN_MODES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ opacity: 0.7 }}>Touch action id</span>
          <input
            style={{ ...selectStyle, width: '100%' }}
            value={touchActionId}
            onChange={(e) => setTouchActionId(e.target.value)}
            placeholder="kissLips / tribadism / rubMons"
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ opacity: 0.7 }}>Aggressor sex</span>
          <select
            style={selectStyle}
            value={aggressorSex}
            onChange={(e) => setAggressorSex(e.target.value as Sex | 'any')}
          >
            <option value="any">any</option>
            <option value="F">F</option>
            <option value="M">M</option>
          </select>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ opacity: 0.7 }}>Victim sex</span>
          <select
            style={selectStyle}
            value={victimSex}
            onChange={(e) => setVictimSex(e.target.value as Sex | 'any')}
          >
            <option value="any">any</option>
            <option value="F">F</option>
            <option value="M">M</option>
          </select>
        </label>
      </div>

      <label
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
          marginBottom: 10,
        }}
      >
        <span style={{ opacity: 0.7 }}>Blurb</span>
        <input
          style={{ ...selectStyle, width: '100%' }}
          value={blurb}
          onChange={(e) => setBlurb(e.target.value)}
        />
      </label>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, minmax(120px, 1fr))',
          gap: 8,
          marginBottom: 10,
        }}
      >
        {slotSelect('mouth', mouth, setMouth)}
        {slotSelect('left', left, setLeft)}
        {slotSelect('right', right, setRight)}
        {slotSelect('hips', hips, setHips)}
      </div>

      <div style={{ marginBottom: 10 }}>
        <div style={{ opacity: 0.7, marginBottom: 4 }}>Tags</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {TAG_OPTS.map((t) => {
            const on = tags.includes(t);
            return (
              <button
                key={t}
                type="button"
                style={{
                  ...btn,
                  padding: '3px 7px',
                  fontSize: 11,
                  opacity: on ? 1 : 0.45,
                  background: on
                    ? 'rgba(190, 24, 93, 0.55)'
                    : 'rgba(40,20,30,0.6)',
                }}
                onClick={() => toggleTag(t)}
              >
                {t}
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <button type="button" style={btn} onClick={save}>
          Save as style
        </button>
        <button
          type="button"
          style={{ ...btn, opacity: 0.75 }}
          onClick={() => {
            clearLabCustomApproachStyles();
            bump();
            props.onLog?.('[lab:style] Cleared all Lab custom styles.');
          }}
          disabled={customs.length === 0}
        >
          Clear customs
        </button>
      </div>

      {customs.length > 0 ? (
        <div>
          <div style={{ opacity: 0.7, marginBottom: 6 }}>
            Saved ({customs.length})
          </div>
          <ul style={{ margin: 0, paddingLeft: 16, lineHeight: 1.55 }}>
            {customs.map((c) => (
              <li key={c.id}>
                <code style={{ color: '#f9a8d4' }}>{c.id}</code> — {c.label} ·{' '}
                {c.primaryFamily} · {c.stanceIds.join(',')}
                <button
                  type="button"
                  style={{ ...btn, marginLeft: 8, padding: '2px 6px' }}
                  onClick={() => loadIntoForm(c.id)}
                >
                  Load
                </button>
                <button
                  type="button"
                  style={{
                    ...btn,
                    marginLeft: 4,
                    padding: '2px 6px',
                    opacity: 0.7,
                  }}
                  onClick={() => {
                    removeLabCustomApproachStyle(c.id);
                    bump();
                    props.onLog?.(`[lab:style] Removed ${c.id}.`);
                  }}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div style={{ opacity: 0.55 }}>No Lab custom styles yet.</div>
      )}
    </section>
  );
}
