import type { ModelDef } from '../types.ts';

/** Ordered from worst to best. Order matters: it defines the "era" of a run. */
export const MODELS: ModelDef[] = [
  { id: 'markov', provider: 'homebrew', name: 'Markov Chain', tagline: 'Knows one word at a time. Sometimes the right one.', cost: 15, output: 0.5, vram: 1 },
  { id: 'bertha', provider: 'shrugging', name: 'Bertha', tagline: 'Excellent at filling in the [MASK].', cost: 170, output: 2.5, vram: 2 },
  { id: 'gtp2', provider: 'shrugging', name: 'GTP-2', tagline: 'Once too dangerous to release. Runs on a toaster.', cost: 2.2e3, output: 13, vram: 5 },
  { id: 'lhama', provider: 'metta', name: 'Lhama 7B', tagline: 'Leaked, then launched.', cost: 3e4, output: 65, vram: 14 },
  { id: 'mixtrial', provider: 'mistrial', name: 'Mixtrial 8×7B', tagline: 'Eight experts. Two of them are awake.', cost: 4.5e5, output: 340, vram: 40 },
  { id: 'flash', provider: 'googol', name: 'Geminy Flash', tagline: 'Fast, cheap, and recommends glue on pizza.', cost: 7.5e6, output: 1.8e3, vram: 100 },
  { id: 'sneak', provider: 'deepsneak', name: 'DeepSneak R1', tagline: 'Thinks out loud. Wait. Let me reconsider that.', cost: 1.4e8, output: 9.5e3, vram: 260 },
  { id: 'gtp4', provider: 'closedai', name: 'GTP-4', tagline: 'Passed the bar exam. Not admitted in any state.', cost: 2.8e9, output: 5e4, vram: 700 },
  { id: 'grokk', provider: 'whyai', name: 'Grokk', tagline: 'Has opinions. Nobody asked.', cost: 6e10, output: 2.6e5, vram: 1.8e3 },
  { id: 'haikoo', provider: 'antropico', name: 'Clod Haikoo', tagline: 'Small and quick to please / five, then seven, then five more / you are right, of course', cost: 1.4e12, output: 1.4e6, vram: 4.5e3 },
  { id: 'sonneto', provider: 'antropico', name: 'Clod Sonneto', tagline: 'Fixes one bug, writes nine tests, apologises for all ten.', cost: 3.5e13, output: 7.5e6, vram: 1.2e4 },
  { id: 'ultra', provider: 'googol', name: 'Geminy Ultra', tagline: 'A million-token context window, mostly full of your email.', cost: 9e14, output: 4e7, vram: 3e4 },
  { id: 'gtp5', provider: 'closedai', name: 'GTP-5', tagline: 'Announced four times. Released once.', cost: 2.5e16, output: 2.2e8, vram: 8e4 },
  { id: 'opuss', provider: 'antropico', name: 'Clod Opuss', tagline: 'Considered your request from every angle, including yours.', cost: 8e17, output: 1.2e9, vram: 2e5 },
];
