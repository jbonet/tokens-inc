/** Things reveal themselves as you get close to affording them. */
import { MODELS } from './content/index.ts';
import type { GameState, ModelDef, ProviderDef, ServerDef, UpgradeDef } from './types.ts';
import { meets } from './state.ts';

export function modelVisible(state: GameState, def: ModelDef): boolean {
  if (!state.providers.includes(def.provider)) return false;
  if ((state.models[def.id] ?? 0) > 0) return true;
  if (def.provider === 'homebrew') return state.runTokens >= 10 || state.pivots > 0;
  // A provider you just paid for always has something to show.
  const isFirstOfProvider = MODELS.find((other) => other.provider === def.provider) === def;
  return isFirstOfProvider || state.runTokens >= def.cost * 0.2;
}

export function serverVisible(state: GameState, def: ServerDef): boolean {
  return (state.servers[def.id] ?? 0) > 0 || state.runTokens >= def.cost * 0.4;
}

export function providerVisible(state: GameState, def: ProviderDef): boolean {
  return state.providers.includes(def.id) || state.runTokens >= def.cost * 0.3;
}

export function upgradeVisible(state: GameState, def: UpgradeDef): boolean {
  if (def.id === 'agi' && state.agi) return false;
  return !state.upgrades.includes(def.id) && meets(state, def.requires);
}
