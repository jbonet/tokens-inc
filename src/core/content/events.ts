import type { EventDef } from '../types.ts';

export const EVENTS: EventDef[] = [
  // --------------------------------------------------------- opportunities
  {
    id: 'viral', type: 'opportunity', duration: 30,
    title: 'Your demo is going viral',
    text: 'Somebody asked it to talk like a pirate. Four million views.',
    choices: [
      { id: 'ride', label: 'Ride the wave', outcome: { kind: 'buff', label: 'Viral demo', mult: 4, seconds: 40 }, log: 'You post "we are so back". Output ×4 for 40 seconds.' },
    ],
    expireLog: 'The internet has moved on to a capybara.',
  },
  {
    id: 'enterprise', type: 'opportunity', duration: 40,
    title: 'An enterprise customer writes',
    text: 'They want AI in the product. They are not sure which product.',
    choices: [
      { id: 'cheque', label: 'Take the cheque', outcome: { kind: 'grant', seconds: 240 }, log: 'Signed. You receive four minutes of output, up front.' },
      { id: 'upsell', label: 'Upsell "Enterprise+"', risk: 0.45, outcome: { kind: 'grant', seconds: 600 }, log: 'They bought the plus. Ten minutes of output, up front.', failure: { outcome: { kind: 'nothing' }, log: 'Procurement has questions. Procurement will always have questions.' } },
    ],
    expireLog: 'The enterprise customer has built it in a spreadsheet.',
  },
  {
    id: 'benchmark', type: 'opportunity', duration: 35,
    title: 'A new benchmark just dropped',
    text: 'It is called Humanity\'s Second-to-Last Exam. The answers are on the internet.',
    choices: [
      { id: 'honest', label: 'Compete honestly', outcome: { kind: 'buff', label: 'Decent benchmark', mult: 2, seconds: 60 }, log: 'Third place, with dignity. Output ×2 for a minute.' },
      { id: 'cheat', label: 'Train on the test set', risk: 0.4, outcome: { kind: 'buff', label: 'State of the art', mult: 6, seconds: 45 }, log: 'State of the art! Output ×6 for 45 seconds.', failure: { outcome: { kind: 'buff', label: 'Benchmark scandal', mult: 0.5, seconds: 45 }, log: 'Someone found the test set in your weights. Output halved for 45 seconds.' } },
    ],
    expireLog: 'The benchmark is saturated. A harder one is announced.',
  },
  {
    id: 'credits', type: 'opportunity', duration: 35,
    title: 'Free cloud credits',
    text: 'Macrosoft Azzure would like you to become dependent on something.',
    choices: [
      { id: 'accept', label: 'Accept', outcome: { kind: 'grant', seconds: 180 }, log: 'You accept the credits, and 41 pages of terms.' },
    ],
    expireLog: 'The credits expired. That was on page 38.',
  },

  // ------------------------------------------------------------- incidents
  {
    id: 'hallucination', type: 'incident', duration: 60, whileActive: 0.5,
    title: 'A lawyer cited your model in court',
    text: 'None of the six cases exist. Output is halved while this is open.',
    choices: [
      { id: 'apologise', label: 'Apologise (lose 3% of your tokens)', outcome: { kind: 'loseFraction', fraction: 0.03 }, log: 'You apologise. The judge asks who wrote the apology.' },
      { id: 'creativity', label: 'Call it "creativity"', risk: 0.5, outcome: { kind: 'nothing' }, log: 'It is now a feature. Marketing is thrilled.', failure: { outcome: { kind: 'loseFraction', fraction: 0.1 }, log: 'The judge was not feeling creative. You lose 10% of your tokens.' } },
    ],
    expireLog: 'The case was dismissed. So was the lawyer.',
  },
  {
    id: 'outage', type: 'incident', duration: 60, whileActive: 0.3,
    title: 'Elevated error rates',
    text: 'The status page is green because the status page is also down.',
    choices: [
      { id: 'restart', label: 'Turn it off and on again', outcome: { kind: 'nothing' }, log: 'It works again. The post-mortem blames DNS.' },
    ],
    expireLog: 'The outage fixed itself. You write a post-mortem taking credit.',
  },
  {
    id: 'jailbreak', type: 'incident', duration: 60, whileActive: 0.5,
    title: 'Jailbroken by a poem',
    text: 'A teenager rhymed "restriction" with "fiction" and it told them everything.',
    choices: [
      { id: 'patch', label: 'Patch it', outcome: { kind: 'nothing' }, log: 'It now refuses all poetry, and most recipes.' },
      { id: 'hire', label: 'Hire the teenager', risk: 0.5, outcome: { kind: 'buff', label: 'Teenage red-teamer', mult: 2, seconds: 60 }, log: 'Best hire you ever made. Output ×2 for a minute.', failure: { outcome: { kind: 'loseFraction', fraction: 0.05 }, log: 'They negotiated well. You lose 5% of your tokens.' } },
    ],
    expireLog: 'The poem is a T-shirt now. Interest fades.',
  },
];
