/** Every tuning knob that is not a content entry. Check changes with `npm run sim`. */
export const BALANCE = {
  modelCostGrowth: 1.16,
  serverCostGrowth: 1.2,
  /** Share of the current price you get back for retiring a model. */
  retireRefund: 0.5,

  /** Owning this many copies doubles that model's output, each time. */
  milestones: [10, 25, 50, 100, 200, 300, 400, 500],
  milestoneMult: 2,

  temperature: { min: 0, max: 2, start: 1 },

  /** Average seconds between random events, and the run tokens that start them. */
  opportunity: { interval: 170, from: 1_000 },
  incident: { interval: 420, from: 5_000 },
  /** Smallest number of tokens a "seconds of output" reward can give. */
  minGrant: 50,

  offline: { rate: 0.5, hours: 4 },

  pivot: {
    from: 1e9,
    /** hype = scale * (runTokens / reference) ^ exponent */
    scale: 10,
    reference: 1e10,
    exponent: 0.25,
    /** Output bonus for each point of hype ever earned. */
    bonus: 0.05,
  },

  /** Agents only spend up to this share of your tokens on one purchase. */
  automationBudget: 0.02,

  logSize: 40,
} as const;
