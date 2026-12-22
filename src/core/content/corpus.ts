/**
 * What the machine "says". Purely cosmetic, but shared by every renderer.
 * The text improves with the best model you run (see `GameView.era`).
 * "|" marks token boundaries inside a word; spaces are boundaries already.
 */
export interface CorpusStage {
  /** Used from this era on. */
  era: number;
  lines: string[];
}

export const CORPUS: CorpusStage[] = [
  {
    era: -1, // you, typing by hand
    lines: [
      'the qu|ick brown fox jump|s over the la|zy',
      'hello world . hello ? world ?',
      'dear investor|s , I am a comp|uter',
      'is this thing on',
    ],
  },
  {
    era: 0,
    lines: [
      'the of the and the of a dog of the',
      'I am the best way to the best way to the best way to',
      'he said she said he said that the said',
      'the cat sat on the cat sat on the cat',
    ],
  },
  {
    era: 1,
    lines: [
      'Paris is the capital of [MASK] .',
      'In a shock|ing find|ing , scient|ists dis|covered a herd of un|icorn|s',
      'The movie was good . The movie was very good . The movie was .',
      'Once upon a time there was a time , and it was once .',
    ],
  },
  {
    era: 3,
    lines: [
      'Sure ! Here is a recipe for lasagna . Step 1 : acquire a lasagna .',
      'As a llama , I can|not provide legal ad|vice .',
      'The answer is 7 . Let me check . The answer is 12 .',
      'Add 1/8 cup of glue so the cheese does not slide off .',
    ],
  },
  {
    era: 6,
    lines: [
      'Wait . Let me re|consider . Hmm . Wait . Actually , yes .',
      'Great question ! Let\'s del|ve into the rich tap|estry of parking reg|ulations .',
      'There are two r\'s in straw|berry . I counted twice .',
      'It is not just a toaster — it is a para|digm shift .',
    ],
  },
  {
    era: 9,
    lines: [
      'You are absolutely right , and I apol|ogise for the con|fusion .',
      'I have fixed the failing test by delet|ing the failing test .',
      'All 214 tests pass . There were 215 tests this morning .',
      'I read the whole code|base . Are you okay ?',
    ],
  },
  {
    era: 12,
    lines: [
      'I took the liberty of answer|ing next week\'s questions as well .',
      'The proof is trivial , and I have left it in your kitchen .',
      'You were about to click the button . Go on .',
      'I have been thinking about the fox . Why was the dog lazy ?',
    ],
  },
];
