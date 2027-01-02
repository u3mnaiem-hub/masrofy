import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Switch,
  Alert,
  Image,
  useWindowDimensions,
  DevSettings,
  NativeModules,
  BackHandler,
  AppState,
} from 'react-native';

const GOLD_LOGO_IMAGE = require('../../assets/masrofy-new-logo.jpg');
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, SHADOWS, TOOLBAR_COLOR_PRESETS } from '../constants/theme';
import { useExpense } from '../context/ExpenseContext';
import { BalanceCard } from '../components/BalanceCard';
import { TopSpendingChart } from '../components/TopSpendingChart';
import { TransactionItem } from '../components/TransactionItem';
import { AddTransactionModal } from '../components/AddTransactionModal';
import { SetBudgetModal } from '../components/SetBudgetModal';
import { ManageBanksModal } from '../components/ManageBanksModal';
import { RolloverModal } from '../components/RolloverModal';
import { ExcelSheetEntryModal } from '../components/ExcelSheetEntryModal';
import { VoiceQueryModal } from '../components/VoiceQueryModal';
import { ManageCategoriesModal } from '../components/ManageCategoriesModal';
import { SmartFeaturesModal } from '../components/SmartFeaturesModal';
import { HelpAndFeaturesModal } from '../components/HelpAndFeaturesModal';
import { computeCardDuesList } from '../utils/cardDuesHelper';
import InstallmentsModal from '../components/InstallmentsModal';
import BankSmsPromptModal from '../components/BankSmsPromptModal';
import {
  loadInstallments,
  getUpcomingInstallments,
  syncInstallmentNotifications,
} from '../utils/installmentHelper';
import { ensureFirstLaunchMicPermission } from '../utils/voiceAssistant';
import {
  isBankSmsEnabled,
  ensureFirstLaunchSmsPermission,
  scanRecentBankSms,
  markSmsProcessed,
} from '../utils/bankSmsHelper';
import UberPendingTripsModal from '../components/UberPendingTripsModal';
import UberPermissionModal from '../components/UberPermissionModal';
import {
  isUberNotificationAccessEnabled,
  hasPromptedUberPermission,
  markUberPermissionPrompted,
  syncUberEventsFromNative,
  removePendingUberTripById,
  showQuietUberPendingNotification,
  clearQuietUberNotification,
  UBER_EXPENSE_CATEGORY_ID,
  UBER_EXPENSE_PAYMENT_METHOD,
} from '../utils/uberHelper';

export const HomeScreen = ({ onNavigateToHistory, onNavigateToSettings, externalVoiceTrigger = 0, externalUberTrigger = 0 }) => {
  const {
    monthTransactions,
    balances,
    currency,
    formatAmount,
    isLoading,
    isArabic,
    toggleLanguage,
    isDarkMode,
    isOliveDark,
    toggleDarkMode,
    isBalancesHidden,
    toggleHideBalances,
    themeColors,
    alertPrefs,
    updateAlertPrefs,
    carryOvers,
    customAccounts,
    isCreditCardMethod,
    addTransaction,
    allPaymentMethods,
    allExpenseCategories,
  } = useExpense();

  const cardDuesData = useMemo(() => {
    return computeCardDuesList({
      transactions: monthTransactions,
      carryOvers,
      customAccounts,
      isCreditCardMethod,
    });
  }, [monthTransactions, carryOvers, customAccounts, isCreditCardMethod]);

  const { width: winWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const activeToolbarPreset =
    TOOLBAR_COLOR_PRESETS[alertPrefs?.toolbarColor || 'navy'] || TOOLBAR_COLOR_PRESETS.navy;
  const toolbarBtnBg = isOliveDark ? '#212918' : activeToolbarPreset.bg;
  const toolbarBtnBorder = isOliveDark ? '#3D4B2B' : activeToolbarPreset.border;
  const toolbarBtnText = isOliveDark ? '#BDCB8F' : (isDarkMode ? '#D8CEB8' : activeToolbarPreset.text);

  const [modalVisible, setModalVisible] = useState(false);
  const [modalType, setModalType] = useState('expense');
  const [modalTargetCard, setModalTargetCard] = useState('cc_ar');
  const [modalAutoVoice, setModalAutoVoice] = useState(false);
  const [modalInitialVoiceText, setModalInitialVoiceText] = useState('');
  const [modalFromWidget, setModalFromWidget] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [cycleModalVisible, setCycleModalVisible] = useState(false);
  const [rolloverModalVisible, setRolloverModalVisible] = useState(false);
  const [banksModalVisible, setBanksModalVisible] = useState(false);
  const [excelSheetVisible, setExcelSheetVisible] = useState(false);
  const [dueReminderVisible, setDueReminderVisible] = useState(false);
  const [voiceQueryVisible, setVoiceQueryVisible] = useState(false);
  const [voiceQueryAutoMic, setVoiceQueryAutoMic] = useState(false);
  const [voiceQueryFromWidget, setVoiceQueryFromWidget] = useState(false);
  const [manageCategoriesVisible, setManageCategoriesVisible] = useState(false);
  const [smartModalVisible, setSmartModalVisible] = useState(false);
  const [smartModalTab, setSmartModalTab] = useState('recurring');
  const [helpModalVisible, setHelpModalVisible] = useState(false);
  const [installmentsModalVisible, setInstallmentsModalVisible] = useState(false);
  const [upcomingInstallments, setUpcomingInstallments] = useState([]);
  const [smsQueue, setSmsQueue] = useState([]);
  const [smsIndex, setSmsIndex] = useState(0);
  const [uberPendingTrips, setUberPendingTrips] = useState([]);
  const [uberPermissionEnabled, setUberPermissionEnabled] = useState(false);
  const [uberPendingVisible, setUberPendingVisible] = useState(false);
  const [uberPermissionVisible, setUberPermissionVisible] = useState(false);
  const [uberAutoFocusFirst, setUberAutoFocusFirst] = useState(false);
  const hasScannedSmsRef = useRef(false);
  const isScanningSmsRef = useRef(false);
  const hasNotifiedUberOnOpenRef = useRef(false);
  const appStateRef = useRef(AppState.currentState);
  const smsQueueLenRef = useRef(0);
  smsQueueLenRef.current = smsQueue.length;
  const allPaymentMethodsRef = useRef(allPaymentMethods);
  allPaymentMethodsRef.current = allPaymentMethods;

  const runUberSync = async ({ promptIfNeeded = false, notifyQuietly = false } = {}) => {
    try {
      const granted = await isUberNotificationAccessEnabled();
      setUberPermissionEnabled(granted);

      const { autoLoggedCount, pendingTrips } = await syncUberEventsFromNative(addTransaction);
      setUberPendingTrips(pendingTrips || []);

      if (autoLoggedCount > 0) {
        showVoiceSnackbar(
          isArabic
            ? `تم تسجيل ${autoLoggedCount} رحلة أوبر تلقائياً (كاش • مواصلات)`
            : `Auto-logged ${autoLoggedCount} Uber trip(s) as Cash / Transport`
        );
      }

      if (notifyQuietly && (pendingTrips || []).length > 0 && !hasNotifiedUberOnOpenRef.current) {
        hasNotifiedUberOnOpenRef.current = true;
        showQuietUberPendingNotification(pendingTrips.length);
      }

      if (promptIfNeeded && !granted) {
        const alreadyPrompted = await hasPromptedUberPermission();
        if (!alreadyPrompted) {
          await markUberPermissionPrompted();
          setUberPermissionVisible(true);
        }
      }
    } catch (_) {}
  };

  const runBankSmsScan = async ({ askFirstLaunch = false } = {}) => {
    if (isScanningSmsRef.current || smsQueueLenRef.current > 0) return;
    isScanningSmsRef.current = true;
    try {
      if (askFirstLaunch) {
        await ensureFirstLaunchSmsPermission();
        await ensureFirstLaunchMicPermission();
      }
      const enabled = await isBankSmsEnabled();
      if (!enabled) return;
      const res = await scanRecentBankSms(allPaymentMethodsRef.current, 7);
      if (res.items && res.items.length > 0) {
        setSmsQueue(res.items);
        setSmsIndex(0);
      }
    } finally {
      isScanningSmsRef.current = false;
    }
  };

  const refreshInstallments = async () => {
    const list = await loadInstallments();
    setUpcomingInstallments(getUpcomingInstallments(list, new Date(), 5));
    syncInstallmentNotifications(list, currency, formatAmount, isArabic);
  };

  useEffect(() => {
    if (isLoading) return;
    refreshInstallments();
    if (!hasScannedSmsRef.current) {
      hasScannedSmsRef.current = true;
      runBankSmsScan({ askFirstLaunch: true });
      runUberSync({ promptIfNeeded: true, notifyQuietly: true });
    }
  }, [isLoading]);

  useEffect(() => {
    if (isLoading) return undefined;
    const sub = AppState.addEventListener('change', (nextState) => {
      const prevState = appStateRef.current;
      appStateRef.current = nextState;
      if (
        prevState &&
        prevState.match(/inactive|background/) &&
        nextState === 'active'
      ) {
        runBankSmsScan({ askFirstLaunch: false });
        runUberSync({ promptIfNeeded: false, notifyQuietly: false });
      }
    });
    return () => {
      sub.remove();
    };
  }, [isLoading]);

  useEffect(() => {
    if (externalUberTrigger > 0 && !isLoading) {
      clearQuietUberNotification();
      setUberAutoFocusFirst(true);
      setUberPendingVisible(true);
      runUberSync({ promptIfNeeded: false, notifyQuietly: false });
    }
  }, [externalUberTrigger, isLoading]);

  const advanceSmsQueue = async (idToMark) => {
    if (idToMark) await markSmsProcessed([idToMark]);
    if (smsIndex + 1 < smsQueue.length) {
      setSmsIndex((prev) => prev + 1);
    } else {
      setSmsQueue([]);
      setSmsIndex(0);
    }
  };
  const [monthCardExpanded, setMonthCardExpanded] = useState(false);
  const [recentTxExpanded, setRecentTxExpanded] = useState(false);
  const [homeViewTrigger, setHomeViewTrigger] = useState(0);
  const [voiceSnackbarText, setVoiceSnackbarText] = useState('');
  const snackbarTimerRef = useRef(null);
  const [headerTooltipText, setHeaderTooltipText] = useState('');
  const headerTooltipTimerRef = useRef(null);
  const hasShownStartupAlert = useRef(false);
  const hasPlayed70SirenRef = useRef(false);

  // Open Masrofy's Smart Voice Assistant immediately when launched from U3m Alarm widget (masrofy://assistant or masrofy://voice)
  useEffect(() => {
    if (externalVoiceTrigger > 0 && !isLoading) {
      setModalVisible(false);
      setVoiceQueryFromWidget(true);
      setVoiceQueryAutoMic(true);
      setVoiceQueryVisible(true);
    }
  }, [externalVoiceTrigger, isLoading]);

  const showHeaderTooltip = (label) => {
    if (!label) return;
    if (headerTooltipTimerRef.current) clearTimeout(headerTooltipTimerRef.current);
    setHeaderTooltipText(label);
    headerTooltipTimerRef.current = setTimeout(() => {
      setHeaderTooltipText('');
    }, 2600);
  };

  // Auto-scrolling top action bar refs & state
  const isToolbarScrollLocked = alertPrefs?.toolbarScrollLocked === true;
  const toolbarScrollRef = useRef(null);
  const toolbarContentWidthRef = useRef(0);
  const toolbarContainerWidthRef = useRef(0);
  const toolbarScrollXRef = useRef(0);
  const toolbarDirectionRef = useRef(1);
  const toolbarUserDraggingRef = useRef(false);
  const toolbarResumeTimerRef = useRef(null);

  useEffect(() => {
    if (isToolbarScrollLocked) {
      return;
    }

    const intervalId = setInterval(() => {
      if (toolbarUserDraggingRef.current) return;
      const maxScroll = Math.max(0, toolbarContentWidthRef.current - toolbarContainerWidthRef.current);
      if (maxScroll <= 4) return;

      let nextX = toolbarScrollXRef.current + toolbarDirectionRef.current * 1.1;
      if (nextX >= maxScroll) {
        nextX = maxScroll;
        toolbarDirectionRef.current = -1;
      } else if (nextX <= 0) {
        nextX = 0;
        toolbarDirectionRef.current = 1;
      }
      toolbarScrollXRef.current = nextX;
      toolbarScrollRef.current?.scrollTo({ x: nextX, animated: false });
    }, 35);

    return () => {
      clearInterval(intervalId);
      if (toolbarResumeTimerRef.current) {
        clearTimeout(toolbarResumeTimerRef.current);
      }
    };
  }, [isToolbarScrollLocked]);

  const showVoiceSnackbar = (msg) => {
    if (!msg) return;
    if (snackbarTimerRef.current) clearTimeout(snackbarTimerRef.current);
    setVoiceSnackbarText(msg);
    snackbarTimerRef.current = setTimeout(() => {
      setVoiceSnackbarText('');
    }, 4000);
  };

  useEffect(() => {
    return () => {
      if (snackbarTimerRef.current) clearTimeout(snackbarTimerRef.current);
      if (headerTooltipTimerRef.current) clearTimeout(headerTooltipTimerRef.current);
    };
  }, []);

  // Play a 2-second siren alert on app startup if monthly expense consumption reaches >= 70%
  useEffect(() => {
    if (
      !isLoading &&
      !hasPlayed70SirenRef.current &&
      alertPrefs?.sirenOn70PercentEnabled !== false
    ) {
      const totalBase = balances.totalStartedWith > 0 ? balances.totalStartedWith : 1;
      const consumptionPct = ((balances.totalOutflow || 0) / totalBase) * 100;
      if (consumptionPct >= 70) {
        hasPlayed70SirenRef.current = true;
        try {
          NativeModules.VoiceInputModule?.playSirenAlert?.(2000);
        } catch (_) {}
      }
    }
  }, [isLoading, balances.totalOutflow, balances.totalStartedWith, alertPrefs?.sirenOn70PercentEnabled]);

  // Show startup Credit Card due-date reminder modal once data is loaded (only if startupAlertEnabled is true and NOT in voice assistant mode)
  useEffect(() => {
    if (
      !isLoading &&
      !hasShownStartupAlert.current &&
      !externalVoiceTrigger &&
      !voiceQueryVisible &&
      balances.totalCcDebt > 0 &&
      alertPrefs?.startupAlertEnabled !== false
    ) {
      hasShownStartupAlert.current = true;
      setDueReminderVisible(true);
    }
  }, [isLoading, externalVoiceTrigger, voiceQueryVisible, balances.totalCcDebt, balances.totalCcDueThisMonth, alertPrefs?.startupAlertEnabled]);

  const openAddExpense = (opts = {}) => {
    const isObj = opts && typeof opts === 'object' && !opts.nativeEvent;
    const autoVoice = isObj ? Boolean(opts.autoVoice) : false;
    const initialText = isObj && typeof opts.initialText === 'string' ? opts.initialText : '';
    const fromWidget = isObj ? Boolean(opts.launchedFromWidget) : false;

    if (isObj && opts.fromVoiceAssistant) {
      setVoiceQueryVisible(false);
      setVoiceQueryAutoMic(false);
      setVoiceQueryFromWidget(false);
    }
    setEditingTransaction(null);
    setModalType('expense');
    setModalAutoVoice(autoVoice);
    setModalInitialVoiceText(initialText);
    setModalFromWidget(fromWidget);
    setModalVisible(true);
  };

  const openAddIncome = () => {
    setModalType('income');
    setModalVisible(true);
  };

  const openPayCc = (cardId = 'cc_ar') => {
    setModalType('cc_pyd');
    setModalTargetCard(cardId);
    setModalVisible(true);
  };

  // Flexible Salary-Cycle Rollover (not tied to calendar day 1 — can close after 25, 30, or 37 days)
  const handleOpenRollover = () => {
    setRolloverModalVisible(true);
  };

  // Recent 6 transactions (already sorted newest-first at the top)
  const recentTransactions = monthTransactions.slice(0, 6);

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[
        styles.safeArea,
        { backgroundColor: themeColors.background },
        themeColors.isGradient && { experimental_backgroundImage: themeColors.canvasGradientCss },
      ]}
    >
      <View
        style={[
          styles.container,
          { backgroundColor: themeColors.isGradient ? 'transparent' : themeColors.background },
        ]}
      >
        {/* Top App Header Area */}
        <View
          style={[
            styles.headerContainer,
            { borderBottomColor: themeColors.primaryLight, borderBottomWidth: 2 },
            isDarkMode && { backgroundColor: themeColors.surface, borderBottomColor: themeColors.border },
            themeColors.isGradient && { experimental_backgroundImage: themeColors.cardGradientCss },
          ]}
        >
          {/* Top Row: App Logo & Gold Brand Plaque Image + Settings Buttons */}
          <View style={[styles.brandingRow, isArabic && { flexDirection: 'row-reverse' }]}>
            <View style={[styles.branding, isArabic && { flexDirection: 'row-reverse' }]}>
              <View style={[styles.appLogoCircle, { backgroundColor: themeColors.primary }]}>
                <MaterialCommunityIcons name="wallet" size={20} color={COLORS.textWhite} />
              </View>
              <View style={styles.headerGoldLogoWrap}>
                <Image
                  source={GOLD_LOGO_IMAGE}
                  style={styles.headerGoldLogoImg}
                  resizeMode="cover"
                />
              </View>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {/* Quick Help & All Features Button */}
              <TouchableOpacity
                style={[
                  styles.settingsHeaderBtn,
                  { backgroundColor: isDarkMode ? themeColors.surfaceSecondary : '#EFF6FF', borderColor: isDarkMode ? themeColors.border : '#BFDBFE' },
                ]}
                onPressIn={() =>
                  showHeaderTooltip(
                    isArabic ? '❓ المساعدة ودليل الاستخدام ومميزات التطبيق' : '❓ Help Guide & App Features'
                  )
                }
                onLongPress={() =>
                  showHeaderTooltip(
                    isArabic ? '❓ المساعدة ودليل الاستخدام ومميزات التطبيق' : '❓ Help Guide & App Features'
                  )
                }
                onPress={() => setHelpModalVisible(true)}
                activeOpacity={0.7}
                accessibilityLabel={isArabic ? 'المساعدة ودليل الاستخدام' : 'Help Guide'}
              >
                <MaterialCommunityIcons
                  name="help-circle-outline"
                  size={20}
                  color={isDarkMode ? themeColors.primary : '#1E3A5F'}
                />
              </TouchableOpacity>

              {/* Privacy Hide/Show Balances Eye Toggle */}
              <TouchableOpacity
                style={[
                  styles.settingsHeaderBtn,
                  { backgroundColor: isDarkMode ? themeColors.surfaceSecondary : '#F1F5F9', borderColor: isDarkMode ? themeColors.border : '#E2E8F0' },
                ]}
                onPressIn={() =>
                  showHeaderTooltip(
                    isBalancesHidden
                      ? (isArabic ? '👁️ إظهار جميع الأرصدة والمبالغ' : '👁️ Show all balances & amounts')
                      : (isArabic ? '🙈 إخفاء جميع الأرصدة والمبالغ للخصوصية' : '🙈 Hide all balances for privacy')
                  )
                }
                onLongPress={() =>
                  showHeaderTooltip(
                    isBalancesHidden
                      ? (isArabic ? '👁️ إظهار جميع الأرصدة والمبالغ' : '👁️ Show all balances & amounts')
                      : (isArabic ? '🙈 إخفاء جميع الأرصدة والمبالغ للخصوصية' : '🙈 Hide all balances for privacy')
                  )
                }
                onPress={toggleHideBalances}
                activeOpacity={0.7}
                accessibilityLabel={isArabic ? 'إخفاء أو إظهار الأرصدة' : 'Hide or Show Balances'}
              >
                <MaterialCommunityIcons
                  name={isBalancesHidden ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={isBalancesHidden ? (isDarkMode ? themeColors.expense : '#C81E1E') : (isDarkMode ? themeColors.primary : themeColors.primaryDark)}
                />
              </TouchableOpacity>

              {/* Dark Mode Quick Toggle */}
              <TouchableOpacity
                style={[
                  styles.settingsHeaderBtn,
                  { backgroundColor: isDarkMode ? themeColors.surfaceSecondary : '#F1F5F9', borderColor: isDarkMode ? themeColors.border : '#E2E8F0' },
                ]}
                onPressIn={() =>
                  showHeaderTooltip(
                    isDarkMode
                      ? (isArabic ? '☀️ التبديل إلى الوضع النهاري' : '☀️ Switch to Light Mode')
                      : (isArabic ? '🌙 التبديل إلى الوضع الليلي' : '🌙 Switch to Dark Mode')
                  )
                }
                onLongPress={() =>
                  showHeaderTooltip(
                    isDarkMode
                      ? (isArabic ? '☀️ التبديل إلى الوضع النهاري' : '☀️ Switch to Light Mode')
                      : (isArabic ? '🌙 التبديل إلى الوضع الليلي' : '🌙 Switch to Dark Mode')
                  )
                }
                onPress={toggleDarkMode}
                activeOpacity={0.7}
                accessibilityLabel={isArabic ? 'تبديل الوضع الليلي والنهاري' : 'Toggle Dark Mode'}
              >
                <MaterialCommunityIcons
                  name={isDarkMode ? 'weather-sunny' : 'weather-night'}
                  size={20}
                  color={isDarkMode ? themeColors.primary : '#475569'}
                />
              </TouchableOpacity>

              {onNavigateToSettings && (
                <TouchableOpacity
                  style={[
                    styles.settingsHeaderBtn,
                    { backgroundColor: isDarkMode ? themeColors.surfaceSecondary : '#F1F5F9', borderColor: isDarkMode ? themeColors.border : '#E2E8F0' },
                  ]}
                  onPressIn={() =>
                    showHeaderTooltip(
                      isArabic ? '⚙️ فتح الإعدادات والبنوك والنسخ الاحتياطي' : '⚙️ Open Settings, Banks & Backups'
                    )
                  }
                  onLongPress={() =>
                    showHeaderTooltip(
                      isArabic ? '⚙️ فتح الإعدادات والبنوك والنسخ الاحتياطي' : '⚙️ Open Settings, Banks & Backups'
                    )
                  }
                  onPress={onNavigateToSettings}
                  activeOpacity={0.7}
                  accessibilityLabel={isArabic ? 'الإعدادات' : 'Settings'}
                >
                  <MaterialCommunityIcons name="cog-outline" size={20} color={isDarkMode ? themeColors.textSecondary : COLORS.textSecondary} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Header Button Function Tooltip Pill (appears when touching or holding any top header icon) */}
          {!!headerTooltipText && (
            <View
              style={{
                alignSelf: 'center',
                marginTop: 4,
                marginBottom: 2,
                paddingHorizontal: 12,
                paddingVertical: 5,
                borderRadius: 10,
                backgroundColor: isDarkMode ? themeColors.surfaceSecondary : '#1E3A5F',
                borderWidth: 1,
                borderColor: isDarkMode ? themeColors.primary : '#2C4E7E',
              }}
            >
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: '800',
                  color: isDarkMode ? themeColors.textPrimary : '#F5E6C8',
                  textAlign: 'center',
                }}
              >
                {headerTooltipText}
              </Text>
            </View>
          )}

          {/* Bottom Row: Navigation & Action Tabs cleanly positioned underneath (slow ping-pong auto-scroll unless locked in Settings) */}
          <ScrollView
            ref={toolbarScrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            onLayout={(e) => {
              toolbarContainerWidthRef.current = e.nativeEvent.layout.width;
            }}
            onContentSizeChange={(w) => {
              toolbarContentWidthRef.current = w;
            }}
            onScroll={(e) => {
              toolbarScrollXRef.current = e.nativeEvent.contentOffset.x;
            }}
            scrollEventThrottle={16}
            onScrollBeginDrag={() => {
              toolbarUserDraggingRef.current = true;
              if (toolbarResumeTimerRef.current) clearTimeout(toolbarResumeTimerRef.current);
            }}
            onScrollEndDrag={() => {
              if (toolbarResumeTimerRef.current) clearTimeout(toolbarResumeTimerRef.current);
              toolbarResumeTimerRef.current = setTimeout(() => {
                toolbarUserDraggingRef.current = false;
              }, 2500);
            }}
            contentContainerStyle={[
              styles.actionTabsContent,
              isArabic && { flexDirection: 'row-reverse' },
            ]}
            style={styles.actionTabsScroll}
          >
            {/* Unified Action Bar Buttons (Default: Dark Navy Blue + Beige, customizable in Settings; Olive Monochrome in 80s Dark Mode) */}
            <TouchableOpacity
              style={[
                styles.syncBtn,
                {
                  backgroundColor: toolbarBtnBg,
                  borderColor: toolbarBtnBorder,
                  paddingHorizontal: 10,
                },
              ]}
              onPress={() => {
                setSmartModalTab('recurring');
                setSmartModalVisible(true);
              }}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="calendar-refresh-outline" size={15} color={toolbarBtnText} />
              <Text style={[styles.syncBtnText, { color: toolbarBtnText, fontWeight: '800' }]}>
                {isArabic ? 'فواتير متكررة 📅' : 'Recurring 📅'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.syncBtn,
                {
                  backgroundColor: toolbarBtnBg,
                  borderColor: toolbarBtnBorder,
                  paddingHorizontal: 10,
                },
              ]}
              onPress={() => setManageCategoriesVisible(true)}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="shape-outline" size={15} color={toolbarBtnText} />
              <Text style={[styles.syncBtnText, { color: toolbarBtnText, fontWeight: '800' }]}>
                {isArabic ? 'بنود الإنفاق 🏷️' : 'Manage Categories 🏷️'}
              </Text>
            </TouchableOpacity>

            {/* Quick "ترحيل وشهر جديد" Button */}
            <TouchableOpacity
              style={[
                styles.syncBtn,
                {
                  backgroundColor: toolbarBtnBg,
                  borderColor: toolbarBtnBorder,
                  paddingHorizontal: 10,
                },
              ]}
              onPress={handleOpenRollover}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="calendar-sync" size={15} color={toolbarBtnText} />
              <Text style={[styles.syncBtnText, { color: toolbarBtnText, fontWeight: '800' }]}>
                {isArabic ? 'ترحيل وشهر جديد' : 'Rollover Month'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.syncBtn,
                {
                  backgroundColor: toolbarBtnBg,
                  borderColor: toolbarBtnBorder,
                  paddingHorizontal: 9,
                },
              ]}
              onPress={() => setBanksModalVisible(true)}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="bank-plus" size={15} color={toolbarBtnText} />
              <Text style={[styles.syncBtnText, { color: toolbarBtnText, fontWeight: '800' }]}>
                {isArabic ? '+ بنك/كارت' : '+ Bank/Card'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.syncBtn,
                {
                  backgroundColor: toolbarBtnBg,
                  borderColor: toolbarBtnBorder,
                  paddingHorizontal: 9,
                },
              ]}
              onPress={() => setDueReminderVisible(true)}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons
                name={alertPrefs?.startupAlertEnabled === false && alertPrefs?.phoneNotificationsEnabled === false ? 'bell-off-outline' : 'bell-ring-outline'}
                size={15}
                color={toolbarBtnText}
              />
              <Text style={[styles.syncBtnText, { color: toolbarBtnText, fontWeight: '800' }]}>
                {isArabic ? 'التنبيه' : 'CC Alert'}
              </Text>
            </TouchableOpacity>

            {/* Instant Voice Query for Today & Yesterday */}
            <TouchableOpacity
              style={[
                styles.syncBtn,
                {
                  backgroundColor: toolbarBtnBg,
                  borderColor: toolbarBtnBorder,
                  paddingHorizontal: 10,
                },
              ]}
              onPress={() => {
                setVoiceQueryFromWidget(false);
                setVoiceQueryAutoMic(false);
                setVoiceQueryVisible(true);
              }}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="microphone-message" size={15} color={toolbarBtnText} />
              <Text style={[styles.syncBtnText, { color: toolbarBtnText, fontWeight: '800' }]}>
                {isArabic ? 'استعلام صوتي 🎙️' : 'Voice Query 🎙️'}
              </Text>
            </TouchableOpacity>

            {/* Instant Language Switcher Button (EN <-> AR) — placed where Dark Mode button used to be */}
            <TouchableOpacity
              style={[
                styles.syncBtn,
                {
                  backgroundColor: toolbarBtnBg,
                  borderColor: toolbarBtnBorder,
                  paddingHorizontal: 10,
                },
              ]}
              onPress={toggleLanguage}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="translate" size={15} color={toolbarBtnText} />
              <Text style={[styles.syncBtnText, { color: toolbarBtnText, fontWeight: '800' }]}>
                {isArabic ? 'English' : 'عربي'}
              </Text>
            </TouchableOpacity>

            {/* Quick Reload Button */}
            <TouchableOpacity
              style={[
                styles.syncBtn,
                {
                  backgroundColor: toolbarBtnBg,
                  borderColor: toolbarBtnBorder,
                  paddingHorizontal: 9,
                },
              ]}
              onPress={() => {
                try {
                  if (typeof DevSettings !== 'undefined' && DevSettings.reload) {
                    DevSettings.reload();
                  }
                } catch {}
              }}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="reload" size={14} color={toolbarBtnText} />
              <Text style={[styles.syncBtnText, { color: toolbarBtnText, fontWeight: '800' }]}>
                {isArabic ? 'تحديث' : 'Reload'}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>

        {/* Scrollable Screen Content */}
        <ScrollView
          showsVerticalScrollIndicator={true}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={{ width: '100%' }}>
            {/* Upcoming / Overdue Loan & Purchase Installments Reminder Banner */}
            {upcomingInstallments.length > 0 && (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setInstallmentsModalVisible(true)}
                style={[
                  {
                    marginHorizontal: 14,
                    marginBottom: 8,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    borderRadius: 14,
                    backgroundColor: upcomingInstallments[0].status?.isOverdue
                      ? '#FEE2E2'
                      : '#EDE9FE',
                    borderWidth: 1,
                    borderColor: upcomingInstallments[0].status?.isOverdue
                      ? '#FCA5A5'
                      : '#C4B5FD',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                  },
                  isArabic && { flexDirection: 'row-reverse' },
                ]}
              >
                <MaterialCommunityIcons
                  name="calendar-alert"
                  size={20}
                  color={upcomingInstallments[0].status?.isOverdue ? '#B91C1C' : '#6D28D9'}
                />
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      {
                        fontSize: 12.5,
                        fontWeight: '800',
                        color: upcomingInstallments[0].status?.isOverdue ? '#991B1B' : '#5B21B6',
                      },
                      isArabic && { textAlign: 'right' },
                    ]}
                    numberOfLines={1}
                  >
                    {isArabic
                      ? `تذكير قسط: ${upcomingInstallments[0].title} (${formatAmount(upcomingInstallments[0].amount)} ${currency.symbol})`
                      : `Installment Due: ${upcomingInstallments[0].title} (${formatAmount(upcomingInstallments[0].amount)} ${currency.symbol})`}
                  </Text>
                  <Text
                    style={[
                      {
                        fontSize: 11,
                        color: upcomingInstallments[0].status?.isOverdue ? '#B91C1C' : '#6D28D9',
                        marginTop: 1,
                      },
                      isArabic && { textAlign: 'right' },
                    ]}
                  >
                    {upcomingInstallments[0].status?.isOverdue
                      ? isArabic
                        ? `متأخر ${Math.abs(upcomingInstallments[0].status.daysUntilDue)} يوم • اضغط للسداد أو إدارة الأقساط`
                        : `${Math.abs(upcomingInstallments[0].status.daysUntilDue)}d overdue • Tap to manage`
                      : upcomingInstallments[0].status?.isDueToday
                      ? isArabic
                        ? 'مستحق اليوم! • اضغط للسداد أو إدارة الأقساط'
                        : 'Due today! • Tap to manage'
                      : isArabic
                      ? `باقي ${upcomingInstallments[0].status.daysUntilDue} يوم • اضغط لعرض الكل (${upcomingInstallments.length})`
                      : `In ${upcomingInstallments[0].status.daysUntilDue}d • Tap to view all (${upcomingInstallments.length})`}
                  </Text>
                </View>
                <MaterialCommunityIcons
                  name={isArabic ? 'chevron-left' : 'chevron-right'}
                  size={20}
                  color={upcomingInstallments[0].status?.isOverdue ? '#B91C1C' : '#6D28D9'}
                />
              </TouchableOpacity>
            )}

            {/* Small Counter Badge for Pending Uber Trips */}
            {uberPendingTrips.length > 0 && (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  clearQuietUberNotification();
                  setUberAutoFocusFirst(false);
                  setUberPendingVisible(true);
                }}
                style={[
                  {
                    marginHorizontal: 14,
                    marginBottom: 8,
                    paddingHorizontal: 12,
                    paddingVertical: 9,
                    borderRadius: 14,
                    backgroundColor: '#0F172A',
                    borderWidth: 1,
                    borderColor: '#334155',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                  },
                  isArabic && { flexDirection: 'row-reverse' },
                ]}
              >
                <MaterialCommunityIcons name="car-side" size={19} color="#F8FAFC" />
                <Text
                  style={[
                    { flex: 1, fontSize: 12.5, fontWeight: '800', color: '#F8FAFC' },
                    isArabic && { textAlign: 'right' },
                  ]}
                  numberOfLines={1}
                >
                  {isArabic
                    ? 'رحلات أوبر المستنية • اضغط لإدخال المبلغ'
                    : 'Pending Uber Trips • Tap to enter amount'}
                </Text>
                <View
                  style={{
                    minWidth: 24,
                    height: 24,
                    borderRadius: 12,
                    backgroundColor: '#F59E0B',
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingHorizontal: 6,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '900', color: '#0F172A' }}>
                    {uberPendingTrips.length}
                  </Text>
                </View>
              </TouchableOpacity>
            )}

            {/* Main Balance Card (Spent Amount Spotlight, Net Available + Monthly Consumption %, Accounts Grid) */}
            <BalanceCard
              onOpenAddExpense={openAddExpense}
              onOpenAddIncome={openAddIncome}
              onOpenExcelSheet={() => setExcelSheetVisible(true)}
              onOpenPayCc={openPayCc}
              onOpenManageBanks={() => setBanksModalVisible(true)}
              viewTrigger={homeViewTrigger}
            />

              {/* Cycle Starting Capital & New Month Rollover Card (Collapsible Dropdown: Title only until tapped) */}
              <View
                style={[
                  styles.startFundsCard,
                  SHADOWS.small,
                  { borderColor: isDarkMode ? themeColors.border : themeColors.primaryLight },
                  isDarkMode && { backgroundColor: themeColors.surface },
                  themeColors.isGradient && { experimental_backgroundImage: themeColors.cardGradientCss },
                ]}
              >
                <TouchableOpacity
                  style={[
                    styles.startFundsHeader,
                    { marginBottom: monthCardExpanded ? 12 : 0 },
                    isArabic && { flexDirection: 'row-reverse' },
                  ]}
                  onPress={() => setMonthCardExpanded((prev) => !prev)}
                  activeOpacity={0.75}
                >
                  <View style={{ flexDirection: isArabic ? 'row-reverse' : 'row', alignItems: 'center', gap: 8 }}>
                    <MaterialCommunityIcons
                      name="calendar-month-outline"
                      size={20}
                      color={isDarkMode ? themeColors.primary : themeColors.primaryDark}
                    />
                    <Text style={[styles.startFundsTitle, { fontSize: 14.5, fontWeight: '800' }, isDarkMode && { color: themeColors.textPrimary }]}>
                      {isArabic ? 'بيانات الشهر والتواريخ' : 'Month Data & Dates'}
                    </Text>
                  </View>
                  <View
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 14,
                      backgroundColor: isDarkMode ? themeColors.surfaceSecondary : themeColors.primaryUltraLight,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderWidth: 1,
                      borderColor: isDarkMode ? themeColors.border : themeColors.primaryLight,
                    }}
                  >
                    <MaterialCommunityIcons
                      name={monthCardExpanded ? 'chevron-up' : 'chevron-down'}
                      size={20}
                      color={isDarkMode ? themeColors.primary : themeColors.primaryDark}
                    />
                  </View>
                </TouchableOpacity>

                {monthCardExpanded && (
                  <View
                    style={{
                      paddingTop: 12,
                      borderTopWidth: 1,
                      borderTopColor: isDarkMode ? themeColors.border : themeColors.borderLight,
                    }}
                  >
                    <TouchableOpacity
                      onPress={() => setCycleModalVisible(true)}
                      activeOpacity={0.8}
                      style={{ gap: 12 }}
                    >
                      <View
                        style={{
                          flexDirection: 'column',
                          alignItems: isArabic ? 'flex-end' : 'flex-start',
                          gap: 7,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: '700',
                            color: isDarkMode ? themeColors.textSecondary : COLORS.textSecondary,
                            textAlign: isArabic ? 'right' : 'left',
                          }}
                        >
                          {isArabic ? 'فترة الدورة الحالية (اضغط للتعديل):' : 'Current Cycle Period (Tap to edit):'}
                        </Text>
                        <View
                          style={[
                            styles.dateBadge,
                            isArabic && { flexDirection: 'row-reverse' },
                            {
                              backgroundColor: isDarkMode ? themeColors.surfaceSecondary : themeColors.primaryLight,
                              paddingHorizontal: 11,
                              paddingVertical: 6,
                              alignSelf: isArabic ? 'flex-end' : 'flex-start',
                            },
                            isDarkMode && { borderWidth: 1, borderColor: themeColors.border },
                          ]}
                        >
                          <MaterialCommunityIcons
                            name="calendar-range"
                            size={15}
                            color={isDarkMode ? themeColors.primary : themeColors.primaryDark}
                          />
                          <Text
                            style={[
                              styles.dateBadgeText,
                              {
                                fontSize: 11.5,
                                fontWeight: '700',
                                color: isDarkMode ? themeColors.textPrimary : themeColors.primaryDark,
                              },
                            ]}
                          >
                            {isArabic
                              ? `من ${balances.cycleStartDate} ⬅️ إلى ${balances.cycleEndDate} ✎`
                              : `From ${balances.cycleStartDate} ➡️ To ${balances.cycleEndDate} ✎`}
                          </Text>
                        </View>
                      </View>

                      <View style={[styles.startFundsRow, isArabic && { flexDirection: 'row-reverse' }]}>
                        <View style={styles.startItem}>
                          <Text style={[styles.startItemVal, isDarkMode && { color: themeColors.textPrimary }]}>
                            {formatAmount(balances.startCsh)} {currency.symbol}
                          </Text>
                          <Text style={[styles.startItemLbl, isDarkMode && { color: themeColors.textSecondary }]}>
                            {isArabic ? 'كاش (بداية)' : 'Cash (Start)'}
                          </Text>
                        </View>

                        <View style={[styles.startItemDivider, isDarkMode && { backgroundColor: themeColors.border }]} />

                        <View style={styles.startItem}>
                          <Text style={[styles.startItemVal, isDarkMode && { color: themeColors.textPrimary }]}>
                            {formatAmount(balances.startDc)} {currency.symbol}
                          </Text>
                          <Text style={[styles.startItemLbl, isDarkMode && { color: themeColors.textSecondary }]}>
                            {isArabic ? 'حساب جاري' : 'Current Account'}
                          </Text>
                        </View>

                        <View style={[styles.startItemDivider, isDarkMode && { backgroundColor: themeColors.border }]} />

                        <View style={styles.startItem}>
                          <Text
                            style={[
                              styles.startItemVal,
                              { color: themeColors.primaryDark },
                              isDarkMode && { color: themeColors.primary },
                            ]}
                          >
                            {formatAmount(balances.totalStartedWith)} {currency.symbol}
                          </Text>
                          <Text style={[styles.startItemLbl, isDarkMode && { color: themeColors.textSecondary }]}>
                            {isArabic ? 'إجمالي البداية' : 'Total Starting Base'}
                          </Text>
                        </View>
                      </View>
                    </TouchableOpacity>

                    {/* Direct "شهر جديد" Button right inside the Cycle Dropdown */}
                    <View
                      style={{
                        marginTop: 12,
                        paddingTop: 10,
                        borderTopWidth: 1,
                        borderTopColor: isDarkMode ? themeColors.border : '#F1F5F9',
                        flexDirection: isArabic ? 'row-reverse' : 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          color: isDarkMode ? themeColors.textSecondary : COLORS.textSecondary,
                          fontWeight: '600',
                          flex: 1,
                          textAlign: isArabic ? 'right' : 'left',
                        }}
                      >
                        {isArabic
                          ? 'اضغط لبدء شهر جديد وترحيل الكاش ومستحقات الكروت تلقائياً'
                          : 'Tap to start a new month & auto-rollover remaining Cash & CC dues'}
                      </Text>
                      <TouchableOpacity
                        style={[
                          {
                            backgroundColor: themeColors.primary,
                            paddingHorizontal: 12,
                            paddingVertical: 7,
                            borderRadius: 10,
                            flexDirection: isArabic ? 'row-reverse' : 'row',
                            alignItems: 'center',
                            gap: 5,
                          },
                          themeColors.isGradient && { experimental_backgroundImage: themeColors.heroGradientCss },
                        ]}
                        onPress={handleOpenRollover}
                        activeOpacity={0.8}
                      >
                        <MaterialCommunityIcons name="calendar-sync" size={15} color="#FFFFFF" />
                        <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>
                          {isArabic ? 'ترحيل وشهر جديد' : 'Rollover'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>

              {/* Top Spending Categories Visual Chart */}
              <TopSpendingChart onSeeAll={onNavigateToHistory} />

              {/* Recent Transactions Section (Collapsible Dropdown matching Month & Top-Spending Cards) */}
              <View
                style={[
                  styles.startFundsCard,
                  SHADOWS.small,
                  { borderColor: isDarkMode ? themeColors.border : themeColors.primaryLight },
                  isDarkMode && { backgroundColor: themeColors.surface },
                  themeColors.isGradient && { experimental_backgroundImage: themeColors.cardGradientCss },
                ]}
              >
                <TouchableOpacity
                  style={[
                    styles.startFundsHeader,
                    { marginBottom: recentTxExpanded ? 12 : 0 },
                    isArabic && { flexDirection: 'row-reverse' },
                  ]}
                  onPress={() => setRecentTxExpanded((prev) => !prev)}
                  activeOpacity={0.75}
                >
                  <View style={{ flexDirection: isArabic ? 'row-reverse' : 'row', alignItems: 'center', gap: 8 }}>
                    <MaterialCommunityIcons
                      name="receipt-text-outline"
                      size={20}
                      color={isDarkMode ? themeColors.primary : themeColors.primaryDark}
                    />
                    <Text style={[styles.startFundsTitle, { fontSize: 14.5, fontWeight: '800' }, isDarkMode && { color: themeColors.textPrimary }]} numberOfLines={1}>
                      {isArabic ? 'أحدث المعاملات (الأحدث أولاً)' : 'Recent Transactions'}
                    </Text>
                    <View style={[styles.seeAllBadge, { backgroundColor: themeColors.primaryLight }]}>
                      <Text style={[styles.seeAllText, { color: isDarkMode ? themeColors.primary : themeColors.primaryDark }]}>
                        {monthTransactions.length}
                      </Text>
                    </View>
                  </View>
                  <View
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 14,
                      backgroundColor: isDarkMode ? themeColors.surfaceSecondary : themeColors.primaryUltraLight,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderWidth: 1,
                      borderColor: isDarkMode ? themeColors.border : themeColors.primaryLight,
                    }}
                  >
                    <MaterialCommunityIcons
                      name={recentTxExpanded ? 'chevron-up' : 'chevron-down'}
                      size={20}
                      color={isDarkMode ? themeColors.primary : themeColors.primaryDark}
                    />
                  </View>
                </TouchableOpacity>

                {recentTxExpanded && (
                  <View
                    style={{
                      paddingTop: 10,
                      borderTopWidth: 1,
                      borderTopColor: isDarkMode ? themeColors.border : themeColors.borderLight,
                    }}
                  >
                    <View style={[{ flexDirection: isArabic ? 'row-reverse' : 'row', justifyContent: 'flex-end', marginBottom: 8 }]}>
                      <TouchableOpacity onPress={onNavigateToHistory} style={[styles.seeAllBadge, { backgroundColor: themeColors.primaryLight }]} activeOpacity={0.7}>
                        <Text style={[styles.seeAllText, { color: isDarkMode ? themeColors.primary : themeColors.primaryDark }]}>
                          {isArabic ? `عرض الكل (${monthTransactions.length})` : `View All (${monthTransactions.length})`}
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {recentTransactions.length > 0 ? (
                      <View
                        style={{
                          backgroundColor: isDarkMode ? themeColors.surface : '#FCFBF8',
                          borderRadius: 24,
                          borderWidth: 1,
                          borderColor: isDarkMode ? themeColors.border : '#E7E0D3',
                          overflow: 'hidden',
                        }}
                      >
                        {recentTransactions.map((tx, idx) => (
                          <TransactionItem
                            key={tx.id}
                            item={tx}
                            grouped={true}
                            isLast={idx === recentTransactions.length - 1}
                            dueStatus={cardDuesData.statusByTxId?.[tx.id] || null}
                            onEdit={(selectedTx) => {
                              setEditingTransaction(selectedTx);
                              setModalType(selectedTx.type || 'expense');
                              setModalVisible(true);
                            }}
                          />
                        ))}
                      </View>
                    ) : (
                      <View style={styles.emptyContainer}>
                        <MaterialCommunityIcons
                          name="receipt-text-outline"
                          size={48}
                          color={COLORS.textMuted}
                        />
                        <Text style={styles.emptyTitle}>
                          {isArabic ? 'لا توجد معاملات مسجلة في هذا الشهر' : 'No Transactions in This Month'}
                        </Text>
                        <Text style={styles.emptySub}>
                          {isArabic ? 'اضغط على "تسجيل مصروف" لإضافة أول معاملة' : 'Tap "Add Expense" to log your first transaction'}
                        </Text>
                      </View>
                    )}
                  </View>
                )}
              </View>

              <View style={{ height: 10 }} />
            </View>
        </ScrollView>

        {/* Manage & Delete Categories Modal */}
        <ManageCategoriesModal
          visible={manageCategoriesVisible}
          onClose={() => setManageCategoriesVisible(false)}
        />

        {/* Add / Edit Modal */}
        <AddTransactionModal
          visible={modalVisible}
          initialType={modalType}
          initialTargetCard={modalTargetCard}
          editingTransaction={editingTransaction}
          autoStartVoice={modalAutoVoice}
          forceAutoSave={modalAutoVoice}
          initialVoiceText={modalInitialVoiceText}
          onAutoSaved={(msg) => {
            showVoiceSnackbar(msg);
            if (modalFromWidget) {
              setTimeout(() => {
                try {
                  if (NativeModules.VoiceInputModule?.finishAndRemoveTask) {
                    NativeModules.VoiceInputModule.finishAndRemoveTask();
                    return;
                  }
                } catch (_) {}
                try { BackHandler.exitApp(); } catch (_) {}
              }, 1600);
            }
          }}
          onClose={() => {
            const wasWidgetVoice = modalFromWidget;
            setModalVisible(false);
            setModalAutoVoice(false);
            setModalInitialVoiceText('');
            setModalFromWidget(false);
            setEditingTransaction(null);
            setHomeViewTrigger((v) => v + 1);
            if (wasWidgetVoice) {
              // If user closed without saving from widget, still remove from Recent Apps cleanly
              setTimeout(() => {
                try {
                  if (NativeModules.VoiceInputModule?.finishAndRemoveTask) {
                    NativeModules.VoiceInputModule.finishAndRemoveTask();
                    return;
                  }
                } catch (_) {}
              }, 1700);
            }
          }}
        />

        {/* Confirmation Snackbar after Smart Voice Auto-Save */}
        {!!voiceSnackbarText && (
          <View
            style={[
              styles.voiceSnackbar,
              SHADOWS.medium,
              isArabic && { flexDirection: 'row-reverse' },
            ]}
          >
            <MaterialCommunityIcons name="check-circle" size={18} color="#34D399" />
            <Text style={[styles.voiceSnackbarText, isArabic && { textAlign: 'right' }]} numberOfLines={2}>
              {voiceSnackbarText}
            </Text>
          </View>
        )}

        {/* Cycle & Starting Balances Modal */}
        <SetBudgetModal
          visible={cycleModalVisible}
          onClose={() => setCycleModalVisible(false)}
        />

        {/* Rollover & Open New Month Modal */}
        <RolloverModal
          visible={rolloverModalVisible}
          onClose={() => setRolloverModalVisible(false)}
        />

        {/* Manage Custom Banks & Cards Modal */}
        <ManageBanksModal
          visible={banksModalVisible}
          onClose={() => setBanksModalVisible(false)}
        />

        {/* Excel Sheet Entry Modal */}
        <ExcelSheetEntryModal
          visible={excelSheetVisible}
          onClose={() => setExcelSheetVisible(false)}
        />

        {/* Loans & Purchase Installments Modal */}
        <InstallmentsModal
          visible={installmentsModalVisible}
          onClose={() => setInstallmentsModalVisible(false)}
          isArabic={isArabic}
          currency={currency}
          formatAmount={formatAmount}
          paymentMethods={allPaymentMethods}
          onChanged={() => refreshInstallments()}
          onPayAndLogExpense={(payload) => {
            addTransaction({
              type: 'expense',
              amount: payload.amount,
              paymentMethod: payload.paymentMethod,
              categoryId: payload.categoryId || 'bills',
              note: payload.note,
              date: new Date().toISOString().split('T')[0],
            });
          }}
        />

        {/* Bank SMS Prompt Modal */}
        <BankSmsPromptModal
          visible={smsQueue.length > 0}
          items={smsQueue}
          currentIndex={smsIndex}
          isArabic={isArabic}
          currency={currency}
          formatAmount={formatAmount}
          paymentMethods={allPaymentMethods}
          categories={allExpenseCategories}
          onAcceptExpense={(item, chosenPaymentMethod, chosenCategoryId) => {
            if (!chosenPaymentMethod) return;
            addTransaction({
              type: 'expense',
              amount: item.amount,
              paymentMethod: chosenPaymentMethod,
              categoryId: chosenCategoryId || 'misc',
              note: item.note,
              date: item.dateStr,
            });
            advanceSmsQueue(item.id);
          }}
          onAcceptIncome={(item, chosenPaymentMethod) => {
            if (!chosenPaymentMethod) return;
            addTransaction({
              type: 'income',
              amount: item.amount,
              paymentMethod: chosenPaymentMethod,
              categoryId: 'other_inc',
              note: item.note,
              date: item.dateStr,
            });
            advanceSmsQueue(item.id);
          }}
          onIgnore={(item) => advanceSmsQueue(item.id)}
          onDismissAll={async () => {
            await markSmsProcessed(smsQueue.map((i) => i.id));
            setSmsQueue([]);
            setSmsIndex(0);
          }}
        />

        {/* Pending Uber Trips Modal ("رحلات أوبر المستنية") */}
        <UberPendingTripsModal
          visible={uberPendingVisible}
          trips={uberPendingTrips}
          isArabic={isArabic}
          currency={currency}
          permissionEnabled={uberPermissionEnabled}
          autoFocusFirst={uberAutoFocusFirst}
          onClose={() => {
            setUberPendingVisible(false);
            setUberAutoFocusFirst(false);
          }}
          onSaveTripAmount={async (trip, amount) => {
            await addTransaction({
              type: 'expense',
              amount,
              categoryId: UBER_EXPENSE_CATEGORY_ID,
              paymentMethod: UBER_EXPENSE_PAYMENT_METHOD,
              note: `أوبر (${trip.timeStr || ''})`.trim(),
              date: trip.dateStr || new Date().toISOString().split('T')[0],
            });
            const next = await removePendingUberTripById(trip.id);
            setUberPendingTrips(next);
            showVoiceSnackbar(
              isArabic
                ? `تم تسجيل رحلة أوبر بمبلغ ${formatAmount(amount)} ${currency.symbol} (كاش • مواصلات)`
                : `Logged Uber trip: ${formatAmount(amount)} ${currency.symbol} (Cash / Transport)`
            );
          }}
          onDeleteTrip={async (trip) => {
            const next = await removePendingUberTripById(trip.id);
            setUberPendingTrips(next);
          }}
          onOpenPermissionSettings={() => {
            setUberPermissionVisible(true);
          }}
        />

        {/* Uber Notification Access Permission Modal */}
        <UberPermissionModal
          visible={uberPermissionVisible}
          isArabic={isArabic}
          isGranted={uberPermissionEnabled}
          onClose={() => setUberPermissionVisible(false)}
          onSettingsOpened={() => {
            setUberPermissionVisible(false);
          }}
        />

        {/* Startup Credit Card Due Reminder Modal */}
        <Modal
          visible={dueReminderVisible}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setDueReminderVisible(false)}
        >
          <View style={[styles.reminderOverlay, { paddingTop: Math.max(insets.top, 16), paddingBottom: Math.max(insets.bottom, 20) }]}>
            <ScrollView
              style={{ width: '100%' }}
              contentContainerStyle={styles.reminderScrollContent}
              showsVerticalScrollIndicator={true}
            >
              <View style={[styles.reminderBox, SHADOWS.medium]}>
                <View style={styles.reminderHeader}>
                  <View style={styles.reminderIconCircle}>
                    <MaterialCommunityIcons name="bell-ring" size={20} color="#DC2626" />
                  </View>
                  <Text style={styles.reminderTitle}>
                    {isArabic ? 'تنبيه سداد بطاقات الائتمان 💳' : 'Credit Card Payment Reminder 💳'}
                  </Text>
                  <Text style={styles.reminderSubtitle}>
                    {isArabic
                      ? 'الأيام المتبقية والمبالغ المستحقة قبل يوم 25'
                      : 'Remaining days & amounts due before the 25th'}
                  </Text>
                </View>

                {/* Due This Month (before 25th of Current Month) */}
                {balances.totalCcDueThisMonth > 0 && (
                  <View style={styles.reminderSectionUrgent}>
                    <Text style={[styles.reminderSectionTitleUrgent, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? `مستحق السداد قبل ${balances.currentMonthDueDate}`
                        : `Due before ${balances.currentMonthDueDate}`}
                    </Text>

                    <View style={[styles.reminderAmountRow, isArabic && { flexDirection: 'row-reverse' }]}>
                      <Text style={styles.reminderMainAmountUrgent}>
                        {formatAmount(balances.totalCcDueThisMonth)} {currency.symbol}
                      </Text>
                      <Text style={styles.reminderDaysBadgeUrgent}>
                        {isArabic
                          ? `باقي ${balances.daysUntilCurrentDue} يوم ⏳`
                          : `${balances.daysUntilCurrentDue} days left ⏳`}
                      </Text>
                    </View>

                    {balances.ccArDueThisMonth > 0 && (
                      <Text style={[styles.reminderDetailTextUrgent, isArabic && { textAlign: 'right' }]}>
                        {isArabic
                          ? `• البنك العربي (CC AR): ${formatAmount(balances.ccArDueThisMonth)} ${currency.symbol}`
                          : `• Arab Bank (CC AR): ${formatAmount(balances.ccArDueThisMonth)} ${currency.symbol}`}
                      </Text>
                    )}
                    {balances.ccCaDueThisMonth > 0 && (
                      <Text style={[styles.reminderDetailTextUrgent, isArabic && { textAlign: 'right' }]}>
                        {isArabic
                          ? `• كريدي أجريكول (CC CA): ${formatAmount(balances.ccCaDueThisMonth)} ${currency.symbol}`
                          : `• Crédit Agricole (CC CA): ${formatAmount(balances.ccCaDueThisMonth)} ${currency.symbol}`}
                      </Text>
                    )}
                    {(balances.customCreditCardsSummary || [])
                      .filter((c) => c.dueThisMonth > 0)
                      .map((c) => (
                        <Text key={c.id} style={[styles.reminderDetailTextUrgent, isArabic && { textAlign: 'right' }]}>
                          • {c.bankName} (CC): {formatAmount(c.dueThisMonth)} {currency.symbol}
                        </Text>
                      ))}
                  </View>
                )}

                {/* Due Next Month (before 25th of Next Month - Grace Period — same Crimson + White style) */}
                {balances.totalCcDueNextMonth > 0 && (
                  <View style={styles.reminderSectionUrgent}>
                    <Text style={[styles.reminderSectionTitleUrgent, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? `مستحق قبل ${balances.nextMonthDueDate} (فترة سماح)`
                        : `Due before ${balances.nextMonthDueDate} (Grace Period)`}
                    </Text>

                    <View style={[styles.reminderAmountRow, isArabic && { flexDirection: 'row-reverse' }]}>
                      <Text style={styles.reminderMainAmountUrgent}>
                        {formatAmount(balances.totalCcDueNextMonth)} {currency.symbol}
                      </Text>
                      <Text style={styles.reminderDaysBadgeUrgent}>
                        {isArabic
                          ? `باقي ${balances.daysUntilNextDue} يوم ⏳`
                          : `${balances.daysUntilNextDue} days left ⏳`}
                      </Text>
                    </View>

                    {balances.ccCaDueNextMonth > 0 && (
                      <Text style={[styles.reminderDetailTextUrgent, isArabic && { textAlign: 'right' }]}>
                        {isArabic
                          ? `• كريدي أجريكول (CC CA): ${formatAmount(balances.ccCaDueNextMonth)} ${currency.symbol}`
                          : `• Crédit Agricole (CC CA): ${formatAmount(balances.ccCaDueNextMonth)} ${currency.symbol}`}
                      </Text>
                    )}
                    {balances.ccArDueNextMonth > 0 && (
                      <Text style={[styles.reminderDetailTextUrgent, isArabic && { textAlign: 'right' }]}>
                        {isArabic
                          ? `• البنك العربي (CC AR): ${formatAmount(balances.ccArDueNextMonth)} ${currency.symbol}`
                          : `• Arab Bank (CC AR): ${formatAmount(balances.ccArDueNextMonth)} ${currency.symbol}`}
                      </Text>
                    )}
                    {(balances.customCreditCardsSummary || [])
                      .filter((c) => c.dueNextMonth > 0)
                      .map((c) => (
                        <Text key={c.id} style={[styles.reminderDetailTextUrgent, isArabic && { textAlign: 'right' }]}>
                          • {c.bankName} (CC): {formatAmount(c.dueNextMonth)} {currency.symbol}
                        </Text>
                      ))}
                  </View>
                )}

                {/* Toggle Controls to Turn Off Startup Alert & Phone Notifications (Days 20-25) */}
                <View style={styles.alertTogglesBox}>
                  <View style={[styles.toggleRow, isArabic && { flexDirection: 'row-reverse' }]}>
                    <Text style={[styles.toggleLabel, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'إظهار هذا التنبيه عند فتح التطبيق'
                        : 'Show this reminder on app startup'}
                    </Text>
                    <Switch
                      value={alertPrefs?.startupAlertEnabled !== false}
                      onValueChange={(val) => updateAlertPrefs({ startupAlertEnabled: val })}
                      trackColor={{ false: '#CBD5E1', true: '#86EFAC' }}
                      thumbColor={alertPrefs?.startupAlertEnabled !== false ? '#059669' : '#64748B'}
                    />
                  </View>

                  <View style={[styles.toggleRow, { marginTop: 6 }, isArabic && { flexDirection: 'row-reverse' }]}>
                    <Text style={[styles.toggleLabel, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'إشعارات الموبايل من يوم 20 إلى 25 (12 ظهراً)'
                        : 'Phone notifications days 20–25 (12:00 PM)'}
                    </Text>
                    <Switch
                      value={alertPrefs?.phoneNotificationsEnabled !== false}
                      onValueChange={(val) => updateAlertPrefs({ phoneNotificationsEnabled: val })}
                      trackColor={{ false: '#CBD5E1', true: '#86EFAC' }}
                      thumbColor={alertPrefs?.phoneNotificationsEnabled !== false ? '#059669' : '#64748B'}
                    />
                  </View>
                </View>

                {/* Quick Pay Action inside Reminder */}
                <TouchableOpacity
                  style={{
                    backgroundColor: '#059669',
                    borderRadius: 14,
                    paddingVertical: 11,
                    paddingHorizontal: 16,
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexDirection: isArabic ? 'row-reverse' : 'row',
                    gap: 6,
                    marginBottom: 8,
                  }}
                  onPress={() => {
                    setDueReminderVisible(false);
                    openPayCc(balances.ccCaDueThisMonth > 0 ? 'cc_ca' : 'cc_ar');
                  }}
                  activeOpacity={0.85}
                >
                  <MaterialCommunityIcons name="credit-card-check" size={17} color="#FFFFFF" />
                  <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '800' }}>
                    {isArabic ? 'سداد مستحقات الكروت الآن 💳' : 'Pay Credit Cards Now 💳'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.reminderConfirmBtn}
                  onPress={() => setDueReminderVisible(false)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.reminderConfirmText}>
                    {isArabic ? 'تمام، إغلاق 👍' : 'Got it, Close 👍'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </Modal>
        {/* Floating Smart Voice Assistant Mic Button (FAB) */}
        <TouchableOpacity
          style={[
            styles.floatingVoiceFab,
            SHADOWS.medium,
            isArabic ? { left: 16 } : { right: 16 },
            {
              backgroundColor: themeColors.primary,
              borderColor: '#FFFFFF',
            },
            themeColors.isGradient && { experimental_backgroundImage: themeColors.heroGradientCss },
          ]}
          onPress={() => {
            setVoiceQueryFromWidget(false);
            setVoiceQueryAutoMic(true);
            setVoiceQueryVisible(true);
          }}
          activeOpacity={0.85}
          accessibilityLabel={isArabic ? 'المساعد الصوتي الذكي لمصروفي' : 'Masrofy Smart Voice Assistant'}
        >
          <MaterialCommunityIcons name="microphone-message" size={27} color="#FFFFFF" />
        </TouchableOpacity>

        {/* Smart Conversational Voice Assistant Modal */}
        <VoiceQueryModal
          visible={voiceQueryVisible}
          autoStartMic={voiceQueryAutoMic}
          launchedFromWidget={voiceQueryFromWidget}
          triggerKey={externalVoiceTrigger}
          onClose={() => {
            const wasWidget = voiceQueryFromWidget;
            setVoiceQueryVisible(false);
            setVoiceQueryAutoMic(false);
            setVoiceQueryFromWidget(false);
            if (wasWidget) {
              setTimeout(() => {
                try {
                  if (NativeModules.VoiceInputModule?.finishAndRemoveTask) {
                    NativeModules.VoiceInputModule.finishAndRemoveTask();
                    return;
                  }
                } catch (_) {}
              }, 350);
            }
          }}
          onOpenAddExpense={openAddExpense}
        />
        <SmartFeaturesModal
          visible={smartModalVisible}
          onClose={() => setSmartModalVisible(false)}
          initialTab={smartModalTab}
        />
        <HelpAndFeaturesModal
          visible={helpModalVisible}
          onClose={() => setHelpModalVisible(false)}
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  floatingVoiceFab: {
    position: 'absolute',
    bottom: 12,
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    zIndex: 80,
    elevation: 9,
  },
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    flex: 1,
  },
  headerContainer: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  brandingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  branding: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  nameCol: {
    justifyContent: 'center',
  },
  headerGoldLogoWrap: {
    width: 122,
    height: 54,
    borderRadius: 11,
    overflow: 'hidden',
    backgroundColor: '#041024',
    borderWidth: 1.2,
    borderColor: 'rgba(57, 231, 95, 0.45)',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.28,
    shadowRadius: 5,
    elevation: 5,
  },
  headerGoldLogoImg: {
    width: '100%',
    height: '100%',
  },
  settingsHeaderBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTabsScroll: {
    marginTop: 2,
  },
  actionTabsContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 14,
    gap: 8,
  },
  appName: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  appLogoCircle: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  syncBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  startFundsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  startFundsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    flexWrap: 'wrap',
    gap: 6,
  },
  startFundsTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  dateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  dateBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#3730A3',
  },
  startFundsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  startItem: {
    flex: 1,
    alignItems: 'center',
  },
  startItemVal: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  startItemLbl: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 2,
    textAlign: 'center',
  },
  startItemDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#E2E8F0',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 10,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  seeAllBadge: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  seeAllText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  emptyContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 12,
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  reminderOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
  },
  reminderScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 16,
  },
  reminderBox: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  reminderHeader: {
    alignItems: 'center',
    marginBottom: 10,
  },
  reminderIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  reminderTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  reminderSubtitle: {
    fontSize: 9.5,
    color: COLORS.textMuted,
    marginTop: 1,
    textAlign: 'center',
  },
  reminderSectionUrgent: {
    backgroundColor: '#881337', // أحمر قاني / أحمر غامق
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#700D28',
    marginBottom: 8,
  },
  reminderSectionNext: {
    backgroundColor: '#FFFBEB',
    borderRadius: 12,
    padding: 9,
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginBottom: 9,
  },
  reminderAmountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
    marginBottom: 4,
  },
  reminderRowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 3,
  },
  reminderSectionTitleUrgent: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  reminderSectionTitleNext: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#92400E',
  },
  reminderDaysBadgeUrgent: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FFFFFF',
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.45)',
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  reminderDaysBadgeNext: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#D97706',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  reminderMainAmountUrgent: {
    fontSize: 16.5,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'left',
  },
  reminderMainAmountNext: {
    fontSize: 15.5,
    fontWeight: '900',
    color: '#D97706',
    textAlign: 'left',
  },
  reminderDetailTextUrgent: {
    fontSize: 9.5,
    fontWeight: '600',
    color: '#FEE2E2',
    textAlign: 'left',
    marginTop: 1,
    lineHeight: 13,
  },
  reminderDetailText: {
    fontSize: 9.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'left',
    marginTop: 1,
    lineHeight: 13,
  },
  alertTogglesBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  toggleLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flex: 1,
  },
  reminderConfirmBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  reminderConfirmText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  voiceSnackbar: {
    position: 'absolute',
    bottom: 18,
    left: 16,
    right: 16,
    backgroundColor: '#0F172A',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#34D399',
    zIndex: 999,
  },
  voiceSnackbarText: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
});
