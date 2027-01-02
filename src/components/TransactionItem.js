import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Modal, Image } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../constants/theme';
import { getCategoryById, getPaymentMethodById } from '../constants/categories';
import { useExpense, getGracePeriodStats } from '../context/ExpenseContext';

export const TransactionItem = ({
  item,
  onEdit,
  onDelete,
  dueStatus = null,
  hideSettleAction = false,
  grouped = false,
  isLast = false,
}) => {
  const [receiptPreviewVisible, setReceiptPreviewVisible] = useState(false);
  const {
    deleteTransaction,
    currency,
    formatAmount,
    language,
    isArabic,
    getCategory,
    getAccountById,
    isCreditCardMethod,
    settleCreditCardTransaction,
    unsettleCreditCardTransaction,
    isDarkMode,
    themeColors,
  } = useExpense();
  const category = getCategory ? getCategory(item.categoryId) : getCategoryById(item.categoryId, language);
  const isIncome = item.type === 'income';

  const payment = getAccountById ? getAccountById(item.paymentMethod) : getPaymentMethodById(item.paymentMethod, language);
  const isSwitch = item.type === 'switch' || item.categoryId === 'switch';
  const isCcPaid = item.type === 'cc_pyd' || item.categoryId === 'cc_pyd';
  const isInlineBankBadge = !isSwitch && !isCcPaid && item.paymentMethod === 'dc';
  const isInlineCashBadge = !isSwitch && !isCcPaid && item.paymentMethod === 'csh';
  const hasInlinePaymentBadge = isInlineBankBadge || isInlineCashBadge;
  const isCcPurchase = !isIncome && !isSwitch && !isCcPaid && (isCreditCardMethod ? isCreditCardMethod(item.paymentMethod) : (item.paymentMethod === 'cc_ar' || item.paymentMethod === 'cc_ca'));
  const grace = isCcPurchase ? getGracePeriodStats(item.date, item.dueDate) : null;
  const hasDueBreakdown = typeof item._remainingDue === 'number';
  const effectiveDue = hasDueBreakdown
    ? {
        originalAmount: item._originalAmount ?? item.amount,
        paidAmount: item._paidAmount || 0,
        remainingDue: item._remainingDue,
        isPaid: item._remainingDue <= 0.009,
        isPartiallyPaid: !!item._isPartiallyPaid,
        isAutoSettled: false,
      }
    : dueStatus;
  const isSettled = !!(item.isPaid || effectiveDue?.isPaid);
  const isAutoSettled = !item.isPaid && !!effectiveDue?.isAutoSettled;
  const isPartiallyPaid = !isSettled && !!effectiveDue?.isPartiallyPaid;
  const hasPartialBreakdown = isPartiallyPaid && typeof effectiveDue?.remainingDue === 'number';
  const displayAmount = hasDueBreakdown ? item._remainingDue : item.amount;
  const originalAmount = effectiveDue ? (effectiveDue.originalAmount ?? item.amount) : item.amount;
  const paidAmount = effectiveDue ? (effectiveDue.paidAmount || 0) : 0;
  const remainingDueAmount = effectiveDue ? (effectiveDue.remainingDue ?? item.amount) : item.amount;

  let paymentLabel = isInlineBankBadge
    ? (payment?.displayShort || (isArabic ? 'العربي DC' : 'Arab Bank DC'))
    : isInlineCashBadge
    ? (payment?.displayShort || (isArabic ? 'كاش' : 'Cash'))
    : (payment?.displayName || item.paymentMethod);
  if (isCcPaid) {
    const targetAcc = getAccountById && item.targetCard ? getAccountById(item.targetCard) : null;
    const targetName = targetAcc
      ? targetAcc.displayName
      : item.targetCard === 'cc_ca'
      ? (isArabic ? 'أجريكول (CC CA)' : 'Crédit Agricole')
      : (isArabic ? 'العربي (CC AR)' : 'Arab Bank');
    paymentLabel = `${payment?.displayShort || paymentLabel} ➡️ ${targetName}`;
  } else if (isSwitch) {
    const toAcc = getAccountById && item.toAccount ? getAccountById(item.toAccount) : null;
    const toName = toAcc
      ? toAcc.displayShort
      : item.toAccount === 'csh'
      ? (isArabic ? 'كاش' : 'Cash')
      : (isArabic ? 'DC / بنك' : 'DC Bank');
    paymentLabel = `${payment?.displayShort || paymentLabel} ➡️ ${toName}`;
  }

  const handleSettlePress = () => {
    const cardObj = getAccountById ? getAccountById(item.paymentMethod) : null;
    const cardName = cardObj?.displayName || item.paymentMethod;
    const txTitle = item.note || category.displayName;
    const settleAmount = hasPartialBreakdown || hasDueBreakdown ? remainingDueAmount : item.amount;

    Alert.alert(
      isArabic
        ? (isPartiallyPaid ? 'سداد المتبقي من المعاملة 💳' : 'سداد معاملة كارت الائتمان 💳')
        : (isPartiallyPaid ? 'Settle Remaining Balance 💳' : 'Settle Credit Card Transaction 💳'),
      isArabic
        ? `المعاملة: ${txTitle}\n${isPartiallyPaid ? `إجمالي المعاملة: ${formatAmount(originalAmount)} ${currency.symbol}\nالمسدد سابقاً: ${formatAmount(paidAmount)} ${currency.symbol}\nالفارق المتبقي للسداد: ${formatAmount(settleAmount)} ${currency.symbol}` : `القيمة: ${formatAmount(settleAmount)} ${currency.symbol}`}\nالكارت: ${cardName}\n\nاختر الحساب المراد خصم مبلغ السداد منه:`
        : `Transaction: ${txTitle}\n${isPartiallyPaid ? `Original: ${formatAmount(originalAmount)} ${currency.symbol}\nAlready Paid: ${formatAmount(paidAmount)} ${currency.symbol}\nRemaining Due: ${formatAmount(settleAmount)} ${currency.symbol}` : `Amount: ${formatAmount(settleAmount)} ${currency.symbol}`}\nCard: ${cardName}\n\nSelect source account:`,
      [
        { text: isArabic ? 'إلغاء' : 'Cancel', style: 'cancel' },
        {
          text: isArabic ? 'خصم من البنك (DC) 🏦' : 'Pay from DC Bank 🏦',
          onPress: async () => {
            if (settleCreditCardTransaction) {
              await settleCreditCardTransaction(item, 'dc', hasPartialBreakdown || hasDueBreakdown ? settleAmount : null);
              Alert.alert(
                isArabic ? 'تم السداد بنجاح 🎉' : 'Settled Successfully 🎉',
                isArabic
                  ? `تم تسجيل سداد بقيمة ${formatAmount(settleAmount)} ${currency.symbol} مخصومة من البنك (DC) وتخفيض مديونية البطاقة فورياً.`
                  : `Payment of ${formatAmount(settleAmount)} ${currency.symbol} recorded from DC Bank.`
              );
            }
          },
        },
        {
          text: isArabic ? 'خصم من الكاش (Cash) 💵' : 'Pay from Cash 💵',
          onPress: async () => {
            if (settleCreditCardTransaction) {
              await settleCreditCardTransaction(item, 'csh', hasPartialBreakdown || hasDueBreakdown ? settleAmount : null);
              Alert.alert(
                isArabic ? 'تم السداد بنجاح 🎉' : 'Settled Successfully 🎉',
                isArabic
                  ? `تم تسجيل سداد بقيمة ${formatAmount(settleAmount)} ${currency.symbol} مخصومة من الكاش وتخفيض مديونية البطاقة فورياً.`
                  : `Payment of ${formatAmount(settleAmount)} ${currency.symbol} recorded from Cash.`
              );
            }
          },
        },
      ]
    );
  };

  const handleUnsettlePress = () => {
    if (isAutoSettled) {
      Alert.alert(
        isArabic ? 'مسددة تلقائياً ✓' : 'Covered by Card Payments ✓',
        isArabic
          ? `هذه المعاملة مغطاة بالفعل بقيمة ${formatAmount(originalAmount)} ${currency.symbol} من خلال دفعات سداد الكارت العامة المسجلة (من الأقدم للأحدث).\n\nلتعديل حالة السداد يمكنك مراجعة أو تعديل دفعة السداد من «سجلات تسديد الكروت».`
          : `This purchase (${formatAmount(originalAmount)} ${currency.symbol}) is already covered by your general card payments (oldest-first).\n\nTo change this, review or edit the payment in Card Payment Records.`,
        [{ text: isArabic ? 'حسناً' : 'OK' }]
      );
      return;
    }
    Alert.alert(
      isArabic ? 'معاملة مسددة ✓' : 'Settled Transaction ✓',
      isArabic
        ? `هذه المعاملة مسددة بالفعل بقيمة ${formatAmount(item.amount)} ${currency.symbol}.\nهل ترغب في إلغاء سدادها وإعادتها كمديونية مستحقة؟`
        : `This transaction is already settled. Would you like to revert its settlement?`,
      [
        { text: isArabic ? 'إغلاق' : 'Close', style: 'cancel' },
        {
          text: isArabic ? 'إلغاء السداد ↩️' : 'Revert Settlement ↩️',
          style: 'destructive',
          onPress: async () => {
            if (unsettleCreditCardTransaction) {
              await unsettleCreditCardTransaction(item);
              Alert.alert(
                isArabic ? 'تم الإلغاء' : 'Reverted',
                isArabic ? 'تم إلغاء سداد المعاملة وإعادتها كمستحق في الكارت.' : 'Settlement has been reverted.'
              );
            }
          },
        },
      ]
    );
  };

  const handleDelete = () => {
    Alert.alert(
      isArabic ? 'حذف المعاملة' : 'Delete Transaction',
      isArabic
        ? `هل أنت متأكد من حذف هذه المعاملة (${category.displayName} - ${formatAmount(item.amount)} ${currency.symbol})؟`
        : `Are you sure you want to delete this transaction (${category.displayName} - ${formatAmount(item.amount)} ${currency.symbol})?`,
      [
        { text: isArabic ? 'إلغاء' : 'Cancel', style: 'cancel' },
        {
          text: isArabic ? 'حذف' : 'Delete',
          style: 'destructive',
          onPress: () => (onDelete ? onDelete(item) : deleteTransaction(item.id)),
        },
      ]
    );
  };

  const formattedTime = (() => {
    if (item.time) return item.time;
    const ts = item.createdAt;
    if (!ts) return '';
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return '';
    let hours = d.getHours();
    const mins = String(d.getMinutes()).padStart(2, '0');
    const isPm = hours >= 12;
    hours = hours % 12 || 12;
    const period = isArabic ? (isPm ? 'م' : 'ص') : (isPm ? 'PM' : 'AM');
    return `${hours}:${mins} ${period}`;
  })();

  const dateTimeText = formattedTime ? `${item.date} • ${formattedTime}` : item.date;

  return (
    <View
      style={[
        grouped ? styles.groupedRow : [styles.card, SHADOWS.small],
        grouped && !isLast && (isDarkMode ? { borderBottomWidth: 1, borderBottomColor: themeColors.border } : styles.groupedDivider),
        isArabic && { flexDirection: 'row-reverse' },
        !grouped && isDarkMode && { backgroundColor: themeColors.surface, borderColor: themeColors.border },
      ]}
    >
      {/* Category Icon */}
      <View
        style={[
          styles.iconContainer,
          grouped
            ? {
                backgroundColor: isDarkMode ? themeColors.primaryLight : '#ECE6DA',
                borderWidth: 1,
                borderColor: isDarkMode ? themeColors.border : '#E3DCCD',
                borderRadius: 12,
                width: 40,
                height: 40,
              }
            : { backgroundColor: isDarkMode ? themeColors.primaryLight : category.bgColor },
          !grouped && isDarkMode && { borderWidth: 1, borderColor: themeColors.border },
        ]}
      >
        <MaterialCommunityIcons
          name={category.icon}
          size={grouped ? 20 : 18}
          color={isDarkMode ? themeColors.primary : (grouped ? '#8D5B3C' : category.color)}
        />
      </View>

      {/* Main Details (Flexible middle column, never overlaps) */}
      <View style={[styles.detailsContainer, isArabic ? { alignItems: 'flex-end', marginRight: 10 } : { alignItems: 'flex-start', marginLeft: 10 }]}>
        <View style={[styles.categoryTitleRow, isArabic && { flexDirection: 'row-reverse' }]}>
          <Text
            style={[
              styles.categoryName,
              grouped && !isDarkMode && { color: '#1F1E1A', fontWeight: '800', fontSize: 13.5 },
              isDarkMode && { color: themeColors.textPrimary },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit={true}
            minimumFontScale={0.8}
          >
            {category.displayName}
          </Text>

          {hasInlinePaymentBadge && (
            <View
              style={[
                grouped && !isDarkMode
                  ? styles.warmPaymentBadge
                  : isInlineBankBadge
                  ? styles.paymentBadgeDcInline
                  : styles.paymentBadgeCashInline,
                isArabic && { flexDirection: 'row-reverse' },
              ]}
            >
              <MaterialCommunityIcons
                name={isInlineCashBadge ? 'cash' : 'bank-outline'}
                size={isInlineBankBadge ? 11 : 10}
                color={grouped && !isDarkMode ? '#5C574D' : (isInlineBankBadge ? '#FFFFFF' : '#5C4033')}
              />
              <Text
                style={[
                  grouped && !isDarkMode
                    ? styles.warmPaymentBadgeText
                    : isInlineBankBadge
                    ? styles.paymentMethodTextDcInline
                    : styles.paymentMethodTextCashInline,
                  isArabic && { textAlign: 'right' },
                ]}
                numberOfLines={1}
              >
                {paymentLabel}
              </Text>
            </View>
          )}
        </View>

        {item.note ? (
          <Text
            style={[
              styles.noteText,
              grouped && !isDarkMode && { color: '#5C574D' },
              isDarkMode && { color: themeColors.textSecondary },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit={true}
            minimumFontScale={0.8}
          >
            {item.note}
          </Text>
        ) : null}

        <View style={[styles.metaRow, isArabic && { flexDirection: 'row-reverse' }]}>
          <Text
            style={[
              styles.dateText,
              grouped && !isDarkMode && { color: '#8A8478' },
              isDarkMode && { color: themeColors.textMuted },
            ]}
          >
            {dateTimeText}
          </Text>
        </View>

        {!hasInlinePaymentBadge && (
          <View
            style={[
              styles.paymentBadge,
              isDarkMode && { backgroundColor: themeColors.surfaceSecondary, borderColor: themeColors.border },
              isArabic && { flexDirection: 'row-reverse' },
            ]}
          >
            <MaterialCommunityIcons
              name={isSwitch ? 'swap-horizontal' : item.paymentMethod === 'csh' ? 'cash' : 'credit-card-outline'}
              size={12}
              color={isDarkMode ? themeColors.primary : '#1E3A8A'}
            />
            <Text
              style={[
                styles.paymentMethodText,
                isDarkMode && { color: themeColors.textPrimary },
                isArabic && { textAlign: 'right' },
              ]}
              numberOfLines={2}
            >
              {paymentLabel}
            </Text>
          </View>
        )}

        {grace && (
          <Text style={styles.graceText} numberOfLines={1} adjustsFontSizeToFit={true} minimumFontScale={0.75}>
            {isArabic
              ? `سداد ${grace.dueDate} (${grace.remainingGraceDays} يوم متبقي)`
              : `Due ${grace.dueDate} (${grace.remainingGraceDays}d left)`}
          </Text>
        )}

        {isPartiallyPaid && !hideSettleAction && (
          <View style={[styles.partialBadge, isArabic && { flexDirection: 'row-reverse' }]}>
            <MaterialCommunityIcons name="progress-clock" size={11} color="#B45309" />
            <Text style={styles.partialBadgeText} numberOfLines={2}>
              {isArabic
                ? `مدفوع جزئياً: ${formatAmount(paidAmount)} من ${formatAmount(originalAmount)} • المتبقي: ${formatAmount(remainingDueAmount)}`
                : `Partial: ${formatAmount(paidAmount)} / ${formatAmount(originalAmount)} • Due: ${formatAmount(remainingDueAmount)}`}
            </Text>
          </View>
        )}

        {item.receiptUri && (
          <TouchableOpacity
            onPress={() => setReceiptPreviewVisible(true)}
            style={{
              flexDirection: isArabic ? 'row-reverse' : 'row',
              alignItems: 'center',
              gap: 4,
              marginTop: 4,
              paddingHorizontal: 8,
              paddingVertical: 3,
              borderRadius: 6,
              backgroundColor: isDarkMode ? themeColors.primaryLight : '#ECFDF5',
              borderWidth: 1,
              borderColor: isDarkMode ? 'rgba(0, 230, 118, 0.35)' : '#6EE7B7',
            }}
          >
            <MaterialCommunityIcons name="receipt" size={12} color={isDarkMode ? themeColors.primary : '#059669'} />
            <Text style={{ fontSize: 10, fontWeight: '800', color: isDarkMode ? themeColors.primary : '#059669' }}>
              {isArabic ? 'عرض صورة الفاتورة 🧾' : 'View Receipt 🧾'}
            </Text>
          </TouchableOpacity>
        )}

        {isCcPurchase && !hideSettleAction && (
          <View style={[styles.settleActionRow, isArabic && { flexDirection: 'row-reverse' }]}>
            {isSettled ? (
              <TouchableOpacity
                style={[styles.settledBadge, isDarkMode && { backgroundColor: themeColors.primaryLight, borderColor: 'rgba(0, 230, 118, 0.35)' }, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={handleUnsettlePress}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons name="check-circle" size={12} color={isDarkMode ? themeColors.primary : '#15803D'} />
                <Text style={[styles.settledBadgeText, isDarkMode && { color: themeColors.primary }]}>
                  {isArabic ? 'مسددة ✓' : 'Settled ✓'}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.settleButton, isDarkMode && { backgroundColor: themeColors.surfaceSecondary, borderColor: themeColors.border }, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={handleSettlePress}
                activeOpacity={0.75}
              >
                <MaterialCommunityIcons name="credit-card-check-outline" size={13} color={isDarkMode ? themeColors.primary : '#1D4ED8'} />
                <Text style={[styles.settleButtonText, isDarkMode && { color: themeColors.primary }]}>
                  {isArabic
                    ? (isPartiallyPaid ? 'سداد المتبقي 💳' : 'سداد المعاملة 💳')
                    : (isPartiallyPaid ? 'Settle Remaining 💳' : 'Settle 💳')}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      {/* Amount and delete button (clean, dedicated column with zero overlapping) */}
      <View style={[styles.rightCol, isArabic ? { alignItems: 'flex-start' } : { alignItems: 'flex-end' }]}>
        <View
          style={[
            styles.amountRow,
            grouped && !isDarkMode && styles.warmAmountPill,
            grouped && isDarkMode && {
              backgroundColor: themeColors.surfaceSecondary,
              paddingHorizontal: 9,
              paddingVertical: 4,
              borderRadius: 10,
            },
            isArabic && { flexDirection: 'row-reverse' },
          ]}
        >
          <Text
            style={[
              styles.amountText,
              {
                color: isDarkMode
                  ? (isIncome ? themeColors.income : themeColors.expense)
                  : grouped
                  ? (isIncome ? '#1D3B34' : '#1F1E1A')
                  : (isIncome ? COLORS.incomeDark : COLORS.expense),
              },
            ]}
          >
            {isIncome ? '+' : '-'} {formatAmount(displayAmount)}
          </Text>
          <Text
            style={[
              styles.currencySymbol,
              grouped && !isDarkMode && { color: '#757065' },
              isDarkMode && { color: themeColors.textMuted },
            ]}
          >
            {currency.symbol}
          </Text>
        </View>
        {isPartiallyPaid && hasDueBreakdown && (
          <Text style={styles.remainingHintText}>
            {isArabic ? 'المتبقي' : 'Left'}
          </Text>
        )}

        {/* Action buttons: Edit + Delete */}
        <View style={[styles.actionButtonsRow, isArabic && { flexDirection: 'row-reverse' }]}>
          {onEdit && (
            <TouchableOpacity
              onPress={() => onEdit(item)}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              style={[styles.editButton, isDarkMode && { backgroundColor: themeColors.infoLight }]}
              activeOpacity={0.6}
            >
              <MaterialCommunityIcons name="pencil-outline" size={14} color={isDarkMode ? themeColors.info : '#2563EB'} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={handleDelete}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 8 }}
            style={[styles.deleteButton, isDarkMode && { backgroundColor: themeColors.expenseLight }]}
            activeOpacity={0.6}
          >
            <MaterialCommunityIcons name="trash-can-outline" size={15} color={isDarkMode ? themeColors.expense : '#DC2626'} />
          </TouchableOpacity>
        </View>
      </View>

      {item.receiptUri && (
        <Modal visible={receiptPreviewVisible} transparent animationType="fade" onRequestClose={() => setReceiptPreviewVisible(false)}>
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
            <TouchableOpacity
              onPress={() => setReceiptPreviewVisible(false)}
              style={{ position: 'absolute', top: 45, right: 20, backgroundColor: '#FFFFFF', borderRadius: 20, padding: 6 }}
            >
              <MaterialCommunityIcons name="close" size={24} color="#0F172A" />
            </TouchableOpacity>
            <Image
              source={{ uri: item.receiptUri }}
              style={{ width: '95%', height: '75%', borderRadius: 16 }}
              resizeMode="contain"
            />
          </View>
        </Modal>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    width: '100%',
  },
  groupedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
    paddingVertical: 12,
    paddingHorizontal: 14,
    width: '100%',
  },
  groupedDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#EEE9DF',
  },
  warmPaymentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: '#EFEAE0',
  },
  warmPaymentBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#5C574D',
  },
  warmAmountPill: {
    backgroundColor: '#ECE6DA',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailsContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  categoryTitleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    maxWidth: '100%',
  },
  categoryName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  noteText: {
    fontSize: 10.5,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    gap: 4,
  },
  dateText: {
    fontSize: 9.5,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#CBD5E1',
  },
  paymentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    maxWidth: '100%',
  },
  paymentMethodText: {
    fontSize: 11,
    color: '#1E3A8A',
    fontWeight: '700',
    flexShrink: 1,
    lineHeight: 15,
  },
  paymentBadgeDcInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    backgroundColor: '#1E3A5F',
    borderWidth: 1,
    borderColor: '#0F2744',
    flexShrink: 1,
  },
  paymentMethodTextDcInline: {
    fontSize: 9,
    color: '#FFFFFF',
    fontWeight: '700',
    lineHeight: 12.5,
  },
  paymentBadgeCashInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 5.5,
    paddingVertical: 2,
    borderRadius: 5,
    backgroundColor: '#F5EBD6',
    borderWidth: 1,
    borderColor: '#D6C096',
    flexShrink: 1,
  },
  paymentMethodTextCashInline: {
    fontSize: 8.5,
    color: '#5C4033',
    fontWeight: '700',
    lineHeight: 11.5,
  },
  graceText: {
    fontSize: 9,
    color: '#2563EB',
    fontWeight: '700',
    marginTop: 2,
  },
  rightCol: {
    justifyContent: 'center',
    minWidth: 70,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
  },
  amountText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  currencySymbol: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  editButton: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButton: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  settleActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
  },
  settleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#93C5FD',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 8,
    gap: 4,
  },
  settleButtonText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  settledBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#86EFAC',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 8,
    gap: 4,
  },
  settledBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#15803D',
  },
  partialBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginTop: 3,
    gap: 4,
    maxWidth: '100%',
  },
  partialBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#92400E',
    flexShrink: 1,
  },
  remainingHintText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#B45309',
    marginTop: 1,
  },
});
