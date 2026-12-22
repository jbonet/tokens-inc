import type { StoryDef } from '../types.ts';

export const STORY: StoryDef[] = [
  { id: 'start', requires: {}, text: 'You have a laptop, a garage and a cursor that is waiting for you.' },
  { id: 'first', requires: { clicks: 1 }, text: 'You predicted a token. It was a good token.' },
  { id: 'ten', requires: { clicks: 10 }, text: 'You are, technically, a language model.' },
  { id: 'markov', requires: { model: ['markov', 1] }, text: 'The chain types on its own. You feel replaced, and relieved.' },
  { id: 'vram', requires: { model: ['markov', 6] }, text: 'The laptop fan sounds like a small aircraft. More hardware would help.' },
  { id: 'shrugging', requires: { provider: 'shrugging' }, text: 'You download 400 models and read zero model cards.' },
  { id: 'gtp2', requires: { model: ['gtp2', 1] }, text: 'You release it. Nothing dangerous happens. You are a little disappointed.' },
  { id: 'million', requires: { runTokens: 1e6 }, text: 'A million tokens. Someone calls you "a thought leader". You do not correct them.' },
  { id: 'deepsneak', requires: { provider: 'deepsneak' }, text: 'Several analysts cry on television.' },
  { id: 'closedai', requires: { provider: 'closedai' }, text: 'The contract is long. The board changed twice while you were reading it.' },
  { id: 'billion', requires: { runTokens: 1e9 }, text: 'A billion tokens. Investors ask if you have considered doing something completely different.' },
  { id: 'antropico', requires: { provider: 'antropico' }, text: 'Their salesperson spends an hour explaining why you should be careful. You sign.' },
  { id: 'trillion', requires: { runTokens: 1e12 }, text: 'You have generated more text than humanity ever wrote. Most of it is unit tests.' },
  { id: 'opuss', requires: { model: ['opuss', 1] }, text: 'It asks how you are doing. You think about that for the rest of the day.' },
  { id: 'near', requires: { runTokens: 5e20 }, text: 'The models have started finishing your sentences. You used to do that for them.' },
];
