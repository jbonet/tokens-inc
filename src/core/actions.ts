import { BALANCE } from './balance.ts';
import { MODEL, PROVIDER, SERVER, SLIDE, UPGRADE } from './content/index.ts';
import { clickValue, hypeFor, modifiers, quoteModel, quoteServer, retireRefund } from './economy.ts';
import { earn, resolveEvent } from './events.ts';
import { addLog, createState } from './state.ts';
import type { Action, GameState, Quantity } from './types.ts';
import { modelVisible, providerVisible, serverVisible, upgradeVisible } from './visibility.ts';

const validQuantity = (q: Quantity): boolean => q === 'max' || (Number.isInteger(q) && q > 0);

/** Applies an action. Returns false, and changes nothing, if it is not allowed. */
export function applyAction(state: GameState, action: Action): boolean {
  const m = modifiers(state);

  switch (action.type) {
    case 'generate': {
      state.clicks++;
      earn(state, clickValue(state, m));
      return true;
    }

    case 'buyModel': {
      const def = MODEL.get(action.id);
      if (!def || !validQuantity(action.quantity) || !modelVisible(state, def)) return false;
      const quote = quoteModel(state, m, def, action.quantity);
      if (quote.blocked) return false;
      state.tokens -= quote.cost;
      state.models[def.id] = (state.models[def.id] ?? 0) + quote.quantity;
      return true;
    }

    case 'retireModel': {
      const def = MODEL.get(action.id);
      const owned = state.models[action.id] ?? 0;
      if (!def || owned === 0) return false;
      state.tokens += retireRefund(state, m, def); // A refund is not income: no runTokens.
      state.models[def.id] = owned - 1;
      return true;
    }

    case 'buyServer': {
      const def = SERVER.get(action.id);
      if (!def || !validQuantity(action.quantity) || !serverVisible(state, def)) return false;
      const quote = quoteServer(state, m, def, action.quantity);
      if (quote.blocked) return false;
      state.tokens -= quote.cost;
      state.servers[def.id] = (state.servers[def.id] ?? 0) + quote.quantity;
      return true;
    }

    case 'buyUpgrade': {
      const def = UPGRADE.get(action.id);
      if (!def || !upgradeVisible(state, def) || state.tokens < def.cost) return false;
      state.tokens -= def.cost;
      state.upgrades.push(def.id);
      if (def.effects.some((e) => e.kind === 'feature' && e.feature === 'agi')) {
        state.agi = true;
        addLog(state, 'You declare AGI. The models agree with you. They always agree with you.');
      }
      return true;
    }

    case 'signProvider': {
      const def = PROVIDER.get(action.id);
      if (!def || state.providers.includes(def.id) || !providerVisible(state, def) || state.tokens < def.cost) return false;
      state.tokens -= def.cost;
      state.providers.push(def.id);
      return true;
    }

    case 'setTemperature': {
      if (!m.features.has('temperature') || !Number.isFinite(action.value)) return false;
      const { min, max } = BALANCE.temperature;
      state.temperature = Math.min(max, Math.max(min, action.value));
      return true;
    }

    case 'setAutomation': {
      if (!m.features.has(action.id)) return false;
      state.automation[action.id] = action.on;
      return true;
    }

    case 'resolveEvent':
      return resolveEvent(state, m, action.choice);

    case 'pivot':
      return pivot(state);

    case 'buySlide': {
      const def = SLIDE.get(action.id);
      if (!def || state.slides.includes(def.id) || state.hype - state.hypeSpent < def.cost) return false;
      state.hypeSpent += def.cost;
      state.slides.push(def.id);
      return true;
    }
  }
}

/** Start over with hype. Whatever is not listed here is lost. */
function pivot(state: GameState): boolean {
  const gained = hypeFor(state.runTokens);
  if (gained === 0) return false;

  const kept = {
    playtime: state.playtime,
    lifetimeTokens: state.lifetimeTokens,
    clicks: state.clicks,
    hype: state.hype + gained,
    hypeSpent: state.hypeSpent,
    slides: state.slides,
    pivots: state.pivots + 1,
    agi: state.agi,
    automation: state.automation,
    story: state.story,
    log: state.log,
    nextLogId: state.nextLogId,
  };
  Object.assign(state, createState(state.rng), kept);
  state.tokens = modifiers(state).startTokens;
  addLog(state, `You pivot. The new company does exactly the same thing, with ${gained} more hype.`);
  return true;
}
