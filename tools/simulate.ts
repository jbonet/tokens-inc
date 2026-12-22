/**
 * A bot plays the game without a UI and prints a timeline, to check pacing
 * after changing content or balance.
 *
 *   npm run sim                    # default player, pivots when it pays off
 *   npm run sim -- --clicks 1      # clicks per second
 *   npm run sim -- --hours 12
 *
 * The bot is a decent but not perfect player: it goes for whatever pays itself
 * back soonest. It reacts instantly, so expect a person to take longer.
 */
import { applyAction } from '../src/core/actions.ts';
import { MODELS, PROVIDERS, SERVERS, SLIDES, UPGRADES } from '../src/core/content/index.ts';
import {
  hypeFor, instancesThatFit, modifiers, quoteModel, quoteServer, serverCapacity, steadyRate, vramNeed,
} from '../src/core/economy.ts';
import { advance } from '../src/core/simulation.ts';
import { createState } from '../src/core/state.ts';
import type { Action, GameState } from '../src/core/types.ts';
import { modelVisible, providerVisible, serverVisible, upgradeVisible } from '../src/core/visibility.ts';

const arg = (name: string, fallback: number): number => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? Number(process.argv[i + 1]) : fallback;
};
const CLICKS = arg('clicks', 3);
const HOURS = arg('hours', 24);
const SEED = arg('seed', 1);

const clock = (s: number): string =>
  `${String(Math.floor(s / 3600)).padStart(2)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(Math.floor(s) % 60).padStart(2, '0')}`;
const fmt = (n: number): string => (n < 1e4 ? n.toFixed(1) : n.toExponential(2));

interface Plan { action: Action; cost: number; score: number }

function plan(state: GameState): Plan | null {
  const m = modifiers(state);
  const rate = steadyRate(state, m);
  const income = rate + CLICKS * (m.click + m.clickShare * rate);
  const plans: Plan[] = [];
  /** Time to afford the lot plus time to earn it back. `first` is bought now. */
  const consider = (action: Action, first: number, total: number, gain: number): void => {
    if (gain <= 0) return;
    plans.push({ action, cost: first, score: Math.max(0, total - state.tokens) / income + total / gain });
  };

  const server = SERVERS.filter((d) => serverVisible(state, d))
    .map((def) => ({ def, cost: quoteServer(state, m, def, 1).cost, gb: serverCapacity(m, def) }))
    .sort((a, b) => a.cost / a.gb - b.cost / b.gb)[0];

  for (const def of MODELS) {
    if (!modelVisible(state, def)) continue;
    const { cost } = quoteModel(state, m, def, 1);
    const owned = state.models[def.id] ?? 0;
    // Value of one copy, looking ahead to the next few for milestones.
    const at = (n: number): number => {
      state.models[def.id] = n;
      const r = steadyRate(state, m);
      state.models[def.id] = owned;
      return r;
    };
    const gain = Math.max(at(owned + 1) - rate, (at(owned + 5) - rate) / 8);
    if (instancesThatFit(state, m, def) >= 1) consider({ type: 'buyModel', id: def.id, quantity: 1 }, cost, cost, gain);
    else if (server) {
      const share = (server.cost * vramNeed(m, def)) / server.gb;
      consider({ type: 'buyServer', id: server.def.id, quantity: 1 }, server.cost, cost + share, gain);
    }
  }

  for (const def of UPGRADES) {
    if (!upgradeVisible(state, def)) continue;
    if (def.id === 'agi') {
      if (state.tokens >= def.cost || def.cost / rate < 900) plans.push({ action: { type: 'buyUpgrade', id: def.id }, cost: def.cost, score: 0 });
      continue;
    }
    state.upgrades.push(def.id);
    const after = modifiers(state);
    const afterRate = steadyRate(state, after);
    state.upgrades.pop();
    const click = CLICKS * (after.click + after.clickShare * afterRate - m.click - m.clickShare * rate);
    // Some perks do not show up as output, and all of them unlock the next one: count +10%.
    const other = afterRate === rate && click === 0 ? rate * 0.1 : 0;
    consider({ type: 'buyUpgrade', id: def.id }, def.cost, def.cost, afterRate - rate + click + other);
  }

  for (const def of PROVIDERS) {
    if (state.providers.includes(def.id) || !providerVisible(state, def)) continue;
    const model = MODELS.find((x) => x.provider === def.id)!;
    consider({ type: 'signProvider', id: def.id }, def.cost, def.cost + model.cost, model.output * m.output * 5);
  }

  return plans.sort((a, b) => a.score - b.score)[0] ?? null;
}

const state = createState(SEED);
state.automation = { autoModels: false, autoServers: false };
const seen = new Set<string>();
const note = (key: string, text: string): void => {
  if (seen.has(`${state.pivots}/${key}`)) return;
  seen.add(`${state.pivots}/${key}`);
  if (state.pivots > 0 && !key.startsWith('!')) return;
  console.log(`${clock(state.playtime)}  ${text.padEnd(34)} ${fmt(steadyRate(state, modifiers(state))).padStart(10)} tok/s`);
};

let lastBuy = 0;
let longestWait = { seconds: 0, at: 0, then: '' };
let runStart = 0;
let clickDebt = 0;
while (state.playtime < HOURS * 3600 && !state.agi) {
  advance(state, 1);
  for (clickDebt += CLICKS; clickDebt >= 1; clickDebt--) applyAction(state, { type: 'generate' });
  if (state.event) applyAction(state, { type: 'resolveEvent', choice: 0 });

  for (let i = 0; i < 200; i++) {
    const next = plan(state);
    if (!next || next.cost > state.tokens || !applyAction(state, next.action)) break;
    const id = 'id' in next.action ? next.action.id : '';
    const wait = state.playtime - lastBuy;
    if (wait > longestWait.seconds) longestWait = { seconds: wait, at: state.playtime, then: id };
    lastBuy = state.playtime;
    if (next.action.type === 'signProvider') note(id, `signed ${id}`);
    if (next.action.type === 'buyModel') note(id, `  first ${id}`);
    if (next.action.type === 'buyServer') note(id, `    server ${id}`);
  }

  // Pivot when it at least doubles hype-based output and the run has slowed down.
  const gain = hypeFor(state.runTokens);
  const worth = (1 + 0.05 * (state.hype + gain)) / (1 + 0.05 * state.hype);
  if (gain >= 10 && worth >= (state.pivots === 0 ? 1.5 : 2) && state.playtime - runStart > 1200) {
    note('!pivot', `PIVOT ${state.pivots + 1}: run ${clock(state.playtime - runStart)}, +${gain} hype`);
    applyAction(state, { type: 'pivot' });
    runStart = state.playtime;
    for (const slide of SLIDES) applyAction(state, { type: 'buySlide', id: slide.id });
  }
}

console.log(`\n${state.agi ? `AGI declared after ${clock(state.playtime)}` : `No AGI after ${HOURS} h; run tokens ${fmt(state.runTokens)}`}, ${state.pivots} pivots, ${state.hype} hype`);
console.log(`Longest wait without buying: ${Math.round(longestWait.seconds)} s, at ${clock(longestWait.at)}, then ${longestWait.then}`);
console.log('Models:', JSON.stringify(state.models));
console.log('Servers:', JSON.stringify(state.servers));
