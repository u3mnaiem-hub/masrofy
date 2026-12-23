const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

const getInitIndex = (id) => {
  if (typeof id === 'string' && id.startsWith('tx_init_')) {
    return parseInt(id.replace('tx_init_', ''), 10) || 0;
  }
  return 0;
};

/**
 * Sort transactions strictly from oldest to newest.
 */
export const sortTransactionsOldestFirst = (list) => {
  return [...(list || [])].sort((a, b) => {
    const dateCmp = (a.date || '').localeCompare(b.date || '');
    if (dateCmp !== 0) return dateCmp;

    const aCreated = a.createdAt || 0;
    const bCreated = b.createdAt || 0;
    if (aCreated !== bCreated) return aCreated - bCreated;

    return getInitIndex(a.id) - getInitIndex(b.id);
  });
};

/**
 * Resolve which credit card a cc_pyd payment applies to,
 * matching ExpenseContext accounting logic.
 */
export const resolvePaymentTargetCard = (paymentTx, customCreditCardIds = new Set()) => {
  if (!paymentTx) return 'cc_ar';
  if (paymentTx.targetCard && (customCreditCardIds.has(paymentTx.targetCard) || paymentTx.targetCard === 'cc_ar' || paymentTx.targetCard === 'cc_ca')) {
    return paymentTx.targetCard;
  }
  const note = String(paymentTx.note || '').toLowerCase();
  if (
    paymentTx.targetCard === 'cc_ca' ||
    paymentTx.paymentMethod === 'cc_ca' ||
    note.includes('agricole') ||
    note.includes('أجريكول') ||
    note.includes('cc ca')
  ) {
    return 'cc_ca';
  }
  return paymentTx.targetCard || 'cc_ar';
};

/**
 * Compute unpaid and partially paid credit card purchase transactions,
 * ordered strictly from oldest to newest, with exact remaining due per transaction.
 *
 * Allocation order per card:
 * 1. Directly linked cc_pyd payments (settledTxId / settledWithTxId) reduce their target tx.
 * 2. Unlinked (general) cc_pyd payments first reduce the card's carryOver balance,
 *    then allocate FIFO (oldest to newest) across that card's remaining unpaid purchases.
 */
export const computeCardDuesList = ({
  transactions = [],
  carryOvers = {},
  customAccounts = [],
  isCreditCardMethod,
} = {}) => {
  const customCreditCardIds = new Set();
  const carryOverByCard = {
    cc_ar: Math.max(0, (parseFloat(carryOvers?.cc_ar) || 0) + (parseFloat(carryOvers?.cc_ar_next) || 0)),
    cc_ca: Math.max(0, (parseFloat(carryOvers?.cc_ca) || 0) + (parseFloat(carryOvers?.cc_ca_next) || 0)),
  };

  (customAccounts || []).forEach((acc) => {
    if (acc && acc.accountType === 'credit' && acc.id) {
      customCreditCardIds.add(acc.id);
      carryOverByCard[acc.id] = Math.max(
        0,
        (parseFloat(acc.carryOverDueThisMonth) || 0) + (parseFloat(acc.carryOverDueNextMonth) || 0)
      );
    }
  });

  const checkIsCc = (pm) => {
    if (typeof isCreditCardMethod === 'function' && isCreditCardMethod(pm)) return true;
    return pm === 'cc_ar' || pm === 'cc_ca' || customCreditCardIds.has(pm);
  };

  const ccPayments = [];
  const ccPurchasesRaw = [];

  (transactions || []).forEach((t) => {
    if (!t) return;
    if (t.type === 'cc_pyd' || t.categoryId === 'cc_pyd') {
      ccPayments.push(t);
      return;
    }
    if (t.type === 'income' || t.categoryId === 'incomings' || t.type === 'switch' || t.categoryId === 'switch') {
      return;
    }
    if (checkIsCc(t.paymentMethod)) {
      ccPurchasesRaw.push(t);
    }
  });

  const ccPurchases = sortTransactionsOldestFirst(ccPurchasesRaw);
  const purchaseIdSet = new Set(ccPurchases.map((p) => p.id));

  // Step 1: Apply directly linked payments
  const usedPaymentIds = new Set();
  const directPaidByTx = {};

  ccPayments.forEach((p) => {
    if (p.settledTxId && purchaseIdSet.has(p.settledTxId)) {
      const amt = Math.max(0, parseFloat(p.amount) || 0);
      directPaidByTx[p.settledTxId] = round2((directPaidByTx[p.settledTxId] || 0) + amt);
      usedPaymentIds.add(p.id);
    }
  });

  const paymentById = new Map(ccPayments.map((p) => [p.id, p]));
  ccPurchases.forEach((tx) => {
    if (tx.settledWithTxId && !usedPaymentIds.has(tx.settledWithTxId)) {
      const p = paymentById.get(tx.settledWithTxId);
      if (p) {
        const amt = Math.max(0, parseFloat(p.amount) || 0);
        directPaidByTx[tx.id] = round2((directPaidByTx[tx.id] || 0) + amt);
        usedPaymentIds.add(p.id);
      }
    }
  });

  // Step 2: Gather unlinked (general) payments per card
  const unlinkedPoolByCard = {};
  ccPayments.forEach((p) => {
    if (usedPaymentIds.has(p.id)) return;
    const cardId = resolvePaymentTargetCard(p, customCreditCardIds);
    const amt = Math.max(0, parseFloat(p.amount) || 0);
    unlinkedPoolByCard[cardId] = round2((unlinkedPoolByCard[cardId] || 0) + amt);
  });

  // Step 3: Subtract carry-over balance first for each card
  const carryoverRemainingByCard = {};
  Object.keys(carryOverByCard).forEach((cardId) => {
    const carry = carryOverByCard[cardId] || 0;
    const pool = unlinkedPoolByCard[cardId] || 0;
    const appliedToCarry = Math.min(carry, pool);
    carryoverRemainingByCard[cardId] = round2(Math.max(0, carry - appliedToCarry));
    unlinkedPoolByCard[cardId] = round2(Math.max(0, pool - appliedToCarry));
  });

  const totalCarryoverRemaining = round2(
    Object.values(carryoverRemainingByCard).reduce((sum, v) => sum + (v || 0), 0)
  );

  // Step 4: Allocate remaining unlinked payments FIFO (oldest to newest) per card
  const duesList = [];
  const statusByTxId = {};
  let totalRemainingFromTxs = 0;

  ccPurchases.forEach((tx) => {
    const originalAmount = round2(Math.max(0, parseFloat(tx.amount) || 0));
    if (originalAmount <= 0) return;

    const cardId = tx.paymentMethod;
    let paidAmount = round2(Math.min(originalAmount, directPaidByTx[tx.id] || 0));
    let remaining = round2(Math.max(0, originalAmount - paidAmount));

    if (remaining > 0.009) {
      const availPool = unlinkedPoolByCard[cardId] || 0;
      if (availPool > 0.009) {
        const applied = round2(Math.min(remaining, availPool));
        paidAmount = round2(paidAmount + applied);
        remaining = round2(Math.max(0, remaining - applied));
        unlinkedPoolByCard[cardId] = round2(Math.max(0, availPool - applied));
      }
    }

    const isPaidByCalc = remaining <= 0.009;
    const isPartiallyPaid = !isPaidByCalc && paidAmount > 0.009;

    statusByTxId[tx.id] = {
      originalAmount,
      paidAmount,
      remainingDue: remaining,
      isPaid: isPaidByCalc,
      isPartiallyPaid,
      isAutoSettled: isPaidByCalc && !tx.isPaid,
    };

    if (remaining > 0.009) {
      totalRemainingFromTxs = round2(totalRemainingFromTxs + remaining);
      duesList.push({
        ...tx,
        _originalAmount: originalAmount,
        _paidAmount: paidAmount,
        _remainingDue: remaining,
        _isPartiallyPaid: isPartiallyPaid,
      });
    }
  });

  return {
    duesList,
    statusByTxId,
    totalRemainingFromTxs,
    carryoverRemainingByCard,
    totalCarryoverRemaining,
    totalDuesOverall: round2(totalRemainingFromTxs + totalCarryoverRemaining),
  };
};
