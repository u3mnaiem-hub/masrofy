import test from 'node:test';
import assert from 'node:assert/strict';
import {
  answerConversationalQuestion,
  createConversationState,
} from '../src/utils/smartFinancialQuery.js';

const mockNow = new Date('2026-12-08T14:00:00+02:00');

const baseContext = {
  now: mockNow,
  language: 'ar',
  currency: { symbol: 'ج.م' },
  allExpenseCategories: [
    { id: 'food', name: 'Food', nameAr: 'طعام ومطاعم' },
    { id: 'trns', name: 'Transport', nameAr: 'مواصلات وبنزين' },
    { id: 'bills', name: 'Bills', nameAr: 'فواتير' },
  ],
  allPaymentMethods: [
    { id: 'csh', name: 'Cash', nameAr: 'كاش' },
    { id: 'dc', name: 'Bank DC', nameAr: 'حساب بنكي DC' },
    { id: 'cc_ar', name: 'Arab Bank CC', nameAr: 'كارت البنك العربي' },
    { id: 'cc_ca', name: 'CA CC', nameAr: 'كارت كريدي أجريكول' },
  ],
  balances: {
    cycleStartDate: '2026-12-01',
    cycleEndDate: '2026-12-31',
    daysElapsed: 8,
    availCsh: 4500,
    availDc: 8000,
    customDebitTotalAvail: 1500,
    totalCcDebt: 5200,
    totalCcDueThisMonth: 3200,
    totalCcDueNextMonth: 2000,
    currentMonthDueDate: '2026-12-25',
    nextMonthDueDate: '2027-01-25',
    ccArDebt: 3200,
    ccArPaid: 1200,
    ccArDueThisMonth: 3200,
    ccArDueNextMonth: 0,
    ccCaDebt: 2000,
    ccCaPaid: 800,
    ccCaDueThisMonth: 0,
    ccCaDueNextMonth: 2000,
    totalCcPaid: 2000,
    daysUntilCurrentDue: 17,
    daysUntilNextDue: 48,
    netAvailableAfterCards: 8800,
    realTotalSpent: 3400,
    daysMoneyLasts: 20,
    safeDailySpend: 380,
    customCreditCardsSummary: [],
    customDebitCardsSummary: [],
  },
  transactions: [
    // Today (2026-12-08): 300 regular expense + 1200 credit card payment = 1500 total
    { id: '1', type: 'expense', amount: 300, categoryId: 'food', paymentMethod: 'csh', date: '2026-12-08', note: 'غداء' },
    { id: '2', type: 'cc_pyd', amount: 1200, categoryId: 'cc_pyd', paymentMethod: 'dc', targetCard: 'cc_ar', date: '2026-12-08', note: 'سداد العربي' },
    // Yesterday (2026-12-07): 400 regular expense + 800 credit card payment = 1200 total
    { id: '3', type: 'expense', amount: 400, categoryId: 'trns', paymentMethod: 'csh', date: '2026-12-07', note: 'بنزين' },
    { id: '4', type: 'cc_pyd', amount: 800, categoryId: 'cc_pyd', paymentMethod: 'csh', targetCard: 'cc_ca', date: '2026-12-07', note: 'سداد أجريكول' },
    // Earlier in month: 2700 food so food is top category (3000 total)
    { id: '5', type: 'expense', amount: 2700, categoryId: 'food', paymentMethod: 'cc_ar', date: '2026-12-03', note: 'سوبر ماركت' },
    // Monthly income (never included in spending)
    { id: '6', type: 'income', amount: 15000, categoryId: 'incomings', paymentMethod: 'dc', date: '2026-12-01', note: 'مرتب' },
  ],
  archivedMonths: [],
  budgetStatus: [],
};

test('Today & Yesterday voice queries include credit card settlements (cc_pyd)', () => {
  const state = createConversationState();
  const todayRes = answerConversationalQuestion('صرفت كام النهاردة؟', baseContext, state);
  assert.equal(todayRes.ok, true);
  assert.equal(todayRes.summaryData.total, 1500);
  assert.equal(todayRes.summaryData.ccSettledSum, 1200);
  assert.match(todayRes.answerAr, /1,500/);

  const yestRes = answerConversationalQuestion('صرفت كام امبارح؟', baseContext, todayRes.nextState);
  assert.equal(yestRes.ok, true);
  assert.equal(yestRes.summaryData.total, 1200);
  assert.equal(yestRes.summaryData.ccSettledSum, 800);
  assert.match(yestRes.answerAr, /1,200/);
});

test('Top spending category variations work naturally in Egyptian Arabic', () => {
  const queries = [
    'إيه أكتر بند صرفت فيه فلوس الشهر ده؟',
    'صرفت فلوسي فين الشهر ده؟',
    'أعلى بند استهلاكاً إيه؟',
  ];
  for (const q of queries) {
    const res = answerConversationalQuestion(q, baseContext, createConversationState());
    assert.equal(res.ok, true, `Failed for: ${q}`);
    assert.equal(res.intent, 'top_category', `Wrong intent for: ${q}`);
    assert.match(res.answerAr, /طعام ومطاعم/);
    assert.match(res.answerAr, /3,000/);
  }
});

test('Credit card dues & debt variations work naturally in Egyptian Arabic', () => {
  const queries = [
    'عليا قد ايه كروت الشهر ده؟',
    'عليا كام كروت ائتمان؟',
    'مستحقات الكروت الشهر ده كام؟',
    'ديون الكروت كام؟',
  ];
  for (const q of queries) {
    const res = answerConversationalQuestion(q, baseContext, createConversationState());
    assert.equal(res.ok, true, `Failed for: ${q}`);
    assert.equal(res.intent, 'credit_card_dues', `Wrong intent for: ${q}`);
    assert.equal(res.summaryData.dueThisMonth, 3200);
    assert.equal(res.summaryData.totalCcDebt, 5200);
    assert.match(res.answerAr, /3,200/);
    assert.match(res.answerAr, /5,200/);
  }
});

test('Voice handoff command "سجل المصاريف دي" triggers OPEN_ADD_EXPENSE_VOICE with & without inline text', () => {
  const r1 = answerConversationalQuestion('سجل المصاريف دي', baseContext, createConversationState());
  assert.equal(r1.ok, true);
  assert.equal(r1.action, 'OPEN_ADD_EXPENSE_VOICE');
  assert.equal(r1.initialSpokenExpense, '');

  const r2 = answerConversationalQuestion('سجل المصاريف دي 150 جنيه بنزين كاش', baseContext, createConversationState());
  assert.equal(r2.ok, true);
  assert.equal(r2.action, 'OPEN_ADD_EXPENSE_VOICE');
  assert.equal(r2.initialSpokenExpense, '150 جنيه بنزين كاش');

  const r3 = answerConversationalQuestion('عايز اسجل مصروف جديد', baseContext, createConversationState());
  assert.equal(r3.ok, true);
  assert.equal(r3.action, 'OPEN_ADD_EXPENSE_VOICE');

  const r4 = answerConversationalQuestion('سجل عندك 100 جنيه بنزين كاش', baseContext, createConversationState());
  assert.equal(r4.ok, true);
  assert.equal(r4.action, 'OPEN_ADD_EXPENSE_VOICE');
  assert.equal(r4.initialSpokenExpense, '100 جنيه بنزين كاش');
});

test('Speech starting with a value/amount/number starts new expense recording instead of query', () => {
  for (const spoken of ['100 جنيه كافيه كاش', '١٥٠ بنزين', 'مية جنيه خروجة', '200', 'خمسين']) {
    const r = answerConversationalQuestion(spoken, baseContext, createConversationState());
    assert.equal(r.ok, true, `Failed for: ${spoken}`);
    assert.equal(r.action, 'OPEN_ADD_EXPENSE_VOICE', `Expected expense handoff for: ${spoken}`);
    assert.equal(r.initialSpokenExpense, spoken);
  }
});

test('Expanded Egyptian Arabic question bank matches naturally', () => {
  // Short daily totals
  for (const q of ['النهاردة كام؟', 'اتصرف كام النهاردة؟']) {
    const r = answerConversationalQuestion(q, baseContext, createConversationState());
    assert.equal(r.ok, true, `Failed for: ${q}`);
    assert.equal(r.intent, 'total_expenses');
    assert.equal(r.summaryData.total, 1500);
  }

  // Plural top categories & colloquial phrasing
  for (const q of ['أكثر البنود استهلاكاً', 'فلوسي راحت فين الشهر ده؟']) {
    const r = answerConversationalQuestion(q, baseContext, createConversationState());
    assert.equal(r.ok, true, `Failed for: ${q}`);
    assert.equal(r.intent, 'top_category');
    assert.match(r.answerAr, /طعام ومطاعم/);
  }

  // Single credit card debt phrasings
  const arCard = answerConversationalQuestion('كارت العربي عليه كام؟', baseContext, createConversationState());
  assert.equal(arCard.ok, true);
  assert.equal(arCard.intent, 'credit_card_dues');
  assert.equal(arCard.summaryData.cardTotal, 3200);
  assert.match(arCard.answerAr, /3,200/);

  const caCard = answerConversationalQuestion('فيزا أجريكول عليها قد إيه؟', baseContext, createConversationState());
  assert.equal(caCard.ok, true);
  assert.equal(caCard.intent, 'credit_card_dues');
  assert.equal(caCard.summaryData.cardTotal, 2000);
  assert.match(caCard.answerAr, /2,000/);

  // Next month credit card dues (must NOT misroute to forecast_next_month!)
  const nextCards = answerConversationalQuestion('عليا قد ايه كروت الشهر الجاي؟', baseContext, createConversationState());
  assert.equal(nextCards.ok, true);
  assert.equal(nextCards.intent, 'credit_card_dues');
  assert.equal(nextCards.summaryData.dueNextMonth, 2000);
  assert.match(nextCards.answerAr, /2,000/);

  // Credit card settlements paid this month
  const paidRes = answerConversationalQuestion('سددت كام للكروت الشهر ده؟', baseContext, createConversationState());
  assert.equal(paidRes.ok, true);
  assert.equal(paidRes.intent, 'cc_payments_made');
  assert.equal(paidRes.summaryData.totalCcPaid, 2000);
  assert.match(paidRes.answerAr, /2,000/);

  // Monthly income
  const incRes = answerConversationalQuestion('دخلي الشهر ده كام؟', baseContext, createConversationState());
  assert.equal(incRes.ok, true);
  assert.equal(incRes.intent, 'total_income');
  assert.equal(incRes.summaryData.totalIncome, 15000);
  assert.match(incRes.answerAr, /15,000/);
});

test('Unknown or unrecognized questions return ultra-short Egyptian Arabic phrase', () => {
  for (const q of ['إيه لون السما؟', 'الساعة كام؟', 'كلام عشوائي غير مفهوم']) {
    const r = answerConversationalQuestion(q, baseContext, createConversationState());
    assert.equal(r.ok, false, `Should fail cleanly for: ${q}`);
    assert.equal(r.intent, 'unknown');
    assert.equal(r.answerAr, 'مش فاهم ؟ عيد السؤال');
    assert.equal(r.spokenText, 'مش فاهم ؟ عيد السؤال');
  }
});

test('spokenText omits numeric YYYY-MM-DD dates while keeping full display answer', () => {
  const todayRes = answerConversationalQuestion('صرفت كام النهاردة؟', baseContext, createConversationState());
  assert.match(todayRes.answerAr, /2026-12-08/);
  assert.doesNotMatch(todayRes.spokenText, /\d{4}-\d{2}-\d{2}/);

  const duesRes = answerConversationalQuestion('عليا قد ايه كروت الشهر ده؟', baseContext, createConversationState());
  assert.match(duesRes.answerAr, /2026-12-25/);
  assert.doesNotMatch(duesRes.spokenText, /\d{4}-\d{2}-\d{2}/);
  assert.match(duesRes.spokenText, /قبل يوم 25/);
});
