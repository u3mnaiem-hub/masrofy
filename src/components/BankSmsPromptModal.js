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

  const isIncome = current.type === 'income';
  const total = items.length;

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onDismissAll}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={[styles.header, isArabic && { flexDirection: 'row-reverse' }]}>
            <View style={[styles.iconCircle, { backgroundColor: isIncome ? '#DCFCE7' : '#FEE2E2' }]}>
              <MaterialCommunityIcons
                name="message-text-clock"
                size={22}
                color={isIncome ? '#15803D' : '#DC2626'}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, isArabic && { textAlign: 'right' }]}>
                {isArabic ? 'رسالة بنكية جديدة' : 'New Bank SMS Detected'}
              </Text>
              <Text style={[styles.counter, isArabic && { textAlign: 'right' }]}>
                {isArabic
                  ? `${current.sender} • ${current.dateStr} (${currentIndex + 1}/${total})`
                  : `${current.sender} • ${current.dateStr} (${currentIndex + 1}/${total})`}
              </Text>
            </View>
          </View>

          <View style={styles.bodyBox}>
            <Text style={[styles.bodyText, isArabic && { textAlign: 'right' }]}>
              {current.body}
            </Text>
          </View>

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
