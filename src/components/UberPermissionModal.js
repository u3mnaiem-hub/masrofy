import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { openUberNotificationSettings } from '../utils/uberHelper';

export default function UberPermissionModal({
  visible,
  isArabic = true,
  isGranted = false,
  onClose,
  onSettingsOpened,
}) {
  const handleOpenSettings = async () => {
    await openUberNotificationSettings();
    if (typeof onSettingsOpened === 'function') {
      onSettingsOpened();
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.iconCircle}>
              <MaterialCommunityIcons
                name={isGranted ? 'shield-check' : 'car-connected'}
                size={34}
                color={isGranted ? '#059669' : '#0F172A'}
              />
            </View>

            <Text style={styles.title}>
              {isArabic ? 'تسجيل مصاريف أوبر تلقائياً' : 'Auto-Track Uber Expenses'}
            </Text>

            <Text style={styles.subtitle}>
              {isArabic
                ? 'التطبيق شغال أوفلاين 100% — بدون إنترنت ولا إيميل'
                : 'Works 100% offline — no internet and no email required'}
            </Text>

            <View style={styles.statusPill}>
              <MaterialCommunityIcons
                name={isGranted ? 'check-circle' : 'alert-circle-outline'}
                size={18}
                color={isGranted ? '#059669' : '#D97706'}
              />
              <Text style={[styles.statusText, { color: isGranted ? '#059669' : '#B45309' }]}>
                {isGranted
                  ? isArabic
                    ? 'إذن الوصول إلى الإشعارات مفعّل ✅'
                    : 'Notification Access is enabled ✅'
                  : isArabic
                  ? 'إذن الوصول إلى الإشعارات غير مفعّل'
                  : 'Notification Access is not enabled yet'}
              </Text>
            </View>

            <View style={styles.infoBox}>
              <View style={[styles.bulletRow, isArabic && styles.rtlRow]}>
                <MaterialCommunityIcons name="lock-check-outline" size={20} color="#059669" />
                <Text style={[styles.bulletText, isArabic && styles.rtlText]}>
                  {isArabic
                    ? 'يقرأ فقط إشعارات تطبيق أوبر (com.ubercab) ويتجاهل فوراً أي تطبيق آخر بدون حفظ أو إرسال.'
                    : 'Reads ONLY Uber (com.ubercab) notifications and immediately ignores every other app.'}
                </Text>
              </View>

              <View style={[styles.bulletRow, isArabic && styles.rtlRow]}>
                <MaterialCommunityIcons name="cash-fast" size={20} color="#2563EB" />
                <Text style={[styles.bulletText, isArabic && styles.rtlText]}>
                  {isArabic
                    ? 'لو الإشعار فيه مبلغ واضح (مثل EGP)، يتسجل تلقائياً كمصروف كاش في تصنيف «مواصلات».'
                    : 'If the notification has a clear amount (e.g. EGP), it is auto-logged as Cash under Transport.'}
                </Text>
              </View>

              <View style={[styles.bulletRow, isArabic && styles.rtlRow]}>
                <MaterialCommunityIcons name="clock-outline" size={20} color="#7C3AED" />
                <Text style={[styles.bulletText, isArabic && styles.rtlText]}>
                  {isArabic
                    ? 'لو الإشعار مفيهوش مبلغ (مثل Pay your driver)، بيتحفظ كـ «رحلة مستنية» وتدخّل المبلغ يدوياً أو بالصوت بعدين.'
                    : 'If there is no amount (e.g. Pay your driver), it saves a pending trip so you can enter it manually or by voice later.'}
                </Text>
              </View>
            </View>

            <Text style={[styles.hintText, isArabic && styles.rtlText]}>
              {isArabic
                ? 'اضغط الزر بالأسفل، وبعدين اختار «مصروفي» وفعّل خيار الوصول إلى الإشعارات.'
                : 'Tap the button below, then find "Masrofy" and enable Notification Access.'}
            </Text>

            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={handleOpenSettings}
              activeOpacity={0.85}
            >
              <MaterialCommunityIcons name="cog-outline" size={20} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>
                {isArabic ? 'فتح إعدادات الوصول إلى الإشعارات' : 'Open Notification Access Settings'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={onClose}
              activeOpacity={0.8}
            >
              <Text style={styles.secondaryBtnText}>
                {isArabic ? 'لاحقاً / إغلاق' : 'Later / Close'}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '88%',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  iconCircle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#059669',
    textAlign: 'center',
    marginBottom: 12,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  statusText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  infoBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  rtlRow: {
    flexDirection: 'row-reverse',
  },
  bulletText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 19,
    color: '#334155',
    fontWeight: '600',
  },
  rtlText: {
    textAlign: 'right',
  },
  hintText: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 14,
    lineHeight: 18,
    textAlign: 'center',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0F172A',
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  secondaryBtn: {
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '700',
  },
});
