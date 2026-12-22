import { CORPUS } from '../../core/index.ts';
import { el } from './dom.ts';

const MAX_LINES = 8;
const MAX_PER_SECOND = 14;
const COLOURS = 5;

/** The text the models "write", one highlighted token at a time. */
export class TokenStream {
  readonly root = el('div', 'stream');
  private line = el('div');
  private queue: string[] = [];
  private lineIndex = 0;
  private pending = 0;
  private count = 0;
  private era = -1;
  private temperature = 1;

  constructor() {
    this.root.setAttribute('aria-hidden', 'true');
    this.clear();
  }

  update(seconds: number, rate: number, era: number, temperature: number): void {
    this.era = era;
    this.temperature = temperature;
    this.pending = Math.min(this.pending + Math.min(rate, MAX_PER_SECOND) * seconds, 3);
    for (; this.pending >= 1; this.pending--) this.push();
  }

  /** Adds the next token. */
  push(): void {
    if (this.queue.length === 0) this.nextLine();
    let text = this.queue.shift()!;
    if (Math.random() < (this.temperature - 1) * 0.4) text = this.randomToken();
    this.line.append(el('span', `tok tok-${this.count++ % COLOURS}`, text));
  }

  clear(): void {
    this.queue = [];
    this.line = el('div', 'stream-line'); // Empty: just the waiting cursor.
    this.root.replaceChildren(this.line);
  }

  private lines(): string[] {
    return CORPUS.filter((stage) => stage.era <= this.era).at(-1)!.lines;
  }

  private nextLine(): void {
    const lines = this.lines();
    // At very low temperature the model always says the same thing.
    this.lineIndex = this.temperature < 0.3 ? 0 : (this.lineIndex + 1) % lines.length;
    this.queue = tokenize(lines[this.lineIndex]!);
    if (this.line.hasChildNodes()) {
      this.line = el('div', 'stream-line');
      this.root.append(this.line);
    }
    while (this.root.childElementCount > MAX_LINES) this.root.firstElementChild!.remove();
  }

  private randomToken(): string {
    const pool = tokenize(CORPUS[Math.floor(Math.random() * CORPUS.length)]!.lines.join(' '));
    return pool[Math.floor(Math.random() * pool.length)]!;
  }
}

/** Like the real thing, a token carries the space in front of it. */
function tokenize(line: string): string[] {
  return line.split(' ').flatMap((word, i) =>
    word.split('|').map((part, j) => (i > 0 && j === 0 && !/^[.,!?:]$/.test(part) ? ' ' : '') + part),
  );
}
