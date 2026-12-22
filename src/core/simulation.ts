import { applyAction } from './actions.ts';
import { BALANCE } from './balance.ts';
import { MODELS, SERVERS } from './content/index.ts';
import { instancesThatFit, modifiers, quoteModel, quoteServer, serverCapacity, steadyRate, temporaryMult } from './economy.ts';
import { earn, stepEvents } from './events.ts';
import { tellStory } from './state.ts';
import type { GameState } from './types.ts';
import { modelVisible, serverVisible } from './visibility.ts';

const MAX_STEP = 1;

/** Moves the game forward. Any `seconds` is fine: long gaps run in small steps. */
export function advance(state: GameState, seconds: number): void {
  let left = seconds;
  while (left > 0) {
    const dt = Math.min(left, MAX_STEP);
    step(state, dt);
    left -= dt;
  }
}

function step(state: GameState, dt: number): void {
  const m = modifiers(state);
  earn(state, steadyRate(state, m) * temporaryMult(state) * dt);
  const newSecond = Math.floor(state.playtime + dt) > Math.floor(state.playtime);
  state.playtime += dt;
  stepEvents(state, m, dt);
  if (newSecond) {
    // Agents buy once per game second, whatever the frame rate.
    if (m.features.has('autoServers') && state.automation.autoServers) autoServers(state);
    if (m.features.has('autoModels') && state.automation.autoModels) autoModels(state);
  }
  tellStory(state);
}

/** Buys the best cheap server, but only when the next model would not fit. */
function autoServers(state: GameState): void {
  const m = modifiers(state);
  const biggest = MODELS.filter((def) => modelVisible(state, def)).at(-1);
  if (!biggest || instancesThatFit(state, m, biggest) > 0) return;
  const budget = state.tokens * BALANCE.automationBudget;
  let best: { id: string; value: number } | null = null;
  for (const def of SERVERS) {
    if (!serverVisible(state, def)) continue;
    const { cost } = quoteServer(state, m, def, 1);
    const value = serverCapacity(m, def) / cost;
    if (cost <= budget && (!best || value > best.value)) best = { id: def.id, value };
  }
  if (best) applyAction(state, { type: 'buyServer', id: best.id, quantity: 1 });
}

/** Deploys the best cheap model that fits. */
function autoModels(state: GameState): void {
  const m = modifiers(state);
  const budget = state.tokens * BALANCE.automationBudget;
  for (const def of [...MODELS].reverse()) {
    if (!modelVisible(state, def)) continue;
    const quote = quoteModel(state, m, def, 1);
    if (!quote.blocked && quote.cost <= budget) {
      applyAction(state, { type: 'buyModel', id: def.id, quantity: 1 });
      return;
    }
  }
}

export interface OfflineReport {
  /** Seconds that counted, after the cap. */
  seconds: number;
  tokens: number;
}

/** Time while the game was closed: steady output only, no events, capped. */
export function advanceOffline(state: GameState, seconds: number): OfflineReport {
  const m = modifiers(state);
  const counted = Math.min(Math.max(0, seconds), m.offlineHours * 3600);
  const tokens = steadyRate(state, m) * m.offlineRate * counted;
  earn(state, tokens);
  state.event = null;
  state.buffs = [];
  tellStory(state);
  return { seconds: counted, tokens };
}
