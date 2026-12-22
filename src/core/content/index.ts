import type { EventDef, ModelDef, ProviderDef, ServerDef, SlideDef, UpgradeDef } from '../types.ts';
import { EVENTS } from './events.ts';
import { MODELS } from './models.ts';
import { PROVIDERS } from './providers.ts';
import { SERVERS } from './servers.ts';
import { SLIDES } from './slides.ts';
import { UPGRADES } from './upgrades.ts';

export { CORPUS } from './corpus.ts';
export { BASE_CAPACITY } from './servers.ts';
export { STORY } from './story.ts';
export { EVENTS, MODELS, PROVIDERS, SERVERS, SLIDES, UPGRADES };

const index = <T extends { id: string }>(defs: T[]): ReadonlyMap<string, T> => new Map(defs.map((d) => [d.id, d]));

export const PROVIDER: ReadonlyMap<string, ProviderDef> = index(PROVIDERS);
export const MODEL: ReadonlyMap<string, ModelDef> = index(MODELS);
export const SERVER: ReadonlyMap<string, ServerDef> = index(SERVERS);
export const UPGRADE: ReadonlyMap<string, UpgradeDef> = index(UPGRADES);
export const SLIDE: ReadonlyMap<string, SlideDef> = index(SLIDES);
export const EVENT: ReadonlyMap<string, EventDef> = index(EVENTS);
