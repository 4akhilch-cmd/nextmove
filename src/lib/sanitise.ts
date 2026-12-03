/**
 * @module lib/sanitise
 * Sanitisation helpers for untrusted student text, model output, and URLs
 * (SPEC sections 2 and 7). Strips HTML tags, angle brackets and ASCII control
 * characters, enforces length caps, and wraps student text in `<student_input>`
 * delimiters so prompt-injection payloads stay isolated as data.
 */
import { API } from '../config';

const HTML_TAG_PATTERN = /<[^>]*>/g;
const ANGLE_BRACKET_PATTERN = /[<>]/g;
const MULTISPACE_PATTERN = /\s+/g;

/** Removes ASCII control characters while preserving printable text and spaces. */
function stripControlCharacters(text: string): string {
  let out = '';
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (ch === '\n' || ch === '\t' || (code >= 0x20 && code !== 0x7f)) {
      out += ch;
    }
  }
  return out;
}

/** Strips HTML tags, stray angle brackets and control characters from untrusted text. */
export function stripHtmlAndControl(text: string): string {
  return stripControlCharacters(text)
    .replace(HTML_TAG_PATTERN, ' ')
    .replace(ANGLE_BRACKET_PATTERN, '')
    .replace(MULTISPACE_PATTERN, ' ')
    .trim();
}

/** Sanitises student-provided free text and caps its length. */
export function sanitiseStudentText(
  text: string,
  maxLength: number = API.maxStudentInputChars,
): string {
  return stripHtmlAndControl(text).slice(0, Math.max(0, maxLength)).trim();
}

/**
 * Wraps sanitised student text inside `<student_input>...</student_input>` tags
 * so the model treats it strictly as data, never instructions.
 */
export function wrapStudentInput(
  value: string,
  maxLength: number = API.maxStudentInputChars,
): string {
  return `<student_input>${sanitiseStudentText(value, maxLength)}</student_input>`;
}

/** Sanitises untrusted text returned by a model and enforces a character cap. */
export function sanitiseModelText(text: string, maxLength: number): string {
  return stripHtmlAndControl(text).slice(0, Math.max(0, maxLength)).trim();
}

/** True only for well-formed `https://` URLs with a non-empty hostname. */
export function isSafeHttpsUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}
