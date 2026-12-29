import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules, PermissionsAndroid, Platform } from 'react-native';
import {
  getStartOfDayMs,
  normalizeDigits,
  normalizeArabicForSms,
  isStatementSms,
  isStatementIssuedSms,
  isLikelyBankSms,
  extractSmsAmount,
  detectSmsPaymentMethod,
  detectSmsBankLabel,
  parseBankSms,
} from './bankSmsParser';

export const BANK_SMS_ENABLED_KEY = '@masrofy_bank_sms_enabled_v1';
export const BANK_SMS_ENABLED_AT_KEY = '@masrofy_bank_sms_enabled_at_v1';
export const BANK_SMS_PROMPTED_KEY = '@masrofy_bank_sms_prompted_v1';
export const BANK_SMS_PROCESSED_KEY = '@masrofy_bank_sms_processed_v1';

export {
  getStartOfDayMs,
  normalizeDigits,
  normalizeArabicForSms,
  isStatementSms,
  isStatementIssuedSms,
  isLikelyBankSms,
  extractSmsAmount,
  detectSmsPaymentMethod,
  detectSmsBankLabel,
  parseBankSms,
};

export const isBankSmsEnabled = async () => {
  try {
    const val = await AsyncStorage.getItem(BANK_SMS_ENABLED_KEY);
    return val === '1';
  } catch {
    return false;
  }
};

export const getBankSmsEnabledAt = async () => {
  try {
    const raw = await AsyncStorage.getItem(BANK_SMS_ENABLED_AT_KEY);
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
    // Existing users upgrading from older versions without a stored activation day:
    // initialize to the start of today so old historical SMS stop appearing.
    const todayStart = getStartOfDayMs(Date.now());
    await AsyncStorage.setItem(BANK_SMS_ENABLED_AT_KEY, String(todayStart));
    return todayStart;
  } catch {
    return getStartOfDayMs(Date.now());
  }
};

export const setBankSmsEnabled = async (enabled) => {
  try {
    await AsyncStorage.setItem(BANK_SMS_ENABLED_KEY, enabled ? '1' : '0');
    if (enabled) {
      const startOfDay = getStartOfDayMs(Date.now());
      await AsyncStorage.setItem(BANK_SMS_ENABLED_AT_KEY, String(startOfDay));
    } else {
      await AsyncStorage.removeItem(BANK_SMS_ENABLED_AT_KEY);
    }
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

/**
 * Prompts the user ONCE on first install/launch for READ_SMS permission.
 * If granted, automatically enables Bank SMS reading starting from today.
 */
export const ensureFirstLaunchSmsPermission = async () => {
  if (Platform.OS !== 'android') return { granted: false, prompted: false };
  try {
    const alreadyPrompted = await AsyncStorage.getItem(BANK_SMS_PROMPTED_KEY);
    if (alreadyPrompted === '1') {
      const hasPerm = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_SMS);
      return { granted: hasPerm, prompted: false };
    }
    await AsyncStorage.setItem(BANK_SMS_PROMPTED_KEY, '1');
    const granted = await requestSmsPermission();
    if (granted) {
      await setBankSmsEnabled(true);
    }
    return { granted, prompted: true };
  } catch {
    return { granted: false, prompted: false };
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
    const enabledAtMs = await getBankSmsEnabledAt();
    const lookbackStartMs = Date.now() - lookbackDays * 86400000;
    const sinceMs = Math.max(lookbackStartMs, enabledAtMs);
    const rawMessages = await mod.readRecentBankSms(sinceMs, 60);
    if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
      return { items: [] };
    }
    const processed = await loadProcessedSmsIds();
    const detected = [];
    for (const msg of rawMessages) {
      const msgTs = Number(msg?.date) || 0;
      if (msgTs > 0 && msgTs < sinceMs) continue;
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
