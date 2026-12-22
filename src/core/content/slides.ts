import type { SlideDef } from '../types.ts';

/** Your pitch deck. Slides survive a pivot. */
export const SLIDES: SlideDef[] = [
  { id: 'warmintro', name: 'Warm intro', summary: 'Start every run with 5,000 tokens', cost: 3, effects: [{ kind: 'startTokens', tokens: 5_000 }] },
  { id: 'autodeploy', name: 'Agentic deployment', summary: 'Agents deploy models for you when they are cheap', cost: 5, effects: [{ kind: 'feature', feature: 'autoModels' }] },
  { id: 'autobuy', name: 'Agentic procurement', summary: 'Agents buy servers for you when they are cheap', cost: 5, effects: [{ kind: 'feature', feature: 'autoServers' }] },
  { id: 'nightshift', name: 'We are a 24/7 company', summary: 'Away from the game: 100% output, for up to 24 hours', cost: 8, effects: [{ kind: 'offline', rate: 1, hours: 24 }] },
  { id: 'loyalty', name: 'Strategic hardware partnership', summary: 'Servers cost 40% less', cost: 12, effects: [{ kind: 'serverCost', mult: 0.6 }] },
  { id: 'traction', name: 'Traction', summary: 'All output ×2', cost: 25, effects: [{ kind: 'output', mult: 2 }] },
  { id: 'hockey', name: 'Hockey stick chart', summary: 'All output ×3', cost: 120, effects: [{ kind: 'output', mult: 3 }] },
  { id: 'tam', name: 'Total addressable market: everyone', summary: 'All output ×4', cost: 600, effects: [{ kind: 'output', mult: 4 }] },
];
