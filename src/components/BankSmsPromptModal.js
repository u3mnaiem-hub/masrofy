import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function BankSmsPromptModal({
  visible,
  items = [],
  currentIndex = 0,
  isArabic = true,
  currency = { symbol: 'ج.م' },
  formatAmount = (v) => String(v),
  onAcceptExpense,
  onAcceptIncome,
  onIgnore,
  onDismissAll,
}) {
  const current = items[currentIndex];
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

              <Text style={[styles.question, isArabic && { textAlign: 'right' }]}>
                {isArabic
                  ? 'هل تريد تسجيل هذه العملية في تطبيق مصروفي؟'
                  : 'Would you like to record this transaction in Masrofy?'}
              </Text>

              <View style={[styles.actionsRow, isArabic && { flexDirection: 'row-reverse' }]}>
                <TouchableOpacity
                  style={[styles.primaryBtn, { backgroundColor: '#DC2626' }]}
                  onPress={() => onAcceptExpense(current)}
                >
                  <MaterialCommunityIcons name="minus-circle-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>
                    {isArabic ? 'تسجيل مصروف' : 'Add Expense'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.primaryBtn, { backgroundColor: '#059669' }]}
                  onPress={() => onAcceptIncome(current)}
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
  question: {
    fontSize: 13,
    color: '#475569',
    marginBottom: 12,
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
