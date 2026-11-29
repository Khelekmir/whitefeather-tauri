# Emotion → durable pressure crystallize (table 1)

Unit-local **emotion weather** fades into **durable pressure climate**. Locked as a typed catalog; Pass Time apply / SocialLab writers are **not** wired yet.

## Files

| File | Role |
|------|------|
| `emotionCatalog.ts` | Emotion ids, labels, `primary` vs `intensifier` |
| `emotionPressureCrystallization.ts` | Weight table, Embarrassment knobs, helpers |
| `../utils/social/PRESSURES.md` | Durable pressure meanings |

Related:

- Dyadic ST → pressure chips: `relationshipPressureCrystallization.ts`
- Runtime + absorb of former fleeting swings: `../utils/social/emotionState.ts`

---

## Layer model

```text
emotion weather (joy, fear, …)  ──crystallize──►  durable meters (stress, belonging, …)
       ▲                                                    │
       │ expression bias (table 2, later)                   │ idle drift → baseline/anchor
       └────────────────────────────────────────────────────┘
```

- **painLoad** — derived from wounds; never an emotion crystallize target.
- **lust** — standing lewd climate; **arousal** weather soft-nudges it among other sinks.
- **ST-first (locked):** most social beats spike **emotions** + relationship ST first; durable / LT direct writes are exceptions — policy + task audit in `SOCIAL_ST_FIRST.md` (march → energy, injury → painLoad, acute hazard stress, …).

---

## Cast

| Id | Crystallize class | Blurb |
|----|-------------------|--------|
| joy | primary | Bright uplift |
| sorrow | primary | Grief / comedown |
| anger | primary | Heat to push back |
| fear | primary | Dread / alarm |
| love | primary | Heart-full (dyadic bridge later) |
| surprise | primary | Startle / sudden update |
| arousal | primary | Ephemeral desire weather |
| embarrassment | **intensifier** | Being seen — full emotion for tells; special crystallize |

---

## Formula (future runtime)

```text
pressureDelta[id] += fadedEmotion × weight[id] × emotionCrystalGain
```

- `emotionCrystalGain` = **0.35** (`EMOTION_CRYSTAL_TUNING`)
- Scale: marginal ≈ 0.04–0.06 · slight ≈ 0.08–0.10 · moderate ≈ 0.12–0.16 · significant ≈ 0.18–0.24  
  (same language as ST → pressure crystallize)

**Multi-sink rule:** every **primary** maps to **≥2** personalized pressures (enforced by `assertPrimaryMultiSink` on module load).

---

## Primary → pressure weights

| Emotion | stress | energy | belonging | agency | pride | shame | lust |
|---------|--------|--------|-----------|--------|-------|-------|------|
| joy | −0.10 | +0.08 | +0.12 | +0.06 | +0.10 | | |
| sorrow | +0.16 | −0.10 | −0.08 | −0.06 | −0.05 | +0.04 | |
| anger | +0.14 | +0.04 | −0.06 | +0.10 | +0.08 | | |
| fear | +0.18 | −0.08 | −0.04 | −0.14 | −0.06 | +0.05 | |
| love | −0.08 | | +0.16 | | +0.06 | −0.04 | +0.08 |
| surprise | +0.08 | +0.06 | | +0.05 | | | |
| arousal | +0.06 | −0.04 | | | | +0.04 | +0.16 |

Intent (why not one tug):

- **Joy** — belonging/pride/energy up, stress down, small agency glow  
- **Sorrow** — load + fatigue + belonging bruise + agency/pride dip + soft self-reproach  
- **Anger** — stress + agency/pride heat; belonging soft-hit; mobilized energy trickle  
- **Fear** — stress + agency collapse; energy/belonging/pride down; feeling-small shame trickle  
- **Love** — belonging + soft lust + pride; ease stress/shame  
- **Surprise** — stress jolt + energy + small agency (update), no single dominant sink  
- **Arousal** — lust among stress / energy / body-awareness shame (not lust-only)

---

## Embarrassment (in-layer intensifier)

Stays a **first-class emotion** for vocabulary, tells, and social gates. On crystallize it does **not** use a fat primary-style row.

### Intensifier (main path)

While Embarrassment is salient (≥ **8** on 0–100), co-present **primary** crystallize weights are scaled:

```text
mult = min(cap, 1 + (embarrassment/100) × embarrassmentIntensify)
effectiveWeight = weight × mult
```

| Knob | Value |
|------|-------|
| `embarrassmentIntensify` | 0.35 |
| `embarrassmentIntensifyCap` | 1.40 |
| `embarrassmentSalienceMin` | 8 |

Helpers: `embarrassmentIntensifyMult`, `intensifyPrimaryWeights`.

Joy/Love under Embarrassment harden bond-ish climate chips; Fear/Sorrow harden load/bruise chips — tone comes from **which** primaries are present, not from a split intensifier table in v1.

### Thin direct path (context)

Writer-supplied frame (`hostile` \| `lover` \| `neutral`):

| Context | stress | shame | pride | belonging |
|---------|--------|-------|-------|-----------|
| hostile | +0.08 | +0.14 | −0.06 | −0.04 |
| lover | | | +0.05 | +0.04 |
| neutral | +0.04 | | | |

**shame ≠ embarrassment:** shame climate from hostile (or future moral) frames, not from raw Embarrassment alone.

---

## Companion

- **Table 2 (live catalog):** expression bias — durables shape emotion write mults → `EMOTION_EXPRESSION_BIAS.md`

## Thin runtime (helpers live)

- `src/utils/social/emotionState.ts` + `EMOTION_STATE.md` — storage, biased write, fade→pressure chips  
- SocialLab Pass Time / combat writers still **not** hooked  

## Out of scope (later wiring)

1. Love → dyadic ST/LT bridge  
2. Explicit list of beats allowed to write durables directly  
3. More beat writers beyond public exposure  
