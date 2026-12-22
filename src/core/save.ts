import { BALANCE } from './balance.ts';
import { EVENT, MODEL, PROVIDER, SERVER, SLIDE, STORY, UPGRADE } from './content/index.ts';
import { allRefs, buffOutcome, logText, pivotRef } from './refs.ts';
import { createState, SAVE_VERSION } from './state.ts';
import type { GameState } from './types.ts';

export function serialize(state: GameState): string {
  // References only: no texts, and nothing that deserialize() can work out.
  return JSON.stringify({
    ...state,
    log: state.log.map((entry) => entry.ref),
    nextLogId: undefined,
    hypeSpent: undefined,
  });
}

/**
 * Reads a save. Throws if it is not one. Missing fields get their defaults and
 * unknown content ids are dropped, so content can be renamed between versions.
 * When the format changes: bump SAVE_VERSION and convert older saves here.
 */
export function deserialize(json: string): GameState {
  let raw: unknown = JSON.parse(json);
  if (!isRecord(raw) || typeof raw.version !== 'number') throw new Error('This is not a Tokens, Inc. save.');
  if (raw.version > SAVE_VERSION) throw new Error('This save comes from a newer version of the game.');
  if (raw.version < 2) raw = textsToRefs(raw);
  return clean(raw as Record<string, unknown>);
}

function clean(raw: Record<string, unknown>): GameState {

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
    .filter((ref): ref is string => typeof ref === 'string' && logText(ref) !== undefined)
    .slice(-BALANCE.logSize)
    .map((ref, i) => ({ id: i + 1, ref }));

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
      isRecord(b) && typeof b.ref === 'string' && buffOutcome(b.ref) && typeof b.remaining === 'number'
        ? [{ ref: b.ref, remaining: b.remaining }]
        : [],
    ),
    story: ids('story', (id) => STORY.some((s) => s.id === id)),
    log,
    nextLogId: log.length + 1,
  };
}

/** Version 1 stored the log sentences and the label of each buff. */
function textsToRefs(raw: Record<string, unknown>): Record<string, unknown> {
  const refs = allRefs();
  const find = (match: (ref: string) => boolean): string[] => refs.filter(match).slice(0, 1);
  const items = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? value.filter(isRecord) : []);
  return {
    ...raw,
    log: items(raw.log).flatMap(({ text }) => {
      const hype = typeof text === 'string' && /^You pivot\..* (\d+) more hype\.$/.exec(text);
      return hype ? [pivotRef(Number(hype[1]))] : find((ref) => logText(ref) === text);
    }),
    buffs: items(raw.buffs).flatMap(({ label, remaining }) =>
      find((ref) => buffOutcome(ref)?.label === label).map((ref) => ({ ref, remaining }))),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
