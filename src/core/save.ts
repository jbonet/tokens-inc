import { BALANCE } from './balance.ts';
import { EVENT, MODEL, PROVIDER, SERVER, SLIDE, STORY, UPGRADE } from './content/index.ts';
import { createState, SAVE_VERSION } from './state.ts';
import type { GameState } from './types.ts';

export function serialize(state: GameState): string {
  return JSON.stringify(state);
}

/**
 * Reads a save. Throws if it is not one. Missing fields get their defaults and
 * unknown content ids are dropped, so content can be renamed between versions.
 * When the format changes: bump SAVE_VERSION and convert `raw` here.
 */
export function deserialize(json: string): GameState {
  const raw: unknown = JSON.parse(json);
  if (!isRecord(raw) || typeof raw.version !== 'number') throw new Error('This is not a Tokens, Inc. save.');
  if (raw.version > SAVE_VERSION) throw new Error('This save comes from a newer version of the game.');

  const base = createState();
  const num = (key: keyof GameState, max = Infinity): number => {
    const value = raw[key];
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.min(value, max) : (base[key] as number);
  };
  const ids = (key: keyof GameState, known: (id: string) => boolean): string[] => {
    const value = raw[key];
    return Array.isArray(value) ? [...new Set(value.filter((v): v is string => typeof v === 'string' && known(v)))] : [];
  };
  const counts = (key: keyof GameState, known: (id: string) => boolean): Record<string, number> => {
    const value = raw[key];
    if (!isRecord(value)) return {};
    return Object.fromEntries(
      Object.entries(value).filter((e): e is [string, number] => known(e[0]) && Number.isInteger(e[1]) && (e[1] as number) > 0),
    );
  };

  const slides = ids('slides', (id) => SLIDE.has(id));
  const automation = isRecord(raw.automation) ? raw.automation : {};
  const event = isRecord(raw.event) ? raw.event : null;
  const log = (Array.isArray(raw.log) ? raw.log : [])
    .filter((e): e is Record<string, unknown> => isRecord(e) && typeof e.text === 'string')
    .slice(-BALANCE.logSize)
    .map((e, i) => ({ id: i + 1, text: e.text as string }));

  return {
    version: SAVE_VERSION,
    rng: num('rng') >>> 0,
    playtime: num('playtime'),
    tokens: num('tokens'),
    runTokens: num('runTokens'),
    lifetimeTokens: num('lifetimeTokens'),
    clicks: num('clicks'),
    models: counts('models', (id) => MODEL.has(id)),
    servers: counts('servers', (id) => SERVER.has(id)),
    providers: [...new Set(['homebrew', ...ids('providers', (id) => PROVIDER.has(id))])],
    upgrades: ids('upgrades', (id) => UPGRADE.has(id)),
    temperature: num('temperature', BALANCE.temperature.max),
    automation: { autoModels: automation.autoModels !== false, autoServers: automation.autoServers !== false },
    hype: num('hype'),
    // Recomputed, so a slide that changes price or disappears refunds itself.
    hypeSpent: slides.reduce((sum, id) => sum + SLIDE.get(id)!.cost, 0),
    slides,
    pivots: num('pivots'),
    agi: raw.agi === true,
    event:
      event && typeof event.id === 'string' && EVENT.has(event.id) && typeof event.remaining === 'number'
        ? { id: event.id, remaining: event.remaining }
        : null,
    nextOpportunity: num('nextOpportunity'),
    nextIncident: num('nextIncident'),
    buffs: (Array.isArray(raw.buffs) ? raw.buffs : []).flatMap((b) =>
      isRecord(b) && typeof b.label === 'string' && typeof b.mult === 'number' && typeof b.remaining === 'number'
        ? [{ label: b.label, mult: b.mult, remaining: b.remaining }]
        : [],
    ),
    story: ids('story', (id) => STORY.some((s) => s.id === id)),
    log,
    nextLogId: log.length + 1,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
