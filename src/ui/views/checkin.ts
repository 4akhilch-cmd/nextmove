/**
 * @module ui/views/checkin
 * Weekly check-in form and adaptive re-route proof-marked proposal panel
 * ("The Sketchbook"): old plan struck through, new plan inserted with a caret
 * (`‸`), plus a pen-red margin note explaining why.
 */
import { el } from '../dom';
import { renderButton } from '../components/button';
import { renderCard } from '../components/card';
import { renderChip } from '../components/chip';
import { renderCheckboxRow } from '../components/field';
import { renderLabelTag, renderProofMark } from '../components/sketch';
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
    renderLabelTag('End-of-week check-in'),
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
        trailingIcon: 'arrow-right',
      }),
    ),
  );
  return renderCard({ tag: 'div', taped: 'top', children: [form] });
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

/** Renders the proof-edited old -> new plan line for a re-route decision. */
function renderRerouteProofLine(reroute: RerouteVM): HTMLParagraphElement {
  if (reroute.roleSwitch) {
    return el(
      'p',
      { class: 'reroute-proof' },
      renderProofMark(reroute.roleSwitch.fromRole, reroute.roleSwitch.toRole),
    );
  }
  return el(
    'p',
    { class: 'reroute-proof' },
    renderProofMark('This week’s pace (×1.0)', `Next week (×${reroute.factor.toFixed(1)})`),
  );
}

/** Renders the adaptive re-route proof-marked card with pen-red margin note. */
function renderRerouteCard(reroute: RerouteVM | null): HTMLElement {
  if (!reroute) {
    return renderCard({
      tag: 'div',
      variant: 'sunken',
      children: [
        renderLabelTag('Proof edit'),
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
    taped: true,
    attrs: { 'aria-live': 'polite' },
    children: [
      el(
        'div',
        { class: 'card-header' },
        el('h3', undefined, reroute.title),
        renderLabelTag(`Load ×${reroute.factor.toFixed(1)}`, 'pen'),
      ),
      renderRerouteProofLine(reroute),
      el(
        'aside',
        { class: 'reroute-margin-note' },
        el('span', { class: 'mono reroute-margin-tag' }, 'Editor note'),
        el('p', { class: 'hand reroute-margin-text' }, reroute.reason),
      ),
      el('p', { class: 'mono muted' }, reroute.nextWeekLabel),
      reroute.roleSwitch ? renderRoleSwitchProposal(reroute.roleSwitch) : null,
    ],
  });
}

/** Renders the paired check-in form and re-route proposal grid. */
export function renderCheckInPanel(checkIn: CheckInVM, reroute: RerouteVM | null): HTMLDivElement {
  return el('div', { class: 'agent-grid' }, renderCheckInForm(checkIn), renderRerouteCard(reroute));
}
