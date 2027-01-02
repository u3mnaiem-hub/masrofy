import test from 'node:test';
import assert from 'node:assert/strict';
import {
  UBER_PACKAGE,
  extractUberAmount,
  isUberPaymentPrompt,
  classifyUberNotification,
  isDuplicateUberExpense,
  mergePendingTrips,
} from '../src/utils/uberParser.js';

test('ignores notifications from non-Uber apps', () => {
  const res = classifyUberNotification({
    packageName: 'com.whatsapp',
    title: 'Friend',
    text: 'Paid EGP 120 for Uber',
    postTime: 1700000000000,
  });
  assert.equal(res, null);
});

test('extracts EGP amounts in English and Arabic formats', () => {
  assert.equal(extractUberAmount('Your trip fare is EGP 125.50'), 125.5);
  assert.equal(extractUberAmount('Total: 85 LE'), 85);
  assert.equal(extractUberAmount('تم دفع ١٤٠ ج.م للرحلة'), 140);
  assert.equal(extractUberAmount('المبلغ المستحق 1,250.75 جنيه'), 1250.75);
  assert.equal(extractUberAmount('Pay your driver in cash'), null);
});

test('classifies Uber notification with clear amount as auto cash transport expense', () => {
  const ts = 1704153600000;
  const res = classifyUberNotification({
    packageName: UBER_PACKAGE,
    title: 'Thanks for riding',
    text: 'Trip total EGP 95.50',
    postTime: ts,
  });
  assert.ok(res);
  assert.equal(res.kind, 'expense');
  assert.equal(res.amount, 95.5);
  assert.equal(res.categoryId, 'trns');
  assert.equal(res.paymentMethod, 'csh');
});

test('classifies Uber notification without amount as pending trip', () => {
  const ts = 1704153600000;
  const res = classifyUberNotification({
    packageName: UBER_PACKAGE,
    title: 'Uber',
    text: 'Please pay your driver in cash',
    postTime: ts,
  });
  assert.ok(res);
  assert.equal(res.kind, 'pending');
  assert.equal(res.timestampMs, ts);
  assert.equal(isUberPaymentPrompt('ادفع للسائق نقداً'), true);
});

test('prevents duplicate auto-logged Uber expenses within 15 minutes', () => {
  const baseTs = 1704153600000;
  const existing = [{ id: 'uber_exp_1', amount: 110, timestampMs: baseTs }];
  assert.equal(
    isDuplicateUberExpense({ id: 'uber_exp_2', amount: 110, timestampMs: baseTs + 5 * 60 * 1000 }, existing),
    true
  );
  assert.equal(
    isDuplicateUberExpense({ id: 'uber_exp_3', amount: 110, timestampMs: baseTs + 30 * 60 * 1000 }, existing),
    false
  );
  assert.equal(
    isDuplicateUberExpense({ id: 'uber_exp_4', amount: 150, timestampMs: baseTs + 2 * 60 * 1000 }, existing),
    false
  );
});

test('merges pending trips and prevents duplicates for the same ride', () => {
  const baseTs = 1704153600000;
  const existing = [{ id: 'uber_pend_1', timestampMs: baseTs, dateStr: '2024-01-02', timeStr: '00:00' }];
  const merged = mergePendingTrips(existing, [
    { id: 'uber_pend_dup', timestampMs: baseTs + 10 * 60 * 1000, dateStr: '2024-01-02', timeStr: '00:10' },
    { id: 'uber_pend_new', timestampMs: baseTs + 60 * 60 * 1000, dateStr: '2024-01-02', timeStr: '01:00' },
  ]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'uber_pend_new');
});
