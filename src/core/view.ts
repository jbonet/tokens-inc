/**
 * The read model. A renderer gets a GameView and sends Actions, nothing else.
 * It holds facts (numbers, ids, texts), never markup or formatted numbers.
 */
import { BALANCE } from './balance.ts';
import { EVENT, MODELS, PROVIDERS, PROVIDER, SERVERS, SLIDES, UPGRADE, UPGRADES } from './content/index.ts';
import {
  clickValue, hypeFor, modelRate, modifiers, quoteModel, quoteServer,
  serverCapacity, steadyRate, temporaryMult, vramCapacity, vramNeed, vramUsed, type Quote,
} from './economy.ts';
import { buffOutcome, logText } from './refs.ts';
import type { Automation, EventDef, GameState, Quantity } from './types.ts';
import { modelVisible, providerVisible, serverVisible, upgradeVisible } from './visibility.ts';

export interface ModelView {
  id: string;
  name: string;
  provider: { id: string; name: string };
  tagline: string;
  owned: number;
  buy: Quote;
  /** GB per instance. */
  vram: number;
  /** tok/s of the whole line. */
  output: number;
  /** tok/s that `buy` adds, reaching a milestone included. */
  gain: number;
  /** 0–1, part of the total output. */
  share: number;
  /** Progress to the next doubling, or null when all are reached. */
  milestone: { from: number; at: number; mult: number } | null;
}

export interface ServerView {
  id: string;
  name: string;
  tagline: string;
  owned: number;
  buy: Quote;
  capacity: number;
}

export interface ProviderView {
  id: string;
  name: string;
  tagline: string;
  perk: string;
  cost: number;
  signed: boolean;
  affordable: boolean;
}

export interface UpgradeView {
  id: string;
  name: string;
  summary: string;
  flavour: string;
  cost: number;
  affordable: boolean;
}

export interface OwnedUpgradeView {
  id: string;
  name: string;
  summary: string;
  flavour: string;
}

export interface SlideView {
  id: string;
  name: string;
  summary: string;
  cost: number;
  owned: boolean;
  affordable: boolean;
}

export interface BuffView {
  label: string;
  mult: number;
  remaining: number;
}

export interface LogView {
  id: number;
  text: string;
}

export interface GameView {
  tokens: number;
  runTokens: number;
  lifetimeTokens: number;
  playtime: number;
  clicks: number;
  /** tok/s right now: models, buffs, incidents and typing by hand. */
  rate: number;
  /** The part of `rate` that goes on without you. */
  autoRate: number;
  temporaryMult: number;
  clickValue: number;
  /** Index of the best model deployed; -1 before the first. Drives the visuals. */
  era: number;
  vram: { used: number; capacity: number };
  models: ModelView[];
  servers: ServerView[];
  providers: ProviderView[];
  upgrades: UpgradeView[];
  /** Newest first. */
  ownedUpgrades: OwnedUpgradeView[];
  temperature: { unlocked: boolean; value: number; min: number; max: number; outputMult: number };
  automation: { id: Automation; on: boolean }[];
  pivot: { unlocked: boolean; gain: number; hype: number; unspent: number; bonus: number; count: number };
  slides: SlideView[];
  event: { def: EventDef; remaining: number } | null;
  buffs: readonly BuffView[];
  log: readonly LogView[];
  agi: boolean;
}

export function buildView(state: GameState, quantity: Quantity = 1, typingRate = 0): GameView {
  const m = modifiers(state);
  const steady = steadyRate(state, m);
  const temporary = temporaryMult(state);
  const autoRate = steady * temporary;
  const rate = autoRate + typingRate;

  const models = MODELS.filter((def) => modelVisible(state, def)).map((def): ModelView => {
    const owned = state.models[def.id] ?? 0;
    const output = modelRate(state, m, def);
    const buy = quoteModel(state, m, def, quantity);
    const next = BALANCE.milestones.find((at) => at > owned);
    return {
      id: def.id,
      name: def.name,
      provider: { id: def.provider, name: PROVIDER.get(def.provider)!.name },
      tagline: def.tagline,
      owned,
      buy,
      vram: vramNeed(m, def),
      output: output * temporary,
      gain: (modelRate(state, m, def, owned + buy.quantity) - output) * temporary,
      share: steady > 0 ? output / steady : 0,
      milestone: next === undefined
        ? null
        : { from: BALANCE.milestones.filter((at) => at <= owned).at(-1) ?? 0, at: next, mult: BALANCE.milestoneMult },
    };
  });

  const unspent = state.hype - state.hypeSpent;
  const event = state.event && EVENT.get(state.event.id);

  return {
    tokens: state.tokens,
    runTokens: state.runTokens,
    lifetimeTokens: state.lifetimeTokens,
    playtime: state.playtime,
    clicks: state.clicks,
    rate,
    autoRate,
    temporaryMult: temporary,
    clickValue: clickValue(state, m),
    era: MODELS.findLastIndex((def) => (state.models[def.id] ?? 0) > 0),
    vram: { used: vramUsed(state, m), capacity: vramCapacity(state, m) },
    models,
    servers: SERVERS.filter((def) => serverVisible(state, def)).map((def) => ({
      id: def.id,
      name: def.name,
      tagline: def.tagline,
      owned: state.servers[def.id] ?? 0,
      buy: quoteServer(state, m, def, quantity),
      capacity: serverCapacity(m, def),
    })),
    providers: PROVIDERS.filter((def) => def.id !== 'homebrew' && providerVisible(state, def)).map((def) => ({
      id: def.id,
      name: def.name,
      tagline: def.tagline,
      perk: def.perk,
      cost: def.cost,
      signed: state.providers.includes(def.id),
      affordable: state.tokens >= def.cost,
    })),
    upgrades: UPGRADES.filter((def) => upgradeVisible(state, def)).map((def) => ({
      id: def.id,
      name: def.name,
      summary: def.summary,
      flavour: def.flavour,
      cost: def.cost,
      affordable: state.tokens >= def.cost,
    })),
    ownedUpgrades: state.upgrades.map((id) => UPGRADE.get(id)!).reverse()
      .map(({ id, name, summary, flavour }) => ({ id, name, summary, flavour })),
    temperature: {
      unlocked: m.features.has('temperature'),
      value: state.temperature,
      min: BALANCE.temperature.min,
      max: BALANCE.temperature.max,
      outputMult: 0.5 + 0.5 * state.temperature,
    },
    automation: (['autoModels', 'autoServers'] as const)
      .filter((id) => m.features.has(id))
      .map((id) => ({ id, on: state.automation[id] })),
    pivot: {
      unlocked: state.pivots > 0 || state.runTokens >= BALANCE.pivot.from,
      gain: hypeFor(state.runTokens),
      hype: state.hype,
      unspent,
      bonus: BALANCE.pivot.bonus,
      count: state.pivots,
    },
    slides: SLIDES.map((def) => ({
      id: def.id,
      name: def.name,
      summary: def.summary,
      cost: def.cost,
      owned: state.slides.includes(def.id),
      affordable: unspent >= def.cost,
    })),
    event: event ? { def: event, remaining: state.event!.remaining } : null,
    buffs: state.buffs.flatMap(({ ref, remaining }) => {
      const buff = buffOutcome(ref);
      return buff ? [{ label: buff.label, mult: buff.mult, remaining }] : [];
    }),
    log: state.log.map(({ id, ref }) => ({ id, text: logText(ref) ?? '' })),
    agi: state.agi,
  };
}
