/**
 * tipPush-scaled minEdge: soft hold builds edge; firm push tips near squirt floor.
 * Run: npx tsx scripts/smokeTipEdgeHold.ts
 */
import {
  createEncounterArousalState,
  effectiveClimaxMinEdge,
  updateEncounterArousal,
} from '../src/utils/lewd/encounterArousal.ts';
import { LEWD_TUNING as T } from '../src/utils/lewd/lewdTuning.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const Tip = T.encounter.climaxTip;

console.log('=== effectiveClimaxMinEdge ===');
{
  const soft = effectiveClimaxMinEdge(Tip.tipPushSoftRef);
  const mid = effectiveClimaxMinEdge(3.0);
  const firm = effectiveClimaxMinEdge(4.0);
  const hot = effectiveClimaxMinEdge(6.2);
  console.log(
    `soft@${Tip.tipPushSoftRef}=${soft} mid@3=${mid.toFixed(1)} firm@4=${firm.toFixed(1)} hot@6.2=${hot.toFixed(1)} (cap ${Tip.minEdgeCap})`
  );
  assert(soft === Tip.minEdge, 'soft ref keeps base minEdge');
  assert(firm >= 48 && firm <= Tip.minEdgeCap, `firm minEdge near squirt band (${firm})`);
  assert(hot === Tip.minEdgeCap, 'hot push hits cap');
  assert(mid > soft && mid < firm, 'mid between soft and firm');
}

console.log('\n=== Integrator: soft clit builds past early tip zone ===');
{
  let s = createEncounterArousalState();
  let tippedAt: { t: number; E: number; push: number } | null = null;
  let maxEBeforeTip = 0;
  for (let t = 1; t <= 120; t++) {
    const n = updateEncounterArousal(s, {
      psychQuality: 0.55,
      physioQuality: 0.4,
      erogenous: 0.95,
      deltaT: 1,
      sex: 'F',
    });
    if (!n.climaxed) maxEBeforeTip = Math.max(maxEBeforeTip, n.edge);
    if (n.climaxed && !tippedAt) {
      tippedAt = { t, E: n.edgeAtClimax, push: n.tipPush };
    }
    s = n;
    if (tippedAt) break;
  }
  assert(tippedAt, 'soft clit eventually tips');
  console.log(
    `soft tip @${tippedAt!.t}s E=${tippedAt!.E.toFixed(0)} push=${tippedAt!.push.toFixed(2)} (pre maxE=${maxEBeforeTip.toFixed(0)})`
  );
  assert(
    tippedAt!.E >= 48,
    `soft tip should near squirt edge band (E=${tippedAt!.E})`
  );
}

console.log('\n=== Integrator: firm clit denied at E28, tips at high E ===');
{
  // Seed near old early-tip zone with firm push qualities.
  let low = updateEncounterArousal(
    {
      ...createEncounterArousalState(),
      arousal: 55,
      edge: 28,
    },
    {
      psychQuality: 0.7,
      physioQuality: 0.85,
      erogenous: 0.95,
      deltaT: 1,
      sex: 'F',
    }
  );
  assert(!low.climaxed, `firm push at E28 must not tip (push=${low.tipPush.toFixed(2)}, needE≥${effectiveClimaxMinEdge(low.tipPush).toFixed(1)})`);

  const needFirm = effectiveClimaxMinEdge(4.79);
  let high = updateEncounterArousal(
    {
      ...createEncounterArousalState(),
      arousal: 55,
      edge: Math.max(54, needFirm + 0.5),
    },
    {
      psychQuality: 0.7,
      physioQuality: 0.85,
      erogenous: 0.95,
      deltaT: 1,
      sex: 'F',
    }
  );
  assert(
    high.climaxed,
    `firm push should tip once edge clears scaled minEdge (push=${high.tipPush.toFixed(2)}, needE≥${effectiveClimaxMinEdge(high.tipPush).toFixed(1)})`
  );
  console.log(
    `denied E28 push=${low.tipPush.toFixed(2)} need≥${effectiveClimaxMinEdge(low.tipPush).toFixed(1)}; tipped E→${high.edgeAtClimax.toFixed(0)} (need≥${effectiveClimaxMinEdge(high.tipPush).toFixed(1)})`
  );
}

console.log('\n=== ♀ re-tip: blocked in post-orgasm window, then hardened ===');
{
  // First tip at high edge.
  let s = updateEncounterArousal(
    {
      ...createEncounterArousalState(),
      arousal: 55,
      edge: 58,
    },
    {
      psychQuality: 0.7,
      physioQuality: 0.85,
      erogenous: 0.95,
      deltaT: 1,
      sex: 'F',
    }
  );
  assert(s.climaxed, 'first tip');
  assert(
    (s.orgasmSecondsRemaining ?? 0) > 1,
    'hypersens window after tip'
  );

  // Immediate firm push during window must not re-tip.
  let blocked = 0;
  let maxE = 0;
  for (let i = 0; i < 6; i++) {
    s = updateEncounterArousal(s, {
      psychQuality: 0.7,
      physioQuality: 0.85,
      erogenous: 0.95,
      deltaT: 1,
      sex: 'F',
    });
    if (s.climaxed) blocked += 1;
    maxE = Math.max(maxE, s.edge);
  }
  assert(blocked === 0, `no re-tip during post-orgasm window (got ${blocked})`);
  console.log(
    `post-orgasm hold: 6s firm push, tips=0, edge climbed to ${maxE.toFixed(0)}, window left=${(s.orgasmSecondsRemaining ?? 0).toFixed(1)}s`
  );

  // Drain window with weak stim, then tip again — gap should clear base window.
  let t = 6;
  let second: { t: number; E: number } | null = null;
  for (let i = 0; i < 40; i++) {
    t += 1;
    const stillWindow = (s.orgasmSecondsRemaining ?? 0) > 0.05;
    s = updateEncounterArousal(s, {
      psychQuality: 0.7,
      physioQuality: 0.85,
      erogenous: 0.95,
      deltaT: 1,
      sex: 'F',
    });
    if (s.climaxed) {
      second = { t, E: s.edgeAtClimax };
      assert(
        !stillWindow || t >= T.encounter.postOrgasm.durationBaseSeconds,
        'second tip should wait out hypersens window'
      );
      break;
    }
  }
  assert(second, 'second tip eventually');
  console.log(
    `second tip @+${second!.t}s after first seed E=${second!.E.toFixed(0)} (expect gap ≳ postOrgasm ~${T.encounter.postOrgasm.durationBaseSeconds}s + rebuild)`
  );
  assert(second!.t >= 10, `re-tip gap too short (${second!.t}s)`);
}

console.log('\nsmokeTipEdgeHold OK');
