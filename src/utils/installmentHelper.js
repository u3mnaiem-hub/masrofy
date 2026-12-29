import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

export const INSTALLMENTS_STORAGE_KEY = '@masrofy_installments_v1';
const INSTALLMENTS_CHANNEL_ID = 'masrofy-installment-reminders';

export const getMonthKey = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
};

export const getClampedDueDate = (year, monthIdx, dueDay) => {
  const maxDay = new Date(year, monthIdx + 1, 0).getDate();
  const safeDay = Math.max(1, Math.min(Number(dueDay) || 1, maxDay));
  return new Date(year, monthIdx, safeDay, 10, 0, 0, 0);
};

export const loadInstallments = async () => {
  try {
    const raw = await AsyncStorage.getItem(INSTALLMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.log('loadInstallments error:', e?.message);
    return [];
  }
};

export const saveInstallments = async (list) => {
  try {
    await AsyncStorage.setItem(INSTALLMENTS_STORAGE_KEY, JSON.stringify(Array.isArray(list) ? list : []));
    return true;
  } catch (e) {
    console.log('saveInstallments error:', e?.message);
    return false;
  }
};

/**
 * Returns status info for an installment item relative to `now`:
 * - isPaidThisMonth: boolean
 * - daysUntilDue: negative if overdue this month, 0 if due today, positive if upcoming
 * - dueDateThisMonth: Date
 * - nextDueDate: Date
 */
export const getInstallmentStatus = (item, now = new Date()) => {
  const curMonthKey = getMonthKey(now);
  const isPaidThisMonth = item?.lastPaidMonth === curMonthKey;
  const dueThisMonth = getClampedDueDate(now.getFullYear(), now.getMonth(), item?.dueDay || 1);

  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dueThisStart = new Date(
    dueThisMonth.getFullYear(),
    dueThisMonth.getMonth(),
    dueThisMonth.getDate()
  ).getTime();

  let targetDue = dueThisMonth;
  let daysUntilDue = Math.round((dueThisStart - todayStart) / 86400000);

  if (isPaidThisMonth) {
    const nextMonthIdx = now.getMonth() === 11 ? 0 : now.getMonth() + 1;
    const nextYear = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
    targetDue = getClampedDueDate(nextYear, nextMonthIdx, item?.dueDay || 1);
    const targetStart = new Date(targetDue.getFullYear(), targetDue.getMonth(), targetDue.getDate()).getTime();
    daysUntilDue = Math.round((targetStart - todayStart) / 86400000);
  }

  const isOverdue = !isPaidThisMonth && daysUntilDue < 0;
  const isDueToday = !isPaidThisMonth && daysUntilDue === 0;
  const lead = Number.isFinite(Number(item?.remindDaysBefore)) ? Number(item.remindDaysBefore) : 3;
  const isDueSoon = !isPaidThisMonth && daysUntilDue > 0 && daysUntilDue <= Math.max(lead, 1);

  return {
    isPaidThisMonth,
    daysUntilDue,
    isOverdue,
    isDueToday,
    isDueSoon,
    needsAttention: isOverdue || isDueToday || isDueSoon,
    targetDue,
    dueDateStr: `${targetDue.getFullYear()}-${String(targetDue.getMonth() + 1).padStart(2, '0')}-${String(
      targetDue.getDate()
    ).padStart(2, '0')}`,
  };
};

export const getUpcomingInstallments = (list = [], now = new Date(), fallbackDays = 5) => {
  return (Array.isArray(list) ? list : [])
    .filter((item) => item && item.active !== false)
    .map((item) => ({ ...item, status: getInstallmentStatus(item, now) }))
    .filter(
      (item) =>
        !item.status.isPaidThisMonth &&
        (item.status.needsAttention || item.status.daysUntilDue <= fallbackDays)
    )
    .sort((a, b) => a.status.daysUntilDue - b.status.daysUntilDue);
};

/**
 * Schedules Android/iOS local notifications for active loan/purchase installments.
 * Fires safely alongside existing CC notifications by cancelling only previously
 * scheduled installment IDs stored in AsyncStorage.
 */
const SCHEDULED_IDS_KEY = '@masrofy_installment_notif_ids_v1';

export const syncInstallmentNotifications = async (
  list = [],
  currency = { symbol: 'ج.م' },
  formatAmount = (n) => String(n),
  isArabic = true
) => {
  try {
    // Cancel only previous installment notifications so CC/daily reminders remain untouched
    try {
      const oldRaw = await AsyncStorage.getItem(SCHEDULED_IDS_KEY);
      if (oldRaw) {
        const oldIds = JSON.parse(oldRaw);
        if (Array.isArray(oldIds)) {
          for (const id of oldIds) {
            try {
              await Notifications.cancelScheduledNotificationAsync(id);
            } catch {}
          }
        }
      }
    } catch {}

    const active = (Array.isArray(list) ? list : []).filter((i) => i && i.active !== false);
    if (active.length === 0) {
      await AsyncStorage.setItem(SCHEDULED_IDS_KEY, '[]');
      return { scheduled: 0 };
    }

    if (Platform.OS === 'android') {
      try {
        await Notifications.setNotificationChannelAsync(INSTALLMENTS_CHANNEL_ID, {
          name: isArabic ? 'تذكير أقساط القروض والمشتريات' : 'Loan & Purchase Installment Reminders',
          description: isArabic
            ? 'تنبيهات بمواعيد استحقاق أقساط القروض والمشتريات المقسطة'
            : 'Reminders for upcoming loan and installment purchase due dates',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 300, 200, 300],
          lightColor: '#7C3AED',
          lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        });
      } catch {}
    }

    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return { scheduled: 0, granted: false };

    const now = new Date();
    const newIds = [];

    for (const item of active) {
      const st = getInstallmentStatus(item, now);
      const dueDate = st.targetDue;
      const leadDays = Math.max(0, Math.min(Number(item.remindDaysBefore ?? 3), 14));
      const kindLabelAr = item.kind === 'loan' ? 'قسط قرض' : 'قسط مشتريات';
      const kindLabelEn = item.kind === 'loan' ? 'Loan Installment' : 'Purchase Installment';
      const amtText = `${formatAmount(Number(item.amount) || 0)} ${currency?.symbol || ''}`.trim();

      // Schedule reminder `leadDays` before due date (if > 0) and on the due date itself
      const offsets = leadDays > 0 ? [leadDays, 0] : [0];
      for (const daysBefore of offsets) {
        const triggerDate = new Date(
          dueDate.getFullYear(),
          dueDate.getMonth(),
          dueDate.getDate() - daysBefore,
          10,
          0,
          0,
          0
        );
        if (triggerDate <= now) continue;

        const title = isArabic
          ? daysBefore === 0
            ? `📅 مصروفي • اليوم موعد ${kindLabelAr}: ${item.title}`
            : `⏰ مصروفي • باقي ${daysBefore} يوم على ${kindLabelAr}`
          : daysBefore === 0
          ? `📅 Masrofy • ${kindLabelEn} due today: ${item.title}`
          : `⏰ Masrofy • ${daysBefore}d left for ${kindLabelEn}`;

        const body = isArabic
          ? `${item.title} — المبلغ: ${amtText} (تاريخ الاستحقاق: ${st.dueDateStr})`
          : `${item.title} — Amount: ${amtText} (Due: ${st.dueDateStr})`;

        const notifId = await Notifications.scheduleNotificationAsync({
          content: {
            title,
            body,
            sound: 'default',
            priority: Notifications.AndroidNotificationPriority.MAX,
            ...(Platform.OS === 'android' ? { channelId: INSTALLMENTS_CHANNEL_ID } : {}),
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes
              ? Notifications.SchedulableTriggerInputTypes.DATE
              : 'date',
            date: triggerDate,
          },
        });
        if (notifId) newIds.push(notifId);
      }
    }

    await AsyncStorage.setItem(SCHEDULED_IDS_KEY, JSON.stringify(newIds));
    return { scheduled: newIds.length, granted: true };
  } catch (e) {
    console.log('syncInstallmentNotifications error:', e?.message);
    return { scheduled: 0, error: e?.message };
  }
};
