// Ghost Guide's free answers: worked out on the phone from the app's own guide and the
// person's own numbers. No AI call, no running cost, works offline.
import { available, liveWeather, myRank, userStats, weather } from "./game";
import { GUIDE_FAQ } from "./seed";
import type { AppState } from "./types";

export interface GuideAnswer {
  text: string;
  actions: string[];
}

function personal(t: string, s: AppState): GuideAnswer | null {
  const st = userStats(s);
  if (/(how many|my|check).{0,20}point|point.{0,12}(balance|do i have|have i)|^points?$/.test(t)) {
    return { text: `You have **${s.points.toLocaleString()} lifetime points**, with **${available(s).toLocaleString()}** ready to redeem.${st.pending ? ` ${st.pending} of your traps still wait for a dock weigh-in.` : ""}`, actions: ["profile", "challenges"] };
  }
  if (/rank|leaderboard|my position|my place/.test(t)) {
    return { text: `You are **#${myRank(s)}** on this month's leaderboard with ${s.points.toLocaleString()} points. Weigh-ins, the daily quiz and eco challenges all move you up.`, actions: ["leaderboard"] };
  }
  if (/weather|wind|wave|tide|shamal|safe to|go out/.test(t)) {
    const w = liveWeather(s.weather) ?? weather();
    return { text: `Wind is **${w.wind} kt** with waves around **${w.waves} m**. ${w.shamal ? "**Shamal warning:** leave hauling for a calmer day." : w.safe ? "Conditions look fine for hauling." : "It is rough: haul only if you are confident."} High tide at Mirfa is ${w.mirfa.high}, low tide ${w.mirfa.low}.`, actions: [] };
  }
  if (/my (trap|report)|pending|waiting/.test(t)) {
    return { text: `You have reported **${st.reported} traps**: ${st.verified} weighed and ${st.pending} waiting for a weigh-in. That is ${st.kg} kg of wire out of the sea.`, actions: st.pending ? ["dock"] : ["report"] };
  }
  return null;
}

export function guideAnswer(q: string, s: AppState): GuideAnswer | null {
  const t = q.toLowerCase().trim();
  const own = personal(t, s);
  if (own) return own;
  let best: (typeof GUIDE_FAQ)[number] | null = null;
  let score = 0;
  for (const f of GUIDE_FAQ) {
    const n = f.keys.filter((k) => t.includes(k)).length;
    if (n > score) {
      score = n;
      best = f;
    }
  }
  return best ? { text: best.a, actions: best.actions ?? [] } : null;
}

export const GUIDE_TOPICS = "I can help with: reporting traps, your points and rank, prizes, redeeming, dock weigh-ins, today's weather, wildlife, volunteering, amnesty bins and working offline. Try asking about one of those.";
