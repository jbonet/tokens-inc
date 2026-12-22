/**
 * References to things that happened. The state and the save hold these short
 * ids; the words and the numbers behind them stay in the content files.
 *
 *   story/<beat>    event/<id>/<choice>    event/<id>/<choice>/failed
 *   agi             pivot/<hype gained>    event/<id>/expired
 */
import { EVENT, EVENTS, STORY } from './content/index.ts';
import type { EventResult, Outcome } from './types.ts';

export const AGI_REF = 'agi';
export const storyRef = (beat: string): string => `story/${beat}`;
export const pivotRef = (hype: number): string => `pivot/${hype}`;
export const expiredRef = (event: string): string => `event/${event}/expired`;
export const choiceRef = (event: string, choice: string, failed: boolean): string =>
  `event/${event}/${choice}${failed ? '/failed' : ''}`;

/** What a choice led to, or undefined if the reference is not one. */
export function eventResult(ref: string): EventResult | undefined {
  const [kind, id = '', choiceId, failed] = ref.split('/');
  const choice = kind === 'event' ? EVENT.get(id)?.choices.find((c) => c.id === choiceId) : undefined;
  return failed ? choice?.failure : choice;
}

export function buffOutcome(ref: string): Extract<Outcome, { kind: 'buff' }> | undefined {
  const outcome = eventResult(ref)?.outcome;
  return outcome?.kind === 'buff' ? outcome : undefined;
}

/** The sentence for the log, or undefined if the content is gone. */
export function logText(ref: string): string | undefined {
  const [kind, id = '', detail] = ref.split('/');
  switch (kind) {
    case 'story':
      return STORY.find((beat) => beat.id === id)?.text;
    case 'agi':
      return 'You declare AGI. The models agree with you. They always agree with you.';
    case 'pivot':
      return `You pivot. The new company does exactly the same thing, with ${id} more hype.`;
    case 'event':
      return detail === 'expired' ? EVENT.get(id)?.expireLog : eventResult(ref)?.log;
    default:
      return undefined;
  }
}

/** Every reference except pivots, whose number is not known in advance. */
export function allRefs(): string[] {
  return [
    AGI_REF,
    ...STORY.map((beat) => storyRef(beat.id)),
    ...EVENTS.flatMap((event) => [
      expiredRef(event.id),
      ...event.choices.flatMap((c) => [
        choiceRef(event.id, c.id, false),
        ...(c.failure ? [choiceRef(event.id, c.id, true)] : []),
      ]),
    ]),
  ];
}
