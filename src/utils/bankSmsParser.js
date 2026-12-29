/**
 * Pure, dependency-free Arabic & English Bank SMS parser for Masrofy.
 * - Treats any "كشف حساب" / statement message as alert-only (amount: null, NO add/delete suggestion).
 * - Detects "تم اصدار كشف حساب" / statement issued messages and flags a 55-day grace period alert.
 * - Handles Arabic & English bank messages including: credited, outgoing, incoming, transfer.
 */

export const BANK_SENDER_KEYWORDS = [
  'nbe', 'alahly', 'ahly', 'cib', 'qnb', 'arabbank', 'arab', 'creditagricole',
  'agricole', 'misr', 'banquemisr', 'bm', 'adib', 'fab', 'hsbc', 'alexbank',
  'cairobank', 'instapay', 'fawry', 'vodafone', 'vf-cash', 'orange', 'etisalat',
  'valu', 'sympl', 'souhoola', 'halan', 'bank', 'card', 'visa', 'mastercard',
  'بنك', 'الأهلي', 'الاهلي', 'العربي', 'اجريكول', 'أجريكول', 'انستاباي', 'فوري', 'فاليو',
];

export const EXPENSE_KEYWORDS = [
  'خصم', 'تم خصم', 'سحب', 'تم سحب', 'شراء', 'تم الشراء', 'دفع', 'سداد', 'مدفوعات',
  'تحويل صادر', 'معاملة خصم', 'مشتريات', 'عمولة', 'رسوم',
  'تم تحويل مبلغ', 'تم التحويل الي', 'تحويل الي', 'تحويل لـ', 'حولت مبلغ',
  'debit', 'debited', 'purchase', 'purchased', 'withdrawn', 'withdrawal',
  'payment', 'paid', 'spent', 'charged', 'pos transaction', 'txn', 'deducted',
  'outgoing', 'outgoing transfer', 'ipn outgoing', 'transfer to', 'transferred to', 'sent to',
];

export const INCOME_KEYWORDS = [
  'إيداع', 'ايداع', 'تم إيداع', 'تم ايداع', 'إضافة', 'اضافة', 'تم إضافة', 'تم اضافة',
  'اضيف', 'أضيف', 'تحويل وارد', 'راتب', 'مرتب', 'استرداد', 'رد مبلغ', 'عائد', 'أرباح', 'ارباح',
  'تم استلام', 'استلمت مبلغ', 'تحويل من',
  'credit', 'credited', 'has been credited', 'credited to', 'credited with',
  'deposit', 'deposited', 'received', 'received from', 'refund', 'salary',
  'incoming', 'incoming transfer', 'ipn incoming', 'transfer from', 'transferred from',
  'added to your account',
];

export const normalizeDigits = (str = '') =>
  String(str)
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));

export const normalizeArabicForSms = (str = '') =>
  normalizeDigits(str)
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

/**
 * Returns true when an SMS is a bank account/card statement ("كشف حساب" / statement).
 * These messages must NEVER suggest adding an expense amount.
 */
export const isStatementSms = (rawBody = '') => {
  const norm = normalizeArabicForSms(rawBody);
  return /(?:كشف\s*(?:ال)?حساب|account\s+statement|card\s+statement|credit\s+card\s+statement|monthly\s+statement|e-?statement)/i.test(
    norm
  );
};

/**
 * Returns true when an SMS specifically announces that a statement has been issued
 * (e.g. "تم اصدار كشف حساب ..."), qualifying for the 55-day grace period reminder.
 */
export const isStatementIssuedSms = (rawBody = '') => {
  const norm = normalizeArabicForSms(rawBody);
  return /(?:تم\s+اصدار\s+كشف(?:\s+(?:ال)?حساب)?|صدر\s+كشف\s+(?:ال)?حساب|اصدار\s+كشف\s+(?:ال)?حساب|statement\s+(?:has\s+been\s+|is\s+)?issued|new\s+statement\s+issued|your\s+statement\s+is\s+ready)/i.test(
    norm
  );
};

export const isLikelyBankSms = (sms) => {
  const sender = normalizeArabicForSms(sms?.address || '');
  const body = normalizeArabicForSms(sms?.body || '');
  if (!body || body.length < 10) return false;

  // Statement messages should always be recognized as bank alerts
  if (isStatementSms(body)) return true;

  // Ignore OTP / verification messages without transaction verbs
  if (
    /(otp|verification code|كود التحقق|رمز التحقق|لا تشارك)/i.test(body) &&
    !/(خصم|شراء|ايداع|purchase|debited|credited|outgoing|incoming|transfer)/i.test(body)
  ) {
    return false;
  }

  const hasBankSender = BANK_SENDER_KEYWORDS.some((k) => sender.includes(normalizeArabicForSms(k)));
  const hasBankBody =
    hasBankSender ||
    /(egp|ج\.م|جنيه|حساب|كارت|بطاقه|card|account|balance|الرصيد|رصيدك|instapay|انستاباي|credited|outgoing|incoming|transfer|تحويل)/i.test(
      body
    );
  return hasBankBody;
};

export const extractSmsAmount = (rawBody = '') => {
  const body = normalizeDigits(rawBody);
  const patterns = [
    /(?:EGP|LE|L\.E\.?|ج\.?م\.?|جنيه(?:\s*مصري)?)\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)/i,
    /([0-9]+(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)\s*(?:EGP|LE|L\.E\.?|ج\.?م\.?|جنيه)/i,
    /(?:مبلغ|بمبلغ|amount|amt)\s*[:\-]?\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)/i,
  ];
  for (const re of patterns) {
    const m = body.match(re);
    if (m && m[1]) {
      const val = parseFloat(m[1].replace(/,/g, ''));
      if (Number.isFinite(val) && val > 0) return val;
    }
  }
  return null;
};

export const getStartOfDayMs = (ts = Date.now()) => {
  const d = new Date(Number(ts) || Date.now());
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime();
};

/**
 * Only suggests a specific payment method when the SMS is UNAMBIGUOUS.
 * NEVER guesses a credit card (cc_ar / cc_ca) solely from a bank name like "ArabBank"
 * because the user may have both a debit account and a credit card at the same bank.
 */
export const detectSmsPaymentMethod = (sms, paymentMethods = []) => {
  const hay = normalizeArabicForSms(`${sms?.address || ''} ${sms?.body || ''}`);
  const hasExplicitCredit =
    /(?:credit\s*card|cc\b|كريدت|كريديت|ائتمان|بطاقه\s*ائتمان|كارت\s*ائتمان|بطاقه\s*المشتريات|كارت\s*المشتريات|كارت\s*مشتريات)/i.test(
      hay
    );
  const hasExplicitDebit =
    /(?:debit|current\s*account|savings?\s*account|instapay|ipn\b|حساب\s*جاري|الحساب\s*الجاري|حساب\s*بنكي|خصم\s*مباشر|ديبيت|ديبت|انستاباي|انستا\s*باي)/i.test(
      hay
    );

  // Explicit credit card match ONLY when message actually says credit card
  if (hasExplicitCredit) {
    if (/arab\s*bank|البنك العربي|العربي/i.test(hay)) return 'cc_ar';
    if (/agricole|كريدي|اجريكول/i.test(hay)) return 'cc_ca';
    return null;
  }

  // Explicit debit / current account / InstaPay match
  if (hasExplicitDebit) {
    if (Array.isArray(paymentMethods)) {
      const matchedDebit = paymentMethods.find((pm) => {
        if (pm.isCredit || pm.accountType === 'credit' || String(pm.id || '').startsWith('cc_')) {
          return false;
        }
        const names = [pm.bankName, pm.shortNameAr, pm.nameAr, pm.name]
          .filter(Boolean)
          .map((n) => normalizeArabicForSms(n));
        return names.some((n) => n.length >= 3 && hay.includes(n));
      });
      if (matchedDebit) return matchedDebit.id;
    }
    return 'dc';
  }

  // Ambiguous bank SMS (no explicit debit/credit wording) -> force user to pick!
  return null;
};

export const detectSmsBankLabel = (sms, paymentMethods = []) => {
  const hay = normalizeArabicForSms(`${sms?.address || ''} ${sms?.body || ''}`);
  if (/arab\s*bank|البنك العربي|العربي/i.test(hay)) return 'البنك العربي';
  if (/agricole|كريدي|اجريكول/i.test(hay)) return 'كريدي أجريكول';
  if (/cib/i.test(hay)) return 'CIB';
  if (/qnb/i.test(hay)) return 'QNB';
  if (/nbe|alahly|ahly|الاهلي/i.test(hay)) return 'البنك الأهلي';
  if (/banquemisr|misr|بنك مصر/i.test(hay)) return 'بنك مصر';
  if (/hsbc/i.test(hay)) return 'HSBC';
  if (/fab/i.test(hay)) return 'FAB';
  if (/adib/i.test(hay)) return 'مصرف أبوظبي الإسلامي';
  if (/alexbank|بنك الاسكندريه/i.test(hay)) return 'بنك الإسكندرية';
  if (/cairobank|بنك القاهره/i.test(hay)) return 'بنك القاهرة';
  if (Array.isArray(paymentMethods)) {
    const matched = paymentMethods.find((pm) => {
      const names = [pm.bankName, pm.shortNameAr, pm.nameAr, pm.name]
        .filter(Boolean)
        .map((n) => normalizeArabicForSms(n));
      return names.some((n) => n.length >= 3 && hay.includes(n));
    });
    if (matched) return matched.shortNameAr || matched.nameAr || matched.bankName || matched.name;
  }
  return String(sms?.address || 'البنك').trim() || 'البنك';
};

export const parseBankSms = (sms, paymentMethods = []) => {
  if (!isLikelyBankSms(sms)) return null;

  const rawBody = String(sms.body || '').trim();
  const normBody = normalizeArabicForSms(rawBody);
  const ts = Number(sms.date) || Date.now();
  const d = new Date(ts);
  const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
  const id = String(sms.id || `${sms.address}_${ts}`);
  const sender = String(sms.address || 'Bank');
  const paymentMethod = detectSmsPaymentMethod(sms, paymentMethods);
  const bankLabel = detectSmsBankLabel(sms, paymentMethods);

  // 1. Statement messages ("كشف حساب") are ALERT-ONLY — never suggest adding an amount!
  if (isStatementSms(rawBody)) {
    const issued = isStatementIssuedSms(rawBody);
    return {
      id,
      sender,
      body: rawBody,
      dateTs: ts,
      dateStr,
      amount: null,
      type: 'statement',
      isAlertOnly: true,
      gracePeriodDays: issued ? 55 : null,
      bankLabel,
      paymentMethod,
      note: '',
    };
  }

  const amount = extractSmsAmount(rawBody);
  if (!amount) return null;

  const isIncome = INCOME_KEYWORDS.some((k) => normBody.includes(normalizeArabicForSms(k)));
  const isExpense = EXPENSE_KEYWORDS.some((k) => normBody.includes(normalizeArabicForSms(k)));
  const isGenericTransfer = /\btransfer\b|تحويل/i.test(normBody);

  if (!isIncome && !isExpense && !isGenericTransfer) return null;

  let txType = 'expense';
  if (isIncome && !isExpense) {
    txType = 'income';
  } else if (isExpense && !isIncome) {
    txType = 'expense';
  } else if (isIncome && isExpense) {
    // Check explicit priority verbs (e.g. "credited" / "incoming" win over generic "transfer to")
    if (/(?:has been credited|\bcredited\b|\bincoming\b|تحويل وارد|تم ايداع|ايداع)/i.test(normBody) &&
        !/(?:\boutgoing\b|تحويل صادر|تم خصم|تم سحب|\bdebited\b|\bpurchased?\b)/i.test(normBody)) {
      txType = 'income';
    } else {
      txType = 'expense';
    }
  } else if (isGenericTransfer) {
    // Directional cues for standalone "transfer" / "تحويل"
    if (/(?:transfer\s+from|transferred\s+from|received\s+from|تحويل\s+من)/i.test(normBody)) {
      txType = 'income';
    } else {
      txType = 'expense';
    }
  }

  return {
    id,
    sender,
    body: rawBody,
    dateTs: ts,
    dateStr,
    amount,
    type: txType, // 'expense' | 'income'
    isAlertOnly: false,
    gracePeriodDays: null,
    bankLabel,
    paymentMethod,
    note: `${sender}: ${rawBody.slice(0, 60)}`,
  };
};
