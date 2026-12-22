/** Public surface of the core. UI and host code import from here only. */
export { GameEngine } from './engine.ts';
export { createState } from './state.ts';
export { CORPUS } from './content/index.ts';
export type { Quote } from './economy.ts';
export type { OfflineReport } from './simulation.ts';
export type { Action, Automation, LogEntry, Quantity } from './types.ts';
export type { GameView, ModelView, OwnedUpgradeView, ProviderView, ServerView, SlideView, UpgradeView } from './view.ts';
