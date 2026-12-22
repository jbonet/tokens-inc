/** Pure maths over the state: what things produce, need and cost. */
import { BALANCE } from './balance.ts';
import { BASE_CAPACITY, EVENT, MODELS, PROVIDER, SERVERS, SLIDE, UPGRADE } from './content/index.ts';
import type { Effect, Feature, GameState, ModelDef, Quantity, ServerDef } from './types.ts';

export interface Modifiers {
  output: number;
  modelOutput: Record<string, number>;
  click: number;
  clickShare: number;
  modelCost: number;
  serverCost: number;
  capacity: number;
  modelVram: number;
  opportunityRate: number;
  incidentRate: number;
  offlineRate: number;
  offlineHours: number;
  startTokens: number;
  features: Set<Feature>;
}

export function modifiers(state: GameState): Modifiers {
  const m: Modifiers = {
    output: 1 + BALANCE.pivot.bonus * state.hype,
    modelOutput: {},
    click: 1,
    clickShare: 0,
    modelCost: 1,
    serverCost: 1,
    capacity: 1,
    modelVram: 1,
    opportunityRate: 1,
    incidentRate: 1,
    offlineRate: BALANCE.offline.rate,
    offlineHours: BALANCE.offline.hours,
    startTokens: 0,
    features: new Set(),
  };
  for (const id of state.providers) PROVIDER.get(id)?.effects.forEach((e) => apply(m, e));
  for (const id of state.upgrades) UPGRADE.get(id)?.effects.forEach((e) => apply(m, e));
  for (const id of state.slides) SLIDE.get(id)?.effects.forEach((e) => apply(m, e));

  m.output *= 0.5 + 0.5 * state.temperature;
  m.incidentRate *= state.temperature ** 2;
  return m;
}

function apply(m: Modifiers, e: Effect): void {
  switch (e.kind) {
    case 'modelOutput':
      m.modelOutput[e.model] = (m.modelOutput[e.model] ?? 1) * e.mult;
      break;
    case 'clickShare':
      m.clickShare += e.share;
      break;
    case 'offline':
      m.offlineRate = Math.max(m.offlineRate, e.rate);
      m.offlineHours = Math.max(m.offlineHours, e.hours);
      break;
    case 'startTokens':
      m.startTokens += e.tokens;
      break;
    case 'feature':
      m.features.add(e.feature);
      break;
    default:
      m[e.kind] *= e.mult;
  }
}

// ------------------------------------------------------------- production

export function milestoneMult(count: number): number {
  return BALANCE.milestoneMult ** BALANCE.milestones.filter((at) => count >= at).length;
}

/** Steady output of `count` copies of a model, without temporary effects. */
export function modelRate(state: GameState, m: Modifiers, def: ModelDef, count = state.models[def.id] ?? 0): number {
  if (count === 0) return 0;
  return def.output * count * milestoneMult(count) * (m.modelOutput[def.id] ?? 1) * m.output;
}

/** tok/s without buffs and incidents. */
export function steadyRate(state: GameState, m: Modifiers): number {
  return MODELS.reduce((sum, def) => sum + modelRate(state, m, def), 0);
}

/** Product of buffs and of the open incident, if any. */
export function temporaryMult(state: GameState): number {
  const incident = state.event ? (EVENT.get(state.event.id)?.whileActive ?? 1) : 1;
  return state.buffs.reduce((mult, b) => mult * b.mult, incident);
}

export function clickValue(state: GameState, m: Modifiers): number {
  return m.click + m.clickShare * steadyRate(state, m) * temporaryMult(state);
}

// ------------------------------------------------------------------- VRAM

export function vramNeed(m: Modifiers, def: ModelDef): number {
  return def.vram * m.modelVram;
}

export function vramUsed(state: GameState, m: Modifiers): number {
  return MODELS.reduce((sum, def) => sum + vramNeed(m, def) * (state.models[def.id] ?? 0), 0);
}

export function serverCapacity(m: Modifiers, def: ServerDef): number {
  return def.capacity * m.capacity;
}

export function vramCapacity(state: GameState, m: Modifiers): number {
  return SERVERS.reduce((sum, def) => sum + serverCapacity(m, def) * (state.servers[def.id] ?? 0), BASE_CAPACITY);
}

/** How many more instances fit. The epsilon absorbs float noise from ×0.9 etc. */
export function instancesThatFit(state: GameState, m: Modifiers, def: ModelDef): number {
  const free = vramCapacity(state, m) - vramUsed(state, m);
  return Math.max(0, Math.floor(free / vramNeed(m, def) + 1e-9));
}

// ------------------------------------------------------------------ costs

/** Price of `n` more copies when `owned` are already there. */
export function bulkCost(base: number, growth: number, owned: number, n: number): number {
  return (base * growth ** owned * (growth ** n - 1)) / (growth - 1);
}

export function affordable(base: number, growth: number, owned: number, tokens: number): number {
  const first = base * growth ** owned;
  let n = Math.floor(Math.log((tokens * (growth - 1)) / first + 1) / Math.log(growth));
  // The logarithm can be off by one either way at exact prices.
  if (bulkCost(base, growth, owned, n + 1) <= tokens) n++;
  while (n > 0 && bulkCost(base, growth, owned, n) > tokens) n--;
  return Math.max(0, n);
}

export interface Quote {
  /** At least 1, so there is always a price to show. */
  quantity: number;
  cost: number;
  blocked: 'tokens' | 'vram' | null;
}

export function quoteModel(state: GameState, m: Modifiers, def: ModelDef, wanted: Quantity): Quote {
  const base = def.cost * m.modelCost;
  const owned = state.models[def.id] ?? 0;
  const fit = instancesThatFit(state, m, def);
  const quantity =
    wanted === 'max' ? Math.max(1, Math.min(fit, affordable(base, BALANCE.modelCostGrowth, owned, state.tokens))) : wanted;
  const cost = bulkCost(base, BALANCE.modelCostGrowth, owned, quantity);
  return { quantity, cost, blocked: quantity > fit ? 'vram' : cost > state.tokens ? 'tokens' : null };
}

export function quoteServer(state: GameState, m: Modifiers, def: ServerDef, wanted: Quantity): Quote {
  const base = def.cost * m.serverCost;
  const owned = state.servers[def.id] ?? 0;
  const quantity = wanted === 'max' ? Math.max(1, affordable(base, BALANCE.serverCostGrowth, owned, state.tokens)) : wanted;
  const cost = bulkCost(base, BALANCE.serverCostGrowth, owned, quantity);
  return { quantity, cost, blocked: cost > state.tokens ? 'tokens' : null };
}

export function retireRefund(state: GameState, m: Modifiers, def: ModelDef): number {
  const owned = state.models[def.id] ?? 0;
  if (owned === 0) return 0;
  return def.cost * m.modelCost * BALANCE.modelCostGrowth ** (owned - 1) * BALANCE.retireRefund;
}

// ------------------------------------------------------------------ pivot

export function hypeFor(runTokens: number): number {
  const { from, scale, reference, exponent } = BALANCE.pivot;
  if (runTokens < from) return 0;
  return Math.floor(scale * (runTokens / reference) ** exponent);
}
