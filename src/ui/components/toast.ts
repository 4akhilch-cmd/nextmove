/**
 * @module ui/components/toast
 * Polite live-region toast notifications with an accessible dismiss button.
 */
import { el } from '../dom';
import type { ToastVM } from '../types';
import { renderButton } from './button';
import { renderIcon } from './icon';

/** Renders the fixed toast region containing the active toast, or an empty live region. */
export function renderToastRegion(toast: ToastVM | null): HTMLDivElement {
  if (!toast) {
    return el('div', { class: 'toast-region', role: 'status', 'aria-live': 'polite' });
  }
  const icon = toast.tone === 'success' ? 'check' : toast.tone === 'error' ? 'alert' : 'info';
  const dismiss = renderButton({
    label: 'Dismiss',
    ariaLabel: 'Dismiss notification',
    variant: 'ghost',
    size: 'sm',
    icon: 'close',
    action: 'dismiss-toast',
  });
  dismiss.classList.add('toast-dismiss');
  return el(
    'div',
    { class: 'toast-region', role: 'status', 'aria-live': 'polite' },
    el(
      'div',
      { class: `toast toast--${toast.tone}`, 'data-toast-id': toast.id },
      renderIcon(icon, 'sm'),
      el('span', undefined, toast.message),
      dismiss,
    ),
  );
}
