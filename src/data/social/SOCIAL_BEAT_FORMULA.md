# Formulaic social beats

Parameterized **feel** on each task/action/event × participant state → ST-first outcomes (emotion weather + relationship ST). Direct LT / emotional durables remain exceptions (`SOCIAL_ST_FIRST.md`).

**Status:** schema + matrices + resolver **wired into** `planSocialTask` / SocialLab assign + Planned effects. Logistics (flags/mutations) stay in the planner; affect is formulaic. Smokes: `smokeBeatFormula`, `smokeSocialCampChores`, `smokeSocialTaskClock`.

**Catalog independence:** `FELT_TO_EMOTION` / `FELT_TO_ST` map **felt axes → outcomes**, not task ids. A large task dictionary is optional for tuning coverage; it is not a prerequisite for the matrices.

---

## Why formulaic

Hand-writing every consequence for every cast pair does not scale. Author **what the beat is**; one engine combines that with Amberyl, Sain, edge state, and roles.

```text
beat.feel × unit(sex, temperament, mood, pressures, body, …) × edge × role
  → emotions + relationship ST  (+ energy / mutations as exceptions)
```

---

## Beat feel parameters (`BeatFeelParams`)

All continuous axes are **0–1** unless noted. `kind` stays a UI/idle tag; feel drives experience.

### Body / world load

| Param | Meaning |
|-------|---------|
| `physicalEffort` | Muscle / stamina drain → **energy** exception (scaled by CON/stamina, mood tired) |
| `mentalEffort` | Attention / planning / vigilance tax — **not** gated by strength; women are not penalized for low STR here |
| `hazard` | Threat / injury exposure → fear weather; optional acute stress exception above threshold |
| `discomfort` | Dirt, cold, awkward body, pain-adjacent |
| `comfort` | Warmth, cleanliness, ease (can coexist with mid effort) |

### Activity valence

| Param | Meaning |
|-------|---------|
| `duty` | Feels like obligation / chore |
| `play` | Feels like leisure / entertainment |
| `mastery` | Competence display opportunity (success/failure branches) |

### Social texture

| Param | Meaning |
|-------|---------|
| `togetherness` | Shared presence → warmth / familiarity crystallize path |
| `care` | Asymmetric tending → gratitude / admiration by role |
| `exposure` | Being seen → embarrassment path |
| `intimacy` | Soft romantic/sexual charge → desireHeat / arousal (gated) |
| `vulnerability` | Emotional risk / confiding |
| `status` | 0–1 evaluative heat (praise/scrutiny); sign comes from outcome quality |

### Gender coding (locked)

| Param | Range | Meaning |
|-------|-------|---------|
| `genderCode` | **−1…+1** | −1 feminine-coded … 0 neutral … +1 masculine-coded |

Examples: laundry/sewing/cook lean negative; scout/heavy haul/hazard lean positive; tend_wounds / share_watch near 0–mild.

**Judgment uses performer `sex` vs `genderCode`** — no unit masculinity meter in v1. Optional later `genderRoleFit` for defiant presentation.

### Roles & competence domain

```ts
roleMap: { primary: BeatRole; partner?: BeatRole }
// BeatRole: solo | peer | giver | receiver | lead | assist
competenceDomain?: 'survival' | 'campcraft' | 'cook' | 'medicine' | 'domestic' | 'social' | 'none'
```

### Logistics (outside feel)

`timeCostMinutes`, participant caps, `requiresPartner`, `flags`, `mutations` — unchanged idea; mutations stay explicit exceptions.

---

## Gender-role competence skew (locked)

Romance/relationship building leans on **traditional gender expectations** to a reasonable degree. Observers (any sex) and self-image use the same culture rules:

| Situation | Relational / self impact |
|-----------|---------------------------|
| Woman low physical / easily frightened on masc-coded beat | **Soft** judgment — less admiration loss, less irritation/respect hit than the same shortfall on a man |
| Man weak at fem-coded domestic (laundry, sewing, cook) | **Soft** judgment — same softening |
| Woman keeps up on masc-coded / man excels on fem-coded | **Bonus** admiration (and soft joy/pride weather for the performer) |
| Man outclassed by a woman on masc-coded, or woman outclassed by a man on fem-coded | Small **self-image** hit (embarrassment / pride− path via emotion) |
| Same outclass, but partners + reaction is categorical **pride** in the other | Self-image hit **waived** or flipped to pride/love weather |

Implementation sketch (resolver later):

```text
expectMatch = sexMascSignal(unit) * genderCode   // M on +code, F on −code → high “in lane”
shortfallSeverity *= lerp(1, softJudgeMult, expectMatch)      // in-lane failure judged harder
crossSuccessBonus *= lerp(soft, hard, −expectMatch)           // cross-lane success more impressive
outclassedByOpposite *= inLaneExpect * partnerCrossSuccess
if (partners && prideReaction) outclassedSelfHit ≈ 0
```

ST targets: admiration / irritation toward performer; performer’s embarrassment or joy. Respect/trust LT via crystallize.

---

## Temperament × mood fatigue & failure (locked)

Split **body fatigue** from **emotional tax**.

### Physical / mental effort tax

| | Body (energy exception) | Emotional tax (emotion weather) |
|--|-------------------------|----------------------------------|
| Drivers | `physicalEffort` × CON/stamina × mood.tired; `mentalEffort` × energy/agency soft | Effort × **temperament labor profile** × solitude vs company × mood |
| Melancholic–Phlegmatic | Normal body cost | **Lower** emotional tax from solitary high-effort labor (gathering wood alone sits fine) |
| Sanguine–Choleric | Normal body cost | **Higher** emotional tax from dull solitary duty (restlessness / thin anger or sorrow); company + play dampens |

Mood overlays: `tired` / `overwhelmed` raise both body and emotional effort tax; `driven` lowers emotional tax of duty; `playful` lowers tax when `play` is mid-high.

### Failure / mistake tax (mastery path)

| Temperament lean | Bad at assigned task |
|------------------|----------------------|
| Melancholic–Phlegmatic | **High** emotional tax — sorrow, embarrassment, agency bruise |
| Sanguine–Choleric | **Low** — shrugs; thin embarrassment at most; recovers toward joy/play |

Company can share or soften failure (togetherness); public `exposure` amplifies failure tax for everyone, more for shame-prone pressureMods (e.g. Amberyl).

---

## Resolution pipeline (ST-first)

```text
1. Felt vector (per unit)
   feltPhysical = physicalEffort × bodyFatigueMult(CON, stamina, mood)
   feltMental   = mentalEffort   × mentalFatigueMult(energy, agency, mood)  // no STR
   feltHazard   = hazard × hazardSens(stress, agency, pressureMods, temperament)
   feltLaborEmotion = effortBlend × temperamentLaborTax(solo?, duty, play, mood)
   feltFailure  = (1 − quality) × mastery × temperamentFailureTax × exposure
   feltCare / exposure / intimacy / togetherness … as in base sketch
   + genderExpect modulators on mastery success/failure / outclass

2. Emotions ← M_emotion · felt   then expression bias (table 2)
3. Relationship ST ← M_st · felt × roles × gender judgment × Option-4 ST mult
4. Exceptions: energy from feltPhysical (+ light mental); acute hazard stress; mutations/flags
```

LT familiarity/trust/respect and pride/belonging/shame durables come from crystallize, not hand pushes.

---

## Amberyl vs Sain (same beat)

Both `Sanguine-Choleric`, divergent pressureMods / body / mood.

### `scout_path` (masc-coded, high hazard, mid physical+mental)

| | Amberyl (F, worrier, lower CON) | Sain (M, resilient, high CON) |
|--|----------------------------------|-------------------------------|
| Body fatigue | Higher (CON/stamina) | Lower |
| Hazard → fear | Higher (stress mods + agency) | Lower; more joy/mastery |
| In-lane expect | Low (F on +genderCode) — fear/shortfall judged **soft** | High — shortfall would sting more; success is “expected” |
| Cross impress | Keeping up → **bonus** admiration from observers | Baseline competence less “surprising” |
| Emotional labor tax | San–Cho restless if scout feels like pure duty alone | Same lean, but optimism + lower stress → shrugs discomfort |

### `do_laundry` for partner (fem-coded, high duty, low physical, mid exposure)

| | Amberyl | Sain |
|--|---------|------|
| In-lane | F on −code — competence expected; excellence normal admiration | M on −code — competence → **bonus** admiration; failure judged soft |
| Failure tax | San–Cho shrugs mistakes | Same shrug; Melancholic partner would spiral more |
| Self outclassed | If a man outclasses her at laundry — small self hit unless proud-of-him | If outclassed by a woman at laundry — soft (out of lane); if outclassed by a woman at scout — self-image hit unless pride-in-her |

---

## Files

| File | Role |
|------|------|
| `socialLabScaffold.ts` | `BeatFeelParams`, `feel` on each template |
| `beatFeelMatrices.ts` | `FELT_TO_EMOTION`, `FELT_TO_ST`, tuning |
| `../utils/social/beatGenderJudgment.ts` | sex × genderCode judgment |
| `../utils/social/beatTemperamentTax.ts` | labor / failure / body / hazard mults |
| `../utils/social/resolveBeatEffects.ts` | formula resolver (parallel to hand planner) |
| `SOCIAL_ST_FIRST.md` | ST-first write policy |
| `SOCIAL_INTERACTION_CHEATSHEET.md` | Content bible (still ST residue language) |
| `planSocialTask.ts` | Live hand planner until formula path swaps in |

## Next coding phases

1. ~~Schema + fill `feel` on current 10 tasks~~
2. ~~Matrices + gender/temperament helpers + `resolveBeatEffects` + Amberyl×Sain smoke~~
3. ~~Wire formula into `planSocialTask` / SocialLab; emotion drip on Pass Time apply~~
4. ~~Retire emotional/relational hand deltas; keep mutations/flags~~
5. SocialLab felt breakdown preview (debugFelt)
6. ~~Grow catalog from cheatsheet with `feel` only~~ (+34 in `socialBeatCatalogExpand.ts`; 44 total)
7. Outcome-branch templates (reject, betrayal, cheat) + optional lab kind filters
8. Optional: deprecate unused `SOCIAL_TASK_TUNING` magnitudes once confirmed unused
