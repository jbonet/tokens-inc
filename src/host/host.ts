/** Browser glue: real time, localStorage and page lifecycle. No game rules. */
import { createState, GameEngine } from '../core/index.ts';
import { seal, unseal } from './save-code.ts';
import type { GameClient, Renderer } from '../ui/renderer.ts';

const SAVE_KEY = 'tokens-inc/save';
const BROKEN_KEY = 'tokens-inc/broken-save';
/** Saves were plain JSON under this key before they were sealed. */
const OLD_SAVE_KEY = 'ai-idle-inc/save';
const TICK_MS = 50;
const AUTOSAVE_MS = 10_000;
/** A longer gap (closed laptop, frozen tab) counts as being away. */
const AWAY_SECONDS = 300;

interface SaveFile {
  savedAt: number;
  game: string;
}

const newSeed = (): number => Math.floor(Math.random() * 2 ** 32);

function read(code: string): SaveFile {
  const text = unseal(code);
  const split = text.indexOf('\n');
  return { savedAt: Number(text.slice(0, split)), game: text.slice(split + 1) };
}

function readOld(text: string): SaveFile {
  const file = JSON.parse(text) as Partial<SaveFile> | null;
  if (typeof file?.game !== 'string' || typeof file.savedAt !== 'number') throw new Error('Not a save file.');
  return { game: file.game, savedAt: file.savedAt };
}

/** localStorage can throw (private mode, blocked, full). The game goes on without it. */
const storage = {
  get(key: string): string | null {
    try { return localStorage.getItem(key); } catch { return null; }
  },
  set(key: string, value: string): void {
    try { localStorage.setItem(key, value); } catch { /* Playing without saves. */ }
  },
  remove(key: string): void {
    try { localStorage.removeItem(key); } catch { /* Nothing to remove. */ }
  },
};

export function start(root: HTMLElement, renderer: Renderer): void {
  const engine = new GameEngine(createState(newSeed()));
  let last = Date.now();
  let lastSave = 0;
  let running = true;

  const pack = (): string => seal(`${Date.now()}\n${engine.save()}`);
  const save = (): void => {
    if (!running) return;
    storage.set(SAVE_KEY, pack());
    lastSave = Date.now();
  };

  const client: GameClient = {
    dispatch: (action) => running && engine.dispatch(action),
    view: (quantity) => engine.view(quantity),
    exportSave: () => pack(),
    importSave(text) {
      try {
        engine.load(read(text).game);
      } catch {
        return false;
      }
      save();
      return true;
    },
    reset() {
      engine.reset(newSeed());
      save();
    },
  };

  renderer.mount(root, client);

  const away = (seconds: number): void => {
    const report = engine.advanceOffline(seconds);
    if (report.tokens >= 1) renderer.welcomeBack(report);
  };

  const sealed = storage.get(SAVE_KEY);
  const stored = sealed ?? storage.get(OLD_SAVE_KEY);
  if (stored !== null) {
    try {
      const file = sealed === null ? readOld(stored) : read(sealed);
      engine.load(file.game);
      const seconds = (Date.now() - file.savedAt) / 1000;
      if (seconds > AWAY_SECONDS) away(seconds);
      else if (seconds > 0) engine.advance(seconds);
    } catch (error) {
      // Keep the unreadable save so it can be rescued by hand.
      console.error('Could not read the save. A copy is in', BROKEN_KEY, error);
      storage.set(BROKEN_KEY, stored);
    }
  }
  save(); // Also tells other tabs that this one took over.
  // Drop the old save only once the new one is really there.
  if (storage.get(SAVE_KEY) !== null) storage.remove(OLD_SAVE_KEY);

  const timer = setInterval(() => {
    const now = Date.now();
    const seconds = Math.max(0, (now - last) / 1000); // The clock can go backwards.
    last = now;
    if (seconds > AWAY_SECONDS) away(seconds);
    else engine.advance(seconds);
    if (!document.hidden) renderer.update(seconds);
    if (now - lastSave > AUTOSAVE_MS || now < lastSave) save();
  }, TICK_MS);

  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  window.addEventListener('pagehide', save);

  // Two open tabs would overwrite each other's progress: the newest one wins.
  window.addEventListener('storage', (event) => {
    if (event.key !== SAVE_KEY || event.newValue === null || !running) return;
    running = false;
    clearInterval(timer);
    renderer.suspended();
  });

  renderer.update(0);
}
