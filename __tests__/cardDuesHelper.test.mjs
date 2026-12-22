import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCardDuesList } from '../src/utils/cardDuesHelper.js';

const isCc = (pm) => pm === 'cc_ar' || pm === 'cc_ca' || String(pm || '').startsWith('cc_custom_');

test('sorts unpaid card purchases strictly from oldest to newest', () => {
  const result = computeCardDuesList({
    transactions: [
      { id: 't3', type: 'expense', amount: 100, date: '2026-11-10', paymentMethod: 'cc_ar', createdAt: 3 },
      { id: 't1', type: 'expense', amount: 50, date: '2026-11-01', paymentMethod: 'cc_ar', createdAt: 1 },
      { id: 't2', type: 'expense', amount: 75, date: '2026-11-05', paymentMethod: 'cc_ca', createdAt: 2 },
    ],
    carryOvers: { cc_ar: 0, cc_ca: 0 },
    isCreditCardMethod: isCc,
  });

  assert.deepEqual(
    result.duesList.map((t) => t.id),
    ['t1', 't2', 't3']
  );
  assert.equal(result.totalRemainingFromTxs, 225);
});

test('shows remaining unpaid difference for directly partially paid transaction', () => {
  const result = computeCardDuesList({
    transactions: [
      { id: 't1', type: 'expense', amount: 500, date: '2026-11-01', paymentMethod: 'cc_ar' },
      { id: 'p1', type: 'cc_pyd', amount: 200, date: '2026-11-03', paymentMethod: 'dc', targetCard: 'cc_ar', settledTxId: 't1' },
    ],
    carryOvers: { cc_ar: 0, cc_ca: 0 },
    isCreditCardMethod: isCc,
  });

  assert.equal(result.duesList.length, 1);
  assert.equal(result.duesList[0]._originalAmount, 500);
  assert.equal(result.duesList[0]._paidAmount, 200);
  assert.equal(result.duesList[0]._remainingDue, 300);
  assert.equal(result.duesList[0]._isPartiallyPaid, true);
});

test('excludes fully settled transaction from dues', () => {
  const result = computeCardDuesList({
    transactions: [
      { id: 't1', type: 'expense', amount: 500, date: '2026-11-01', paymentMethod: 'cc_ar', isPaid: true, settledWithTxId: 'p1' },
      { id: 'p1', type: 'cc_pyd', amount: 500, date: '2026-11-03', paymentMethod: 'dc', targetCard: 'cc_ar', settledTxId: 't1' },
    ],
    carryOvers: { cc_ar: 0, cc_ca: 0 },
    isCreditCardMethod: isCc,
  });

  assert.equal(result.duesList.length, 0);
  assert.equal(result.totalRemainingFromTxs, 0);
});

test('allocates general unlinked cc_pyd FIFO per card after carryOver', () => {
  const result = computeCardDuesList({
    transactions: [
      { id: 't1', type: 'expense', amount: 300, date: '2026-11-01', paymentMethod: 'cc_ar' },
      { id: 't2', type: 'expense', amount: 400, date: '2026-11-05', paymentMethod: 'cc_ar' },
      { id: 't3', type: 'expense', amount: 250, date: '2026-11-02', paymentMethod: 'cc_ca' },
      // 100 carryOver + 300 t1 + 150 of t2 = 550 paid on cc_ar
      { id: 'p1', type: 'cc_pyd', amount: 550, date: '2026-11-10', paymentMethod: 'dc', targetCard: 'cc_ar' },
    ],
    carryOvers: { cc_ar: 100, cc_ca: 0 },
    isCreditCardMethod: isCc,
  });

  assert.equal(result.carryoverRemainingByCard.cc_ar, 0);
  assert.deepEqual(
    result.duesList.map((t) => ({ id: t.id, rem: t._remainingDue, paid: t._paidAmount, partial: t._isPartiallyPaid })),
    [
      { id: 't3', rem: 250, paid: 0, partial: false },
      { id: 't2', rem: 250, paid: 150, partial: true },
    ]
  );
  assert.equal(result.totalRemainingFromTxs, 500);
});

test('keeps carryover remaining when unlinked payment only covers part of carryOver', () => {
  const result = computeCardDuesList({
    transactions: [
      { id: 't1', type: 'expense', amount: 132, date: '2026-10-22', paymentMethod: 'cc_ar' },
      { id: 'p1', type: 'cc_pyd', amount: 587, date: '2026-10-29', paymentMethod: 'dc', targetCard: 'cc_ar' },
    ],
    carryOvers: { cc_ar: 1105, cc_ca: 0 },
    isCreditCardMethod: isCc,
  });

  assert.equal(result.carryoverRemainingByCard.cc_ar, 518);
  assert.equal(result.duesList.length, 1);
  assert.equal(result.duesList[0]._remainingDue, 132);
  assert.equal(result.totalDuesOverall, 650);
});
