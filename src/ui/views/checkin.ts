/**
 * @module ui/views/checkin
 * Weekly check-in form and adaptive re-route proposal panel for Screen 6.
 * When a role switch is proposed, displays transferable skills, new gaps, and
 * explicit student-approval controls (SPEC section 1, screen 6).
 */
import { el } from '../dom';
import { renderButton } from '../components/button';
import { renderCard } from '../components/card';
import { renderChip } from '../components/chip';
import { renderCheckboxRow } from '../components/field';
import type { CheckInVM, RerouteVM, RoleSwitchVM } from '../types';

/** Renders the role-selector dropdown inside the check-in form. */
function renderRoleSelect(checkIn: CheckInVM): HTMLDivElement {
  const options = checkIn.roleOptions.map((opt) =>
    el('option', { value: opt.value, selected: opt.value === checkIn.interestRole }, opt.label),
  );
  return el(
    'div',
    { class: 'field' },
    el('label', { class: 'field-label', for: 'checkin-interest-role' }, 'Role to explore'),
    el(
      'select',
      { class: 'select', id: 'checkin-interest-role', name: 'interestRole' },
      ...options,
    ),
  );
}

/** Renders the weekly check-in form card. */
function renderCheckInForm(checkIn: CheckInVM): HTMLElement {
  const form = el(
    'form',
    { class: 'stack', 'data-form': 'checkin' },
    el('h3', undefined, 'Weekly check-in'),
    el(
      'p',
      { class: 'muted' },
      'Tell the rules engine how this week felt so next week adapts automatically.',
    ),
    renderCheckboxRow({
      id: 'checkin-exams',
      name: 'exams',
      label: 'Exams this week (halves load to learn-only tasks)',
      checked: checkIn.exams,
    }),
    renderCheckboxRow({
      id: 'checkin-new-interest',
      name: 'newInterest',
      label: 'Exploring a new target role',
      checked: checkIn.newInterest,
    }),
    renderRoleSelect(checkIn),
    el(
      'div',
      { class: 'cluster' },
      renderButton({
        label: 'Plan next week',
        type: 'submit',
        variant: 'primary',
        icon: 'path',
      }),
    ),
  );
  return renderCard({ tag: 'div', children: [form] });
}

/** Renders approval/decline buttons or the decided status chip for a role switch. */
function renderRoleSwitchDecision(proposal: RoleSwitchVM): HTMLElement {
  if (proposal.decision !== 'pending') {
    return renderChip(
      proposal.decision === 'approved'
        ? `Switched to ${proposal.toRole}`
        : `Keeping ${proposal.fromRole}`,
      proposal.decision === 'approved' ? 'strong' : 'neutral',
      'check',
    );
  }
  return el(
    'div',
    { class: 'cluster' },
    renderButton({
      label: `Approve switch to ${proposal.toRole}`,
      variant: 'accent',
      icon: 'check',
      action: 'decide-role-switch',
      data: { decision: 'approved' },
    }),
    renderButton({
      label: `Stay on ${proposal.fromRole}`,
      action: 'decide-role-switch',
      data: { decision: 'declined' },
    }),
  );
}

/** Renders the transferable skills vs new gaps diff and approval controls. */
function renderRoleSwitchProposal(proposal: RoleSwitchVM): HTMLDivElement {
  const transferable = proposal.transferable.map((s) => renderChip(s, 'strong'));
  const newGaps = proposal.newGaps.map((s) => renderChip(s, 'missing'));
  return el(
    'div',
    { class: 'stack' },
    el(
      'div',
      { class: 'role-switch-diff' },
      el(
        'div',
        { class: 'diff-panel' },
        el('h4', undefined, 'Skills that transfer'),
        el('div', { class: 'cluster' }, ...transferable),
      ),
      el(
        'div',
        { class: 'diff-panel' },
        el('h4', undefined, 'New gaps to cover'),
        el('div', { class: 'cluster' }, ...newGaps),
      ),
    ),
    renderRoleSwitchDecision(proposal),
  );
}

/** Renders the adaptive re-route decision card. */
function renderRerouteCard(reroute: RerouteVM | null): HTMLElement {
  if (!reroute) {
    return renderCard({
      tag: 'div',
      variant: 'sunken',
      children: [
        el('h3', undefined, 'Adaptive re-route'),
        el(
          'p',
          { class: 'muted' },
          'Finish your check-in to preview next week’s load adjustment or compare a role switch.',
        ),
      ],
    });
  }
  return renderCard({
    tag: 'div',
    variant: 'selected',
    attrs: { 'aria-live': 'polite' },
    children: [
      el(
        'div',
        { class: 'card-header' },
        el('h3', undefined, reroute.title),
        renderChip(`Load ×${reroute.factor.toFixed(1)}`, 'accent'),
      ),
      el('p', undefined, reroute.reason),
      el('p', { class: 'notation muted' }, reroute.nextWeekLabel),
      reroute.roleSwitch ? renderRoleSwitchProposal(reroute.roleSwitch) : null,
    ],
  });
}

/** Renders the paired check-in form and re-route proposal grid. */
export function renderCheckInPanel(checkIn: CheckInVM, reroute: RerouteVM | null): HTMLDivElement {
  return el('div', { class: 'agent-grid' }, renderCheckInForm(checkIn), renderRerouteCard(reroute));
}
