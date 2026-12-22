/** The few DOM helpers this renderer needs instead of a framework. */

type Child = Node | string;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

export function button(className: string, onClick: () => void, ...children: Child[]): HTMLButtonElement {
  const node = el('button', className, ...children);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

/** Writes only on change, so 20 updates per second cost nothing when idle. */
export function setText(node: Node, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

export function setAttr(node: Element, name: string, value: string): void {
  if (node.getAttribute(name) !== value) node.setAttribute(name, value);
}

/** aria-disabled instead of disabled: the button keeps its keyboard focus. */
export function setEnabled(node: HTMLButtonElement, enabled: boolean): void {
  setAttr(node, 'aria-disabled', String(!enabled));
}

export function show(node: HTMLElement, visible: boolean): void {
  if (node.hidden === visible) node.hidden = !visible;
}

/** Copies what is in the box. The Clipboard API only exists on HTTPS and localhost. */
export async function copyFrom(box: HTMLTextAreaElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(box.value);
    return true;
  } catch {
    box.focus();
    box.select();
    return document.execCommand('copy');
  }
}

export interface Row<T> {
  root: HTMLElement;
  update(item: T): void;
}

/** Keeps one row per id, in order, reusing nodes so clicks and focus survive. */
export class KeyedList<T extends { id: string | number }> {
  private rows = new Map<string | number, Row<T>>();

  constructor(
    private readonly container: HTMLElement,
    private readonly create: (item: T) => Row<T>,
  ) {}

  update(items: readonly T[]): void {
    const ids = new Set(items.map((item) => item.id));
    for (const [id, row] of this.rows) {
      if (!ids.has(id)) {
        row.root.remove();
        this.rows.delete(id);
      }
    }
    items.forEach((item, i) => {
      let row = this.rows.get(item.id);
      if (!row) {
        row = this.create(item);
        this.rows.set(item.id, row);
      }
      row.update(item);
      const current = this.container.children[i];
      if (current !== row.root) this.container.insertBefore(row.root, current ?? null);
    });
  }

  clear(): void {
    this.update([]);
  }
}
