/** Everything the simulation knows about. No DOM, no clock, no storage. */

// ---------------------------------------------------------------- content

/** Every perk in the game (upgrades, providers, slides) is a list of these. */
export type Effect =
  | { kind: 'output'; mult: number }
  | { kind: 'modelOutput'; model: string; mult: number }
  | { kind: 'click'; mult: number }
  /** Each click is also worth this fraction of one second of production. */
  | { kind: 'clickShare'; share: number }
  | { kind: 'modelCost'; mult: number }
  | { kind: 'serverCost'; mult: number }
  | { kind: 'capacity'; mult: number }
  | { kind: 'modelVram'; mult: number }
  | { kind: 'opportunityRate'; mult: number }
  | { kind: 'incidentRate'; mult: number }
  | { kind: 'offline'; rate: number; hours: number }
  | { kind: 'startTokens'; tokens: number }
  | { kind: 'feature'; feature: Feature };

export type Feature = 'temperature' | 'autoModels' | 'autoServers' | 'agi';
export type Automation = 'autoModels' | 'autoServers';

/** All listed conditions must hold. */
export interface Requirement {
  runTokens?: number;
  model?: [id: string, count: number];
  provider?: string;
  upgrade?: string;
  clicks?: number;
  pivots?: number;
}

export interface ProviderDef {
  id: string;
  name: string;
  tagline: string;
  cost: number;
  perk: string;
  effects: Effect[];
}

export interface ModelDef {
  id: string;
  provider: string;
  name: string;
  tagline: string;
  cost: number;
  /** tok/s for one instance, before multipliers. */
  output: number;
  /** GB needed by one instance, before multipliers. */
  vram: number;
}

export interface ServerDef {
  id: string;
  name: string;
  tagline: string;
  cost: number;
  capacity: number;
}

export interface UpgradeDef {
  id: string;
  name: string;
  /** What it does, in plain words. */
  summary: string;
  flavour: string;
  cost: number;
  requires: Requirement;
  effects: Effect[];
}

/** Permanent perks bought with hype. */
export interface SlideDef {
  id: string;
  name: string;
  summary: string;
  cost: number;
  effects: Effect[];
}

export type Outcome =
  | { kind: 'buff'; label: string; mult: number; seconds: number }
  /** Tokens worth this many seconds of current production. */
  | { kind: 'grant'; seconds: number }
  | { kind: 'loseFraction'; fraction: number }
  | { kind: 'nothing' };

export interface EventResult {
  outcome: Outcome;
  log: string;
}

export interface EventChoice extends EventResult {
  /** Saved: do not rename. */
  id: string;
  label: string;
  /** With this probability the choice goes wrong and uses `failure` instead. */
  risk?: number;
  failure?: EventResult;
}

export interface EventDef {
  id: string;
  type: 'opportunity' | 'incident';
  title: string;
  text: string;
  /** Seconds before it goes away by itself. */
  duration: number;
  /** Output multiplier while it is unresolved. */
  whileActive?: number;
  choices: EventChoice[];
  expireLog: string;
}

export interface StoryDef {
  id: string;
  requires: Requirement;
  text: string;
}

// ------------------------------------------------------------------ state

export interface Buff {
  /** The event result that gave it (see refs.ts). */
  ref: string;
  remaining: number;
}

export interface LogEntry {
  id: number;
  /** What happened (see refs.ts). The words are looked up when shown. */
  ref: string;
}

/** Plain JSON. save.ts stores it, minus what can be worked out again. */
export interface GameState {
  version: number;
  rng: number;
  /** Seconds simulated, over all runs. */
  playtime: number;

  tokens: number;
  runTokens: number;
  lifetimeTokens: number;
  clicks: number;

  models: Record<string, number>;
  servers: Record<string, number>;
  providers: string[];
  upgrades: string[];

  temperature: number;
  automation: Record<Automation, boolean>;

  hype: number;
  hypeSpent: number;
  slides: string[];
  pivots: number;
  agi: boolean;

  event: { id: string; remaining: number } | null;
  nextOpportunity: number;
  nextIncident: number;
  buffs: Buff[];

  story: string[];
  log: LogEntry[];
  nextLogId: number;
}

// ---------------------------------------------------------------- actions

export type Quantity = number | 'max';

/** The only way for a UI to change the game. */
export type Action =
  | { type: 'generate' }
  | { type: 'buyModel'; id: string; quantity: Quantity }
  | { type: 'retireModel'; id: string }
  | { type: 'buyServer'; id: string; quantity: Quantity }
  | { type: 'buyUpgrade'; id: string }
  | { type: 'signProvider'; id: string }
  | { type: 'setTemperature'; value: number }
  | { type: 'setAutomation'; id: Automation; on: boolean }
  | { type: 'resolveEvent'; choice: number }
  | { type: 'pivot' }
  | { type: 'buySlide'; id: string };
