import { BALANCE } from './balance.ts';
import { STORY } from './content/index.ts';
import { storyRef } from './refs.ts';
import type { GameState, Requirement } from './types.ts';

export const SAVE_VERSION = 2;

export function createState(seed = 1): GameState {
  return {
    version: SAVE_VERSION,
    rng: seed >>> 0,
    playtime: 0,
    tokens: 0,
    runTokens: 0,
    lifetimeTokens: 0,
    clicks: 0,
    models: {},
    servers: {},
    providers: ['homebrew'],
    upgrades: [],
    temperature: BALANCE.temperature.start,
    automation: { autoModels: true, autoServers: true },
    hype: 0,
    hypeSpent: 0,
    slides: [],
    pivots: 0,
    agi: false,
    event: null,
    nextOpportunity: 60,
    nextIncident: 240,
    buffs: [],
    story: [],
    log: [],
    nextLogId: 1,
  };
}

/** `ref` says what happened: see refs.ts. */
export function addLog(state: GameState, ref: string): void {
  state.log.push({ id: state.nextLogId++, ref });
  if (state.log.length > BALANCE.logSize) state.log.splice(0, state.log.length - BALANCE.logSize);
}

export function meets(state: GameState, req: Requirement): boolean {
  if (req.runTokens !== undefined && state.runTokens < req.runTokens) return false;
  if (req.clicks !== undefined && state.clicks < req.clicks) return false;
  if (req.pivots !== undefined && state.pivots < req.pivots) return false;
  if (req.provider !== undefined && !state.providers.includes(req.provider)) return false;
  if (req.upgrade !== undefined && !state.upgrades.includes(req.upgrade)) return false;
  if (req.model !== undefined && (state.models[req.model[0]] ?? 0) < req.model[1]) return false;
  return true;
}

export function tellStory(state: GameState): void {
  for (const beat of STORY) {
    if (!state.story.includes(beat.id) && meets(state, beat.requires)) {
      state.story.push(beat.id);
      addLog(state, storyRef(beat.id));
    }
  }
}
