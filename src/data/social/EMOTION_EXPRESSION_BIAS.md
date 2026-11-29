# Emotion expression bias (table 2)

Durable **climate** shapes which **emotion weather** a beat writes hardest.

Companion to crystallize table 1 (`EMOTION_CRYSTALLIZE.md`):  
table 2 = pressures → emotion write mults · table 1 = emotion fade → pressure chips.

Catalog + pure helpers only — combat/social writers not wired yet.

## Files

| File | Role |
|------|------|
| `emotionExpressionBias.ts` | High/low contribution tables, `computeExpressionBiasMults`, `applyExpressionBiasToDeltas` |
| `emotionCatalog.ts` | Emotion ids (includes Embarrassment) |
| `../utils/social/PRESSURES.md` | Durable meanings |

---

## Formula

```text
acc[emotion]  = Σ  softHigh(pressure) × HIGH[pressure][emotion]
              + Σ  softLow(pressure)  × LOW[pressure][emotion]

mult[emotion] = clamp(1 + acc[emotion], 0.55 … 1.55)
```

- **Additive + clamp** (same family as Option-4 ST receptivity).
- `softHigh` / `softLow` match `resolveMood` curves (mid meters ≈ no bias).
- Near-1 snap: `|mult − 1| ≤ 0.02` → `1`.

Future writer sketch:

```text
rawEmotionDeltas  --bias-->  scaledDeltas  --apply-->  emotion meters
```

`applyExpressionBiasToDeltas(deltas, levels)` does the middle step.

---

## Design intent (injury example)

Beat proposes Fear + Anger + Surprise (and maybe Sorrow). Climate reweights:

| Climate | Effect on expression |
|---------|----------------------|
| High **pride** | Anger↑ Fear↓; Embarrassment slightly more salient (face) |
| Low **agency** | Fear↑ Anger↓ Sorrow↑ |
| High **painLoad** | Fear↑ Sorrow↑ Surprise↑ Anger soft↑; Joy/Love/Arousal↓ |
| High **stress** | Fear↑ Sorrow↑ Joy/Love↓ |
| High **shame** | Embarrassment↑; Joy/Love↓ |
| High **lust** | Arousal↑; soft Love / Embarrassment |
| High **belonging** | Love↑ Joy↑; soft damp on Fear/Anger |

Embarrassment stays **in-layer**: bias can raise or lower how hard Embarrassment spikes; crystallize intensifier (table 1) still applies on fade.

---

## HIGH contributions (draft)

When meter is high (`softHigh`):

| Pressure | Raises | Lowers |
|----------|--------|--------|
| stress | fear, sorrow, anger, surprise | joy, love, arousal |
| energy | joy, anger, surprise | fear, sorrow |
| belonging | love, joy, embarrassment, sorrow (group stakes) | fear, anger |
| agency | anger, surprise, joy | fear, sorrow, embarrassment |
| pride | anger, joy, love, embarrassment | fear, sorrow |
| shame | embarrassment, sorrow, fear, anger, arousal | joy, love |
| lust | arousal, love, embarrassment, joy | fear |
| painLoad | fear, sorrow, surprise, anger, embarrassment | joy, love, arousal |

## LOW contributions (draft)

When meter is low (`softLow`):

| Pressure | Raises | Lowers |
|----------|--------|--------|
| stress | joy, love | fear, sorrow |
| energy | sorrow, fear | joy, anger, surprise |
| belonging | sorrow, fear, anger | love, joy |
| agency | fear, sorrow, embarrassment | anger, surprise, joy |
| pride | fear, sorrow, embarrassment | anger, joy |
| shame | joy, love | embarrassment |
| lust | — | arousal, love |
| painLoad | joy, love | fear, sorrow |

Exact coefficients live in `PRESSURE_HIGH_TO_EMOTION_BIAS` / `PRESSURE_LOW_TO_EMOTION_BIAS`.

---

## Tuning knobs

`EMOTION_EXPRESSION_BIAS_TUNING`:

| Knob | Value |
|------|-------|
| `multMin` | 0.55 |
| `multMax` | 1.55 |
| `snapEpsilon` | 0.02 |

---

## Runtime helper

`nudgeEmotionsBiased` in `../utils/social/emotionState.ts` applies this table then writes `socialStats.dynamic.emotions`.

## Out of scope (later)

- Wiring into combat wound / social task emotion writers  
- Combining with temperament as a second lens (optional)  
- SocialLab Pass Time hook for fade  
