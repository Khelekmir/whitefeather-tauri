# Social events — ST-first writer policy

Locked principle for social **tasks / actions / events**.

> All social events are considered for **short-term emotional** and **short-term relational** impact. Writing **long-term** variables (durable pressures / mood climate, relationship LT) **directly** is by **exception**.

Related layers: `../utils/social/PRESSURES.md`, `EMOTION_CRYSTALLIZE.md`, `EMOTION_STATE.md` (via utils), `SOCIAL_INTERACTION_CHEATSHEET.md`, `SOCIAL_BEAT_FORMULA.md` (parameterized feel → formula), `planSocialTask.ts`.

---

## Layer map

| Scope | Short-term (default event write) | Long-term (exception / crystallize) |
|-------|----------------------------------|-------------------------------------|
| **Internal** (unit-local) | Emotion weather (`socialStats.dynamic.emotions`) | Durable pressures + derived mood climate |
| **External** (directed edge A→B) | Relationship ST (`warmth`, `gratitude`, `admiration`, `desireHeat`, …) | Relationship LT (`familiarity`, `trust`, `affection`, `respect`, …) |

```text
social beat
  ├─► emotion weather  ──Pass Time crystallize──► durable pressures ──► mood
  └─► relationship ST  ──Pass Time crystallize──► relationship LT
                         (+ soft ST→pressure chips)
```

- Expression bias (table 2) scales emotion writes from current durables.
- Emotion crystallize (table 1) and ST→LT / ST→pressure tables move weather into standing climate.
- Mood stays kinetic from recent weather + pressures — not a second standing LT aggregate.

---

## Default vs exception

### Default (author every social beat against these)

1. **Internal ST** — nudge emotion weather (biased write via `nudgeEmotionsBiased`).
2. **External ST** — nudge directed relationship short-term axes.

Completion vs continuous timing still applies (drip during busy time vs one-shot on finish). The *channel* is ST; the *schedule* is orthogonal.

### Exceptions (direct LT / durable writes — document why)

Allowed when the beat is **physical / logistical / structural**, or a rare **story beat** that should skip weather:

| Kind | Examples | Rationale |
|------|----------|-----------|
| Activity energy cost | march, gather, cook, watch | Fatigue is body-load, not an emotion spike |
| Hazard / injury load | scout stress, wound → `painLoad` | Derived or acute body state |
| Explicit world flags / mutations | `gathered_firewood`, bathe clear skin, tend dress | Inventory / body state, not affect |
| Rare story LT bump | (none locked yet) | Mark in handler comment + this audit |

**Prefer migrate** when a current direct write is really an *emotional* outcome (pride, belonging, shame relief, stress-as-mood, familiarity-from-time-together, trust-from-shared-risk). Those should become emotion + ST weather; LT / durables arrive via crystallize.

---

## Authoring checklist (new handlers)

1. What does the beat feel like **right now**? → emotion ids + magnitudes.
2. What residue sits **between** these two people? → relationship ST axes.
3. Is any durable / LT write **necessary now**, or can crystallize carry it? If necessary, name the exception in the plan branch.
4. Gates (eligibility) may still **read** LT; outcome **writes** stay ST-first unless excepted.
5. Preview / Planned effects should surface emotion + ST first; LT/pressure-direct as called-out exceptions.

---

## Audit — `planSocialTask.ts` (live catalog)

**Update:** planner now calls `resolveBeatEffects` for emotions + relationship ST + energy/hazard/pack-stress exceptions; logistics flags/mutations only. Direct LT and emotional-pressure hand deltas **retired**. Historical audit rows below kept for reference.

Status key (historical):

- **ST-ok** — already writes relationship ST (aligned).
- **Emotion gap** — no emotion weather write yet (should add on migration).
- **Migrate** — currently writes LT or “emotional” pressure directly; candidate to move to ST/emotion.
- **Exception keep** — physical / structural direct write; keep as exception.

| Task | Relationship ST | Relationship LT (direct) | Pressure direct | Verdict |
|------|-----------------|--------------------------|-----------------|---------|
| `gather_firewood` solo | — | — | energy−, pride+, stress− | energy = **exception keep**; pride/stress− = **migrate** → joy / relief weather |
| `gather_firewood` paired | warmth continuous | familiarity completion | energy− both, belonging+ | warmth **ST-ok**; familiarity **migrate** → ST familiarity-path / warmth time; belonging **migrate** → love/joy; energy **exception keep** |
| `set_up_camp` | warmth continuous | familiarity completion | energy−, stress−, belonging+ | warmth **ST-ok**; familiarity + belonging + stress− **migrate**; energy **exception keep** |
| `strike_camp` | warmth continuous | familiarity completion | energy−, stress+ | warmth **ST-ok**; familiarity **migrate**; energy **exception keep**; stress+ pack-out = **exception keep** (acute load) *or* mild fear/anger weather later |
| `scout_path` solo | — | — | energy−, stress+, pride completion | energy + hazard stress = **exception keep**; pride = **migrate** → joy |
| `scout_path` paired | warmth continuous; admiration + gratitude completion → scout | familiarity + **trust** completion | energy−, stress+ both | ST rows **ST-ok**; familiarity + trust **migrate** (trust especially should crystallize from shared-risk ST); energy/stress **exception keep** |
| `share_watch` | warmth + desireHeat continuous | familiarity completion | energy− | ST **ST-ok**; familiarity **migrate**; energy **exception keep** |
| `cook_meal` solo | — | — | energy−, stress−, pride+, belonging+ | energy **exception keep**; pride/belonging/stress− **migrate** |
| `cook_meal` paired | gratitude + warmth completion | — | energy− cook, pride cook, stress− eater | ST **ST-ok**; pride **migrate**; energy **exception keep**; eater stress− soft **migrate** → relief/joy |
| `do_laundry` | gratitude + warmth completion (if partner) | — | energy− tiny | ST **ST-ok**; energy **exception keep** |
| `bathe` | — | — | shame− | shame− **migrate** → emotion relief / −embarrassment path (durable shame via crystallize) |
| `bathe_together` | warmth + desireHeat completion | — | shame− both | ST **ST-ok**; shame− **migrate** |
| `tend_wounds` | warmth continuous healer→patient; gratitude + admiration completion patient→healer | — | patient stress− | ST **ST-ok**; patient stress− **migrate** → relief/fear-down weather (*optional* tiny stress exception if treating as acute care load) |
| stub (unknown id) | warmth continuous if paired | familiarity completion | — | warmth **ST-ok**; familiarity **migrate** |

### Helpers that encode the debt

| Helper | Channel | Note |
|--------|---------|------|
| `mutualWarmth` | ST | Good default pattern |
| `mutualFamiliarity` | **LT** | Treat as temporary; replace with ST that crystallizes familiarity |
| `mutualTrust` | **LT** | Same — shared-risk should spike ST (admiration / warmth / low suspicion), then crystallize trust |
| `pushPressure` | durable | OK for energy / acute hazard; emotional meters should yield to emotion weather |

### Counts (approx.)

- Tasks with relationship ST already: most paired rows + laundry/cook/tend/scout partner payoffs.
- Tasks with **direct LT**: familiarity on gather/set/strike/scout/share_watch/stub; **trust** on paired scout.
- Tasks with **emotional pressure-direct** (migrate candidates): pride, belonging, shame−, many stress± used as mood.
- Tasks with **emotion weather writes**: **0**.

---

## Migration order (when coding — not this lock-in)

1. Add emotion deltas to `TaskEffectPlan` (or parallel apply path) + Planned effects preview.
2. Replace `mutualFamiliarity` / `mutualTrust` completion bumps with ST writers; rely on existing ST→LT crystallize.
3. Rewire pride / belonging / shame / “mood stress” through emotions; keep energy + true hazard stress as documented exceptions.
4. Update cheatsheet rows that say “familiarity +” / “trust +” as crystallize paths, not direct LT writes.
5. Smoke: plan preview + Pass Time drip + crystallize still move LT/pressures.

---

## Doc pointers

| Doc | Role |
|-----|------|
| This file | Principle + live audit |
| `SOCIAL_INTERACTION_CHEATSHEET.md` | Design bible — ST residue first |
| `EMOTION_CRYSTALLIZE.md` | Emotion → pressure (table 1) |
| `EMOTION_EXPRESSION_BIAS.md` | Pressure → emotion write mults (table 2) |
| `SOCIAL_TASKS_FOLLOWUP.md` | Resume queue; points here for ST-first |
| `../utils/social/planSocialTask.ts` | Live writers under audit |
