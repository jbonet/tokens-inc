import type { ServerDef } from '../types.ts';

/** GB of VRAM you own before buying anything: your own laptop. */
export const BASE_CAPACITY = 8;

export const SERVERS: ServerDef[] = [
  { id: 'gamingpc', name: 'Gaming PC', tagline: 'The RGB lighting adds 4% performance, spiritually.', cost: 80, capacity: 8 },
  { id: 'gtx', name: 'Envydia GTX 4096', tagline: 'Bought from a former crypto miner. Still warm.', cost: 1.1e3, capacity: 24 },
  { id: 'closet', name: 'Closet of Mini PCs', tagline: 'The coats live elsewhere now.', cost: 1.6e4, capacity: 72 },
  { id: 'rack', name: 'Server rack', tagline: 'Comes with a cable colour scheme you will abandon.', cost: 2.5e5, capacity: 220 },
  { id: 'pod', name: 'Envydia H-100ish pod', tagline: 'The more you buy, the more you have bought.', cost: 4.2e6, capacity: 700 },
  { id: 'region', name: 'Amazin Web Region', tagline: 'us-beast-1. It will go down on a Tuesday.', cost: 8e7, capacity: 2.2e3 },
  { id: 'desert', name: 'Desert data centre', tagline: 'Cooled with water, which the desert is known for.', cost: 1.6e9, capacity: 7e3 },
  { id: 'reactor', name: 'Reopened nuclear plant', tagline: 'Three Mile Island, but as a service.', cost: 3.5e10, capacity: 2.2e4 },
  { id: 'orbital', name: 'Orbital cluster', tagline: 'Free cooling. On-call engineers need a rocket.', cost: 8e11, capacity: 7.5e4 },
  { id: 'moon', name: 'The Moon', tagline: 'All of it. Tides are now a billing dimension.', cost: 2e13, capacity: 2.5e5 },
  { id: 'dyson', name: 'Dyson swarm (phase 1)', tagline: 'Permits pending. The Sun has not replied.', cost: 5e14, capacity: 1e6 },
];
