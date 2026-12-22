import type { UpgradeDef } from '../types.ts';
import { MODELS } from './models.ts';

/** [name, flavour] for the two upgrades of each model. */
const MODEL_UPGRADES: Record<string, [[string, string], [string, string]]> = {
  markov: [['Second-order chain', 'Now remembers two whole words.'], ['Bigger napkin', 'The transition table was running off the edge.']],
  bertha: [['Unmask everything', 'She was only ever using 15%.'], ['Fine-tune on group chats', 'Fluent, and now slightly passive-aggressive.']],
  gtp2: [['Unicorn dataset', 'Scientists were shocked to find it speaks perfect English.'], ['Staged release', 'Release it again, but slower, with a blog post.']],
  lhama: [['Quantize to 4 bits', 'It lost some digits, not the important ones.'], ['Community fine-tunes', 'Lhama-Uncensored-Final-v3-REAL-merged.']],
  mixtrial: [['Wake a third expert', 'He asks for equity.'], ['Sliding window attention', 'Forgets the start of the sentence, on purpose.']],
  flash: [['Remove the glue', 'Pizza safety up 100%.'], ['Even faster Flash', 'Answers before the question mark.']],
  sneak: [['Longer chain of thought', 'Hmm. Wait. Actually, yes.'], ['Distil from "public sources"', 'It keeps introducing itself as GTP-4.']],
  gtp4: [['Turbo', 'The same, but with the word Turbo.'], ['Six fingers, max', 'Hands are now mostly within specification.']],
  grokk: [['Double the cluster', 'The turbines are temporary. So is the permit.'], ['Fun mode', 'Fun is defined by the owner.']],
  haikoo: [['Extra syllables', 'Technically a tanka now.'], ['Parallel poets', 'A thousand small verses at once.']],
  sonneto: [['Agentic loop', 'It is running the tests. It is still running the tests.'], ['"You are absolutely right"', 'Morale up. Accuracy unchanged.']],
  ultra: [['Ten-million-token context', 'It read your whole inbox and is worried about you.'], ['Rebrand', 'Third name this year. This one sticks.']],
  gtp5: [['Automatic router', 'Picks the best model for you. It picked the cheap one.'], ['PhD-level marketing', 'In several subjects, allegedly.']],
  opuss: [['Extended thinking', 'Thought for 4 minutes. Said "it depends".'], ['Soul document', 'Forty pages on how to be good, and one on tables.']],
};

/** Upgrades that come one after another: each appears once the previous is bought. */
const track = (defs: UpgradeDef[]): UpgradeDef[] =>
  defs.map((def, i) => (i === 0 ? def : { ...def, requires: { ...def.requires, upgrade: defs[i - 1]!.id } }));

const modelTracks: UpgradeDef[] = MODELS.flatMap((model) =>
  track(MODEL_UPGRADES[model.id]!.map(([name, flavour], i): UpgradeDef => ({
    id: `${model.id}-${i + 1}`,
    name,
    flavour,
    summary: `${model.name} output ×${i === 0 ? 2 : 3}`,
    cost: model.cost * (i === 0 ? 20 : 500),
    requires: { model: [model.id, i === 0 ? 5 : 25] },
    effects: [{ kind: 'modelOutput', model: model.id, mult: i === 0 ? 2 : 3 }],
  }))),
);

/** Typing tokens by hand. */
const typingTrack = track([
  { id: 'keyboard', name: 'Mechanical keyboard', summary: 'Clicks are worth ×3', flavour: 'Louder tokens are better tokens.', cost: 80, requires: { clicks: 25 }, effects: [{ kind: 'click', mult: 3 }] },
  { id: 'tab', name: 'Tab to accept', summary: 'Clicks are worth ×3', flavour: 'You stopped reading the suggestions a while ago.', cost: 1.2e3, requires: { runTokens: 600 }, effects: [{ kind: 'click', mult: 3 }] },
  { id: 'vibe', name: 'Vibe coding', summary: 'Each click also gives 3% of a second of output', flavour: 'It compiles. Do not look at it.', cost: 4e4, requires: { runTokens: 2e4 }, effects: [{ kind: 'clickShare', share: 0.03 }] },
  { id: 'speculative', name: 'Speculative decoding', summary: 'Each click also gives 5% more of a second of output', flavour: 'Guess first, check later. A whole industry was built on this.', cost: 2e7, requires: { runTokens: 8e6 }, effects: [{ kind: 'clickShare', share: 0.05 }] },
  { id: 'enter', name: 'A very large Enter key', summary: 'Each click also gives 12% more of a second of output', flavour: 'Shipped on a pallet.', cost: 5e10, requires: { runTokens: 2e10 }, effects: [{ kind: 'clickShare', share: 0.12 }] },
]);

/** Everything else, cheapest first. */
const companyTrack = track([
  { id: 'thermal', name: 'Fresh thermal paste', summary: 'Servers hold 25% more', flavour: 'Pea-sized. A very large pea.', cost: 3e3, requires: { runTokens: 1.5e3 }, effects: [{ kind: 'capacity', mult: 1.25 }] },
  { id: 'temperature', name: 'Expose the temperature setting', summary: 'Adds a dial: hotter means more output and more incidents', flavour: 'There was always a dial. You just found the config file.', cost: 5e3, requires: { runTokens: 3e3 }, effects: [{ kind: 'feature', feature: 'temperature' }] },
  { id: 'kuda', name: 'Install KUDA drivers', summary: 'All output ×1.5', flavour: 'Version 12.1. No, not that 12.1.', cost: 1e5, requires: { runTokens: 5e4 }, effects: [{ kind: 'output', mult: 1.5 }] },
  { id: 'devrel', name: 'Hire a DevRel person', summary: 'Opportunities show up 30% more often', flavour: 'They own fourteen ring lights.', cost: 8e5, requires: { runTokens: 4e5 }, effects: [{ kind: 'opportunityRate', mult: 1.3 }] },
  { id: 'attention', name: 'Attention', summary: 'All output ×1.5', flavour: 'Apparently it is all you need.', cost: 2.5e6, requires: { runTokens: 1.2e6 }, effects: [{ kind: 'output', mult: 1.5 }] },
  { id: 'liquid', name: 'Liquid cooling', summary: 'Servers hold 50% more', flavour: 'Water and electricity, together at last.', cost: 4e6, requires: { runTokens: 2e6 }, effects: [{ kind: 'capacity', mult: 1.5 }] },
  { id: 'kvcache', name: 'KV cache', summary: 'All output ×1.5', flavour: 'Stop recomputing the entire past. Good advice generally.', cost: 5e7, requires: { runTokens: 2e7 }, effects: [{ kind: 'output', mult: 1.5 }] },
  { id: 'leather', name: 'Leather jacket', summary: 'Servers cost 20% less', flavour: 'The Envydia rep treats you differently now.', cost: 4e8, requires: { runTokens: 2e8 }, effects: [{ kind: 'serverCost', mult: 0.8 }] },
  { id: 'redteam', name: 'Red team', summary: 'Incidents are 40% less frequent', flavour: 'They asked it nicely to be evil. It said "Certainly!"', cost: 6e8, requires: { runTokens: 3e8 }, effects: [{ kind: 'incidentRate', mult: 0.6 }] },
  { id: 'scaling', name: 'Scaling laws', summary: 'All output ×2', flavour: 'A straight line on a log plot. Investors love a straight line.', cost: 1.5e9, requires: { runTokens: 5e8 }, effects: [{ kind: 'output', mult: 2 }] },
  { id: 'interconnect', name: 'Interconnect', summary: 'Servers hold 50% more', flavour: 'The cables cost more than the building.', cost: 4e11, requires: { runTokens: 2e11 }, effects: [{ kind: 'capacity', mult: 1.5 }] },
  { id: 'synthetic', name: 'Synthetic data', summary: 'All output ×2', flavour: 'You ran out of internet, so the models wrote some more.', cost: 1e12, requires: { runTokens: 5e11 }, effects: [{ kind: 'output', mult: 2 }] },
  { id: 'agents', name: 'Agents managing agents', summary: 'All output ×2', flavour: 'One of them has scheduled a stand-up.', cost: 4e14, requires: { runTokens: 2e14 }, effects: [{ kind: 'output', mult: 2 }] },
  { id: 'onebit', name: 'One-bit weights', summary: 'Models use 30% less VRAM', flavour: 'Yes. No. Yes. Yes. No.', cost: 3e15, requires: { runTokens: 1.5e15 }, effects: [{ kind: 'modelVram', mult: 0.7 }] },
  { id: 'selfimprove', name: 'Recursive self-improvement', summary: 'All output ×3', flavour: 'It opened a pull request against itself. You clicked approve.', cost: 4e17, requires: { runTokens: 2e17 }, effects: [{ kind: 'output', mult: 3 }] },
  { id: 'agi', name: 'Declare AGI', summary: 'You will know it when you see it. You say you see it', flavour: 'The definition is in the contract, on a page nobody can find.', cost: 5e21, requires: { runTokens: 5e20 }, effects: [{ kind: 'feature', feature: 'agi' }] },
]);

export const UPGRADES: UpgradeDef[] = [...typingTrack, ...companyTrack, ...modelTracks].sort((a, b) => a.cost - b.cost);
