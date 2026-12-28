import { el } from './dom.ts';
import './dialog.css';

/** 今の画面の上に開く。閉じると、開いたボタンに戻る。 */
export function openDialog(
  from: HTMLElement,
  className: string,
  label: string,
  onClose: () => void = () => undefined,
): HTMLDialogElement {
  const dialog = el('dialog', { className: `window ${className}` });
  dialog.setAttribute('aria-label', label);
  dialog.addEventListener('close', () => {
    onClose();
    dialog.remove();
    const back = from.isConnected
      ? from
      : document.querySelector<HTMLElement>('main .primary');
    back?.focus();
  });
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
