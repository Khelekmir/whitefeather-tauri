# Unit emotion state

Storage + helpers for emotion weather. Catalogs: table 1 crystallize, table 2 expression bias.

**ST-first:** social events default to writing this weather (plus relationship ST); durable / LT direct writes are exceptions — `../data/social/SOCIAL_ST_FIRST.md`.

**Absorbed** former fleeting mood swings (`moodSwings` removed).

## Storage

`socialStats.dynamic.emotions?: Partial<Record<UnitEmotionId, number>>` (0–100)

`socialStats.dynamic.embarrassmentCrystalContext?: 'hostile' | 'lover' | 'neutral'` — set by beats (public kiss); cleared when embarrassment snaps off.

## API (`emotionState.ts`)

| Call | Role |
|------|------|
| `readEmotion` / `nudgeEmotion(s)` / `nudgeEmotionsBiased` | Raw / table-2 writes |
| `driftEmotions` / `driftEmotionsAndApplyPressures` | Fade + table 1 chips |
| `applyPublicExposureEmotions` | Lover/hostile kiss → emotions + frame + durable pride/shame |
| `listSalientEmotions` / `emotionTellLine` | Mood UI / tells |
| `setEmbarrassmentCrystalContext` | Beat frames for crystallize |

## SocialLab

- Pass Time: `driftEmotionsAndApplyPressures` (uses unit frame or neutral)
- Mood panel: emotion nudges + public kiss
- Mood resolve + ST overlay read `emotions`

## Smoke

```bash
npx tsx scripts/smokeEmotionAbsorb.ts
npx tsx scripts/smokeEmotionState.ts
```
