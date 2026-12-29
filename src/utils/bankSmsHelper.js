import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules, PermissionsAndroid, Platform } from 'react-native';

export const BANK_SMS_ENABLED_KEY = '@masrofy_bank_sms_enabled_v1';
export const BANK_SMS_PROCESSED_KEY = '@masrofy_bank_sms_processed_v1';

const BANK_SENDER_KEYWORDS = [
  'nbe', 'alahly', 'ahly', 'cib', 'qnb', 'arabbank', 'arab', 'creditagricole',
  'agricole', 'misr', 'banquemisr', 'bm', 'adib', 'fab', 'hsbc', 'alexbank',
  'cairobank', 'instapay', 'fawry', 'vodafone', 'vf-cash', 'orange', 'etisalat',
  'valu', 'sympl', 'souhoola', 'halan', 'bank', 'card', 'visa', 'mastercard',
  'بنك', 'الأهلي', 'الاهلي', 'العربي', 'اجريكول', 'أجريكول', 'انستاباي', 'فوري', 'فاليو',
];

const EXPENSE_KEYWORDS = [
  'خصم', 'تم خصم', 'سحب', 'تم سحب', 'شراء', 'تم الشراء', 'دفع', 'سداد', 'مدفوعات',
  'تحويل صادر', 'معاملة خصم', 'مشتريات', 'عمولة', 'رسوم',
  'debit', 'debited', 'purchase', 'purchased', 'withdrawn', 'withdrawal',
  'payment', 'paid', 'spent', 'charged', 'pos transaction', 'txn', 'deducted',
];

const INCOME_KEYWORDS = [
  'إيداع', 'ايداع', 'تم إيداع', 'تم ايداع', 'إضافة', 'اضافة', 'تم إضافة', 'تم اضافة',
  'تحويل وارد', 'راتب', 'مرتب', 'استرداد', 'رد مبلغ', 'عائد', 'أرباح', 'ارباح',
  'credit', 'credited', 'deposit', 'deposited', 'received', 'refund', 'salary',
  'incoming', 'added to your account',
];

const normalizeDigits = (str = '') =>
  String(str)
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));

export const isLikelyBankSms = (sms) => {
  const sender = String(sms?.address || '').toLowerCase();
  const body = String(sms?.body || '').toLowerCase();
  if (!body || body.length < 10) return false;
  // Ignore OTP / verification messages without transaction verbs
  if (/(otp|verification code|كود التحقق|رمز التحقق|لا تشارك)/i.test(body) && !/(خصم|شراء|إيداع|ايداع|purchase|debited|credited)/i.test(body)) {
    return false;
  }
  const hasBankSender = BANK_SENDER_KEYWORDS.some((k) => sender.includes(k));
  const hasBankBody =
    hasBankSender ||
    /(egp|ج\.م|جنيه|حساب|كارت|بطاقة|card|account|balance|الرصيد|رصيدك|instapay|انستاباي)/i.test(body);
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

export const detectSmsPaymentMethod = (sms, paymentMethods = []) => {
  const hay = `${sms?.address || ''} ${sms?.body || ''}`.toLowerCase();
  if (/arab\s*bank|البنك العربي|العربي/i.test(hay)) return 'cc_ar';
  if (/agricole|كريدي|كريدى|اجريكول|أجريكول/i.test(hay)) return 'cc_ca';
  if (Array.isArray(paymentMethods)) {
    const matched = paymentMethods.find((pm) => {
      const names = [pm.bankName, pm.shortNameAr, pm.nameAr, pm.name]
        .filter(Boolean)
        .map((n) => String(n).toLowerCase());
      return names.some((n) => n.length >= 3 && hay.includes(n));
    });
    if (matched) return matched.id;
  }
  return 'dc';
};

export const parseBankSms = (sms, paymentMethods = []) => {
  if (!isLikelyBankSms(sms)) return null;
  const amount = extractSmsAmount(sms.body);
  if (!amount) return null;

  const lower = String(sms.body || '').toLowerCase();
  const isIncome = INCOME_KEYWORDS.some((k) => lower.includes(k.toLowerCase()));
  const isExpense = EXPENSE_KEYWORDS.some((k) => lower.includes(k.toLowerCase()));

  if (!isIncome && !isExpense) return null;

  // Prefer expense when both appear (e.g. "available balance credited" is rare, "purchase... card" is common)
  const txType = isIncome && !isExpense ? 'income' : 'expense';
  const paymentMethod = detectSmsPaymentMethod(sms, paymentMethods);
  const ts = Number(sms.date) || Date.now();
  const d = new Date(ts);
  const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;

  return {
    id: String(sms.id || `${sms.address}_${ts}`),
    sender: String(sms.address || 'Bank'),
    body: String(sms.body || '').trim(),
    dateTs: ts,
    dateStr,
    amount,
    type: txType, // 'expense' | 'income'
    paymentMethod,
    note: `${sms.address || 'Bank'}: ${String(sms.body || '').trim().slice(0, 60)}`,
  };
};

export const isBankSmsEnabled = async () => {
  try {
    const val = await AsyncStorage.getItem(BANK_SMS_ENABLED_KEY);
    return val === '1';
  } catch {
    return false;
  }
};

export const setBankSmsEnabled = async (enabled) => {
  try {
    await AsyncStorage.setItem(BANK_SMS_ENABLED_KEY, enabled ? '1' : '0');
    return true;
  } catch {
    return false;
  }
};

export const loadProcessedSmsIds = async () => {
  try {
    const raw = await AsyncStorage.getItem(BANK_SMS_PROCESSED_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
};

export const markSmsProcessed = async (ids = []) => {
  try {
    const current = await loadProcessedSmsIds();
    for (const id of ids) {
      if (id) current.add(String(id));
    }
    const trimmed = Array.from(current).slice(-300);
    await AsyncStorage.setItem(BANK_SMS_PROCESSED_KEY, JSON.stringify(trimmed));
  } catch {}
};

export const requestSmsPermission = async () => {
  if (Platform.OS !== 'android') return false;
  try {
    const already = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_SMS);
    if (already) return true;
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_SMS, {
      title: 'صلاحية قراءة رسائل البنوك',
      message:
        'يحتاج تطبيق مصروفي إلى إذن قراءة الرسائل للتعرف على رسائل البنوك فقط واقتراح تسجيلها كمصروف أو وارد بعد موافقتك.',
      buttonPositive: 'سماح',
      buttonNegative: 'إلغاء',
    });
    return result === PermissionsAndroid.RESULTS.GRANTED;
  } catch {
    return false;
  }
};

export const scanRecentBankSms = async (paymentMethods = [], lookbackDays = 7) => {
  if (Platform.OS !== 'android') return { items: [], permissionDenied: true };
  const mod = NativeModules.VoiceInputModule;
  if (!mod || typeof mod.readRecentBankSms !== 'function') {
    return { items: [], unavailable: true };
  }

  const granted = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_SMS);
  if (!granted) return { items: [], permissionDenied: true };

  try {
    const sinceMs = Date.now() - lookbackDays * 86400000;
    const rawMessages = await mod.readRecentBankSms(sinceMs, 60);
    if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
      return { items: [] };
    }
    const processed = await loadProcessedSmsIds();
    const detected = [];
    for (const msg of rawMessages) {
      const parsed = parseBankSms(msg, paymentMethods);
      if (parsed && !processed.has(parsed.id)) {
        detected.push(parsed);
      }
    }
    return { items: detected };
  } catch (e) {
    console.log('scanRecentBankSms error:', e?.message);
    return { items: [], error: e?.message };
  }
};
