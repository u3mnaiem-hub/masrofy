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
    ccArDueThisMonth: 3200,
    ccArDueNextMonth: 0,
    ccCaDebt: 2000,
    ccCaDueThisMonth: 0,
    ccCaDueNextMonth: 2000,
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
});
