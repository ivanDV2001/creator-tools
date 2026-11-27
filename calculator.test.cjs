const test = require('node:test');
const assert = require('node:assert/strict');
const { calculate, estimate, fields } = require('./calculator.js');

const defaults = Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.initial]));

test('grosses up revenue for income and expenses, then prices all project hours', () => {
  const result = calculate(defaults);
  assert.deepEqual(result.errors, {});
  assert.ok(Math.abs(result.rate * 80 * 0.94 - 135000) < 0.000001);
  assert.equal(result.hours, 8);
  assert.equal(result.base, 14362);
  assert.equal(result.extra, 0);
  assert.equal(result.total, 14362);
});

test('applies rush once to the unrounded project cost', () => {
  const result = calculate({ ...defaults, rush: '25' });
  assert.equal(result.total, 17952);
  assert.equal(result.extra, 3590);
  assert.equal(result.base + result.extra, result.total);
});

test('accepts decimal commas, decimal points, and zero tax', () => {
  const result = calculate({ ...defaults, tax: '0', editing: '1,25', communication: '0.50', revisions: '0' });
  assert.equal(result.hours, 1.75);
  assert.equal(result.rate, 1687.5);
  assert.equal(result.total, 2953);
});

test('rejects missing, malformed and out-of-range input', () => {
  for (const [key, value] of [
    ['net', ''], ['expenses', '-1'], ['tax', '100'], ['billable', '0'],
    ['billable', '745'], ['editing', '2e3'], ['rush', '0,001'], ['rush', 'Infinity']
  ]) {
    const result = calculate({ ...defaults, [key]: value });
    assert.ok(result.errors[key], `${key} should reject ${value}`);
    assert.equal(result.total, undefined);
  }
});

test('requires positive project time and rejects unsafe totals', () => {
  assert.ok(calculate({ ...defaults, editing: 0, communication: 0, revisions: 0 }).projectError);
  assert.ok(calculate({ ...defaults, net: 1000000000, billable: '0.01', tax: '99.99', editing: 100000 }).projectError);
});

test('client estimate includes the scope and price without monthly inputs', () => {
  const output = estimate(calculate({ ...defaults, rush: '25' }));
  assert.match(output, /Монтаж — 6 ч/);
  assert.match(output, /Коммуникации — 1 ч/);
  assert.match(output, /Правки — 1 ч/);
  assert.match(output, /срочность \(25%\)/);
  assert.match(output, /Итого — 17\s952\s₽/);
  assert.doesNotMatch(output, /налог|расход|чистый доход/i);
});
