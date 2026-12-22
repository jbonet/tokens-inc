import { describe, expect, it } from 'vitest';
import { applyAction } from '../src/core/actions.ts';
import { BALANCE } from '../src/core/balance.ts';
import { EVENTS, MODEL, MODELS, PROVIDER, PROVIDERS, SERVERS, SLIDES, STORY, UPGRADE, UPGRADES } from '../src/core/content/index.ts';
import { affordable, bulkCost, hypeFor, modifiers, steadyRate, temporaryMult, vramCapacity, vramUsed } from '../src/core/economy.ts';
import { GameEngine } from '../src/core/engine.ts';
import { allRefs, logText } from '../src/core/refs.ts';
import { deserialize, serialize } from '../src/core/save.ts';
import { advance, advanceOffline } from '../src/core/simulation.ts';
import { createState } from '../src/core/state.ts';
import type { GameState, Requirement } from '../src/core/types.ts';

const give = (state: GameState, tokens: number): GameState => {
  state.tokens += tokens;
  state.runTokens += tokens;
  return state;
};

describe('content', () => {
  it('has unique ids and valid references', () => {
    for (const defs of [MODELS, PROVIDERS, SERVERS, UPGRADES, SLIDES, EVENTS, STORY]) {
      expect(new Set(defs.map((d) => d.id)).size).toBe(defs.length);
    }
    for (const model of MODELS) expect(PROVIDER.has(model.provider)).toBe(true);
    const checkRequirement = (r: Requirement): void => {
      if (r.model) expect(MODEL.has(r.model[0])).toBe(true);
      if (r.provider) expect(PROVIDER.has(r.provider)).toBe(true);
      if (r.upgrade) expect(UPGRADE.has(r.upgrade)).toBe(true);
    };
    for (const def of [...UPGRADES, ...STORY]) checkRequirement(def.requires);
    for (const { effects } of [...UPGRADES, ...PROVIDERS, ...SLIDES]) {
      for (const e of effects) if (e.kind === 'modelOutput') expect(MODEL.has(e.model)).toBe(true);
    }
  });

  it('gives every provider a model to sell', () => {
    for (const provider of PROVIDERS) expect(MODELS.some((m) => m.provider === provider.id)).toBe(true);
  });
});

describe('buying', () => {
  it('adds up bulk prices like single ones', () => {
    let sum = 0;
    for (let i = 0; i < 10; i++) sum += bulkCost(15, 1.16, 3 + i, 1);
    expect(bulkCost(15, 1.16, 3, 10)).toBeCloseTo(sum, 6);
  });

  it('knows exactly how many you can afford', () => {
    for (const n of [0, 1, 2, 7, 50]) {
      const cost = bulkCost(80, 1.2, 4, n);
      expect(affordable(80, 1.2, 4, cost)).toBe(n);
      expect(affordable(80, 1.2, 4, cost + 0.01)).toBe(n);
      if (n > 0) expect(affordable(80, 1.2, 4, cost * 0.999)).toBe(n - 1);
    }
  });

  it('refuses what you cannot pay, and changes nothing', () => {
    const state = give(createState(), 14);
    const before = serialize(state);
    expect(applyAction(state, { type: 'buyModel', id: 'markov', quantity: 1 })).toBe(false);
    expect(serialize(state)).toBe(before);
  });

  it('never deploys more than the VRAM holds', () => {
    const state = give(createState(), 1e6);
    expect(applyAction(state, { type: 'buyModel', id: 'markov', quantity: 9 })).toBe(false);
    expect(applyAction(state, { type: 'buyModel', id: 'markov', quantity: 'max' })).toBe(true);
    expect(state.models.markov).toBe(8);
    const m = modifiers(state);
    expect(vramUsed(state, m)).toBeLessThanOrEqual(vramCapacity(state, m));
    expect(applyAction(state, { type: 'buyModel', id: 'markov', quantity: 1 })).toBe(false);
    expect(applyAction(state, { type: 'buyServer', id: 'gamingpc', quantity: 1 })).toBe(true);
    expect(applyAction(state, { type: 'buyModel', id: 'markov', quantity: 1 })).toBe(true);
  });

  it('rejects bad ids, bad quantities and unsigned providers', () => {
    const state = give(createState(), 1e9);
    expect(applyAction(state, { type: 'buyModel', id: 'nope', quantity: 1 })).toBe(false);
    for (const quantity of [0, -5, 0.5, NaN]) expect(applyAction(state, { type: 'buyModel', id: 'markov', quantity })).toBe(false);
    expect(applyAction(state, { type: 'buyModel', id: 'lhama', quantity: 1 })).toBe(false);
    expect(applyAction(state, { type: 'signProvider', id: 'metta' })).toBe(true);
    expect(applyAction(state, { type: 'signProvider', id: 'metta' })).toBe(false);
  });

  it('frees VRAM when retiring a model, but returns no tokens', () => {
    const state = give(createState(), 1000);
    applyAction(state, { type: 'buyModel', id: 'markov', quantity: 5 });
    const { tokens } = state;
    for (let i = 0; i < 5; i++) expect(applyAction(state, { type: 'retireModel', id: 'markov' })).toBe(true);
    expect(state.tokens).toBe(tokens);
    expect(vramUsed(state, modifiers(state))).toBe(0);
    expect(applyAction(state, { type: 'retireModel', id: 'markov' })).toBe(false);
  });
});

describe('time', () => {
  it('produces the same whatever the frame rate', () => {
    const a = createState();
    const b = createState();
    a.models = { markov: 3 };
    b.models = { markov: 3 };
    advance(a, 100);
    for (let i = 0; i < 2000; i++) advance(b, 0.05);
    expect(a.tokens).toBeCloseTo(150, 6);
    expect(b.tokens).toBeCloseTo(150, 6);
  });

  it('doubles output at a milestone', () => {
    const state = createState();
    state.models = { markov: 9 };
    expect(steadyRate(state, modifiers(state))).toBeCloseTo(4.5);
    state.models = { markov: 10 };
    expect(steadyRate(state, modifiers(state))).toBeCloseTo(10);
  });

  it('lets agents buy once per second, whatever the frame rate', () => {
    const run = (dt: number): GameState => {
      const state = give(createState(), 1e6);
      state.slides = ['autodeploy', 'autobuy'];
      for (let i = 0; i < 5 / dt; i++) advance(state, dt);
      return state;
    };
    const count = (s: GameState): number => [...Object.values(s.models), ...Object.values(s.servers)].reduce((a, b) => a + b, 0);
    expect(count(run(1))).toBe(5);
    expect(count(run(0.0625))).toBe(5);
  });

  it('caps offline time', () => {
    const state = createState();
    state.models = { markov: 2 };
    const report = advanceOffline(state, 1e9);
    expect(report.seconds).toBe(BALANCE.offline.hours * 3600);
    expect(report.tokens).toBeCloseTo(report.seconds * BALANCE.offline.rate);
    expect(advanceOffline(state, -50).tokens).toBe(0);
  });

  it('replays the same random events from the same seed', () => {
    const run = (seed: number): string => {
      const state = give(createState(seed), 1e5);
      state.models = { markov: 5 };
      advance(state, 3600);
      return JSON.stringify(state.log);
    };
    expect(run(7)).toBe(run(7));
    expect(run(7)).not.toBe(run(8));
  });

  it('has no incidents at temperature 0', () => {
    const state = give(createState(3), 1e5);
    state.temperature = 0;
    for (let i = 0; i < 20_000; i++) {
      advance(state, 1);
      if (state.event) expect(EVENTS.find((e) => e.id === state.event!.id)!.type).toBe('opportunity');
    }
  });
});

describe('events', () => {
  it('halves output during an incident and restores it after', () => {
    const state = createState();
    state.models = { markov: 2 };
    state.event = { id: 'jailbreak', remaining: 60 };
    advance(state, 1);
    expect(state.tokens).toBeCloseTo(0.5);
    expect(applyAction(state, { type: 'resolveEvent', choice: 9 })).toBe(false);
    expect(applyAction(state, { type: 'resolveEvent', choice: 0 })).toBe(true);
    advance(state, 1);
    expect(state.tokens).toBeCloseTo(1.5);
  });
});

describe('pivot', () => {
  it('needs a big enough run', () => {
    expect(hypeFor(BALANCE.pivot.from - 1)).toBe(0);
    expect(applyAction(createState(), { type: 'pivot' })).toBe(false);
  });

  it('resets the run and keeps hype, slides and history', () => {
    const state = give(createState(), 1e14);
    applyAction(state, { type: 'signProvider', id: 'shrugging' });
    applyAction(state, { type: 'buyModel', id: 'markov', quantity: 3 });
    const gain = hypeFor(state.runTokens);
    expect(applyAction(state, { type: 'pivot' })).toBe(true);
    expect(state).toMatchObject({ hype: gain, pivots: 1, tokens: 0, runTokens: 0, models: {}, providers: ['homebrew'] });
    expect(applyAction(state, { type: 'buySlide', id: 'warmintro' })).toBe(true);
    give(state, 1e10);
    applyAction(state, { type: 'pivot' });
    expect(state.slides).toEqual(['warmintro']);
    expect(state.tokens).toBe(5000);
  });
});

describe('saves', () => {
  it('survives a round trip', () => {
    const state = give(createState(42), 1e7);
    applyAction(state, { type: 'signProvider', id: 'shrugging' });
    applyAction(state, { type: 'buyModel', id: 'bertha', quantity: 2 });
    advance(state, 900);
    const copy = deserialize(serialize(state));
    expect(copy).toEqual({ ...state, log: copy.log, nextLogId: copy.nextLogId });
    expect(copy.log.map((e) => e.ref)).toEqual(state.log.map((e) => e.ref));
  });

  it('stores references, never texts', () => {
    const state = give(createState(1), 1e6);
    for (const def of EVENTS) {
      def.choices.forEach((_, choice) => {
        state.event = { id: def.id, remaining: 10 };
        applyAction(state, { type: 'resolveEvent', choice });
      });
    }
    advance(state, 1);
    expect(state.log.length).toBeGreaterThan(10);
    expect(state.buffs.length).toBeGreaterThan(0);
    expect(serialize(state)).not.toContain(' '); // Every sentence and label has a space.
  });

  it('finds the text of every reference', () => {
    const refs = [...allRefs(), 'pivot/12'];
    expect(new Set(refs).size).toBe(refs.length);
    for (const ref of refs) expect(logText(ref), ref).toBeTruthy();
    for (const ref of ['', 'nope', 'story/nope', 'event/viral/nope', 'event/viral/ride/failed']) expect(logText(ref), ref).toBeUndefined();
  });

  it('reads version 1 saves, which stored texts', () => {
    const state = deserialize(JSON.stringify({
      version: 1, tokens: 7,
      log: [
        { id: 3, text: 'You predicted a token. It was a good token.' },
        { id: 4, text: 'You pivot. The new company does exactly the same thing, with 31 more hype.' },
        { id: 5, text: 'Someone found the test set in your weights. Output halved for 45 seconds.' },
        { id: 6, text: 'Not in the game any more.' },
      ],
      buffs: [{ label: 'Viral demo', mult: 9999, remaining: 12 }],
    }));
    expect(state.log.map((e) => e.ref)).toEqual(['story/first', 'pivot/31', 'event/benchmark/cheat/failed']);
    expect(state.buffs).toEqual([{ ref: 'event/viral/ride', remaining: 12 }]);
    expect(temporaryMult(state)).toBe(4);
  });

  it('rejects things that are not saves', () => {
    for (const text of ['', 'null', '[]', '{}', '{"version":999}']) expect(() => deserialize(text)).toThrow();
  });

  it('cleans up damaged or outdated saves', () => {
    const state = deserialize(JSON.stringify({
      version: 1, tokens: null, runTokens: -5, temperature: 50,
      models: { markov: 3, removed: 9, bertha: 'x' }, upgrades: ['removed', 'keyboard', 'keyboard'], buffs: 'no',
    }));
    expect(state).toMatchObject({ tokens: 0, runTokens: 0, temperature: 2, models: { markov: 3 }, upgrades: ['keyboard'], buffs: [] });
    expect(state.providers).toEqual(['homebrew']);
  });
});

describe('upgrades', () => {
  it('shows only the next step of each track', () => {
    const state = give(createState(), 1e30);
    state.clicks = 100;
    state.models = { markov: 60 };
    const game = new GameEngine(state);
    const visible = (): string[] => game.view().upgrades.map((u) => u.id).sort();
    expect(visible()).toEqual(['keyboard', 'markov-1', 'thermal']);
    game.dispatch({ type: 'buyUpgrade', id: 'thermal' });
    game.dispatch({ type: 'buyUpgrade', id: 'markov-1' });
    expect(visible()).toEqual(['keyboard', 'markov-2', 'temperature']);
    expect(game.view().ownedUpgrades.map((u) => u.id)).toEqual(['markov-1', 'thermal']);
  });

  it('can all be bought in the end', () => {
    const state = give(createState(), 1e30);
    state.clicks = 100;
    state.models = Object.fromEntries(MODELS.map((m) => [m.id, 30]));
    const game = new GameEngine(state);
    for (let next = game.view().upgrades; next.length > 0; next = game.view().upgrades) {
      expect(game.dispatch({ type: 'buyUpgrade', id: next[0]!.id })).toBe(true);
    }
    expect(game.view().ownedUpgrades).toHaveLength(UPGRADES.length);
  });
});

describe('model view', () => {
  it('says exactly what a purchase adds, milestones included', () => {
    const state = createState();
    state.models = { markov: 8 };
    state.servers = { gamingpc: 5 };
    state.upgrades = ['markov-1'];
    state.tokens = 1e6;
    const game = new GameEngine(state);
    for (const quantity of [1, 1, 10] as const) { // 8 → 9, 9 → 10 (doubles), 10 → 20
      const { rate, models } = game.view(quantity);
      expect(game.dispatch({ type: 'buyModel', id: 'markov', quantity })).toBe(true);
      expect(game.view().rate - rate).toBeCloseTo(models[0]!.gain);
    }
  });
});

describe('engine', () => {
  it('counts typing in the rate, and drops back when you stop', () => {
    const state = createState();
    state.models = { markov: 2 };
    const game = new GameEngine(state);
    for (let i = 0; i < 40; i++) {
      if (i % 4 === 0) game.dispatch({ type: 'generate' }); // 5 clicks per second
      game.advance(0.05);
    }
    // 1 from the models plus 5 typed, give or take one click in the 2-second window.
    expect(Math.abs(game.view().rate - 6)).toBeLessThanOrEqual(0.51);
    expect(game.view().autoRate).toBeCloseTo(1);
    game.advance(2);
    expect(game.view().rate).toBeCloseTo(1);
  });

  it('can be played from the first click with views and actions only', () => {
    const game = new GameEngine();
    expect(game.view().models).toHaveLength(0);
    for (let i = 0; i < 15; i++) game.dispatch({ type: 'generate' });
    expect(game.view().models.map((m) => m.id)).toEqual(['markov']);
    expect(game.dispatch({ type: 'buyModel', id: 'markov', quantity: 1 })).toBe(true);
    game.advance(10);
    expect(game.view()).toMatchObject({ rate: 0.5, era: 0 });
    expect(game.view().tokens).toBeCloseTo(5, 6);
  });

  it('keeps the current game when a save is invalid', () => {
    const game = new GameEngine();
    game.dispatch({ type: 'generate' });
    expect(() => game.load('garbage')).toThrow();
    expect(game.view().tokens).toBe(1);
  });
});
