'use strict';

const { fields, calculate, estimate, money, number } = calculator;
const form = document.getElementById('calculator');
const copy = document.getElementById('copy');
const manual = document.getElementById('manual');
const manualText = document.getElementById('manual-text');
const copyStatus = document.getElementById('copy-status');
const storageStatus = document.getElementById('storage-status');
const storageKey = 'creator-tools.editing.v1';
const inputs = new Map();
let currentEstimate = '';
let saved = {};

try {
  const stored = JSON.parse(localStorage.getItem(storageKey));
  if (stored && typeof stored === 'object') saved = stored;
} catch {
  // The form can still run with defaults when storage is unavailable.
}

for (const [key, field] of Object.entries(fields)) {
  const label = document.createElement('label');
  const title = document.createElement('span');
  const input = document.createElement('input');
  const error = document.createElement('span');

  title.textContent = field.label + (field.optional ? ' (необязательно)' : '');
  input.name = key;
  input.type = 'text';
  input.inputMode = 'decimal';
  input.autocomplete = 'off';
  input.required = !field.optional;
  input.value = typeof saved[key] === 'string' ? saved[key] : field.initial;
  error.id = `error-${key}`;
  error.className = 'field-error';
  error.hidden = true;
  input.setAttribute('aria-describedby', error.id);
  label.append(title, input, error);
  document.getElementById(['net', 'expenses', 'tax', 'billable'].includes(key)
    ? 'monthly-fields' : 'project-fields').append(label);
  inputs.set(key, { input, error });
}

function show(id, value) {
  document.getElementById(id).textContent = value;
}

function message(element, value) {
  element.textContent = value;
  element.hidden = !value;
}

function render() {
  const raw = Object.fromEntries(Array.from(inputs, ([key, { input }]) => [key, input.value]));
  const result = calculate(raw);
  for (const [key, { input, error }] of inputs) {
    const text = result.errors[key] ?? '';
    message(error, text);
    input.setAttribute('aria-invalid', String(Boolean(text)));
  }
  const valid = result.total !== undefined;
  show('price', valid ? money.format(result.total) : '—');
  show('rate', result.rate === undefined ? '—' : `${money.format(result.rate)}/ч`);
  show('hours', valid ? `${number.format(result.hours)} ч` : '—');
  show('base', valid ? money.format(result.base) : '—');
  show('extra', valid ? money.format(result.extra) : '—');
  message(document.getElementById('validation'), result.projectError
    ?? (valid ? '' : 'Проверьте выделенные поля, чтобы получить смету.'));

  currentEstimate = valid ? estimate(result) : '';
  copy.disabled = !valid;
  manual.hidden = true;
  message(copyStatus, '');
  return raw;
}

form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('input', () => {
  const raw = render();
  try {
    localStorage.setItem(storageKey, JSON.stringify(raw));
    message(storageStatus, '');
  } catch {
    message(storageStatus, 'В этом браузере настройки не сохраняются.');
  }
});

copy.addEventListener('click', async () => {
  const text = currentEstimate;
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    if (text === currentEstimate) {
      manual.hidden = true;
      message(copyStatus, 'Смета скопирована.');
    }
  } catch {
    if (text !== currentEstimate) return;
    manualText.value = text;
    manual.hidden = false;
    manualText.focus();
    manualText.select();
    try {
      if (document.execCommand('copy')) {
        copy.focus();
        manual.hidden = true;
        message(copyStatus, 'Смета скопирована.');
        return;
      }
    } catch {
      // Keep the selected text available for manual copying.
    }
    message(copyStatus, 'Скопируйте выделенный текст вручную.');
  }
});

render();

const telegram = window.Telegram?.WebApp;
if (telegram?.initData) {
  telegram.ready();
  telegram.expand();
  if (telegram.isVersionAtLeast('6.1')) {
    telegram.setHeaderColor('#f7f7f5');
    telegram.setBackgroundColor('#f7f7f5');
  }
}
