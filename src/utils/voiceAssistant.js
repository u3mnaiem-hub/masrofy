import { NativeModules, NativeEventEmitter, PermissionsAndroid, Platform, Alert, Linking } from 'react-native';
import {
  BUDGET_BLINK_THRESHOLD_PERCENT,
  BUDGET_BLINK_DURATION_MS,
  shouldBlinkBudgetPercentage,
  isBudgetPercentageAboveThreshold,
  VOICE_RECOGNITION_CONFIG,
  normalizeArabicText,
  extractAmountFromText,
  startsWithAmountOrNumber,
  parseSpokenExpense,
  matchCategoryFromText,
  getSelectableExpenseCategories,
  createSmartVoiceDraft,
  processSmartVoiceTurn,
  handleSmartVoiceSilence,
  buildSmartVoiceConfirmation,
  buildQuestionForSlot,
  createDoubleSaveGuard,
  getCreditCardsList,
  getBankAccountsList,
  matchCreditCardFromText,
  matchBankAccountFromText,
} from './smartVoiceFlow';

let Speech = null;
try {
  Speech = require('expo-speech');
} catch (e) {
  console.log('expo-speech not available in current environment:', e);
}

const VoiceInputNative = NativeModules.VoiceInputModule || null;
const voiceEmitter = VoiceInputNative ? new NativeEventEmitter(VoiceInputNative) : null;

export {
  BUDGET_BLINK_THRESHOLD_PERCENT,
  BUDGET_BLINK_DURATION_MS,
  shouldBlinkBudgetPercentage,
  isBudgetPercentageAboveThreshold,
  VOICE_RECOGNITION_CONFIG,
  normalizeArabicText,
  extractAmountFromText,
  startsWithAmountOrNumber,
  parseSpokenExpense,
  matchCategoryFromText,
  getSelectableExpenseCategories,
  createSmartVoiceDraft,
  processSmartVoiceTurn,
  handleSmartVoiceSilence,
  buildSmartVoiceConfirmation,
  buildQuestionForSlot,
  createDoubleSaveGuard,
  getCreditCardsList,
  getBankAccountsList,
  matchCreditCardFromText,
  matchBankAccountFromText,
};

/**
 * Checks if native Android speech recognition is available.
 */
export const isVoiceInputAvailable = async () => {
  if (Platform.OS !== 'android' || !VoiceInputNative) return false;
  try {
    return await VoiceInputNative.isAvailable();
  } catch {
    return false;
  }
};

/**
 * Requests RECORD_AUDIO permission safely, guiding the user to App Settings if permanently denied/revoked.
 */
const ensureMicrophonePermission = async (message) => {
  if (Platform.OS !== 'android') return false;
  const already = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
  if (already) return true;

  const granted = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
    {
      title: 'صلاحية الميكروفون',
      message: message || 'يحتاج تطبيق مصروفي إلى الميكروفون للاستماع إلى أوامرك الصوتية.',
      buttonPositive: 'سماح',
      buttonNegative: 'إلغاء',
    }
  );

  if (granted === PermissionsAndroid.RESULTS.GRANTED) {
    return true;
  }

  if (granted === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
    Alert.alert(
      'صلاحية الميكروفون مقفولة',
      'تم رفض إذن الميكروفون من قبل. افتح إعدادات التطبيق وفعّل الميكروفون عشان المساعد الصوتي يسمعك.',
      [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'فتح الإعدادات', onPress: () => Linking.openSettings().catch(() => {}) },
      ]
    );
  }
  return false;
};

/**
 * Prompts once on first launch for RECORD_AUDIO permission if not yet granted.
 */
export const ensureFirstLaunchMicPermission = async () => {
  if (Platform.OS !== 'android') return false;
  try {
    const already = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
    if (already) return true;
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      {
        title: 'صلاحية الميكروفون',
        message: 'يحتاج تطبيق مصروفي إلى صلاحية الميكروفون للاستماع إلى أوامرك الصوتية وتسجيل المصروفات بالصوت.',
        buttonPositive: 'سماح',
        buttonNegative: 'لاحقاً',
      }
    );
    return result === PermissionsAndroid.RESULTS.GRANTED;
  } catch {
    return false;
  }
};

/**
 * Requests RECORD_AUDIO permission and starts native SpeechRecognizer.
 */
export const startNativeVoiceListening = async (languageCode = VOICE_RECOGNITION_CONFIG.LOCALE_PRIMARY) => {
  if (Platform.OS !== 'android' || !VoiceInputNative) {
    throw new Error('Native voice input is only supported on Android builds');
  }

  const ok = await ensureMicrophonePermission(
    'يحتاج تطبيق مصروفي إلى الميكروفون للاستماع إلى أوامر إدخال المصروفات بالصوت.'
  );
  if (!ok) {
    throw new Error('تم رفض صلاحية الميكروفون');
  }

  return await VoiceInputNative.startListening(languageCode);
};

/**
 * Clean 1-shot speech listening (no silence loop restarts/beeps) — ideal for fast voice queries & commands.
 */
export const startSingleShotVoiceListening = async (languageCode = VOICE_RECOGNITION_CONFIG.LOCALE_PRIMARY) => {
  if (Platform.OS !== 'android' || !VoiceInputNative) {
    throw new Error('Native voice input is only supported on Android builds');
  }

  const ok = await ensureMicrophonePermission(
    'يحتاج تطبيق مصروفي إلى الميكروفون للاستماع إلى أسئلتك وأوامرك الصوتية.'
  );
  if (!ok) {
    throw new Error('تم رفض صلاحية الميكروفون');
  }

  if (typeof VoiceInputNative.startSingleShotListening === 'function') {
    return await VoiceInputNative.startSingleShotListening(languageCode);
  }
  return await VoiceInputNative.startListening(languageCode);
};

export const stopNativeVoiceListening = async () => {
  if (!VoiceInputNative) return false;
  try {
    return await VoiceInputNative.stopListening();
  } catch {
    return false;
  }
};

export const finishNativeVoiceListening = async () => {
  if (!VoiceInputNative) return '';
  try {
    if (typeof VoiceInputNative.finishListening === 'function') {
      return await VoiceInputNative.finishListening();
    }
    await VoiceInputNative.stopListening();
    return '';
  } catch {
    return '';
  }
};

/**
 * Subscribes to native voice events: onReady, onPartial, onResult, onError, onEnd.
 * Returns an unsubscribe function.
 */
export const subscribeVoiceEvents = ({ onReady, onPartial, onResult, onError, onEnd } = {}) => {
  if (!voiceEmitter) return () => {};
  const subs = [];
  if (onReady) subs.push(voiceEmitter.addListener('VoiceInputReady', onReady));
  if (onPartial) subs.push(voiceEmitter.addListener('VoiceInputPartial', (e) => onPartial(e?.text || '')));
  if (onResult) subs.push(voiceEmitter.addListener('VoiceInputResult', (e) => onResult(e?.text || '')));
  if (onError) subs.push(voiceEmitter.addListener('VoiceInputError', (e) => onError(e || {})));
  if (onEnd) subs.push(voiceEmitter.addListener('VoiceInputEnd', onEnd));
  return () => {
    subs.forEach((s) => s.remove());
  };
};

let speechSeq = 0;
let pendingSpeakTimer = null;

/**
 * Speaks text using the device's native Android TTS engines (Samsung TTS -> Google TTS -> System Default)
 * with expo-speech fallback, waiting briefly after stopping SpeechRecognizer so audio focus is clean.
 */
export const speakText = (text, { language = 'ar', rate = 1.25, pitch = 1.0, onDone } = {}) => {
  const clean = String(text || '').trim();
  stopSpeech();
  const mySeq = speechSeq;

  if (!clean) {
    if (typeof onDone === 'function') onDone();
    return;
  }

  let doneCalled = false;
  const triggerDone = () => {
    if (!doneCalled) {
      doneCalled = true;
      if (typeof onDone === 'function') onDone();
    }
  };

  const runSpeak = async () => {
    if (speechSeq !== mySeq) return;

    if (Platform.OS === 'android' && VoiceInputNative) {
      if (typeof VoiceInputNative.speakWithSamsungTts === 'function') {
        try {
          const ok = await VoiceInputNative.speakWithSamsungTts(clean, language, rate);
          if (speechSeq !== mySeq) return;
          if (ok) {
            triggerDone();
            return;
          }
        } catch {}
      }

      if (typeof VoiceInputNative.speakWithGoogleTts === 'function') {
        try {
          const ok = await VoiceInputNative.speakWithGoogleTts(clean, language, true, rate);
          if (speechSeq !== mySeq) return;
          if (ok) {
            triggerDone();
            return;
          }
        } catch {}
      }

      if (typeof VoiceInputNative.speakWithDefaultTts === 'function') {
        try {
          const ok = await VoiceInputNative.speakWithDefaultTts(clean, language, rate);
          if (speechSeq !== mySeq) return;
          if (ok) {
            triggerDone();
            return;
          }
        } catch {}
      }
    }

    if (speechSeq !== mySeq) return;

    if (!Speech || !Speech.speak) {
      console.log('[VoiceAssistant] Speech engine not available:', clean);
      triggerDone();
      return;
    }

    try {
      Speech.speak(clean, {
        language: language === 'ar' ? 'ar-EG' : 'en-US',
        rate,
        pitch,
        onDone: triggerDone,
        onStopped: triggerDone,
        onError: triggerDone,
      });
    } catch (err) {
      console.warn('[VoiceAssistant] speak error:', err);
      triggerDone();
    }
  };

  pendingSpeakTimer = setTimeout(() => {
    pendingSpeakTimer = null;
    runSpeak();
  }, 110);
};

export const stopSpeech = () => {
  speechSeq += 1;
  if (pendingSpeakTimer) {
    clearTimeout(pendingSpeakTimer);
    pendingSpeakTimer = null;
  }
  if (Speech && Speech.stop) {
    try {
      Speech.stop();
    } catch {}
  }
  if (VoiceInputNative) {
    try { VoiceInputNative.stopSamsungTts?.(); } catch {}
    try { VoiceInputNative.stopGoogleTts?.(); } catch {}
    try { VoiceInputNative.stopDefaultTts?.(); } catch {}
  }
};
