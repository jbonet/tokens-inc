import { button, el } from './dom.ts';

interface DialogAction {
  label: string;
  primary?: boolean;
  /** Return false to keep the dialog open. */
  run?: () => boolean | void;
}

/** A modal on top of the native <dialog>. Escape closes it. */
export function openDialog(title: string, body: (Node | string)[], actions: DialogAction[]): HTMLDialogElement {
  const heading = el('h2', '', title);
  const buttons = actions.map((action) =>
    button(action.primary ? 'primary' : 'secondary', () => {
      if (action.run?.() !== false) dialog.close();
    }, action.label));
  const dialog = el('dialog', '', heading, ...body, el('div', 'dialog-actions', ...buttons));
  dialog.setAttribute('aria-label', title);
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

export const paragraph = (text: string): HTMLElement => el('p', '', text);
