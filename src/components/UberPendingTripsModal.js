import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatUberTimeArabic } from '../utils/uberParser';
import {
  startSingleShotVoiceListening,
  stopNativeVoiceListening,
  subscribeVoiceEvents,
  extractAmountFromText,
} from '../utils/voiceAssistant';

export default function UberPendingTripsModal({
  visible,
  trips = [],
  isArabic = true,
  currency = { symbol: 'EGP' },
  permissionEnabled = false,
  autoFocusFirst = false,
  onClose,
  onSaveTripAmount,
  onDeleteTrip,
  onOpenPermissionSettings,
}) {
  const insets = useSafeAreaInsets();
  const [amounts, setAmounts] = useState({});
  const [listeningTripId, setListeningTripId] = useState(null);
  const [voiceError, setVoiceError] = useState('');
  const firstInputRef = useRef(null);
  const listeningTripIdRef = useRef(null);
  listeningTripIdRef.current = listeningTripId;

  useEffect(() => {
    if (visible && autoFocusFirst && trips.length > 0) {
      const t = setTimeout(() => {
        firstInputRef.current?.focus?.();
      }, 320);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [visible, autoFocusFirst, trips.length]);

  useEffect(() => {
    if (!visible) {
      setListeningTripId(null);
      setVoiceError('');
      stopNativeVoiceListening().catch(() => {});
      return undefined;
    }

    const unsub = subscribeVoiceEvents({
      onResult: (text) => {
        const tripId = listeningTripIdRef.current;
        setListeningTripId(null);
        if (!tripId || !text) return;
        const parsed = extractAmountFromText(text);
        if (parsed !== null && parsed > 0) {
          setVoiceError('');
          setAmounts((prev) => ({ ...prev, [tripId]: String(parsed) }));
        } else {
          setVoiceError(
            isArabic
              ? `لم يتم التقاط رقم واضح من: «${text}»`
              : `No clear amount found in: "${text}"`
          );
        }
      },
      onError: (err) => {
        setListeningTripId(null);
        if (err?.message) {
          setVoiceError(String(err.message));
        }
      },
      onEnd: () => {
        setListeningTripId(null);
      },
    });

    return () => {
      unsub?.();
      stopNativeVoiceListening().catch(() => {});
    };
  }, [visible, isArabic]);

  const handleVoicePress = async (tripId) => {
    setVoiceError('');
    if (listeningTripId === tripId) {
      setListeningTripId(null);
      await stopNativeVoiceListening().catch(() => {});
      return;
    }
    try {
      setListeningTripId(tripId);
      await startSingleShotVoiceListening(isArabic ? 'ar-EG' : 'en-US');
    } catch (e) {
      setListeningTripId(null);
      setVoiceError(e?.message || (isArabic ? 'تعذر تشغيل الميكروفون' : 'Could not start microphone'));
    }
  };

  const handleSave = (trip) => {
    const raw = String(amounts[trip.id] || '').trim().replace(/,/g, '');
    const numeric = parseFloat(raw);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      Alert.alert(
        isArabic ? 'أدخل مبلغاً صحيحاً' : 'Enter a valid amount',
        isArabic
          ? 'اكتب مبلغ رحلة أوبر أو استخدم زر الميكروفون لإدخاله بالصوت.'
          : 'Type the Uber trip amount or tap the mic button to speak it.'
      );
      return;
    }
    setAmounts((prev) => {
      const next = { ...prev };
      delete next[trip.id];
      return next;
    });
    if (typeof onSaveTripAmount === 'function') {
      onSaveTripAmount(trip, Math.round(numeric * 100) / 100);
    }
  };

  const handleDelete = (trip) => {
    Alert.alert(
      isArabic ? 'حذف رحلة أوبر المستنية' : 'Delete pending Uber trip',
      isArabic
        ? 'هل تريد حذف هذه الرحلة إذا تم تسجيلها بالغلط؟'
        : 'Remove this pending trip if it was added by mistake?',
      [
        { text: isArabic ? 'إلغاء' : 'Cancel', style: 'cancel' },
        {
          text: isArabic ? 'حذف' : 'Delete',
          style: 'destructive',
          onPress: () => {
            if (typeof onDeleteTrip === 'function') {
              onDeleteTrip(trip);
            }
          },
        },
      ]
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={[
          styles.container,
          { paddingTop: Math.max(insets.top, 12), paddingBottom: Math.max(insets.bottom, 12) },
        ]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header */}
        <View style={[styles.header, isArabic && styles.rtlRow]}>
          <View style={[styles.headerTitleWrap, isArabic && styles.rtlRow]}>
            <View style={styles.uberIconWrap}>
              <MaterialCommunityIcons name="car-side" size={22} color="#FFFFFF" />
            </View>
            <View>
              <Text style={[styles.headerTitle, isArabic && styles.rtlText]}>
                {isArabic ? 'رحلات أوبر المستنية' : 'Pending Uber Trips'}
              </Text>
              <Text style={[styles.headerSub, isArabic && styles.rtlText]}>
                {isArabic
                  ? `${trips.length} رحلة بانتظار المبلغ • تسجل كاش في المواصلات`
                  : `${trips.length} waiting for amount • saved as Cash / Transport`}
              </Text>
            </View>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
            <MaterialCommunityIcons name="close" size={22} color="#0F172A" />
          </TouchableOpacity>
        </View>

        {/* Permission banner if disabled */}
        {!permissionEnabled && (
          <TouchableOpacity
            style={[styles.permBanner, isArabic && styles.rtlRow]}
            onPress={onOpenPermissionSettings}
            activeOpacity={0.85}
          >
            <MaterialCommunityIcons name="bell-off-outline" size={20} color="#B45309" />
            <Text style={[styles.permBannerText, isArabic && styles.rtlText]}>
              {isArabic
                ? 'إذن «الوصول إلى الإشعارات» غير مفعّل — اضغط للتفعيل لمتابعة إشعارات أوبر تلقائياً'
                : 'Notification Access is off — tap to enable automatic Uber tracking'}
            </Text>
            <MaterialCommunityIcons
              name={isArabic ? 'chevron-left' : 'chevron-right'}
              size={20}
              color="#B45309"
            />
          </TouchableOpacity>
        )}

        {/* Voice error / status */}
        {!!voiceError && (
          <View style={styles.voiceErrorBox}>
            <Text style={[styles.voiceErrorText, isArabic && styles.rtlText]}>{voiceError}</Text>
          </View>
        )}

        <ScrollView contentContainerStyle={styles.listContent} keyboardShouldPersistTaps="handled">
          {trips.length === 0 ? (
            <View style={styles.emptyBox}>
              <MaterialCommunityIcons name="check-decagram-outline" size={50} color="#059669" />
              <Text style={styles.emptyTitle}>
                {isArabic ? 'مفيش رحلات أوبر مستنية حالياً' : 'No pending Uber trips right now'}
              </Text>
              <Text style={styles.emptySub}>
                {isArabic
                  ? 'أي إشعار من أوبر (com.ubercab) فيه مبلغ هيتسجل تلقائياً كاش في «مواصلات»، ولو من غير مبلغ هيظهر هنا عشان تدخل قيمته.'
                  : 'Any Uber (com.ubercab) notification with an amount is logged automatically. Trips without an amount appear here.'}
              </Text>
              <TouchableOpacity
                style={styles.permLinkBtn}
                onPress={onOpenPermissionSettings}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="shield-check-outline" size={18} color="#0F172A" />
                <Text style={styles.permLinkText}>
                  {isArabic ? 'إعدادات إذن إشعارات أوبر' : 'Uber Notification Permission'}
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            trips.map((trip, index) => {
              const isListening = listeningTripId === trip.id;
              return (
                <View key={trip.id} style={styles.tripCard}>
                  {/* Top row: Date/Time + Delete button */}
                  <View style={[styles.tripTopRow, isArabic && styles.rtlRow]}>
                    <View style={[styles.tripMeta, isArabic && styles.rtlRow]}>
                      <MaterialCommunityIcons name="clock-time-four-outline" size={18} color="#475569" />
                      <Text style={styles.tripDate}>
                        {trip.dateStr} • {formatUberTimeArabic(trip.timeStr, isArabic)}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => handleDelete(trip)}
                      activeOpacity={0.75}
                      accessibilityLabel={isArabic ? 'حذف الرحلة' : 'Delete trip'}
                    >
                      <MaterialCommunityIcons name="trash-can-outline" size={18} color="#DC2626" />
                    </TouchableOpacity>
                  </View>

                  {/* Input row: Amount input + Mic + Save */}
                  <View style={[styles.inputRow, isArabic && styles.rtlRow]}>
                    <TextInput
                      ref={index === 0 ? firstInputRef : undefined}
                      style={[styles.amountInput, isArabic && styles.rtlText]}
                      placeholder={
                        isArabic ? `المبلغ (${currency?.symbol || 'EGP'})` : `Amount (${currency?.symbol || 'EGP'})`
                      }
                      placeholderTextColor="#94A3B8"
                      keyboardType="decimal-pad"
                      value={amounts[trip.id] ?? ''}
                      onChangeText={(val) =>
                        setAmounts((prev) => ({ ...prev, [trip.id]: val }))
                      }
                      onSubmitEditing={() => handleSave(trip)}
                      returnKeyType="done"
                    />

                    <TouchableOpacity
                      style={[styles.micBtn, isListening && styles.micBtnActive]}
                      onPress={() => handleVoicePress(trip.id)}
                      activeOpacity={0.8}
                      accessibilityLabel={isArabic ? 'إدخال المبلغ بالصوت' : 'Speak amount'}
                    >
                      <MaterialCommunityIcons
                        name={isListening ? 'microphone' : 'microphone-outline'}
                        size={20}
                        color={isListening ? '#FFFFFF' : '#0F172A'}
                      />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.saveBtn}
                      onPress={() => handleSave(trip)}
                      activeOpacity={0.85}
                    >
                      <MaterialCommunityIcons name="check" size={18} color="#FFFFFF" />
                      <Text style={styles.saveBtnText}>{isArabic ? 'تسجيل' : 'Save'}</Text>
                    </TouchableOpacity>
                  </View>

                  {isListening && (
                    <Text style={[styles.listeningHint, isArabic && styles.rtlText]}>
                      {isArabic ? '🎙️ اتكلم الآن وقول المبلغ...' : '🎙️ Speak the amount now...'}
                    </Text>
                  )}
                </View>
              );
            })
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  uberIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
  },
  headerSub: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 1,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  permBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    margin: 14,
    marginBottom: 4,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  permBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: '#92400E',
    lineHeight: 17,
  },
  voiceErrorBox: {
    marginHorizontal: 14,
    marginTop: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  voiceErrorText: {
    color: '#991B1B',
    fontSize: 12,
    fontWeight: '700',
  },
  listContent: {
    padding: 14,
    gap: 10,
  },
  tripCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  tripTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tripMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tripDate: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#1E293B',
  },
  deleteBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  amountInput: {
    flex: 1,
    height: 44,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  micBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  micBtnActive: {
    backgroundColor: '#DC2626',
    borderColor: '#B91C1C',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#059669',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  listeningHint: {
    fontSize: 11.5,
    color: '#DC2626',
    fontWeight: '700',
  },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 20,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 19,
  },
  permLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  permLinkText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  rtlRow: {
    flexDirection: 'row-reverse',
  },
  rtlText: {
    textAlign: 'right',
  },
});
