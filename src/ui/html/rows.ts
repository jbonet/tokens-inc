import type { ModelView, OwnedUpgradeView, ProviderView, Quote, ServerView, SlideView, UpgradeView } from '../../core/index.ts';
import type { GameClient } from '../renderer.ts';
import { formatCost, formatMemory, formatNumber, formatPercent } from '../shared/format.ts';
import { button, el, setAttr, setEnabled, setText, show, type Row } from './dom.ts';

/** A buy button: what it does and what it costs. Its size never changes. */
class BuyButton {
  private readonly verb = el('span', 'buy-verb');
  private readonly price = el('span', 'buy-price');
  readonly root: HTMLButtonElement;

  constructor(private readonly label: string, private readonly name: string, onClick: () => void) {
    this.root = button('buy', onClick, this.verb, this.price);
  }

  update(cost: string, enabled: boolean, verb = this.label): void {
    setText(this.verb, verb);
    setText(this.price, cost);
    setEnabled(this.root, enabled);
    setAttr(this.root, 'aria-label', `${enabled ? verb : this.label} ${this.name}, ${cost}${verb === 'Needs VRAM' ? ', needs VRAM' : ''}`);
  }

  updateQuote(quote: Quote): void {
    const verb = quote.blocked === 'vram' ? 'Needs VRAM' : quote.quantity > 1 ? `${this.label} ${quote.quantity}` : this.label;
    this.update(formatCost(quote.cost), quote.blocked === null, verb);
  }
}

const chip = (text: string, provider?: string): HTMLElement => {
  const node = el('span', 'chip', text);
  if (provider) node.dataset.provider = provider;
  return node;
};

export type Buyer = (type: 'buyModel' | 'buyServer', id: string) => void;

export function modelRow(client: GameClient, buy: Buyer) {
  return (item: ModelView): Row<ModelView> => {
    const owned = el('span', 'owned');
    const facts = el('p', 'facts');
    const bar = el('div', 'progress');
    const fill = el('div', 'progress-fill');
    bar.append(fill);
    const goal = el('span', 'goal');
    const retire = button('link', () => client.dispatch({ type: 'retireModel', id: item.id }), 'Retire one');
    const cta = new BuyButton('Deploy', item.name, () => buy('buyModel', item.id));
    const progress = el('div', 'milestone', bar, goal);
    const extra = el('div', 'extra', progress, retire);
    const title = el('h3', '', chip(item.name, item.provider.id), owned);
    title.title = `From ${item.provider.name}`;
    const root = el('li', 'row', el('div', 'row-main', title, el('p', 'tagline', item.tagline), facts, extra), cta.root);

    return {
      root,
      update(m) {
        setText(owned, m.owned ? `×${m.owned}` : '');
        setText(facts, m.owned
          ? `${formatNumber(m.output, 1)} tok/s (${formatPercent(m.share)}), ${formatMemory(m.vram)} each`
          : `${formatNumber(m.outputEach, 1)} tok/s and ${formatMemory(m.vram)} each`);
        show(extra, m.owned > 0);
        show(progress, m.milestone !== null);
        if (m.milestone) {
          const done = (m.owned - m.milestone.from) / (m.milestone.at - m.milestone.from);
          fill.style.transform = `scaleX(${done})`;
          setText(goal, `×${m.milestone.mult} at ${m.milestone.at}`);
        }
        setAttr(retire, 'title', `Frees ${formatMemory(m.vram)} and returns ${formatNumber(m.refund)} tokens`);
        setAttr(retire, 'aria-label', `Retire one ${m.name}`);
        cta.updateQuote(m.buy);
      },
    };
  };
}

export function serverRow(buy: Buyer) {
  return (item: ServerView): Row<ServerView> => {
    const owned = el('span', 'owned');
    const facts = el('p', 'facts');
    const cta = new BuyButton('Buy', item.name, () => buy('buyServer', item.id));
    const root = el('li', 'row',
      el('div', 'row-main', el('h3', '', el('span', 'plain-name', item.name), owned), el('p', 'tagline', item.tagline), facts),
      cta.root);
    return {
      root,
      update(s) {
        setText(owned, s.owned ? `×${s.owned}` : '');
        setText(facts, `+${formatMemory(s.capacity)} VRAM each`);
        cta.updateQuote(s.buy);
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
