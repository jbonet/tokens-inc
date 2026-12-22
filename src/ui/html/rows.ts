import type { ModelView, OwnedUpgradeView, ProviderView, Quote, ServerView, SlideView, UpgradeView } from '../../core/index.ts';
import type { GameClient } from '../renderer.ts';
import { formatCost, formatMemory, formatNumber, formatPercent } from '../shared/format.ts';
import { button, el, setAttr, setEnabled, setText, show, type Row } from './dom.ts';

/** A buy button: the price and, below it, what you get. Its size never changes. */
class BuyButton {
  private readonly verb = el('span', 'buy-verb');
  private readonly price = el('span', 'buy-price');
  private readonly gets: HTMLElement[];
  readonly root: HTMLButtonElement;

  /** `gets` is how many facts go below the price. */
  constructor(private readonly label: string, private readonly name: string, onClick: () => void, gets = 0) {
    this.gets = Array.from({ length: gets }, () => el('span', 'buy-get'));
    this.root = button(gets > 0 ? 'buy deal' : 'buy', onClick, this.verb, this.price, ...this.gets);
  }

  update(cost: string, enabled: boolean, verb = this.label, gets: string[] = []): void {
    setText(this.verb, verb);
    setText(this.price, cost);
    this.gets.forEach((node, i) => setText(node, gets[i] ?? ''));
    setEnabled(this.root, enabled);
    setAttr(this.root, 'aria-label', [`${enabled ? verb : this.label} ${this.name}`, cost, ...gets, ...(verb === NEEDS_VRAM ? ['needs VRAM'] : [])].join(', '));
  }

  updateQuote(quote: Quote, gets: string[]): void {
    const verb = quote.blocked === 'vram' ? NEEDS_VRAM : quote.quantity > 1 ? `${this.label} ${quote.quantity}` : this.label;
    this.update(formatCost(quote.cost), quote.blocked === null, verb, gets);
  }
}

const NEEDS_VRAM = 'Needs VRAM';

const chip = (text: string, provider?: string): HTMLElement => {
  const node = el('span', 'chip', text);
  if (provider) node.dataset.provider = provider;
  return node;
};

export type Buyer = (type: 'buyModel' | 'buyServer', id: string) => void;

/** Left: what you have. Button: what you pay and get. The joke is for newcomers. */
export function modelRow(client: GameClient, buy: Buyer) {
  return (item: ModelView): Row<ModelView> => {
    const owned = el('span', 'owned');
    const status = el('p');
    const fill = el('div', 'progress-fill');
    const goal = el('span', 'goal');
    const milestone = el('div', 'milestone', el('div', 'progress', fill), goal);
    const retire = button('link retire', () => client.dispatch({ type: 'retireModel', id: item.id }), 'Retire one');
    const extra = el('div', 'extra', milestone, retire);
    const cta = new BuyButton('Deploy', item.name, () => buy('buyModel', item.id), 2);
    const title = el('h3', '', chip(item.name, item.provider.id), owned);
    title.title = `${item.provider.name}: ${item.tagline}`;
    const root = el('li', 'row', el('div', 'row-main', title, status), cta.root, extra);

    return {
      root,
      update(m) {
        setText(owned, m.owned ? `×${m.owned}` : '');
        setText(status, m.owned ? `${formatNumber(m.output, 1)} tok/s` : m.tagline);
        setAttr(status, 'class', m.owned ? 'facts' : 'tagline');
        setAttr(status, 'title', m.owned ? `${formatPercent(m.share)} of your output` : '');
        show(extra, m.owned > 0);
        show(milestone, m.milestone !== null);
        if (m.milestone) {
          const done = (m.owned - m.milestone.from) / (m.milestone.at - m.milestone.from);
          fill.style.transform = `scaleX(${done})`;
          setText(goal, `×${m.milestone.mult} at ${m.milestone.at}`);
        }
        setAttr(retire, 'title', `Frees ${formatMemory(m.vram)} and returns ${formatNumber(m.refund)} tokens`);
        setAttr(retire, 'aria-label', `Retire one ${m.name}`);
        cta.updateQuote(m.buy, [`+${formatNumber(m.gain, 1)} tok/s`, formatMemory(m.vram * m.buy.quantity)]);
      },
    };
  };
}

export function serverRow(buy: Buyer) {
  return (item: ServerView): Row<ServerView> => {
    const owned = el('span', 'owned');
    const status = el('p');
    const cta = new BuyButton('Buy', item.name, () => buy('buyServer', item.id), 1);
    const title = el('h3', '', el('span', 'plain-name', item.name), owned);
    title.title = item.tagline;
    const root = el('li', 'row', el('div', 'row-main', title, status), cta.root);
    return {
      root,
      update(s) {
        setText(owned, s.owned ? `×${s.owned}` : '');
        setText(status, s.owned ? formatMemory(s.capacity * s.owned) : s.tagline);
        setAttr(status, 'class', s.owned ? 'facts' : 'tagline');
        cta.updateQuote(s.buy, [`+${formatMemory(s.capacity * s.buy.quantity)}`]);
      },
    };
  };
}

export function upgradeRow(client: GameClient) {
  return (item: UpgradeView): Row<UpgradeView> => {
    const cta = new BuyButton('Buy', item.name, () => client.dispatch({ type: 'buyUpgrade', id: item.id }));
    const root = el('li', 'row',
      el('div', 'row-main',
        el('h3', '', el('span', 'plain-name', item.name)),
        el('p', 'facts', item.summary),
        el('p', 'tagline', item.flavour)),
      cta.root);
    return { root, update: (u) => cta.update(formatCost(u.cost), u.affordable) };
  };
}

export function ownedUpgradeRow(item: OwnedUpgradeView): Row<OwnedUpgradeView> {
  const root = el('li', 'owned-upgrade', el('strong', '', item.name), el('span', '', item.summary));
  root.title = item.flavour;
  return { root, update: () => {} };
}

export function providerRow(client: GameClient) {
  return (item: ProviderView): Row<ProviderView> => {
    const cta = new BuyButton('Sign', item.name, () => client.dispatch({ type: 'signProvider', id: item.id }));
    const signed = el('span', 'signed', 'Signed');
    const root = el('li', 'row',
      el('div', 'row-main',
        el('h3', '', chip(item.name, item.id)),
        el('p', 'facts', item.perk),
        el('p', 'tagline', item.tagline)),
      cta.root, signed);
    return {
      root,
      update(p) {
        show(cta.root, !p.signed);
        show(signed, p.signed);
        cta.update(formatCost(p.cost), p.affordable);
      },
    };
  };
}

export function slideRow(client: GameClient) {
  return (item: SlideView): Row<SlideView> => {
    const cta = new BuyButton('Add', item.name, () => client.dispatch({ type: 'buySlide', id: item.id }));
    const signed = el('span', 'signed', 'In the deck');
    const root = el('li', 'row',
      el('div', 'row-main', el('h3', '', el('span', 'plain-name', item.name)), el('p', 'facts', item.summary)),
      cta.root, signed);
    return {
      root,
      update(s) {
        show(cta.root, !s.owned);
        show(signed, s.owned);
        cta.update(`${s.cost} hype`, s.affordable);
      },
    };
  };
}
