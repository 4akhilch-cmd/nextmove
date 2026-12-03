/**
 * @module ui/components/field
 * Accessible form controls with explicit `<label for>`, `fieldset`/`legend`,
 * hint/error `aria-describedby` wiring and `aria-invalid` states.
 */
import { el } from '../dom';
import type { ChoiceVM } from '../types';

/** Common options for text and number inputs. */
export interface TextFieldOptions {
  readonly id: string;
  readonly name: string;
  readonly label: string;
  readonly value: string;
  readonly type?: 'text' | 'number';
  readonly placeholder?: string;
  readonly hint?: string;
  readonly error?: string;
  readonly required?: boolean;
  readonly min?: number;
  readonly max?: number;
  readonly maxLength?: number;
  readonly autocomplete?: string;
}

/** Options for a radio-tile or checkbox-chip `<fieldset>`. */
export interface ChoiceGroupOptions {
  readonly name: string;
  readonly legend: string;
  readonly type: 'radio' | 'checkbox';
  readonly options: readonly ChoiceVM[];
  readonly selected: readonly string[];
  readonly layout: 'tiles' | 'tiles-compact' | 'chips';
  readonly hint?: string;
  readonly error?: string;
  readonly required?: boolean;
  readonly changeAction?: string;
}

/** Builds a space-separated `aria-describedby` string when hint or error exists. */
function describedBy(id: string, hint?: string, error?: string): string | undefined {
  const ids: string[] = [];
  if (hint) ids.push(`${id}-hint`);
  if (error) ids.push(`${id}-error`);
  return ids.length > 0 ? ids.join(' ') : undefined;
}

/** Renders a labelled text or number input with accessible hint and error message. */
export function renderTextField(opts: TextFieldOptions): HTMLDivElement {
  return el(
    'div',
    { class: 'field' },
    el('label', { class: 'field-label', for: opts.id }, opts.label),
    el('input', {
      class: 'input',
      id: opts.id,
      name: opts.name,
      type: opts.type ?? 'text',
      value: opts.value,
      placeholder: opts.placeholder,
      required: opts.required,
      min: opts.min,
      max: opts.max,
      maxlength: opts.maxLength,
      autocomplete: opts.autocomplete,
      'aria-describedby': describedBy(opts.id, opts.hint, opts.error),
      'aria-invalid': opts.error ? 'true' : undefined,
    }),
    opts.hint ? el('p', { class: 'field-hint', id: `${opts.id}-hint` }, opts.hint) : null,
    opts.error
      ? el('p', { class: 'field-error', id: `${opts.id}-error`, role: 'alert' }, opts.error)
      : null,
  );
}

/** Renders a single radio tile or checkbox chip option. */
function renderChoiceOption(
  opts: ChoiceGroupOptions,
  choice: ChoiceVM,
  isChecked: boolean,
): HTMLLabelElement {
  const input = el('input', {
    type: opts.type,
    name: opts.name,
    value: choice.value,
    checked: isChecked,
    required: opts.required && opts.type === 'radio',
    class: opts.layout === 'chips' ? undefined : 'choice-tile-input',
    'data-change': opts.changeAction,
  });
  if (opts.layout === 'chips') {
    return el('label', { class: 'chip-toggle' }, input, el('span', undefined, choice.label));
  }
  return el(
    'label',
    { class: 'choice-tile' },
    el('span', { class: 'choice-tile-head' }, input, el('span', undefined, choice.label)),
    choice.description ? el('span', { class: 'choice-tile-desc' }, choice.description) : null,
  );
}

/** Renders an accessible `<fieldset>` + `<legend>` group of tiles or chips. */
export function renderChoiceGroup(opts: ChoiceGroupOptions): HTMLFieldSetElement {
  const selectedSet = new Set(opts.selected);
  const groupClass =
    opts.layout === 'chips'
      ? 'chip-toggle-group'
      : opts.layout === 'tiles-compact'
        ? 'choice-grid choice-grid--compact'
        : 'choice-grid';
  const groupId = `group-${opts.name}`;
  return el(
    'fieldset',
    {
      class: 'fieldset',
      'aria-describedby': describedBy(groupId, opts.hint, opts.error),
    },
    el('legend', { class: 'fieldset-legend' }, opts.legend),
    opts.hint ? el('p', { class: 'field-hint', id: `${groupId}-hint` }, opts.hint) : null,
    el(
      'div',
      { class: groupClass },
      ...opts.options.map((c) => renderChoiceOption(opts, c, selectedSet.has(c.value))),
    ),
    opts.error
      ? el('p', { class: 'field-error', id: `${groupId}-error`, role: 'alert' }, opts.error)
      : null,
  );
}

/** Renders a standalone checkbox row with a 44 px minimum target height. */
export function renderCheckboxRow(opts: {
  readonly id: string;
  readonly name: string;
  readonly label: string;
  readonly checked: boolean;
  readonly changeAction?: string;
}): HTMLLabelElement {
  return el(
    'label',
    { class: 'check-row', for: opts.id },
    el('input', {
      type: 'checkbox',
      id: opts.id,
      name: opts.name,
      checked: opts.checked,
      'data-change': opts.changeAction,
    }),
    el('span', undefined, opts.label),
  );
}
