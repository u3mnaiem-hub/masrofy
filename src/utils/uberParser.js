export const UBER_PACKAGE = 'com.ubercab';
export const UBER_EXPENSE_CATEGORY_ID = 'trns';
export const UBER_EXPENSE_PAYMENT_METHOD = 'csh';
export const UBER_EXPENSE_DEDUP_WINDOW_MS = 15 * 60 * 1000;
export const UBER_PENDING_DEDUP_WINDOW_MS = 20 * 60 * 1000;

export const normalizeUberDigits = (input = '') => {
  return String(input)
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, '.')
    .replace(/٬/g, ',');
};

const parseCleanNumber = (raw) => {
  let s = String(raw || '').trim();
  if (!s) return null;
  if (s.includes(',') && s.includes('.')) {
    s = s.replace(/,/g, '');
  } else if (s.includes(',')) {
    const lastComma = s.lastIndexOf(',');
    const after = s.length - lastComma - 1;
    s = after === 3 ? s.replace(/,/g, '') : s.replace(',', '.');
  }
  const value = parseFloat(s);
  if (!Number.isFinite(value) || value <= 0 || value > 50000) return null;
  return Math.round(value * 100) / 100;
};

const CURRENCY_FIRST_RE = /(?:EGP|L\.?E\.?|EG\.?|ج\.?م\.?|جنيه|جنية)\s*([0-9]+(?:[.,][0-9]{1,3})*)/i;
const AMOUNT_FIRST_RE = /([0-9]+(?:[.,][0-9]{1,3})*)\s*(?:EGP|L\.?E\.?|EG\.?|ج\.?م\.?|جنيه|جنية)/i;

export const extractUberAmount = (rawText = '') => {
  const normalized = normalizeUberDigits(rawText);
  const m1 = normalized.match(CURRENCY_FIRST_RE);
  if (m1 && m1[1]) {
    const val = parseCleanNumber(m1[1]);
    if (val !== null) return val;
  }
  const m2 = normalized.match(AMOUNT_FIRST_RE);
  if (m2 && m2[1]) {
    const val = parseCleanNumber(m2[1]);
    if (val !== null) return val;
  }
  return null;
};

const PAYMENT_KEYWORDS = [
  'pay your driver',
  'pay driver',
  'pay cash',
  'cash trip',
  'please pay',
  'trip completed',
  'trip complete',
  'thanks for riding',
  'thank you for riding',
  'rate your driver',
  'rate your trip',
  'how was your ride',
  'how was your trip',
  'ride complete',
  'your receipt',
  'fare',
  'ادفع للسائق',
  'ادفع للكابتن',
  'الدفع للسائق',
  'دفع نقدي',
  'كاش',
  'انتهت الرحلة',
  'انتهت رحلتك',
  'قيم رحلتك',
  'تقييم السائق',
  'تقييم الكابتن',
  'شكراً لاستخدامك',
  'شكرا لاستخدامك',
  'فاتورة الرحلة',
  'أجرة الرحلة',
];

export const isUberPaymentPrompt = (rawText = '') => {
  const lower = String(rawText || '').toLowerCase();
  return PAYMENT_KEYWORDS.some((kw) => lower.includes(kw));
};

export const formatUberDate = (timestampMs) => {
  const d = new Date(timestampMs || Date.now());
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const formatUberTime = (timestampMs) => {
  const d = new Date(timestampMs || Date.now());
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
};

export const formatUberTimeArabic = (timeStr = '', isArabic = true) => {
  if (!timeStr || !timeStr.includes(':')) return timeStr || '';
  const [hhRaw, mmRaw] = timeStr.split(':');
  const hh = parseInt(hhRaw, 10);
  const mm = String(mmRaw || '00').padStart(2, '0');
  if (!Number.isFinite(hh)) return timeStr;
  const isPm = hh >= 12;
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  const suffix = isArabic ? (isPm ? 'م' : 'ص') : (isPm ? 'PM' : 'AM');
  return `${h12}:${mm} ${suffix}`;
};

/**
 * Classifies an incoming Android notification.
 * Strictly ignores any package other than `com.ubercab`.
 */
export const classifyUberNotification = ({ packageName, title = '', text = '', bigText = '', subText = '', postTime } = {}) => {
  if (packageName !== UBER_PACKAGE) return null;
  const combined = [title, bigText, text, subText].filter(Boolean).join(' ').trim();
  if (!combined) return null;

  const ts = Number(postTime) > 0 ? Number(postTime) : Date.now();
  const dateStr = formatUberDate(ts);
  const timeStr = formatUberTime(ts);
  const amount = extractUberAmount(combined);

  if (amount !== null && amount > 0) {
    return {
      kind: 'expense',
      id: `uber_exp_${ts}_${Math.round(amount * 100)}`,
      amount,
      timestampMs: ts,
      dateStr,
      timeStr,
      categoryId: UBER_EXPENSE_CATEGORY_ID,
      paymentMethod: UBER_EXPENSE_PAYMENT_METHOD,
      note: `أوبر (${timeStr})`,
      rawSnippet: combined.slice(0, 120),
    };
  }

  if (isUberPaymentPrompt(combined)) {
    return {
      kind: 'pending',
      id: `uber_pend_${ts}`,
      timestampMs: ts,
      dateStr,
      timeStr,
    };
  }

  return null;
};

/**
 * Deduplicates an incoming auto-logged Uber expense against already recorded ones.
 */
export const isDuplicateUberExpense = (candidate, existingRecords = []) => {
  if (!candidate || typeof candidate.amount !== 'number') return true;
  const ts = Number(candidate.timestampMs) || 0;
  for (const item of existingRecords) {
    if (!item) continue;
    if (candidate.id && item.id && candidate.id === item.id) return true;
    const prevAmt = Number(item.amount) || 0;
    const prevTs = Number(item.timestampMs) || 0;
    if (Math.abs(prevAmt - candidate.amount) < 0.01 && Math.abs(ts - prevTs) <= UBER_EXPENSE_DEDUP_WINDOW_MS) {
      return true;
    }
  }
  return false;
};

/**
 * Merges incoming pending trips with existing ones, preventing duplicates for the same ride.
 */
export const mergePendingTrips = (existingTrips = [], incomingTrips = []) => {
  const result = Array.isArray(existingTrips) ? [...existingTrips] : [];
  for (const inc of incomingTrips || []) {
    if (!inc || !inc.id) continue;
    const incTs = Number(inc.timestampMs) || 0;
    const isDup = result.some((t) => {
      if (!t) return false;
      if (t.id === inc.id) return true;
      const tTs = Number(t.timestampMs) || 0;
      return Math.abs(incTs - tTs) <= UBER_PENDING_DEDUP_WINDOW_MS;
    });
    if (!isDup) {
      result.push({
        id: String(inc.id),
        timestampMs: incTs,
        dateStr: inc.dateStr || formatUberDate(incTs),
        timeStr: inc.timeStr || formatUberTime(incTs),
      });
    }
  }
  return result.sort((a, b) => (Number(b.timestampMs) || 0) - (Number(a.timestampMs) || 0));
};
