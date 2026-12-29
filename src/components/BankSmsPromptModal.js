import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const DEFAULT_FALLBACK_METHODS = [
  { id: 'dc', shortNameAr: 'الحساب البنكي', nameAr: 'الحساب البنكي', name: 'Bank Account' },
  { id: 'cc_ar', shortNameAr: 'كريدت العربي', nameAr: 'كريدت البنك العربي', name: 'Arab Bank CC' },
  { id: 'cc_ca', shortNameAr: 'كريدت أجريكول', nameAr: 'كريدت كريدي أجريكول', name: 'Credit Agricole CC' },
  { id: 'csh', shortNameAr: 'كاش', nameAr: 'كاش', name: 'Cash' },
];

export default function BankSmsPromptModal({
  visible,
  items = [],
  currentIndex = 0,
  isArabic = true,
  currency = { symbol: 'ج.م' },
  formatAmount = (v) => String(v),
  paymentMethods = [],
  onAcceptExpense,
  onAcceptIncome,
  onIgnore,
  onDismissAll,
}) {
  const current = items[currentIndex];
  const [selectedPmId, setSelectedPmId] = useState(null);
  const [showPickHint, setShowPickHint] = useState(false);

  const methodOptions =
    Array.isArray(paymentMethods) && paymentMethods.length > 0
      ? paymentMethods
      : DEFAULT_FALLBACK_METHODS;

  useEffect(() => {
    if (!current) {
      setSelectedPmId(null);
      setShowPickHint(false);
      return;
    }
    const suggested = current.paymentMethod || null;
    const exists = suggested && methodOptions.some((m) => m.id === suggested);
    setSelectedPmId(exists ? suggested : null);
    setShowPickHint(false);
  }, [current?.id]);

  if (!visible || !current) return null;

  const isStatement = current.type === 'statement' || current.isAlertOnly === true;
  const hasGracePeriod = isStatement && Number(current.gracePeriodDays) > 0;
  const isIncome = current.type === 'income';
  const total = items.length;
  const bankLabel = current.bankLabel || current.sender || (isArabic ? 'البنك' : 'Bank');

  const iconBg = isStatement
    ? hasGracePeriod
      ? '#DBEAFE'
      : '#E0E7FF'
    : isIncome
      ? '#DCFCE7'
      : '#FEE2E2';
  const iconColor = isStatement
    ? hasGracePeriod
      ? '#1D4ED8'
      : '#4338CA'
    : isIncome
      ? '#15803D'
      : '#DC2626';
  const iconName = isStatement
    ? hasGracePeriod
      ? 'calendar-clock'
      : 'file-document-outline'
    : 'message-text-clock';

  const getMethodLabel = (pm) => {
    if (isArabic) {
      return pm.shortNameAr || pm.nameAr || pm.bankName || pm.name || pm.id;
    }
    return pm.shortName || pm.name || pm.bankName || pm.nameAr || pm.id;
  };

  const handleConfirm = (kind) => {
    if (!selectedPmId) {
      setShowPickHint(true);
      return;
    }
    if (kind === 'expense') {
      onAcceptExpense(current, selectedPmId);
    } else {
      onAcceptIncome(current, selectedPmId);
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onDismissAll}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={[styles.header, isArabic && { flexDirection: 'row-reverse' }]}>
            <View style={[styles.iconCircle, { backgroundColor: iconBg }]}>
              <MaterialCommunityIcons name={iconName} size={22} color={iconColor} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, isArabic && { textAlign: 'right' }]}>
                {isStatement
                  ? hasGracePeriod
                    ? isArabic
                      ? 'تنبيه صدور كشف حساب'
                      : 'Statement Issued Alert'
                    : isArabic
                      ? 'رسالة كشف حساب (تنبيه فقط)'
                      : 'Account Statement Alert'
                  : isArabic
                    ? 'رسالة بنكية جديدة'
                    : 'New Bank SMS Detected'}
              </Text>
              <Text style={[styles.counter, isArabic && { textAlign: 'right' }]}>
                {`${current.sender} • ${current.dateStr} (${currentIndex + 1}/${total})`}
              </Text>
            </View>
          </View>

          <View style={styles.bodyBox}>
            <Text style={[styles.bodyText, isArabic && { textAlign: 'right' }]}>
              {current.body}
            </Text>
          </View>

          {isStatement ? (
            <>
              {hasGracePeriod ? (
                <View style={styles.graceBanner}>
                  <MaterialCommunityIcons
                    name="shield-check-outline"
                    size={22}
                    color="#1D4ED8"
                  />
                  <Text style={[styles.graceBannerText, isArabic && { textAlign: 'right' }]}>
                    {isArabic
                      ? `أنت الآن تملك ${current.gracePeriodDays} يوماً فترة سماح من كارت ${bankLabel}.`
                      : `You now have a ${current.gracePeriodDays}-day grace period on your ${bankLabel} card.`}
                  </Text>
                </View>
              ) : (
                <View style={styles.infoBanner}>
                  <MaterialCommunityIcons
                    name="information-outline"
                    size={20}
                    color="#4338CA"
                  />
                  <Text style={[styles.infoBannerText, isArabic && { textAlign: 'right' }]}>
                    {isArabic
                      ? 'هذه رسالة كشف حساب تنبيهية فقط، ولا يُقترح إضافة أي مبلغ منها إلى المصروفات.'
                      : 'This is an informational statement alert only — no expense amount is suggested.'}
                  </Text>
                </View>
              )}

              <View style={[styles.footerRow, isArabic && { flexDirection: 'row-reverse' }]}>
                <TouchableOpacity
                  style={styles.ackBtn}
                  onPress={() => onIgnore(current)}
                >
                  <Text style={styles.ackBtnText}>
                    {isArabic ? 'حسناً' : 'OK'}
                  </Text>
                </TouchableOpacity>
                {total > 1 && (
                  <TouchableOpacity style={styles.secondaryBtn} onPress={onDismissAll}>
                    <Text style={styles.secondaryBtnText}>
                      {isArabic ? 'إغلاق الكل' : 'Close All'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </>
          ) : (
            <>
              <View style={[styles.summaryRow, isArabic && { flexDirection: 'row-reverse' }]}>
                <Text style={styles.summaryLabel}>
                  {isIncome
                    ? isArabic ? 'وارد مقترح:' : 'Detected Income:'
                    : isArabic ? 'مصروف مقترح:' : 'Detected Expense:'}
                </Text>
                <Text style={[styles.summaryAmt, { color: isIncome ? '#059669' : '#DC2626' }]}>
                  {formatAmount(current.amount)} {currency.symbol}
                </Text>
              </View>

              <Text style={[styles.pickerLabel, isArabic && { textAlign: 'right' }]}>
                {isArabic
                  ? 'اختر الحساب / الكارت للتسجيل:'
                  : 'Choose account / card to record on:'}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={[
                  styles.chipsRow,
                  isArabic && { flexDirection: 'row-reverse' },
                ]}
              >
                {methodOptions.map((pm) => {
                  const active = selectedPmId === pm.id;
                  return (
                    <TouchableOpacity
                      key={pm.id}
                      style={[styles.pmChip, active && styles.pmChipActive]}
                      onPress={() => {
                        setSelectedPmId(pm.id);
                        setShowPickHint(false);
                      }}
                    >
                      <Text style={[styles.pmChipText, active && styles.pmChipTextActive]}>
                        {getMethodLabel(pm)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {showPickHint && (
                <Text style={[styles.pickHint, isArabic && { textAlign: 'right' }]}>
                  {isArabic
                    ? '⚠️ يرجى اختيار الحساب أو الكارت أولاً قبل التسجيل.'
                    : '⚠️ Please select an account or card first.'}
                </Text>
              )}

              <View style={[styles.actionsRow, isArabic && { flexDirection: 'row-reverse' }]}>
                <TouchableOpacity
                  style={[
                    styles.primaryBtn,
                    { backgroundColor: selectedPmId ? '#DC2626' : '#FCA5A5' },
                  ]}
                  onPress={() => handleConfirm('expense')}
                >
                  <MaterialCommunityIcons name="minus-circle-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>
                    {isArabic ? 'تسجيل مصروف' : 'Add Expense'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.primaryBtn,
                    { backgroundColor: selectedPmId ? '#059669' : '#86EFAC' },
                  ]}
                  onPress={() => handleConfirm('income')}
                >
                  <MaterialCommunityIcons name="plus-circle-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>
                    {isArabic ? 'إضافة وارد' : 'Add Income'}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={[styles.footerRow, isArabic && { flexDirection: 'row-reverse' }]}>
                <TouchableOpacity style={styles.secondaryBtn} onPress={() => onIgnore(current)}>
                  <Text style={styles.secondaryBtnText}>{isArabic ? 'تجاهل الرسالة' : 'Ignore'}</Text>
                </TouchableOpacity>
                {total > 1 && (
                  <TouchableOpacity style={styles.secondaryBtn} onPress={onDismissAll}>
                    <Text style={styles.secondaryBtnText}>{isArabic ? 'تخطي الكل' : 'Skip All'}</Text>
                  </TouchableOpacity>
                )}
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    padding: 18,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  counter: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  bodyBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  bodyText: {
    fontSize: 13,
    lineHeight: 19,
    color: '#334155',
  },
  graceBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EFF6FF',
    borderColor: '#93C5FD',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  graceBannerText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '800',
    color: '#1E3A8A',
    lineHeight: 20,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  infoBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#3730A3',
    lineHeight: 19,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  summaryLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#334155',
  },
  summaryAmt: {
    fontSize: 18,
    fontWeight: '900',
  },
  pickerLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 7,
    paddingBottom: 8,
  },
  pmChip: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  pmChipActive: {
    borderColor: '#1D4ED8',
    backgroundColor: '#1D4ED8',
  },
  pmChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  pmChipTextActive: {
    color: '#FFFFFF',
  },
  pickHint: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B45309',
    marginBottom: 8,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    borderRadius: 11,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    marginTop: 2,
  },
  ackBtn: {
    paddingVertical: 9,
    paddingHorizontal: 28,
    borderRadius: 10,
    backgroundColor: '#1D4ED8',
  },
  ackBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  secondaryBtn: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  secondaryBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#475569',
  },
});
