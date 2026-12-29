import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getStartOfDayMs,
  isStatementSms,
  isStatementIssuedSms,
  detectSmsPaymentMethod,
  parseBankSms,
} from '../src/utils/bankSmsParser.js';

const PAYMENT_METHODS = [
  { id: 'csh', nameAr: 'كاش', shortNameAr: 'كاش', accountType: 'cash' },
  { id: 'dc', nameAr: 'حساب جاري العربي', shortNameAr: 'الحساب الجاري', accountType: 'debit' },
  { id: 'cc_ar', nameAr: 'البنك العربي', shortNameAr: 'العربي', isCredit: true, accountType: 'credit' },
  { id: 'cc_ca', nameAr: 'كريدي أجريكول', shortNameAr: 'أجريكول', isCredit: true, accountType: 'credit' },
];

test('1. Statement SMS containing كشف حساب is alert-only with NO suggested amount', () => {
  const sms = {
    id: 'stmt_1',
    address: 'ArabBank',
    body: 'عزيزي العميل، كشف حساب بطاقتك الائتمانية بمبلغ مستحق 5,200 جنيه جاهز للاطلاع.',
    date: Date.UTC(2026, 11, 29, 10, 0),
  };

  assert.equal(isStatementSms(sms.body), true);
  assert.equal(isStatementIssuedSms(sms.body), false);

  const parsed = parseBankSms(sms, PAYMENT_METHODS);
  assert.ok(parsed);
  assert.equal(parsed.type, 'statement');
  assert.equal(parsed.isAlertOnly, true);
  assert.equal(parsed.amount, null);
  assert.equal(parsed.gracePeriodDays, null);
  assert.equal(parsed.bankLabel, 'البنك العربي');
});

test('2. Statement issued SMS triggers 55-day grace period alert with bank card label', () => {
  const arSms = {
    id: 'stmt_issued_ar',
    address: 'CreditAgricole',
    body: 'تم إصدار كشف حساب كارت كريدي أجريكول الشهري بمبلغ 3,400 جنيه. آخر موعد للسداد خلال فترة السماح.',
    date: Date.UTC(2026, 11, 29, 11, 0),
  };

  assert.equal(isStatementSms(arSms.body), true);
  assert.equal(isStatementIssuedSms(arSms.body), true);

  const parsedAr = parseBankSms(arSms, PAYMENT_METHODS);
  assert.ok(parsedAr);
  assert.equal(parsedAr.type, 'statement');
  assert.equal(parsedAr.isAlertOnly, true);
  assert.equal(parsedAr.amount, null);
  assert.equal(parsedAr.gracePeriodDays, 55);
  assert.equal(parsedAr.bankLabel, 'كريدي أجريكول');

  const enSms = {
    id: 'stmt_issued_en',
    address: 'ArabBank',
    body: 'Your credit card statement has been issued. Total due EGP 4,500.',
    date: Date.UTC(2026, 11, 29, 12, 0),
  };
  const parsedEn = parseBankSms(enSms, PAYMENT_METHODS);
  assert.ok(parsedEn);
  assert.equal(parsedEn.type, 'statement');
  assert.equal(parsedEn.amount, null);
  assert.equal(parsedEn.gracePeriodDays, 55);
  assert.equal(parsedEn.bankLabel, 'البنك العربي');
});

test('3. English SMS: credited, incoming, outgoing, and transfer are parsed accurately', () => {
  const credited = parseBankSms({
    id: 'en_1',
    address: 'CIB',
    body: 'Your account has been credited with EGP 5,000.00 salary deposit.',
    date: Date.now(),
  }, PAYMENT_METHODS);
  assert.equal(credited.type, 'income');
  assert.equal(credited.amount, 5000);
  assert.equal(credited.isAlertOnly, false);

  const incoming = parseBankSms({
    id: 'en_2',
    address: 'InstaPay',
    body: 'Incoming transfer of EGP 1,250 from Ahmed.',
    date: Date.now(),
  }, PAYMENT_METHODS);
  assert.equal(incoming.type, 'income');
  assert.equal(incoming.amount, 1250);

  const outgoing = parseBankSms({
    id: 'en_3',
    address: 'InstaPay',
    body: 'Outgoing transfer of EGP 800 to Mohamed.',
    date: Date.now(),
  }, PAYMENT_METHODS);
  assert.equal(outgoing.type, 'expense');
  assert.equal(outgoing.amount, 800);

  const transferTo = parseBankSms({
    id: 'en_4',
    address: 'NBE',
    body: 'Transfer of EGP 350 to Ali completed.',
    date: Date.now(),
  }, PAYMENT_METHODS);
  assert.equal(transferTo.type, 'expense');
  assert.equal(transferTo.amount, 350);

  const transferFrom = parseBankSms({
    id: 'en_5',
    address: 'QNB',
    body: 'EGP 450.50 transferred from CIB account.',
    date: Date.now(),
  }, PAYMENT_METHODS);
  assert.equal(transferFrom.type, 'income');
  assert.equal(transferFrom.amount, 450.5);
});

test('4. Arabic SMS: outgoing/incoming transfers and OTP ignoring work accurately', () => {
  const outAr = parseBankSms({
    id: 'ar_1',
    address: 'البنك الأهلي',
    body: 'تم تحويل مبلغ 600 جنيه إلى حساب آخر بنجاح.',
    date: Date.now(),
  }, PAYMENT_METHODS);
  assert.equal(outAr.type, 'expense');
  assert.equal(outAr.amount, 600);

  const inAr = parseBankSms({
    id: 'ar_2',
    address: 'انستاباي',
    body: 'تم إضافة مبلغ 2,500 جنيه تحويل وارد إلى حسابك.',
    date: Date.now(),
  }, PAYMENT_METHODS);
  assert.equal(inAr.type, 'income');
  assert.equal(inAr.amount, 2500);

  const otp = parseBankSms({
    id: 'otp_1',
    address: 'CIB',
    body: 'Your OTP verification code is 123456. Do not share.',
    date: Date.now(),
  }, PAYMENT_METHODS);
  assert.equal(otp, null);
});

test('5. Never guesses credit card from bank name alone; getStartOfDayMs returns local midnight', () => {
  const ambiguousArab = parseBankSms({
    id: 'amb_1',
    address: 'ArabBank',
    body: 'تم خصم مبلغ 500 جنيه من حسابك.',
    date: Date.now(),
  }, PAYMENT_METHODS);
  assert.ok(ambiguousArab);
  assert.equal(ambiguousArab.paymentMethod, null);

  const explicitArabCredit = detectSmsPaymentMethod({
    address: 'ArabBank',
    body: 'Purchase EGP 250 on your Arab Bank credit card.',
  }, PAYMENT_METHODS);
  assert.equal(explicitArabCredit, 'cc_ar');

  const explicitCaCredit = detectSmsPaymentMethod({
    address: 'CreditAgricole',
    body: 'تم الشراء بمبلغ 400 جنيه على كارت ائتمان كريدي أجريكول.',
  }, PAYMENT_METHODS);
  assert.equal(explicitCaCredit, 'cc_ca');

  const explicitDebit = detectSmsPaymentMethod({
    address: 'InstaPay',
    body: 'Outgoing transfer of EGP 300 via InstaPay.',
  }, PAYMENT_METHODS);
  assert.equal(explicitDebit, 'dc');

  const midDay = new Date(2026, 11, 29, 15, 42, 18, 999).getTime();
  const start = new Date(getStartOfDayMs(midDay));
  assert.equal(start.getFullYear(), 2026);
  assert.equal(start.getMonth(), 11);
  assert.equal(start.getDate(), 29);
  assert.equal(start.getHours(), 0);
  assert.equal(start.getMinutes(), 0);
  assert.equal(start.getSeconds(), 0);
  assert.equal(start.getMilliseconds(), 0);
});
