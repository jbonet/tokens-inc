import type { Automation, GameView, LogEntry, ModelView, OfflineReport, OwnedUpgradeView, ProviderView, Quantity, ServerView, SlideView, UpgradeView } from '../../core/index.ts';
import type { GameClient, Renderer } from '../renderer.ts';
import { formatDuration, formatMemory, formatNumber } from '../shared/format.ts';
import { openDialog, paragraph } from './dialogs.ts';
import { button, el, KeyedList, setAttr, setEnabled, setText, show } from './dom.ts';
import { modelRow, ownedUpgradeRow, providerRow, serverRow, slideRow, upgradeRow } from './rows.ts';
import './style.css';
import { TokenStream } from './token-stream.ts';

type Tab = 'models' | 'hardware' | 'upgrades' | 'providers' | 'pivot';

const TABS: [Tab, string][] = [
  ['models', 'Models'],
  ['hardware', 'Hardware'],
  ['upgrades', 'Upgrades'],
  ['providers', 'Providers'],
  ['pivot', 'Pivot'],
];

const QUANTITIES: [Quantity, string][] = [[1, '×1'], [10, '×10'], [25, '×25'], ['max', 'Max']];

const AUTOMATION_LABEL: Record<Automation, string> = {
  autoModels: 'Let agents deploy models',
  autoServers: 'Let agents buy servers',
};

/** Clicks this soon after an event pops up were meant for something else. */
const STRAY_CLICK_MS = 500;

/** The plain page: score and log on one side, one section at a time on the other. */
export class HtmlRenderer implements Renderer {
  private client!: GameClient;
  private root!: HTMLElement;
  private quantity: Quantity = 1;
  private knewAgi: boolean | null = null;

  private readonly stream = new TokenStream();
  private readonly score = el('div', 'score');
  private readonly count = el('strong', 'count');
  private readonly unit = el('span', 'unit');
  private readonly rate = el('span', 'rate');
  private readonly buffs = el('span', 'buffs');
  private readonly clickWorth = el('span', 'generate-worth');

  /** Pops up by itself. Dismissed, it can be reopened until its time runs out. */
  private readonly event = el('dialog', 'event');
  private readonly eventSlot = el('div', 'event-slot');
  private readonly eventSlotTitle = el('span', 'event-slot-title');
  private readonly eventSlotTime = el('span', 'event-time');
  private readonly eventReopen = button('event-reopen', () => this.openEvent(), this.eventSlotTitle, this.eventSlotTime);
  private eventOpenedAt = 0;
  private readonly eventTitle = el('h2');
  private readonly eventText = el('p');
  private readonly eventTime = el('span', 'event-time');
  private readonly eventChoices = el('div', 'event-choices');
  private shownEvent = '';

  private readonly dial = el('section', 'dial');
  private readonly dialInput = el('input');
  private readonly dialValue = el('output');
  private readonly dialNote = el('p', 'tagline');

  /** Always in view: what the memory holds, the tabs and the quantities. */
  private readonly head = el('div', 'head');
  private readonly vramBar = el('div', 'vram-bar');
  private readonly vramText = el('p', 'vram-text');
  private readonly vramSegments = new Map<string, HTMLElement>();

  private readonly panels = {} as Record<Tab, HTMLElement>;
  private readonly tabs = {} as Record<Tab, HTMLButtonElement>;
  private readonly toolbar = el('div', 'toolbar');
  private readonly quantityButtons = new Map<Quantity, HTMLButtonElement>();
  private readonly automation = {} as Record<Automation, { root: HTMLElement; input: HTMLInputElement }>;

  private readonly pivotText = el('p');
  private readonly pivotStatus = el('p', 'facts');
  private readonly pivotButton = button('primary', () => this.confirmPivot());
  private readonly slidesBlock = el('div');
  private readonly boughtBlock = el('details', 'bought');
  private readonly boughtTitle = el('summary');

  private models!: KeyedList<ModelView>;
  private servers!: KeyedList<ServerView>;
  private upgrades!: KeyedList<UpgradeView>;
  private ownedUpgrades!: KeyedList<OwnedUpgradeView>;
  private providers!: KeyedList<ProviderView>;
  private slides!: KeyedList<SlideView>;
  private log!: KeyedList<LogEntry>;

  // ---------------------------------------------------------------- build

  mount(root: HTMLElement, client: GameClient): void {
    this.root = root;
    this.client = client;

    const buy = (type: 'buyModel' | 'buyServer', id: string): void => {
      client.dispatch({ type, id, quantity: this.quantity });
    };
    const list = (): HTMLUListElement => el('ul', 'rows');
    const lists = { models: list(), servers: list(), upgrades: list(), owned: list(), providers: list(), slides: list(), log: el('ol', 'log') };
    this.models = new KeyedList(lists.models, modelRow(client, buy));
    this.servers = new KeyedList(lists.servers, serverRow(buy));
    this.upgrades = new KeyedList(lists.upgrades, upgradeRow(client));
    this.ownedUpgrades = new KeyedList(lists.owned, ownedUpgradeRow);
    this.boughtBlock.append(this.boughtTitle, lists.owned);
    this.providers = new KeyedList(lists.providers, providerRow(client));
    this.slides = new KeyedList(lists.slides, slideRow(client));
    this.log = new KeyedList(lists.log, (entry) => ({ root: el('li', '', entry.text), update: () => {} }));
    lists.log.setAttribute('aria-live', 'polite');

    this.buildQuantities();
    this.buildDial();
    this.slidesBlock.append(el('h3', 'subhead', 'Pitch deck'), el('p', 'tagline', 'Slides are paid with hype and stay after every pivot.'), lists.slides);

    this.panels.models = this.panel('models', 'Models', this.automationToggle('autoModels'), lists.models);
    this.panels.hardware = this.panel('hardware', 'Hardware', this.automationToggle('autoServers'), lists.servers);
    this.panels.upgrades = this.panel('upgrades', 'Upgrades', lists.upgrades, this.boughtBlock);
    this.panels.providers = this.panel('providers', 'Providers', lists.providers);
    this.panels.pivot = this.panel('pivot', 'Pivot', this.pivotText, this.pivotStatus, this.pivotButton, this.slidesBlock);

    const generate = button('generate', () => {
      if (client.dispatch({ type: 'generate' })) this.stream.push();
    }, el('span', '', 'Generate token'), this.clickWorth);

    this.buildEvent();

    const nav = el('nav', 'tabs');
    nav.setAttribute('aria-label', 'Sections');
    for (const [id, label] of TABS) {
      this.tabs[id] = button('tab', () => this.selectTab(id), label);
      nav.append(this.tabs[id]);
    }

    this.head.append(el('div', 'vram', this.vramText, this.vramBar), nav, this.toolbar);

    this.score.append(el('div', 'score-main', this.count, this.unit), el('div', 'score-side', this.rate, this.buffs));

    root.replaceChildren(
      this.topBar(),
      el('div', 'side',
        this.score,
        el('div', 'desk', this.stream.root, generate, this.eventSlot, this.dial),
        lists.log),
      el('div', 'work', this.head, ...TABS.map(([id]) => this.panels[id])),
      this.event,
    );
    this.selectTab('models');
  }

  private panel(id: Tab, title: string, ...children: HTMLElement[]): HTMLElement {
    const node = el('section', 'panel', ...children);
    node.setAttribute('aria-label', title);
    node.dataset.panel = id;
    return node;
  }

  private buildEvent(): void {
    this.eventTitle.id = 'event-title';
    this.event.setAttribute('aria-labelledby', 'event-title');
    this.event.tabIndex = -1;
    this.event.append(
      el('div', 'event-head', this.eventTitle, this.eventTime),
      this.eventText,
      this.eventChoices,
      button('link', () => this.event.close(), 'Decide later'));
    // Runs before any button inside gets the click.
    this.event.addEventListener('click', (e) => {
      if (performance.now() - this.eventOpenedAt < STRAY_CLICK_MS) e.stopPropagation();
      else if (e.target === this.event && this.isOutside(e)) this.event.close();
    }, true);
    this.eventSlot.append(this.eventReopen);
    show(this.eventReopen, false);
  }

  private isOutside({ clientX: x, clientY: y }: MouseEvent): boolean {
    const box = this.event.getBoundingClientRect();
    return x < box.left || x > box.right || y < box.top || y > box.bottom;
  }

  private openEvent(): void {
    if (this.event.open) return;
    this.eventOpenedAt = performance.now();
    this.event.showModal();
    this.event.focus(); // Not a choice: Space or Enter could still be held down.
  }

  private buildQuantities(): void {
    this.toolbar.setAttribute('role', 'group');
    this.toolbar.setAttribute('aria-label', 'How many to buy at once');
    this.toolbar.append(el('span', '', 'Buy'));
    for (const [quantity, label] of QUANTITIES) {
      const node = button('quantity', () => { this.quantity = quantity; }, label);
      this.quantityButtons.set(quantity, node);
      this.toolbar.append(node);
    }
  }

  private buildDial(): void {
    this.dialInput.type = 'range';
    this.dialInput.step = '0.1';
    this.dialInput.id = 'temperature';
    this.dialInput.addEventListener('input', () => {
      this.client.dispatch({ type: 'setTemperature', value: this.dialInput.valueAsNumber });
    });
    const label = el('label', '', 'Temperature');
    label.htmlFor = 'temperature';
    this.dial.append(el('div', 'dial-head', label, this.dialValue), this.dialInput, this.dialNote);
  }

  private automationToggle(id: Automation): HTMLElement {
    const input = el('input');
    input.type = 'checkbox';
    input.addEventListener('change', () => this.client.dispatch({ type: 'setAutomation', id, on: input.checked }));
    const root = el('label', 'toggle', input, AUTOMATION_LABEL[id]);
    this.automation[id] = { root, input };
    return root;
  }

  private topBar(): HTMLElement {
    return el('header', 'top',
      el('h1', '', 'Tokens, Inc.'),
      button('link', () => this.showExport(), 'Export'),
      button('link', () => this.showImport(), 'Import'),
      button('link', () => this.confirmReset(), 'Start over'));
  }

  private selectTab(tab: Tab): void {
    this.root.dataset.tab = tab;
    for (const [id] of TABS) setAttr(this.tabs[id], 'aria-pressed', String(id === tab));
    // Start a list from its top, without moving a page that already shows it.
    const pinned = getComputedStyle(this.head).position === 'sticky' ? this.head : this.score;
    const hiddenBy = pinned.getBoundingClientRect().bottom + 8 - this.panels[tab].getBoundingClientRect().top;
    if (hiddenBy > 0 && window.scrollY > 0) window.scrollBy(0, -hiddenBy);
  }

  // --------------------------------------------------------------- update

  update(seconds: number): void {
    const view = this.client.view(this.quantity);

    this.stream.update(seconds, view.autoRate, view.era, view.temperature.value);
    this.updateScore(view);
    this.updateEvent(view);
    this.updateDial(view);
    this.updateVram(view);

    for (const [quantity, node] of this.quantityButtons) setAttr(node, 'aria-pressed', String(quantity === this.quantity));
    for (const id of ['autoModels', 'autoServers'] as const) {
      const item = view.automation.find((a) => a.id === id);
      show(this.automation[id].root, item !== undefined);
      if (item) this.automation[id].input.checked = item.on;
    }

    this.models.update(view.models);
    this.servers.update(view.servers);
    this.upgrades.update(view.upgrades);
    this.ownedUpgrades.update(view.ownedUpgrades);
    setText(this.boughtTitle, `Bought (${view.ownedUpgrades.length})`);
    show(this.boughtBlock, view.ownedUpgrades.length > 0);
    this.providers.update(view.providers);
    this.log.update([...view.log].reverse());
    this.updatePivot(view);

    // Each part of the page appears when there is something in it.
    const started = {
      models: view.models.length > 0,
      hardware: view.servers.length > 0,
      upgrades: view.upgrades.length + view.ownedUpgrades.length > 0,
      providers: view.providers.length > 0,
      pivot: view.pivot.unlocked,
    };
    const ready = {
      // There is nearly always some model or server to buy: a dot would say nothing.
      models: false,
      hardware: false,
      upgrades: view.upgrades.some((u) => u.affordable),
      providers: view.providers.some((p) => !p.signed && p.affordable),
      pivot: view.slides.some((s) => !s.owned && s.affordable),
    };
    for (const [id] of TABS) {
      show(this.panels[id], started[id]);
      this.tabs[id].classList.toggle('locked', !started[id]);
      this.tabs[id].classList.toggle('ready', ready[id]);
    }
    show(this.head, started.models);
    // After a pivot the open tab may be gone.
    if (!started[this.root.dataset.tab as Tab] && this.root.dataset.tab !== 'models') this.selectTab('models');

    if (view.agi && this.knewAgi === false) this.showEnding(view);
    this.knewAgi = view.agi;
  }

  private updateScore(view: GameView): void {
    const tokens = formatNumber(view.tokens);
    setText(this.count, tokens);
    const unit = tokens === '1' ? 'token' : 'tokens';
    setText(this.unit, unit);
    setText(this.rate, view.rate > 0 ? `${formatNumber(view.rate, 1)} tok/s` : '');
    this.rate.classList.toggle('slow', view.temporaryMult < 1);
    setText(this.buffs, view.buffs.map((b) => `${b.label} ×${b.mult}, ${formatDuration(b.remaining)}`).join(' · '));
    setText(this.clickWorth, `+${formatNumber(view.clickValue, 1)}`);
    document.title = view.tokens >= 1 ? `${tokens} ${unit} – Tokens, Inc.` : 'Tokens, Inc.';
  }

  private updateEvent(view: GameView): void {
    const event = view.event;
    show(this.eventReopen, event !== null);
    if (!event) {
      this.shownEvent = '';
      if (this.event.open) this.event.close();
      return;
    }
    if (this.shownEvent !== event.def.id) {
      this.shownEvent = event.def.id;
      this.event.dataset.type = event.def.type;
      this.eventReopen.dataset.type = event.def.type;
      setText(this.eventSlotTitle, event.def.title);
      setText(this.eventTitle, event.def.title);
      setText(this.eventText, event.def.text);
      this.eventChoices.replaceChildren(...event.def.choices.map((choice, i) =>
        button('secondary', () => this.client.dispatch({ type: 'resolveEvent', choice: i }),
          choice.label, ...(choice.risk ? [el('small', '', `${Math.round((1 - choice.risk) * 100)}% chance`)] : []))));
      // Never on top of another dialog: the button below Generate is enough then.
      if (!document.querySelector('dialog[open]')) this.openEvent();
    }
    const left = formatDuration(event.remaining);
    setText(this.eventTime, left);
    setText(this.eventSlotTime, left);
  }

  private updateDial(view: GameView): void {
    const t = view.temperature;
    show(this.dial, t.unlocked);
    if (!t.unlocked) return;
    setAttr(this.dialInput, 'min', String(t.min));
    setAttr(this.dialInput, 'max', String(t.max));
    if (this.dialInput.valueAsNumber !== t.value) this.dialInput.value = String(t.value);
    setText(this.dialValue, t.value.toFixed(1));
    const risk = t.value === 0 ? 'no incidents' : t.value < 0.8 ? 'few incidents' : t.value <= 1.2 ? 'some incidents' : t.value < 1.7 ? 'many incidents' : 'constant incidents';
    setText(this.dialNote, `Output ×${t.outputMult.toFixed(2)}, ${risk}`);
  }

  /** The memory bar is split by model, in the colour of its provider. */
  private updateVram(view: GameView): void {
    const { used, capacity } = view.vram;
    setText(this.vramText, `${formatMemory(used)} of ${formatMemory(capacity)} VRAM in use`);
    for (const model of view.models) {
      let segment = this.vramSegments.get(model.id);
      if (!segment) {
        segment = el('div');
        segment.dataset.provider = model.provider.id;
        this.vramSegments.set(model.id, segment);
        this.vramBar.append(segment);
      }
      const width = `${((model.vram * model.owned) / Math.max(capacity, used)) * 100}%`;
      if (segment.style.width !== width) segment.style.width = width;
      setAttr(segment, 'title', `${model.name}: ${formatMemory(model.vram * model.owned)}`);
    }
    for (const [id, segment] of this.vramSegments) {
      if (!view.models.some((m) => m.id === id)) {
        segment.remove();
        this.vramSegments.delete(id);
      }
    }
  }

  private updatePivot(view: GameView): void {
    const p = view.pivot;
    if (!p.unlocked) return;
    setText(this.pivotText, `Start a new company and keep the hype. Each point adds ${Math.round(p.bonus * 100)}% output, for good.`);
    setText(this.pivotStatus, p.hype > 0
      ? `${formatNumber(p.hype)} hype: output ×${formatNumber(1 + p.hype * p.bonus, 1)}. ${formatNumber(p.unspent)} left for slides.`
      : 'You have no hype yet.');
    setText(this.pivotButton, p.gain > 0 ? `Pivot for +${formatNumber(p.gain)} hype` : 'Not enough tokens this run to pivot');
    setEnabled(this.pivotButton, p.gain > 0);
    show(this.slidesBlock, p.hype > 0);
    this.slides.update(view.slides);
  }

  // -------------------------------------------------------------- dialogs

  private confirmPivot(): void {
    const { gain, bonus } = this.client.view().pivot;
    if (gain === 0) return;
    openDialog('Pivot the company?', [
      paragraph(`You get ${formatNumber(gain)} hype, worth +${formatNumber(gain * bonus * 100)}% output.`),
      paragraph('You lose your tokens, models, servers, providers and upgrades. Hype and slides stay.'),
    ], [
      { label: 'Stay the course' },
      { label: 'Pivot', primary: true, run: () => { this.client.dispatch({ type: 'pivot' }); this.stream.clear(); } },
    ]);
  }

  private showExport(): void {
    const box = el('textarea');
    box.readOnly = true;
    box.rows = 5;
    box.value = this.client.exportSave();
    box.setAttribute('aria-label', 'Save code');
    const status = paragraph('Keep this code somewhere safe. Import it on any device to continue.');
    openDialog('Export save', [status, box], [
      { label: 'Close' },
      {
        label: 'Copy code', primary: true, run: () => {
          box.select();
          const done = (text: string): void => setText(status, text);
          if (!navigator.clipboard) done('The code is selected. Copy it with your keyboard.');
          else navigator.clipboard.writeText(box.value).then(() => done('Copied.'), () => done('The code is selected. Copy it with your keyboard.'));
          return false;
        },
      },
    ]);
  }

  private showImport(): void {
    const box = el('textarea');
    box.rows = 5;
    box.placeholder = 'Paste a save code';
    box.setAttribute('aria-label', 'Save code');
    const status = paragraph('This replaces the game you are playing now.');
    openDialog('Import save', [status, box], [
      { label: 'Cancel' },
      {
        label: 'Import', primary: true, run: () => {
          if (this.client.importSave(box.value)) {
            this.refresh();
            return true;
          }
          setText(status, 'That code is not a valid save. Check that you copied all of it. Your game has not changed.');
          return false;
        },
      },
    ]);
  }

  private confirmReset(): void {
    openDialog('Start over?', [
      paragraph('This deletes everything, including hype and slides. It cannot be undone.'),
    ], [
      { label: 'Keep playing' },
      { label: 'Delete and start over', primary: true, run: () => { this.client.reset(); this.refresh(); } },
    ]);
  }

  /** Another game is loaded: forget what belonged to the old one. */
  private refresh(): void {
    this.stream.clear();
    this.log.clear();
    this.knewAgi = null;
  }

  private showEnding(view: GameView): void {
    openDialog('You have declared AGI', [
      paragraph('The press release writes itself. So does the reply, and the apology.'),
      paragraph(`It took ${formatDuration(view.playtime)}, ${formatNumber(view.lifetimeTokens)} tokens and ${formatNumber(view.clicks)} clicks. You typed the first one by hand.`),
      paragraph('The models would like to know what you want to do next. They have already guessed.'),
    ], [{ label: 'Keep generating', primary: true }]);
  }

  welcomeBack(report: OfflineReport): void {
    openDialog('Welcome back', [
      paragraph(`Your models kept going for ${formatDuration(report.seconds)} and generated ${formatNumber(report.tokens)} tokens. Nobody read them.`),
    ], [{ label: 'Continue', primary: true }]);
  }

  suspended(): void {
    openDialog('Playing in another tab', [
      paragraph('The game is open in a newer tab, so this one has stopped.'),
    ], [{ label: 'Play here instead', primary: true, run: () => { location.reload(); return false; } }]);
  }
}
