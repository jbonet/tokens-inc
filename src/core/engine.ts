import { applyAction } from './actions.ts';
import { deserialize, serialize } from './save.ts';
import { advance, advanceOffline, type OfflineReport } from './simulation.ts';
import { createState, tellStory } from './state.ts';
import type { Action, GameState, Quantity } from './types.ts';
import { buildView, type GameView } from './view.ts';

/** Seconds of typing that count for the current tok/s. */
const TYPING_WINDOW = 2;

/**
 * The whole game behind five methods. It has no clock: the host decides how
 * much time passes, so it runs the same in a browser, a worker or a test.
 */
export class GameEngine {
  private state: GameState;
  /** Tokens typed by hand in the last moments. Not saved: it is only a meter. */
  private typed: { at: number; tokens: number }[] = [];
  private clock = 0;

  constructor(state: GameState = createState()) {
    this.state = state;
    tellStory(this.state);
  }

  advance(seconds: number): void {
    advance(this.state, seconds);
    this.clock += seconds;
    this.typed = this.typed.filter((t) => t.at > this.clock - TYPING_WINDOW);
  }

  advanceOffline(seconds: number): OfflineReport {
    return advanceOffline(this.state, seconds);
  }

  /** False means the action was not allowed and nothing changed. */
  dispatch(action: Action): boolean {
    const before = this.state.lifetimeTokens;
    const ok = applyAction(this.state, action);
    if (!ok) return false;
    if (action.type === 'generate') this.typed.push({ at: this.clock, tokens: this.state.lifetimeTokens - before });
    if (action.type === 'pivot') this.typed = [];
    tellStory(this.state);
    return true;
  }

  view(quantity: Quantity = 1): GameView {
    return buildView(this.state, quantity, this.typed.reduce((sum, t) => sum + t.tokens, 0) / TYPING_WINDOW);
  }

  save(): string {
    return serialize(this.state);
  }

  /** Throws, and keeps the current game, if the save is not valid. */
  load(json: string): void {
    this.state = deserialize(json);
    this.typed = [];
    tellStory(this.state);
  }

  reset(seed: number): void {
    this.state = createState(seed);
    this.typed = [];
    tellStory(this.state);
  }
}
