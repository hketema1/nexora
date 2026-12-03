import test from 'node:test';
import assert from 'node:assert/strict';
import {
  budgetShare, centsToDollars, dollarsToCents, formatMoney, monthLabel, percentChange, shortDate,
  summarizeBudgets,
} from '../src/budget-utils.js';

test('converts ordinary amounts to integer cents without floating-point drift', () => {
  assert.equal(dollarsToCents('300'), 30000);
  assert.equal(dollarsToCents('24.5'), 2450);
  assert.equal(dollarsToCents('0.01'), 1);
  assert.equal(dollarsToCents(' 19.99 '), 1999);
});

test('rejects malformed, zero, negative and out-of-range dollar amounts', () => {
  for (const amount of ['', '0', '-2', '1.234', 'abc', '1e2', '10000000.01']) {
    assert.equal(dollarsToCents(amount), null, amount);
  }
});

test('turns cents back into an editable dollar string', () => {
  assert.equal(centsToDollars(2347), '23.47');
  assert.equal(centsToDollars(null), '');
});

test('summarizes budgets and calculates category shares', () => {
  const values = [{ limitCents: 30000 }, { limitCents: 20000 }];
  assert.deepEqual(summarizeBudgets(values), { count: 2, totalCents: 50000 });
  assert.equal(budgetShare(30000, 50000), 60);
  assert.equal(budgetShare(100, 0), 0);
});

test('month-over-month change', () => {
  assert.equal(percentChange(15000, 10000), 50);
  assert.equal(percentChange(5000, 10000), -50);
  assert.equal(percentChange(5000, 0), null);
});

test('formats amounts, months and dates for presentation', () => {
  assert.equal(formatMoney(30000), '$300.00');
  assert.equal(monthLabel('2026-11'), 'November 2026');
  assert.equal(monthLabel('2026-13'), '2026-13');
  assert.equal(shortDate('2026-12-03'), 'Dec 3');
});
