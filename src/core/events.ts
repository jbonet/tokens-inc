import { BALANCE } from './balance.ts';
import { EVENT, EVENTS } from './content/index.ts';
import { steadyRate, type Modifiers } from './economy.ts';
import { random } from './rng.ts';
import { addLog } from './state.ts';
import type { EventDef, GameState, Outcome } from './types.ts';

export function earn(state: GameState, amount: number): void {
  state.tokens += amount;
  state.runTokens += amount;
  state.lifetimeTokens += amount;
}

/** Between half and one and a half times the average. */
const interval = (state: GameState, average: number): number => average * (0.5 + random(state));

export function stepEvents(state: GameState, m: Modifiers, dt: number): void {
  for (const buff of state.buffs) buff.remaining -= dt;
  state.buffs = state.buffs.filter((b) => b.remaining > 0);

  if (state.event) {
    state.event.remaining -= dt;
    if (state.event.remaining <= 0) {
      const def = EVENT.get(state.event.id);
      state.event = null;
      if (def) addLog(state, def.expireLog);
    }
    return; // One thing at a time.
  }

  if (state.runTokens >= BALANCE.opportunity.from) state.nextOpportunity -= dt * m.opportunityRate;
  if (state.runTokens >= BALANCE.incident.from) state.nextIncident -= dt * m.incidentRate;

  if (state.nextIncident <= 0) {
    state.nextIncident = interval(state, BALANCE.incident.interval);
    start(state, 'incident');
  } else if (state.nextOpportunity <= 0) {
    state.nextOpportunity = interval(state, BALANCE.opportunity.interval);
    start(state, 'opportunity');
  }
}

function start(state: GameState, type: EventDef['type']): void {
  const pool = EVENTS.filter((e) => e.type === type);
  const def = pool[Math.floor(random(state) * pool.length)]!;
  state.event = { id: def.id, remaining: def.duration };
}

export function resolveEvent(state: GameState, m: Modifiers, choiceIndex: number): boolean {
  const choice = state.event && EVENT.get(state.event.id)?.choices[choiceIndex];
  if (!choice) return false;
  state.event = null;
  const failed = choice.failure !== undefined && random(state) < (choice.risk ?? 0);
  const result = failed ? choice.failure! : choice;
  applyOutcome(state, m, result.outcome);
  addLog(state, result.log);
  return true;
}

function applyOutcome(state: GameState, m: Modifiers, outcome: Outcome): void {
  switch (outcome.kind) {
    case 'buff':
      state.buffs.push({ label: outcome.label, mult: outcome.mult, remaining: outcome.seconds });
      break;
    case 'grant':
      earn(state, Math.max(BALANCE.minGrant, steadyRate(state, m) * outcome.seconds));
      break;
    case 'loseFraction':
      state.tokens *= 1 - outcome.fraction;
      break;
    case 'nothing':
      break;
  }
}
