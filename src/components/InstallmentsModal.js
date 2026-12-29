import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  Alert,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  loadInstallments,
  saveInstallments,
  getInstallmentStatus,
  getMonthKey,
  syncInstallmentNotifications,
} from '../utils/installmentHelper';

export default function InstallmentsModal({
  visible,
  onClose,
  isArabic = true,
  currency = { symbol: 'ج.م' },
  formatAmount = (v) => String(v),
  paymentMethods = [],
  onPayAndLogExpense,
  onChanged,
}) {
  const [items, setItems] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [title, setTitle] = useState('');
  const [kind, setKind] = useState('loan'); // 'loan' | 'purchase'
  const [amount, setAmount] = useState('');
  const [dueDay, setDueDay] = useState('1');
  const [remindDaysBefore, setRemindDaysBefore] = useState('3');
  const [remainingMonths, setRemainingMonths] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('dc');

  useEffect(() => {
    if (!visible) return;
    (async () => {
      const loaded = await loadInstallments();
      setItems(loaded);
    })();
  }, [visible]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setKind('loan');
    setAmount('');
    setDueDay('1');
    setRemindDaysBefore('3');
    setRemainingMonths('');
    setPaymentMethod('dc');
    setShowForm(false);
  };

  const persistAndSync = async (nextList) => {
    setItems(nextList);
    await saveInstallments(nextList);
    await syncInstallmentNotifications(nextList, currency, formatAmount, isArabic);
    if (typeof onChanged === 'function') onChanged(nextList);
  };

  const handleSaveItem = async () => {
    const cleanTitle = title.trim();
    const numAmt = parseFloat(String(amount).replace(/,/g, '.'));
    const numDueDay = Math.max(1, Math.min(31, parseInt(dueDay, 10) || 1));
    const numLead = Math.max(0, Math.min(14, parseInt(remindDaysBefore, 10) || 3));
    const numRem = remainingMonths.trim() === '' ? null : Math.max(1, parseInt(remainingMonths, 10) || 1);

    if (!cleanTitle) {
      Alert.alert(isArabic ? 'تنبيه' : 'Notice', isArabic ? 'اكتب اسم القسط أو القرض' : 'Enter installment title');
      return;
    }
    if (!Number.isFinite(numAmt) || numAmt <= 0) {
      Alert.alert(isArabic ? 'تنبيه' : 'Notice', isArabic ? 'اكتب قيمة القسط الصحيحة' : 'Enter valid installment amount');
      return;
    }

    if (editingId) {
      const updated = items.map((it) =>
        it.id === editingId
          ? {
              ...it,
              title: cleanTitle,
              kind,
              amount: numAmt,
              dueDay: numDueDay,
              remindDaysBefore: numLead,
              remainingMonths: numRem,
              paymentMethod,
            }
          : it
      );
      await persistAndSync(updated);
    } else {
      const newItem = {
        id: `inst_${Date.now()}`,
        title: cleanTitle,
        kind,
        amount: numAmt,
        dueDay: numDueDay,
        remindDaysBefore: numLead,
        remainingMonths: numRem,
        paymentMethod,
        lastPaidMonth: null,
        active: true,
        createdAt: new Date().toISOString(),
      };
      await persistAndSync([newItem, ...items]);
    }
    resetForm();
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setTitle(item.title || '');
    setKind(item.kind === 'purchase' ? 'purchase' : 'loan');
    setAmount(String(item.amount || ''));
    setDueDay(String(item.dueDay || 1));
    setRemindDaysBefore(String(item.remindDaysBefore ?? 3));
    setRemainingMonths(item.remainingMonths ? String(item.remainingMonths) : '');
    setPaymentMethod(item.paymentMethod || 'dc');
    setShowForm(true);
  };

  const handleDelete = (item) => {
    Alert.alert(
      isArabic ? 'حذف القسط' : 'Delete Installment',
      isArabic ? `هل تريد حذف «${item.title}»؟` : `Delete "${item.title}"?`,
      [
        { text: isArabic ? 'إلغاء' : 'Cancel', style: 'cancel' },
        {
          text: isArabic ? 'حذف' : 'Delete',
          style: 'destructive',
          onPress: async () => {
            await persistAndSync(items.filter((i) => i.id !== item.id));
          },
        },
      ]
    );
  };

  const handleMarkPaid = (item) => {
    const curMonth = getMonthKey(new Date());
    const finishMark = async (logAsExpense) => {
      const updated = items.map((it) => {
        if (it.id !== item.id) return it;
        const nextRem =
          typeof it.remainingMonths === 'number' && it.remainingMonths > 0
            ? it.remainingMonths - 1
            : it.remainingMonths;
        return {
          ...it,
          lastPaidMonth: curMonth,
          remainingMonths: nextRem,
          active: nextRem === 0 ? false : true,
        };
      });
      await persistAndSync(updated);

      if (logAsExpense && typeof onPayAndLogExpense === 'function') {
        onPayAndLogExpense({
          amount: Number(item.amount) || 0,
          paymentMethod: item.paymentMethod || 'dc',
          categoryId: 'bills',
          note: `${item.kind === 'loan' ? (isArabic ? 'قسط قرض' : 'Loan installment') : (isArabic ? 'قسط مشتريات' : 'Purchase installment')}: ${item.title}`,
        });
      }
    };

    Alert.alert(
      isArabic ? 'تأكيد سداد القسط' : 'Mark Installment Paid',
      isArabic
        ? `هل تريد تسجيل «${item.title}» (${formatAmount(item.amount)} ${currency.symbol}) كمصروف في الحسابات أيضاً؟`
        : `Also record "${item.title}" (${formatAmount(item.amount)} ${currency.symbol}) as an expense?`,
      [
        { text: isArabic ? 'إلغاء' : 'Cancel', style: 'cancel' },
        { text: isArabic ? 'تأكيد بدون تسجيل مصروف' : 'Mark Paid Only', onPress: () => finishMark(false) },
        { text: isArabic ? 'سداد وتسجيل مصروف' : 'Pay & Log Expense', onPress: () => finishMark(true) },
      ]
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={[styles.header, isArabic && { flexDirection: 'row-reverse' }]}>
            <View style={[styles.headerTitleWrap, isArabic && { flexDirection: 'row-reverse' }]}>
              <MaterialCommunityIcons name="calendar-clock" size={22} color="#7C3AED" />
              <Text style={styles.title}>
                {isArabic ? 'أقساط القروض والمشتريات' : 'Loans & Installments'}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <MaterialCommunityIcons name="close" size={24} color="#64748B" />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ maxHeight: 520 }} showsVerticalScrollIndicator={false}>
            {!showForm && (
              <TouchableOpacity
                style={[styles.addBtn, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={() => setShowForm(true)}
                activeOpacity={0.85}
              >
                <MaterialCommunityIcons name="plus-circle" size={18} color="#FFFFFF" />
                <Text style={styles.addBtnText}>
                  {isArabic ? 'إضافة قسط قرض أو مشتريات مقسطة' : 'Add Loan / Installment'}
                </Text>
              </TouchableOpacity>
            )}

            {showForm && (
              <View style={styles.formCard}>
                <Text style={[styles.formTitle, isArabic && { textAlign: 'right' }]}>
                  {editingId
                    ? isArabic ? 'تعديل القسط' : 'Edit Installment'
                    : isArabic ? 'قسط جديد' : 'New Installment'}
                </Text>

                <View style={[styles.kindRow, isArabic && { flexDirection: 'row-reverse' }]}>
                  <TouchableOpacity
                    style={[styles.kindBtn, kind === 'loan' && styles.kindBtnActive]}
                    onPress={() => setKind('loan')}
                  >
                    <Text style={[styles.kindText, kind === 'loan' && styles.kindTextActive]}>
                      {isArabic ? 'قسط قرض' : 'Loan'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.kindBtn, kind === 'purchase' && styles.kindBtnActive]}
                    onPress={() => setKind('purchase')}
                  >
                    <Text style={[styles.kindText, kind === 'purchase' && styles.kindTextActive]}>
                      {isArabic ? 'مشتريات مقسطة' : 'Installment Purchase'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <TextInput
                  style={[styles.input, isArabic && { textAlign: 'right' }]}
                  placeholder={isArabic ? 'الاسم (مثال: قسط سيارة / قسط فاليو)' : 'Title (e.g. Car Loan)'}
                  placeholderTextColor="#94A3B8"
                  value={title}
                  onChangeText={setTitle}
                />

                <View style={[styles.row2, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.label, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? `قيمة القسط (${currency.symbol})` : `Amount (${currency.symbol})`}
                    </Text>
                    <TextInput
                      style={styles.input}
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor="#94A3B8"
                      value={amount}
                      onChangeText={setAmount}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.label, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'يوم الاستحقاق (1-31)' : 'Due Day (1-31)'}
                    </Text>
                    <TextInput
                      style={styles.input}
                      keyboardType="numeric"
                      placeholder="1"
                      placeholderTextColor="#94A3B8"
                      value={dueDay}
                      onChangeText={setDueDay}
                    />
                  </View>
                </View>

                <View style={[styles.row2, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.label, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'تذكير قبل (أيام)' : 'Remind Days Before'}
                    </Text>
                    <TextInput
                      style={styles.input}
                      keyboardType="numeric"
                      placeholder="3"
                      placeholderTextColor="#94A3B8"
                      value={remindDaysBefore}
                      onChangeText={setRemindDaysBefore}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.label, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'أشهر متبقية (اختياري)' : 'Months Left (opt.)'}
                    </Text>
                    <TextInput
                      style={styles.input}
                      keyboardType="numeric"
                      placeholder={isArabic ? 'مثال: 12' : 'e.g. 12'}
                      placeholderTextColor="#94A3B8"
                      value={remainingMonths}
                      onChangeText={setRemainingMonths}
                    />
                  </View>
                </View>

                {paymentMethods.length > 0 && (
                  <>
                    <Text style={[styles.label, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'طريقة السداد المفضلة' : 'Preferred Payment Method'}
                    </Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                      {paymentMethods.map((pm) => {
                        const sel = paymentMethod === pm.id;
                        return (
                          <TouchableOpacity
                            key={pm.id}
                            style={[styles.pmChip, sel && styles.pmChipActive]}
                            onPress={() => setPaymentMethod(pm.id)}
                          >
                            <Text style={[styles.pmChipText, sel && styles.pmChipTextActive]}>
                              {isArabic ? (pm.shortNameAr || pm.nameAr) : (pm.shortName || pm.name)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </>
                )}

                <View style={[styles.row2, isArabic && { flexDirection: 'row-reverse' }]}>
                  <TouchableOpacity style={styles.saveBtn} onPress={handleSaveItem}>
                    <Text style={styles.saveBtnText}>{isArabic ? 'حفظ' : 'Save'}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.cancelBtn} onPress={resetForm}>
                    <Text style={styles.cancelBtnText}>{isArabic ? 'إلغاء' : 'Cancel'}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {items.length === 0 ? (
              <View style={styles.emptyBox}>
                <MaterialCommunityIcons name="calendar-check-outline" size={38} color="#94A3B8" />
                <Text style={styles.emptyText}>
                  {isArabic
                    ? 'لا توجد أقساط مسجلة حالياً.\nأضف أقساط القروض أو المشتريات ليصلك تنبيه تلقائي قبل موعدها.'
                    : 'No installments added yet.\nAdd loans or purchase installments to receive reminders.'}
                </Text>
              </View>
            ) : (
              items.map((item) => {
                const st = getInstallmentStatus(item);
                const badgeBg = st.isPaidThisMonth
                  ? '#DCFCE7'
                  : st.isOverdue
                  ? '#FEE2E2'
                  : st.isDueToday
                  ? '#FEF3C7'
                  : '#EDE9FE';
                const badgeColor = st.isPaidThisMonth
                  ? '#15803D'
                  : st.isOverdue
                  ? '#B91C1C'
                  : st.isDueToday
                  ? '#B45309'
                  : '#6D28D9';
                const badgeText = st.isPaidThisMonth
                  ? isArabic ? 'تم السداد هذا الشهر ✓' : 'Paid this month ✓'
                  : st.isOverdue
                  ? isArabic ? `متأخر ${Math.abs(st.daysUntilDue)} يوم` : `${Math.abs(st.daysUntilDue)}d overdue`
                  : st.isDueToday
                  ? isArabic ? 'مستحق اليوم!' : 'Due today!'
                  : isArabic ? `بعد ${st.daysUntilDue} يوم` : `In ${st.daysUntilDue}d`;

                return (
                  <View key={item.id} style={styles.itemCard}>
                    <View style={[styles.itemTop, isArabic && { flexDirection: 'row-reverse' }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.itemTitle, isArabic && { textAlign: 'right' }]}>
                          {item.kind === 'loan' ? '🏦 ' : '🛒 '}
                          {item.title}
                        </Text>
                        <Text style={[styles.itemSub, isArabic && { textAlign: 'right' }]}>
                          {isArabic
                            ? `يوم ${item.dueDay} كل شهر • ${formatAmount(item.amount)} ${currency.symbol}`
                            : `Day ${item.dueDay} monthly • ${formatAmount(item.amount)} ${currency.symbol}`}
                          {typeof item.remainingMonths === 'number'
                            ? isArabic
                              ? ` • متبقي ${item.remainingMonths} شهر`
                              : ` • ${item.remainingMonths} mo left`
                            : ''}
                        </Text>
                      </View>
                      <View style={[styles.badge, { backgroundColor: badgeBg }]}>
                        <Text style={[styles.badgeText, { color: badgeColor }]}>{badgeText}</Text>
                      </View>
                    </View>

                    <View style={[styles.itemActions, isArabic && { flexDirection: 'row-reverse' }]}>
                      {!st.isPaidThisMonth && (
                        <TouchableOpacity style={styles.payBtn} onPress={() => handleMarkPaid(item)}>
                          <MaterialCommunityIcons name="check-circle-outline" size={15} color="#FFFFFF" />
                          <Text style={styles.payBtnText}>{isArabic ? 'تم السداد' : 'Mark Paid'}</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity style={styles.iconBtn} onPress={() => handleEdit(item)}>
                        <MaterialCommunityIcons name="pencil-outline" size={17} color="#475569" />
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.iconBtn} onPress={() => handleDelete(item)}>
                        <MaterialCommunityIcons name="trash-can-outline" size={17} color="#DC2626" />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    maxHeight: '88%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#7C3AED',
    borderRadius: 12,
    paddingVertical: 11,
    marginBottom: 12,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  formCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  formTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 10,
  },
  kindRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  kindBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
  },
  kindBtnActive: {
    backgroundColor: '#EDE9FE',
    borderColor: '#7C3AED',
  },
  kindText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  kindTextActive: {
    color: '#6D28D9',
  },
  row2: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 8,
  },
  label: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 4,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 8,
  },
  pmChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    marginRight: 6,
  },
  pmChipActive: {
    backgroundColor: '#DBEAFE',
    borderColor: '#2563EB',
  },
  pmChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  pmChipTextActive: {
    color: '#1D4ED8',
  },
  saveBtn: {
    flex: 1,
    backgroundColor: '#7C3AED',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#E2E8F0',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  cancelBtnText: {
    color: '#334155',
    fontWeight: '700',
    fontSize: 14,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 18,
  },
  emptyText: {
    textAlign: 'center',
    color: '#64748B',
    fontSize: 13.5,
    marginTop: 10,
    lineHeight: 20,
  },
  itemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    marginBottom: 10,
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  itemTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  itemSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 3,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  itemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  payBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#059669',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9,
  },
  payBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  iconBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
});
