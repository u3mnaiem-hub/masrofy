import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  Alert,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../constants/theme';
import { useExpense } from '../context/ExpenseContext';
import { TransactionItem } from '../components/TransactionItem';
import { AddTransactionModal } from '../components/AddTransactionModal';
import { getCategoryById, getPaymentMethodById } from '../constants/categories';
import { saveExcelToChosenFolder, shareExcelFile } from '../utils/excelHelper';
import { computeCardDuesList } from '../utils/cardDuesHelper';

export const HistoryScreen = () => {
  const {
    transactions,
    currency,
    formatAmount,
    language,
    isArabic,
    getCategory,
    allExpenseCategories,
    allPaymentMethods,
    isCreditCardMethod,
    getAccountById,
    carryOvers,
    customAccounts,
    archivedMonths,
    deleteArchivedMonth,
    updateArchivedMonthDates,
    addArchivedTransaction,
    updateArchivedTransaction,
    deleteArchivedTransaction,
    isDarkMode,
    themeColors,
  } = useExpense();
  const { width: winWidth } = useWindowDimensions();

  // Tab: 'current' (current cycle transactions) vs 'archive' (archived past months history file)
  const [activeTab, setActiveTab] = useState('current');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('all'); // 'all', 'expense', 'cards', 'income'
  const [cardsSubFilter, setCardsSubFilter] = useState('payments'); // 'payments' | 'dues'
  const [cardsChoiceModalVisible, setCardsChoiceModalVisible] = useState(false);

  // Modal to inspect & edit a selected archived month's dates and transactions
  const [selectedArchiveId, setSelectedArchiveId] = useState(null);
  const selectedArchive = useMemo(
    () => (archivedMonths || []).find((a) => a.id === selectedArchiveId) || null,
    [archivedMonths, selectedArchiveId]
  );
  const [archiveSearch, setArchiveSearch] = useState('');
  const [editingDatesOpen, setEditingDatesOpen] = useState(false);
  const [editStartDate, setEditStartDate] = useState('');
  const [editEndDate, setEditEndDate] = useState('');
  const [editingTransaction, setEditingTransaction] = useState(null);
  // Archive transaction add/edit modal state: { mode: 'add' | 'edit', tx: null | txObj }
  const [archiveTxModal, setArchiveTxModal] = useState(null);

  const openArchiveDetails = (item) => {
    setSelectedArchiveId(item.id);
    setEditStartDate(item.cycleStartDate || '');
    setEditEndDate(item.cycleEndDate || '');
    setEditingDatesOpen(false);
    setArchiveSearch('');
  };

  const handleSaveArchiveDates = async () => {
    if (!selectedArchive) return;
    const s = (editStartDate || '').trim();
    const e = (editEndDate || '').trim();
    const isValid = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(new Date(d).getTime());
    if (!isValid(s) || !isValid(e)) {
      Alert.alert(
        isArabic ? 'تاريخ غير صحيح' : 'Invalid Date',
        isArabic ? 'يرجى إدخال التاريخ بصيغة YYYY-MM-DD (مثال: 2026-10-22)' : 'Please enter dates as YYYY-MM-DD (e.g. 2026-10-22)'
      );
      return;
    }
    await updateArchivedMonthDates(selectedArchive.id, { cycleStartDate: s, cycleEndDate: e });
    setEditingDatesOpen(false);
    Alert.alert(
      isArabic ? 'تم تحديث التواريخ ✅' : 'Dates Updated ✅',
      isArabic ? `تم تحديث فترة الشهر المؤرشف إلى ${s} ➔ ${e}` : `Updated archived cycle dates to ${s} ➔ ${e}`
    );
  };

  // Compute unpaid & partially paid credit card dues sorted oldest-to-newest
  const cardDuesData = useMemo(() => {
    return computeCardDuesList({
      transactions,
      carryOvers,
      customAccounts,
      isCreditCardMethod,
    });
  }, [transactions, carryOvers, customAccounts, isCreditCardMethod]);

  const cardPaymentsCount = useMemo(() => {
    return transactions.filter((t) => t.type === 'cc_pyd' || t.categoryId === 'cc_pyd').length;
  }, [transactions]);

  // Filtered transactions for CURRENT month (newest-first, except card dues which are oldest-first)
  const filteredList = useMemo(() => {
    const baseList =
      filterType === 'cards' && cardsSubFilter === 'dues'
        ? cardDuesData.duesList
        : transactions;

    return baseList.filter((t) => {
      if (filterType === 'expense') {
        if (t.type === 'income' || t.type === 'switch' || t.categoryId === 'switch') return false;
      } else if (filterType === 'cards') {
        if (cardsSubFilter === 'payments') {
          if (t.type !== 'cc_pyd' && t.categoryId !== 'cc_pyd') return false;
        }
        // When cardsSubFilter === 'dues', baseList already contains unpaid/partially paid card purchases sorted oldest-first
      } else if (filterType === 'income') {
        if (t.type !== 'income' && t.categoryId !== 'incomings') return false;
      }

      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const category = getCategory ? getCategory(t.categoryId) : getCategoryById(t.categoryId, language);
        const payment = getAccountById ? getAccountById(t.paymentMethod) : getPaymentMethodById(t.paymentMethod, language);
        const matchNote = (t.note || '').toLowerCase().includes(query);
        const matchCategory = (category.displayName || '').toLowerCase().includes(query);
        const matchPayment = (payment?.displayName || '').toLowerCase().includes(query);
        const matchAmount = t.amount.toString().includes(query);
        const matchRemaining = t._remainingDue != null && t._remainingDue.toString().includes(query);
        return matchNote || matchCategory || matchPayment || matchAmount || matchRemaining;
      }

      return true;
    });
  }, [transactions, filterType, cardsSubFilter, cardDuesData, searchQuery, language]);

  // Total for current filtered results (excluding internal switch transfers)
  const totalAmount = useMemo(() => {
    if (filterType === 'cards' && cardsSubFilter === 'dues') {
      return filteredList.reduce((acc, t) => acc + (parseFloat(t._remainingDue ?? t.amount) || 0), 0);
    }
    if (filterType === 'cards' && cardsSubFilter === 'payments') {
      return filteredList.reduce((acc, t) => acc + (parseFloat(t.amount) || 0), 0);
    }
    return filteredList.reduce((acc, t) => {
      const amt = parseFloat(t.amount) || 0;
      if (t.type === 'switch' || t.categoryId === 'switch') return acc;
      return t.type === 'income' ? acc + amt : acc - amt;
    }, 0);
  }, [filteredList, filterType, cardsSubFilter]);

  // Filtered transactions for SELECTED ARCHIVED month
  const selectedArchiveFilteredTxs = useMemo(() => {
    if (!selectedArchive || !selectedArchive.transactions) return [];
    if (!archiveSearch.trim()) return selectedArchive.transactions;
    const query = archiveSearch.trim().toLowerCase();
    return selectedArchive.transactions.filter((t) => {
      const category = getCategory ? getCategory(t.categoryId) : getCategoryById(t.categoryId, language);
      const payment = getAccountById ? getAccountById(t.paymentMethod) : getPaymentMethodById(t.paymentMethod, language);
      const matchNote = (t.note || '').toLowerCase().includes(query);
      const matchCategory = (category?.displayName || '').toLowerCase().includes(query);
      const matchPayment = (payment?.displayName || '').toLowerCase().includes(query);
      const matchAmount = (t.amount ?? '').toString().includes(query);
      return matchNote || matchCategory || matchPayment || matchAmount;
    });
  }, [selectedArchive, archiveSearch, getCategory, getAccountById, language]);

  // Net total for filtered archived month transactions (excluding internal switch transfers)
  const selectedArchiveFilteredNet = useMemo(() => {
    return selectedArchiveFilteredTxs.reduce((acc, t) => {
      const amt = parseFloat(t.amount) || 0;
      if (t.type === 'switch' || t.categoryId === 'switch') return acc;
      return t.type === 'income' ? acc + amt : acc - amt;
    }, 0);
  }, [selectedArchiveFilteredTxs]);

  const handleDeleteArchive = (item) => {
    Alert.alert(
      isArabic ? 'حذف هذا الشهر من الأرشيف' : 'Delete Archived Month',
      isArabic
        ? `هل أنت متأكد من حذف سجل الشهر (${item.cycleStartDate} إلى ${item.cycleEndDate}) نهائياً؟`
        : `Delete archive for ${item.cycleStartDate} to ${item.cycleEndDate} permanently?`,
      [
        { text: isArabic ? 'إلغاء' : 'Cancel', style: 'cancel' },
        {
          text: isArabic ? 'نعم، حذف' : 'Yes, Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteArchivedMonth(item.id);
            if (selectedArchiveId === item.id) setSelectedArchiveId(null);
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[
        styles.safeArea,
        { backgroundColor: themeColors.background },
        themeColors.isGradient && { experimental_backgroundImage: themeColors.canvasGradientCss },
      ]}
    >
      {/* Header */}
      <View
        style={[
          styles.header,
          isDarkMode && { backgroundColor: themeColors.surface, borderBottomColor: themeColors.border },
          themeColors.isGradient && { experimental_backgroundImage: themeColors.cardGradientCss },
        ]}
      >
        <Text style={[styles.headerTitle, isDarkMode && { color: themeColors.textPrimary }]}>
          {activeTab === 'current'
            ? filterType === 'cards' && cardsSubFilter === 'dues'
              ? isArabic ? 'مستحقات الكروت (من الأقدم للأحدث)' : 'Card Dues (Oldest First)'
              : filterType === 'cards' && cardsSubFilter === 'payments'
                ? isArabic ? 'سجل تسديد الكروت (من الأحدث للأقدم)' : 'Card Payments (Newest First)'
                : isArabic ? 'سجل المعاملات (من الأحدث للأقدم)' : 'Transaction History (Newest First)'
            : isArabic ? 'الشهور السابقة 📁' : 'Past Months Archive (History File) 📁'}
        </Text>
      </View>

      {/* Top Segment Switcher: الشهر الحالي vs أرشيف الشهور */}
      <View style={[styles.tabSegmentContainer, isArabic && { flexDirection: 'row-reverse' }]}>
        <TouchableOpacity
          style={[styles.tabSegmentBtn, activeTab === 'current' && { backgroundColor: themeColors.primary, borderColor: themeColors.primaryDark }]}
          onPress={() => setActiveTab('current')}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons
            name="calendar-today"
            size={16}
            color={activeTab === 'current' ? '#FFFFFF' : COLORS.textSecondary}
          />
          <Text style={[styles.tabSegmentText, activeTab === 'current' && styles.tabSegmentTextActive]}>
            {isArabic ? `الشهر الحالي (${transactions.length})` : `Current Month (${transactions.length})`}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabSegmentBtn, activeTab === 'archive' && { backgroundColor: themeColors.primary, borderColor: themeColors.primaryDark }]}
          onPress={() => setActiveTab('archive')}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons
            name="archive-clock"
            size={16}
            color={activeTab === 'archive' ? '#FFFFFF' : COLORS.textSecondary}
          />
          <Text style={[styles.tabSegmentText, activeTab === 'archive' && styles.tabSegmentTextActive]}>
            {isArabic ? `الشهور السابقة (${archivedMonths.length})` : `History File (${archivedMonths.length})`}
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'current' ? (
        /* CURRENT MONTH VIEW */
        <View style={styles.container}>
          {/* Search input */}
          <View style={[styles.searchBar, isArabic && { flexDirection: 'row-reverse' }]}>
            <MaterialCommunityIcons name="magnify" size={20} color={COLORS.textSecondary} />
            <TextInput
              style={[styles.searchInput, isArabic ? { marginRight: 8, marginLeft: 0 } : { marginLeft: 8 }]}
              placeholder={
                isArabic
                  ? 'ابحث بالبند، الوصف، أو المبلغ...'
                  : 'Search by category, note, or amount...'
              }
              placeholderTextColor={COLORS.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              textAlign={isArabic ? 'right' : 'left'}
            />
          </View>

          {/* Horizontally Scrollable Filter Pills */}
          <View style={{ marginBottom: 12 }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[styles.filterRow, isArabic && { flexDirection: 'row-reverse' }]}
            >
              <TouchableOpacity
                style={[styles.filterChip, filterType === 'all' && styles.filterChipActive]}
                onPress={() => setFilterType('all')}
              >
                <Text style={[styles.filterText, filterType === 'all' && styles.filterTextActive]}>
                  {isArabic ? `الكل (${transactions.length})` : `All (${transactions.length})`}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.filterChipCompact, filterType === 'expense' && styles.expenseChipActive]}
                onPress={() => setFilterType('expense')}
              >
                <Text style={[styles.filterTextCompact, filterType === 'expense' && styles.filterTextActive]}>
                  {isArabic ? 'مصروفات 🔻' : 'Expenses 🔻'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.filterChipCompact, filterType === 'cards' && styles.expenseChipActive]}
                onPress={() => setCardsChoiceModalVisible(true)}
              >
                <Text style={[styles.filterTextCompact, filterType === 'cards' && styles.filterTextActive]}>
                  {filterType === 'cards'
                    ? cardsSubFilter === 'dues'
                      ? (isArabic ? 'الكروت: مستحقات ⏳' : 'Cards: Dues ⏳')
                      : (isArabic ? 'الكروت: تسديد 💳' : 'Cards: Paid 💳')
                    : (isArabic ? 'الكروت 💳' : 'Cards 💳')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.filterChipCompact, filterType === 'income' && styles.incomeChipActive]}
                onPress={() => setFilterType('income')}
              >
                <Text style={[styles.filterTextCompact, filterType === 'income' && styles.filterTextActive]}>
                  {isArabic ? 'الوارد 🔺' : 'Income 🔺'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>

          {/* Summary Info */}
          <View style={[styles.summaryRow, isArabic && { flexDirection: 'row-reverse' }]}>
            <Text style={styles.countText}>
              {filterType === 'cards' && cardsSubFilter === 'dues'
                ? (isArabic ? `العدد: ${filteredList.length} معاملة (الأقدم بأعلى)` : `Showing: ${filteredList.length} (Oldest at top)`)
                : filterType === 'cards' && cardsSubFilter === 'payments'
                  ? (isArabic ? `العدد: ${filteredList.length} عملية تسديد (الأحدث بأعلى)` : `Showing: ${filteredList.length} payments (Newest at top)`)
                  : (isArabic ? `العدد: ${filteredList.length} معاملة (الأحدث بأعلى)` : `Showing: ${filteredList.length} (Newest at top)`)}
            </Text>
            <Text style={[styles.sumText, filterType === 'cards' && cardsSubFilter === 'dues' && { color: '#B45309' }]}>
              {filterType === 'cards' && cardsSubFilter === 'dues'
                ? `${isArabic ? 'المستحق: ' : 'Due: '}${formatAmount(totalAmount)} ${currency.symbol}`
                : filterType === 'cards' && cardsSubFilter === 'payments'
                  ? `${isArabic ? 'المسدد: ' : 'Paid: '}${formatAmount(totalAmount)} ${currency.symbol}`
                  : `${isArabic ? 'الصافي: ' : 'Net: '}${totalAmount >= 0 ? '+' : ''}${formatAmount(totalAmount)} ${currency.symbol}`}
            </Text>
          </View>

          {filterType === 'cards' && cardsSubFilter === 'dues' && cardDuesData.totalCarryoverRemaining > 0 && (
            <View style={[styles.carryoverNoticeBox, isArabic && { flexDirection: 'row-reverse' }]}>
              <MaterialCommunityIcons name="history" size={16} color="#B45309" />
              <Text style={[styles.carryoverNoticeText, isArabic && { textAlign: 'right' }]}>
                {isArabic
                  ? `رصيد مرحل غير مسدد من شهر سابق: ${formatAmount(cardDuesData.totalCarryoverRemaining)} ${currency.symbol} (إجمالي المستحقات الكلي: ${formatAmount(cardDuesData.totalDuesOverall)} ${currency.symbol})`
                  : `Unpaid carry-over from previous month: ${formatAmount(cardDuesData.totalCarryoverRemaining)} ${currency.symbol} (Total due: ${formatAmount(cardDuesData.totalDuesOverall)} ${currency.symbol})`}
              </Text>
            </View>
          )}

          {/* Bidirectional (Vertical + Horizontal) Scrollable Transactions List */}
          <ScrollView
            showsVerticalScrollIndicator={true}
            contentContainerStyle={styles.listContent}
          >
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={true}
              contentContainerStyle={{ minWidth: Math.max(winWidth - 32, 340), width: '100%' }}
            >
              <View style={{ flex: 1, width: '100%' }}>
                {filteredList.length > 0 ? (
                  <View
                    style={{
                      backgroundColor: isDarkMode ? themeColors.surface : '#FCFBF8',
                      borderRadius: 24,
                      borderWidth: 1,
                      borderColor: isDarkMode ? themeColors.border : '#E7E0D3',
                      overflow: 'hidden',
                    }}
                  >
                    {filteredList.map((item, idx) => (
                      <TransactionItem
                        key={item.id}
                        item={item}
                        grouped={true}
                        isLast={idx === filteredList.length - 1}
                        dueStatus={cardDuesData.statusByTxId?.[item.id] || null}
                        onEdit={(selectedTx) => setEditingTransaction(selectedTx)}
                      />
                    ))}
                  </View>
                ) : (
                  <View style={styles.emptyWrap}>
                    <MaterialCommunityIcons name="file-search-outline" size={48} color={COLORS.textMuted} />
                    <Text style={styles.emptyTitle}>
                      {isArabic ? 'لا توجد معاملات مطابقة' : 'No Matching Transactions'}
                    </Text>
                    <Text style={styles.emptySub}>
                      {isArabic ? 'جرّب تغيير كلمة البحث أو الفلتر' : 'Try adjusting your search or filter options'}
                    </Text>
                  </View>
                )}
              </View>
            </ScrollView>
          </ScrollView>
        </View>
      ) : (
        /* ARCHIVED MONTHS (HISTORY FILE) VIEW */
        <ScrollView
          showsVerticalScrollIndicator={true}
          contentContainerStyle={styles.archiveContent}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={true}
            contentContainerStyle={{ minWidth: Math.max(winWidth - 32, 340), width: '100%' }}
          >
            <View style={{ flex: 1, width: '100%' }}>
              <View style={[styles.archiveIntroCard, isDarkMode && { backgroundColor: themeColors.surface, borderColor: themeColors.border }, isArabic && { alignItems: 'flex-end' }]}>
                <View style={[styles.archiveIntroHeader, isArabic && { flexDirection: 'row-reverse' }]}>
                  <MaterialCommunityIcons name="folder-text" size={24} color={isDarkMode ? themeColors.primary : '#1D4ED8'} />
                  <Text style={[styles.archiveIntroTitle, isDarkMode && { color: themeColors.textPrimary }]}>
                    {isArabic ? 'الشهور السابقة' : 'Archived Months History File'}
                  </Text>
                </View>
                <Text style={[styles.archiveIntroDesc, isDarkMode && { color: themeColors.textSecondary }, isArabic && { textAlign: 'right' }]}>
                  {isArabic
                    ? 'يتم هنا حفظ كافة معاملات وبيانات الشهور السابقة تلقائياً عند الضغط على "ترحيل وفتح شهر جديد"، ويمكنك استعراض كل شهر وتفاصيل معاملاته في أي وقت.'
                    : 'All transactions & metrics of past months are preserved here upon rollover. Tap any month card to view its full transaction record.'}
                </Text>
              </View>

              {archivedMonths.length > 0 ? (
                archivedMonths.map((item) => {
                  const txCount = item.transactions?.length || 0;
                  const outflow = item.balancesSummary?.totalOutflow ?? item.totalOutflow ?? 0;
                  const actualSpend = item.balancesSummary?.totalExpense ?? item.realTotalSpent ?? 0;
                  const finalRem = item.balancesSummary?.finalRemainingBalance ?? item.netAvailableAfterCards ?? 0;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[styles.archiveCard, SHADOWS.small, isDarkMode && { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}
                      onPress={() => openArchiveDetails(item)}
                      activeOpacity={0.8}
                    >
                      <View style={[styles.archiveCardHeader, isArabic && { flexDirection: 'row-reverse' }]}>
                        <View style={[styles.cycleRangeBadge, isArabic && { flexDirection: 'row-reverse' }]}>
                          <MaterialCommunityIcons name="calendar-month" size={16} color="#1D4ED8" />
                          <Text style={styles.cycleRangeText}>
                            {item.cycleStartDate} ➔ {item.cycleEndDate}
                          </Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => handleDeleteArchive(item)}
                          style={styles.deleteArchiveBtn}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <MaterialCommunityIcons name="trash-can-outline" size={18} color="#EF4444" />
                        </TouchableOpacity>
                      </View>

                      <View style={[styles.archiveCardMetricsRow, isArabic && { flexDirection: 'row-reverse' }]}>
                        <View style={styles.archiveMetric}>
                          <Text style={styles.archiveMetricVal}>{formatAmount(outflow)} {currency.symbol}</Text>
                          <Text style={styles.archiveMetricLbl}>{isArabic ? 'إجمالي السيولة' : 'Outflow'}</Text>
                        </View>
                        <View style={styles.archiveMetricDivider} />
                        <View style={styles.archiveMetric}>
                          <Text style={styles.archiveMetricVal}>{formatAmount(actualSpend)} {currency.symbol}</Text>
                          <Text style={styles.archiveMetricLbl}>{isArabic ? 'استهلاك فعلي' : 'Actual Spent'}</Text>
                        </View>
                        <View style={styles.archiveMetricDivider} />
                        <View style={styles.archiveMetric}>
                          <Text style={[styles.archiveMetricVal, { color: finalRem >= 0 ? '#059669' : '#DC2626' }]}>
                            {formatAmount(finalRem)} {currency.symbol}
                          </Text>
                          <Text style={styles.archiveMetricLbl}>{isArabic ? 'المتبقي نهائي' : 'Final Net'}</Text>
                        </View>
                      </View>

                      <View style={[styles.archiveCardFooter, isArabic && { flexDirection: 'row-reverse' }]}>
                        <Text style={styles.archiveTxCount}>
                          {isArabic ? `📝 ${txCount} معاملة مسجلة في هذا الشهر` : `📝 ${txCount} transactions recorded`}
                        </Text>
                        <View style={[styles.viewDetailsBadge, isArabic && { flexDirection: 'row-reverse' }]}>
                          <Text style={styles.viewDetailsText}>{isArabic ? 'عرض وتعديل' : 'View & Edit'}</Text>
                          <MaterialCommunityIcons
                            name={isArabic ? 'chevron-left' : 'chevron-right'}
                            size={16}
                            color="#2563EB"
                          />
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })
              ) : (
                <View style={styles.emptyWrap}>
                  <MaterialCommunityIcons name="folder-open-outline" size={56} color={COLORS.textMuted} />
                  <Text style={styles.emptyTitle}>
                    {isArabic ? 'لا توجد شهور مؤرشفة حتى الآن' : 'No Archived Months Yet'}
                  </Text>
                  <Text style={[styles.emptySub, { textAlign: 'center', paddingHorizontal: 20 }]}>
                    {isArabic
                      ? 'عند الضغط على "ترحيل وفتح شهر جديد" من الشاشة الرئيسية، سيتم حفظ سجل الشهر الماضي هنا تلقائياً لتتمكن من مراجعته في أي وقت.'
                      : 'When you tap "Rollover & Open New Month", previous cycle transactions will appear here for historical inspection.'}
                  </Text>
                </View>
              )}
            </View>
          </ScrollView>
        </ScrollView>
      )}

      {/* INSPECT & EDIT ARCHIVED MONTH MODAL */}
      <Modal
        visible={!!selectedArchive}
        animationType="slide"
        onRequestClose={() => setSelectedArchiveId(null)}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: isDarkMode ? themeColors.background : COLORS.background }}>
          <View style={[styles.archiveModalHeader, isDarkMode && { backgroundColor: themeColors.surface, borderBottomColor: themeColors.border }, isArabic && { flexDirection: 'row-reverse' }]}>
            <TouchableOpacity
              onPress={() => setSelectedArchiveId(null)}
              style={styles.closeModalBtn}
            >
              <MaterialCommunityIcons name="close" size={24} color={isDarkMode ? themeColors.textPrimary : COLORS.textPrimary} />
            </TouchableOpacity>
            <View style={{ alignItems: 'center', flex: 1 }}>
              <Text style={[styles.archiveModalTitle, isDarkMode && { color: themeColors.textPrimary }]}>
                {isArabic ? 'معاملات الشهر السابق للفترة' : 'Previous Month Transactions'}
              </Text>
              <Text style={[styles.archiveModalSub, { color: '#065F46', fontWeight: '700' }, isDarkMode && { color: '#34D399' }]}>
                {selectedArchive?.cycleStartDate} ➔ {selectedArchive?.cycleEndDate}
              </Text>
            </View>
            <TouchableOpacity
              style={{
                padding: 6,
                borderRadius: 8,
                backgroundColor: '#ECFDF5',
                borderWidth: 1,
                borderColor: '#10B981',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              onPress={() => {
                if (!selectedArchive) return;
                Alert.alert(
                  isArabic ? 'تصدير هذا الشهر إلى إكسيل (.xlsx) 📊' : 'Export Month to Excel (.xlsx) 📊',
                  isArabic ? 'كيف ترغب في تصدير ملف الإكسيل؟' : 'Choose export method:',
                  [
                    { text: isArabic ? 'إلغاء' : 'Cancel', style: 'cancel' },
                    {
                      text: isArabic ? 'حفظ في مجلد بالموبايل 📁' : 'Save to Folder 📁',
                      onPress: () =>
                        saveExcelToChosenFolder({
                          transactions: selectedArchive.transactions || [],
                          balances: selectedArchive.balancesSummary || {},
                          currencySymbol: currency.symbol,
                          isArabic,
                          allExpenseCategories,
                          allPaymentMethods,
                        }),
                    },
                    {
                      text: isArabic ? 'مشاركة الملف 📤' : 'Share File 📤',
                      onPress: () =>
                        shareExcelFile({
                          transactions: selectedArchive.transactions || [],
                          balances: selectedArchive.balancesSummary || {},
                          currencySymbol: currency.symbol,
                          isArabic,
                          allExpenseCategories,
                          allPaymentMethods,
                        }),
                    },
                  ]
                );
              }}
            >
              <MaterialCommunityIcons name="file-excel-outline" size={20} color="#059669" />
            </TouchableOpacity>
          </View>

          {/* Archive Quick Edit Action Bar: Edit Dates + Add Transaction */}
          <View style={{ paddingHorizontal: 16, paddingTop: 10, gap: 8 }}>
            <View style={[{ flexDirection: 'row', gap: 8 }, isArabic && { flexDirection: 'row-reverse' }]}>
              <TouchableOpacity
                style={[styles.archiveActionChip, { backgroundColor: '#EFF6FF', borderColor: '#93C5FD' }, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={() => {
                  if (!editingDatesOpen && selectedArchive) {
                    setEditStartDate(selectedArchive.cycleStartDate || '');
                    setEditEndDate(selectedArchive.cycleEndDate || '');
                  }
                  setEditingDatesOpen((v) => !v);
                }}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="calendar-edit" size={16} color="#1D4ED8" />
                <Text style={[styles.archiveActionChipText, { color: '#1D4ED8' }]} numberOfLines={2}>
                  {isArabic ? 'تعديل تواريخ الشهر' : 'Edit Month Dates'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.archiveActionChip, { backgroundColor: '#ECFDF5', borderColor: '#6EE7B7' }, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={() => setArchiveTxModal({ mode: 'add', tx: null })}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="plus-circle-outline" size={16} color="#065F46" />
                <Text style={[styles.archiveActionChipText, { color: '#065F46' }]} numberOfLines={2}>
                  {isArabic ? 'إضافة معاملة قديمة' : 'Add Old Transaction'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Collapsible Start/End Date Editor */}
            {editingDatesOpen && (
              <View style={styles.archiveDatesEditBox}>
                <View style={[{ flexDirection: 'row', gap: 8 }, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.archiveDateLbl, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'تاريخ البداية' : 'Start Date'}
                    </Text>
                    <TextInput
                      style={styles.archiveDateInput}
                      value={editStartDate}
                      onChangeText={setEditStartDate}
                      placeholder="YYYY-MM-DD"
                      placeholderTextColor={COLORS.textMuted}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.archiveDateLbl, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'تاريخ النهاية' : 'End Date'}
                    </Text>
                    <TextInput
                      style={styles.archiveDateInput}
                      value={editEndDate}
                      onChangeText={setEditEndDate}
                      placeholder="YYYY-MM-DD"
                      placeholderTextColor={COLORS.textMuted}
                    />
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.archiveDateSaveBtn}
                  onPress={handleSaveArchiveDates}
                  activeOpacity={0.85}
                >
                  <Text style={styles.archiveDateSaveBtnText}>
                    {isArabic ? 'حفظ تاريخ البداية والنهاية ✓' : 'Save Start & End Dates ✓'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Search inside archive */}
            <View style={[styles.searchBar, isArabic && { flexDirection: 'row-reverse' }]}>
              <MaterialCommunityIcons name="magnify" size={20} color={COLORS.textSecondary} />
              <TextInput
                style={[styles.searchInput, isArabic ? { marginRight: 8, marginLeft: 0 } : { marginLeft: 8 }]}
                placeholder={
                  isArabic
                    ? 'ابحث بالبند، الوصف، أو المبلغ...'
                    : 'Search by category, note, or amount...'
                }
                placeholderTextColor={COLORS.textMuted}
                value={archiveSearch}
                onChangeText={setArchiveSearch}
                textAlign={isArabic ? 'right' : 'left'}
              />
            </View>
          </View>

          {/* Transactions List of Archived Month */}
          <ScrollView
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30 }}
            showsVerticalScrollIndicator={true}
          >
            <View style={[styles.summaryRow, isArabic && { flexDirection: 'row-reverse' }]}>
              <Text style={styles.countText}>
                {isArabic
                  ? `العدد: ${selectedArchiveFilteredTxs.length} معاملة`
                  : `Showing: ${selectedArchiveFilteredTxs.length}`}
              </Text>
              <Text style={styles.sumText}>
                {archiveSearch.trim()
                  ? `${isArabic ? 'الصافي: ' : 'Net: '}${selectedArchiveFilteredNet >= 0 ? '+' : ''}${formatAmount(selectedArchiveFilteredNet)} ${currency.symbol}`
                  : `${isArabic ? 'الاستهلاك: ' : 'Spent: '}${formatAmount(selectedArchive?.balancesSummary?.totalExpense ?? selectedArchive?.realTotalSpent ?? 0)} ${currency.symbol}`}
              </Text>
            </View>

            {selectedArchiveFilteredTxs.length > 0 ? (
              selectedArchiveFilteredTxs.map((item) => (
                <TransactionItem
                  key={item.id}
                  item={item}
                  hideSettleAction={true}
                  onEdit={(tx) => {
                    Alert.alert(
                      isArabic ? 'تحذير: تعديل بيان مالي مؤرشف ⚠️' : 'Warning: Editing Archived Record ⚠️',
                      isArabic
                        ? 'هذا البيان المالي ينتمي إلى شهر مؤرشف. هذا التعديل يتم على مسؤوليتك، وسيُكتب في وصف المعاملة تاريخ التعديل تلقائياً.\n\nهل تريد المتابعة؟'
                        : 'This financial record belongs to an archived month. This edit is at your own responsibility, and the edit date will be recorded in the transaction description.\n\nDo you want to continue?',
                      [
                        { text: isArabic ? 'إلغاء' : 'Cancel', style: 'cancel' },
                        {
                          text: isArabic ? 'متابعة على مسؤوليتي' : 'Continue',
                          onPress: () => setArchiveTxModal({ mode: 'edit', tx }),
                        },
                      ]
                    );
                  }}
                  onDelete={(tx) => {
                    if (selectedArchive) {
                      deleteArchivedTransaction(selectedArchive.id, tx.id);
                    }
                  }}
                />
              ))
            ) : (
              <View style={styles.emptyWrap}>
                <MaterialCommunityIcons name="file-search-outline" size={40} color={COLORS.textMuted} />
                <Text style={styles.emptyTitle}>{isArabic ? 'لا توجد معاملات مطابقة' : 'No Matching Transactions'}</Text>
              </View>
            )}
          </ScrollView>

          {/* Add / Edit Transaction inside Archived Month */}
          <AddTransactionModal
            visible={!!archiveTxModal}
            initialType={archiveTxModal?.tx?.type || 'expense'}
            editingTransaction={archiveTxModal?.mode === 'edit' ? archiveTxModal.tx : null}
            onClose={() => setArchiveTxModal(null)}
            onCustomSubmit={async (payload, editedTx) => {
              if (!selectedArchive) return;
              if (editedTx && editedTx.id) {
                const now = new Date();
                const editDateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
                const auditStamp = isArabic ? `عدل بتاريخ ${editDateStr}` : `Edited on ${editDateStr}`;
                const rawNote = (payload.note || '').trim();
                const stampedNote = rawNote.includes(auditStamp)
                  ? rawNote
                  : rawNote
                    ? `${rawNote} (${auditStamp})`
                    : auditStamp;
                await updateArchivedTransaction(selectedArchive.id, editedTx.id, {
                  ...payload,
                  note: stampedNote,
                });
              } else {
                await addArchivedTransaction(selectedArchive.id, payload);
              }
            }}
          />
        </SafeAreaView>
      </Modal>
      {/* Edit Transaction Modal */}
      <AddTransactionModal
        visible={!!editingTransaction}
        initialType={editingTransaction?.type || 'expense'}
        editingTransaction={editingTransaction}
        onClose={() => setEditingTransaction(null)}
      />

      {/* Cards Filter Choice Modal: Payments vs Dues */}
      <Modal
        visible={cardsChoiceModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCardsChoiceModalVisible(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          style={styles.choiceModalBackdrop}
          onPress={() => setCardsChoiceModalVisible(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[
              styles.choiceModalCard,
              isDarkMode && { backgroundColor: themeColors.surface, borderColor: themeColors.border },
            ]}
            onPress={() => {}}
          >
            <View style={[styles.choiceModalHeader, isArabic && { flexDirection: 'row-reverse' }]}>
              <MaterialCommunityIcons name="credit-card-multiple-outline" size={22} color={themeColors.primary} />
              <Text style={[styles.choiceModalTitle, isDarkMode && { color: themeColors.textPrimary }]}>
                {isArabic ? 'اختر نوع سجلات الكروت' : 'Choose Card Records Type'}
              </Text>
            </View>
            <Text style={[styles.choiceModalSub, isDarkMode && { color: themeColors.textSecondary }, isArabic && { textAlign: 'right' }]}>
              {isArabic
                ? 'ما السجلات التي تريد عرضها الآن؟'
                : 'Which card records would you like to view?'}
            </Text>

            <TouchableOpacity
              style={[
                styles.choiceOptionBtn,
                filterType === 'cards' && cardsSubFilter === 'payments' && styles.choiceOptionBtnSelectedGreen,
                isArabic && { flexDirection: 'row-reverse' },
              ]}
              activeOpacity={0.8}
              onPress={() => {
                setCardsSubFilter('payments');
                setFilterType('cards');
                setCardsChoiceModalVisible(false);
              }}
            >
              <View style={[styles.choiceOptionIconWrap, { backgroundColor: '#DCFCE7' }]}>
                <MaterialCommunityIcons name="credit-card-check-outline" size={22} color="#15803D" />
              </View>
              <View style={[styles.choiceOptionTextWrap, isArabic && { alignItems: 'flex-end' }]}>
                <Text style={[styles.choiceOptionTitle, isDarkMode && { color: themeColors.textPrimary }]}>
                  {isArabic ? 'سجلات تسديد الكروت' : 'Card Payment Records'}
                </Text>
                <Text style={[styles.choiceOptionDesc, isDarkMode && { color: themeColors.textSecondary }, isArabic && { textAlign: 'right' }]}>
                  {isArabic
                    ? `عمليات السداد المسجلة (${cardPaymentsCount}) • من الأحدث للأقدم`
                    : `Recorded card payments (${cardPaymentsCount}) • Newest first`}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.choiceOptionBtn,
                filterType === 'cards' && cardsSubFilter === 'dues' && styles.choiceOptionBtnSelectedAmber,
                isArabic && { flexDirection: 'row-reverse' },
              ]}
              activeOpacity={0.8}
              onPress={() => {
                setCardsSubFilter('dues');
                setFilterType('cards');
                setCardsChoiceModalVisible(false);
              }}
            >
              <View style={[styles.choiceOptionIconWrap, { backgroundColor: '#FEF3C7' }]}>
                <MaterialCommunityIcons name="credit-card-clock-outline" size={22} color="#B45309" />
              </View>
              <View style={[styles.choiceOptionTextWrap, isArabic && { alignItems: 'flex-end' }]}>
                <Text style={[styles.choiceOptionTitle, isDarkMode && { color: themeColors.textPrimary }]}>
                  {isArabic ? 'سجلات مستحقات الكروت' : 'Card Dues Records'}
                </Text>
                <Text style={[styles.choiceOptionDesc, isDarkMode && { color: themeColors.textSecondary }, isArabic && { textAlign: 'right' }]}>
                  {isArabic
                    ? `غير المسددة أو المسددة جزئياً (${cardDuesData.duesList.length}) • من الأقدم للأحدث`
                    : `Unpaid or partially paid (${cardDuesData.duesList.length}) • Oldest first`}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.choiceCancelBtn}
              onPress={() => setCardsChoiceModalVisible(false)}
            >
              <Text style={styles.choiceCancelBtnText}>
                {isArabic ? 'إلغاء' : 'Cancel'}
              </Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 10,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  tabSegmentContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 8,
  },
  tabSegmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    gap: 6,
  },
  tabSegmentBtnActive: {
    backgroundColor: '#2563EB',
  },
  tabSegmentText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  tabSegmentTextActive: {
    color: '#FFFFFF',
  },
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 6,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  filterChip: {
    paddingHorizontal: 11,
    paddingVertical: 7.5,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipCompact: {
    paddingHorizontal: 8,
    paddingVertical: 6.5,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: {
    backgroundColor: COLORS.textPrimary,
    borderColor: COLORS.textPrimary,
  },
  expenseChipActive: {
    backgroundColor: COLORS.expense,
    borderColor: COLORS.expense,
  },
  incomeChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  filterTextCompact: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  filterTextActive: {
    color: COLORS.textWhite,
    fontWeight: '700',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  countText: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  sumText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '700',
  },
  listContent: {
    paddingBottom: 6,
  },
  archiveContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 6,
  },
  archiveIntroCard: {
    backgroundColor: '#EFF6FF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    marginBottom: 12,
  },
  archiveIntroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  archiveIntroTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1E3A8A',
  },
  archiveIntroDesc: {
    fontSize: 12,
    color: '#3B82F6',
    lineHeight: 18,
  },
  archiveCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
  },
  archiveCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cycleRangeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 6,
  },
  cycleRangeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  deleteArchiveBtn: {
    padding: 6,
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
  },
  archiveCardMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 6,
    marginBottom: 10,
  },
  archiveMetric: {
    flex: 1,
    alignItems: 'center',
  },
  archiveMetricVal: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  archiveMetricLbl: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  archiveMetricDivider: {
    width: 1,
    height: 24,
    backgroundColor: COLORS.borderLight,
  },
  archiveCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  archiveTxCount: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  viewDetailsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewDetailsText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 50,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 12,
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  archiveModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  closeModalBtn: {
    padding: 6,
  },
  archiveModalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  archiveModalSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  archiveActionChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 42,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 11,
    borderWidth: 1,
  },
  archiveActionChipText: {
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
    flexShrink: 1,
    includeFontPadding: false,
  },
  archiveDatesEditBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  archiveDateLbl: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  archiveDateInput: {
    borderWidth: 1,
    borderColor: '#93C5FD',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  archiveDateSaveBtn: {
    backgroundColor: '#1D4ED8',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  archiveDateSaveBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  carryoverNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 10,
    gap: 6,
  },
  carryoverNoticeText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
    lineHeight: 16,
  },
  choiceModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  choiceModalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  choiceModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  choiceModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  choiceModalSub: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  choiceOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  choiceOptionBtnSelectedGreen: {
    borderColor: '#22C55E',
    backgroundColor: '#F0FDF4',
  },
  choiceOptionBtnSelectedAmber: {
    borderColor: '#F59E0B',
    backgroundColor: '#FFFBEB',
  },
  choiceOptionIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceOptionTextWrap: {
    flex: 1,
    gap: 2,
  },
  choiceOptionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  choiceOptionDesc: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  choiceCancelBtn: {
    marginTop: 4,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
  },
  choiceCancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
});
