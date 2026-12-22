import type { Action, GameView, OfflineReport, Quantity } from '../core/index.ts';

/** What the host offers to whatever draws the game. */
export interface GameClient {
  /** False means the action was not allowed. */
  dispatch(action: Action): boolean;
  /** A fresh snapshot. `quantity` is how many copies the prices are for. */
  view(quantity?: Quantity): GameView;
  exportSave(): string;
  /** False means the text was not a valid save; the current game is kept. */
  importSave(text: string): boolean;
  reset(): void;
}

/**
 * Implement this to give the game another face (Three.js, canvas, a terminal…)
 * and swap it in `src/main.ts`. Nothing in core or host has to change.
 */
export interface Renderer {
  mount(root: HTMLElement, client: GameClient): void;
  /** Called about 20 times per second while the page is visible. */
  update(seconds: number): void;
  /** The player is back after a while. */
  welcomeBack(report: OfflineReport): void;
  /** The game runs in another tab now; this one has stopped. */
  suspended(): void;
}
