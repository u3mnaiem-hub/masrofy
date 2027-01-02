import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import {
  UBER_PACKAGE,
  UBER_EXPENSE_CATEGORY_ID,
  UBER_EXPENSE_PAYMENT_METHOD,
  formatUberDate,
  formatUberTime,
  formatUberTimeArabic,
  isDuplicateUberExpense,
  mergePendingTrips,
} from './uberParser';

export const UBER_PENDING_TRIPS_KEY = '@masrofy_uber_pending_trips_v1';
export const UBER_LOGGED_EXPENSES_KEY = '@masrofy_uber_logged_expenses_v1';
export const UBER_PERMISSION_PROMPTED_KEY = '@masrofy_uber_permission_prompted_v1';
export const UBER_QUIET_CHANNEL_ID = 'masrofy_uber_quiet_reminder';

export {
  UBER_PACKAGE,
  UBER_EXPENSE_CATEGORY_ID,
  UBER_EXPENSE_PAYMENT_METHOD,
  formatUberDate,
  formatUberTime,
  formatUberTimeArabic,
};

const getNative = () => (Platform.OS === 'android' ? NativeModules.VoiceInputModule : null);

export const isUberNotificationAccessEnabled = async () => {
  const mod = getNative();
  if (!mod || typeof mod.isNotificationListenerEnabled !== 'function') return false;
  try {
    return Boolean(await mod.isNotificationListenerEnabled());
  } catch {
    return false;
  }
};

export const openUberNotificationSettings = async () => {
  const mod = getNative();
  if (!mod || typeof mod.openNotificationListenerSettings !== 'function') return false;
  try {
    return Boolean(await mod.openNotificationListenerSettings());
  } catch {
    return false;
  }
};

export const hasPromptedUberPermission = async () => {
  try {
    return (await AsyncStorage.getItem(UBER_PERMISSION_PROMPTED_KEY)) === '1';
  } catch {
    return false;
  }
};

export const markUberPermissionPrompted = async () => {
  try {
    await AsyncStorage.setItem(UBER_PERMISSION_PROMPTED_KEY, '1');
  } catch {}
};

export const loadPendingUberTrips = async () => {
  try {
    const raw = await AsyncStorage.getItem(UBER_PENDING_TRIPS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const savePendingUberTrips = async (trips = []) => {
  try {
    await AsyncStorage.setItem(UBER_PENDING_TRIPS_KEY, JSON.stringify(Array.isArray(trips) ? trips : []));
  } catch {}
};

const loadLoggedUberHistory = async () => {
  try {
    const raw = await AsyncStorage.getItem(UBER_LOGGED_EXPENSES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const saveLoggedUberHistory = async (items = []) => {
  try {
    const trimmed = (Array.isArray(items) ? items : []).slice(-120);
    await AsyncStorage.setItem(UBER_LOGGED_EXPENSES_KEY, JSON.stringify(trimmed));
  } catch {}
};

/**
 * Syncs events captured by native UberNotificationListenerService (com.ubercab only):
 * - Auto-logs Uber notifications containing a clear amount as Cash / Transport expenses (deduplicated).
 * - Merges pending trips without an amount into local AsyncStorage (deduplicated).
 */
export const syncUberEventsFromNative = async (addTransactionFn) => {
  const mod = getNative();
  let existingPending = await loadPendingUberTrips();
  if (!mod || typeof mod.getUberStoredEvents !== 'function') {
    return { autoLoggedCount: 0, pendingTrips: existingPending };
  }

  try {
    const stored = await mod.getUberStoredEvents();
    const nativeAuto = Array.isArray(stored?.autoExpenses) ? stored.autoExpenses : [];
    const nativePending = Array.isArray(stored?.pendingTrips) ? stored.pendingTrips : [];

    let autoLoggedCount = 0;
    if (nativeAuto.length > 0 && typeof addTransactionFn === 'function') {
      const loggedHistory = await loadLoggedUberHistory();
      const consumedIds = [];
      const newHistory = [...loggedHistory];

      for (const item of nativeAuto) {
        if (!item?.id) continue;
        consumedIds.push(item.id);
        const amount = Number(item.amount) || 0;
        if (amount <= 0) continue;
        if (isDuplicateUberExpense(item, newHistory)) continue;

        const ts = Number(item.timestampMs) || Date.now();
        const dateStr = item.dateStr || formatUberDate(ts);
        const timeStr = item.timeStr || formatUberTime(ts);

        await addTransactionFn({
          type: 'expense',
          amount,
          categoryId: UBER_EXPENSE_CATEGORY_ID,
          paymentMethod: UBER_EXPENSE_PAYMENT_METHOD,
          note: `أوبر (${timeStr})`,
          date: dateStr,
        });

        newHistory.push({ id: item.id, amount, timestampMs: ts });
        autoLoggedCount += 1;
      }

      await saveLoggedUberHistory(newHistory);
      if (consumedIds.length > 0 && typeof mod.consumeUberAutoExpenses === 'function') {
        await mod.consumeUberAutoExpenses(consumedIds);
      }
    }

    if (nativePending.length > 0) {
      existingPending = mergePendingTrips(existingPending, nativePending);
      await savePendingUberTrips(existingPending);
    }

    return { autoLoggedCount, pendingTrips: existingPending };
  } catch (e) {
    console.log('syncUberEventsFromNative error:', e?.message);
    return { autoLoggedCount: 0, pendingTrips: existingPending };
  }
};

export const removePendingUberTripById = async (tripId) => {
  const current = await loadPendingUberTrips();
  const next = current.filter((t) => t && t.id !== tripId);
  await savePendingUberTrips(next);

  const mod = getNative();
  if (mod && typeof mod.removeUberPendingTrip === 'function') {
    try {
      await mod.removeUberPendingTrip(String(tripId));
    } catch {}
  }

  if (next.length === 0) {
    await clearQuietUberNotification();
  }
  return next;
};

export const clearQuietUberNotification = async () => {
  const mod = getNative();
  if (mod && typeof mod.clearUberPendingNotification === 'function') {
    try {
      await mod.clearUberPendingNotification();
    } catch {}
  }
};

/**
 * Shows a single quiet, non-intrusive notification reminding the user
 * to enter the amount for pending Uber trips.
 * Tapping it opens the "رحلات أوبر المستنية" screen directly.
 */
export const showQuietUberPendingNotification = async (pendingCount = 0) => {
  if (!pendingCount || pendingCount <= 0) return false;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(UBER_QUIET_CHANNEL_ID, {
        name: 'تذكير رحلات أوبر المستنية',
        description: 'إشعار هادي بدون صوت لتذكيرك بإدخال مبلغ رحلة أوبر المستنية',
        importance: Notifications.AndroidImportance.LOW,
        enableVibrate: false,
        sound: null,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      });
    }

    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return false;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'مصروفي • رحلة أوبر',
        body: 'عندك رحلة أوبر مستنية، حط المبلغ',
        sound: false,
        data: { screen: 'uber_pending' },
        ...(Platform.OS === 'android' ? { channelId: UBER_QUIET_CHANNEL_ID } : {}),
      },
      trigger: null,
    });
    return true;
  } catch (e) {
    console.log('showQuietUberPendingNotification info:', e?.message);
    return false;
  }
};
