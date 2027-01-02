// Settings Screen - Masrofy v2.5.0
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Share,
  Switch,
  Modal,
  TextInput,
  Image,
  Keyboard,
  Platform,
  useWindowDimensions,
} from 'react-native';

const ABOUT_AR_PLAQUE = require('../../assets/about-ar-plaque.jpg');
const SOCKS_DRAWER_IMAGE = require('../../assets/socks-drawer.jpg');
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, COLOR_PALETTES, TOOLBAR_COLOR_PRESETS, GRADIENT_MODES, SHADOWS } from '../constants/theme';
import { useExpense } from '../context/ExpenseContext';
import { SetBudgetModal } from '../components/SetBudgetModal';
import { ManageBanksModal } from '../components/ManageBanksModal';
import { RolloverModal } from '../components/RolloverModal';
import { CategoryBudgetsModal } from '../components/CategoryBudgetsModal';
import { ManageCategoriesModal } from '../components/ManageCategoriesModal';
import { CertificatesModal } from '../components/CertificatesModal';
import { HelpAndFeaturesModal } from '../components/HelpAndFeaturesModal';
import InstallmentsModal from '../components/InstallmentsModal';
import BankSmsPromptModal from '../components/BankSmsPromptModal';
import {
  isBankSmsEnabled,
  setBankSmsEnabled,
  requestSmsPermission,
  scanRecentBankSms,
  markSmsProcessed,
} from '../utils/bankSmsHelper';
import UberPendingTripsModal from '../components/UberPendingTripsModal';
import UberPermissionModal from '../components/UberPermissionModal';
import {
  isUberNotificationAccessEnabled,
  loadPendingUberTrips,
  syncUberEventsFromNative,
  removePendingUberTripById,
  clearQuietUberNotification,
  UBER_EXPENSE_CATEGORY_ID,
  UBER_EXPENSE_PAYMENT_METHOD,
} from '../utils/uberHelper';
import {
  saveBackupToChosenFolder,
  shareBackupFile,
  pickAndReadBackupFile,
} from '../utils/backupHelper';
import {
  saveExcelToChosenFolder,
  shareExcelFile,
  buildExcelFileName,
} from '../utils/excelHelper';

let persistedExpandedCategories = {
  appearance: false,
  finance: false,
  security: false,
  data: false,
};

export const SettingsScreen = ({ onClose }) => {
  const {
    balances,
    monthlyBudget,
    currency,
    transactions,
    totalIncome,
    totalExpense,
    remainingBalance,
    formatAmount,
    loadSampleData,
    clearAllData,
    language,
    isArabic,
    setLanguage,
    isDarkMode,
    toggleDarkMode,
    customAccounts,
    certificates,
    bkpMoney,
    updateBkpMoney,
    alertPrefs,
    updateAlertPrefs,
    createFullBackupPayload,
    restoreFromBackupPayload,
    zeroOutCreditCardDues,
    archivedMonths,
    themeColors,
    colorPalette,
    setColorPalette,
    appPin,
    setOrUpdateAppPin,
    biometricEnabled,
    biometricHardwareAvailable,
    setBiometricEnabled,
    autoLockAfterMinute,
    setAutoLockAfterMinute,
    unlockAppWithBiometrics,
    lockAppNow,
    allExpenseCategories,
    allPaymentMethods,
    addTransaction,
  } = useExpense();

  const { width: winWidth, height: winHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const settingsScrollRef = useRef(null);
  const socksDrawerYRef = useRef(0);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const [budgetModalVisible, setBudgetModalVisible] = useState(false);
  const [banksModalVisible, setBanksModalVisible] = useState(false);
  const [rolloverModalVisible, setRolloverModalVisible] = useState(false);
  const [categoryBudgetsModalVisible, setCategoryBudgetsModalVisible] = useState(false);
  const [manageCategoriesVisible, setManageCategoriesVisible] = useState(false);
  const [certificatesModalVisible, setCertificatesModalVisible] = useState(false);
  const [helpModalVisible, setHelpModalVisible] = useState(false);
  const [installmentsModalVisible, setInstallmentsModalVisible] = useState(false);
  const [bankSmsEnabledState, setBankSmsEnabledState] = useState(false);
  const [smsQueue, setSmsQueue] = useState([]);
  const [smsIndex, setSmsIndex] = useState(0);
  const [themeModalVisible, setThemeModalVisible] = useState(false);
  const [uberPermissionEnabled, setUberPermissionEnabled] = useState(false);
  const [uberPendingTrips, setUberPendingTrips] = useState([]);
  const [uberPermissionVisible, setUberPermissionVisible] = useState(false);
  const [uberPendingVisible, setUberPendingVisible] = useState(false);

  const refreshUberState = async () => {
    const granted = await isUberNotificationAccessEnabled();
    setUberPermissionEnabled(granted);
    const trips = await loadPendingUberTrips();
    setUberPendingTrips(trips);
  };

  useEffect(() => {
    isBankSmsEnabled().then((val) => setBankSmsEnabledState(val));
    refreshUberState();
  }, []);

  const handleToggleBankSms = async (val) => {
    if (val) {
      const granted = await requestSmsPermission();
      if (!granted) {
        Alert.alert(
          isArabic ? 'الصلاحية مطلوبة' : 'Permission Required',
          isArabic
            ? 'يرجى السماح بصلاحية قراءة الرسائل ليتمكن التطبيق من اكتشاف رسائل البنوك.'
            : 'Please grant SMS permission to detect bank messages.'
        );
        return;
      }
    }
    await setBankSmsEnabled(val);
    setBankSmsEnabledState(val);
  };

  const handleScanBankSmsNow = async () => {
    const granted = await requestSmsPermission();
    if (!granted) return;
    const res = await scanRecentBankSms(allPaymentMethods, 14);
    if (res.unavailable) {
      Alert.alert(
        isArabic ? 'غير متاح' : 'Unavailable',
        isArabic
          ? 'قراءة رسائل البنوك تتطلب تثبيت أحدث نسخة APK على أندرويد.'
          : 'Bank SMS scanning requires the latest Android APK build.'
      );
      return;
    }
    if (!res.items || res.items.length === 0) {
      Alert.alert(
        isArabic ? 'فحص رسائل البنوك' : 'Bank SMS Scan',
        isArabic
          ? 'لم يتم العثور على رسائل بنكية جديدة غير مسجلة في آخر 14 يوماً.'
          : 'No new unprocessed bank SMS found in the last 14 days.'
      );
      return;
    }
    setSmsQueue(res.items);
    setSmsIndex(0);
  };

  const advanceSmsQueue = async (idToMark) => {
    if (idToMark) await markSmsProcessed([idToMark]);
    if (smsIndex + 1 < smsQueue.length) {
      setSmsIndex((prev) => prev + 1);
    } else {
      setSmsQueue([]);
      setSmsIndex(0);
    }
  };
  const [socksDrawerOpen, setSocksDrawerOpen] = useState(false);

  const scrollSocksDrawerToTop = () => {
    setTimeout(() => {
      settingsScrollRef.current?.scrollTo({
        y: Math.max(0, socksDrawerYRef.current),
        animated: true,
      });
    }, 120);
  };

  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const subShow = Keyboard.addListener(showEvt, (e) => {
      const h = e?.endCoordinates?.height || 0;
      setKeyboardHeight(h);
      if (socksDrawerOpen) {
        scrollSocksDrawerToTop();
      }
    });
    const subHide = Keyboard.addListener(hideEvt, () => {
      setKeyboardHeight(0);
    });
    return () => {
      subShow.remove();
      subHide.remove();
    };
  }, [socksDrawerOpen]);
  const [securityModalVisible, setSecurityModalVisible] = useState(false);
  const [pinInput, setPinInput] = useState(appPin || '');
  const [pinConfirmInput, setPinConfirmInput] = useState('');
  const [secretMode, setSecretMode] = useState('pin'); // 'pin' | 'password'
  const [showSecretChars, setShowSecretChars] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState(() => ({
    ...persistedExpandedCategories,
  }));
  const categoryYRef = useRef({});

  useEffect(() => {
    persistedExpandedCategories = { ...expandedCategories };
  }, [expandedCategories]);

  useEffect(() => {
    const firstOpen = Object.keys(expandedCategories).find((k) => expandedCategories[k]);
    if (firstOpen) {
      const t = setTimeout(() => {
        const y = categoryYRef.current[firstOpen];
        if (typeof y === 'number') {
          settingsScrollRef.current?.scrollTo({ y: Math.max(0, y - 6), animated: true });
        }
      }, 150);
      return () => clearTimeout(t);
    }
  }, []);

  const toggleSettingsCategory = (catKey) => {
    const willOpen = !expandedCategories[catKey];
    setExpandedCategories((prev) => {
      const next = { ...prev, [catKey]: !prev[catKey] };
      persistedExpandedCategories = next;
      return next;
    });
    if (willOpen) {
      setTimeout(() => {
        const y = categoryYRef.current[catKey];
        if (typeof y === 'number') {
          settingsScrollRef.current?.scrollTo({ y: Math.max(0, y - 6), animated: true });
        }
      }, 90);
    }
  };

  const activeGradientMode = alertPrefs?.themeGradientMode || 'none';
  const lightPalettesList = Object.values(COLOR_PALETTES).filter((p) => p.isLightTone);
  const classicPalettesList = Object.values(COLOR_PALETTES).filter((p) => !p.isLightTone);

  // 1. Save Backup to Phone Folder
  const handleSaveBackupToDevice = async () => {
    try {
      setBackupBusy(true);
      const payload = createFullBackupPayload();
      const res = await saveBackupToChosenFolder(payload);
      setBackupBusy(false);
      if (res.ok || res.success) {
        Alert.alert(
          isArabic ? 'تم حفظ النسخة الاحتياطية بنجاح 💾' : 'Backup Saved Successfully 💾',
          isArabic
            ? `تم حفظ ملف النسخة الاحتياطية (${res.fileName}) في المجلد الذي اخترته بنجاح.`
            : `Backup file (${res.fileName}) was successfully saved to your selected folder.`
        );
      } else if (!res.cancelled) {
        // Fallback to share file
        await handleShareBackupFile();
      }
    } catch (e) {
      setBackupBusy(false);
      Alert.alert(
        isArabic ? 'خطأ في الحفظ' : 'Backup Error',
        e?.message || (isArabic ? 'تعذر حفظ النسخة الاحتياطية' : 'Could not save backup')
      );
    }
  };

  // 2. Share Backup File
  const handleShareBackupFile = async () => {
    try {
      setBackupBusy(true);
      const payload = createFullBackupPayload();
      const res = await shareBackupFile(payload);
      setBackupBusy(false);
      if (!res.ok && !res.success && !res.cancelled) {
        Alert.alert(
          isArabic ? 'خطأ' : 'Error',
          res.error || (isArabic ? 'تعذر مشاركة ملف النسخة الاحتياطية' : 'Could not share backup file')
        );
      }
    } catch (e) {
      setBackupBusy(false);
      Alert.alert(
        isArabic ? 'خطأ' : 'Error',
        e?.message || (isArabic ? 'تعذر مشاركة النسخة الاحتياطية' : 'Could not share backup')
      );
    }
  };

  // 3. Restore Backup from Phone
  const handleRestoreBackup = async () => {
    try {
      setBackupBusy(true);
      const pickRes = await pickAndReadBackupFile();
      setBackupBusy(false);

      if (pickRes.cancelled) {
        return;
      }
      if (!pickRes.ok && !pickRes.success) {
        Alert.alert(
          isArabic ? 'خطأ في قراءة الملف' : 'File Error',
          pickRes.error || (isArabic ? 'تعذر قراءة ملف النسخة الاحتياطية' : 'Could not read backup file')
        );
        return;
      }

      const p = pickRes.payload || pickRes.parsed;
      const dataObj = p?.data || p;
      const count = dataObj?.transactions?.length ?? 0;
      const archiveCount = dataObj?.archivedMonths?.length ?? 0;
      const dt = p?.exportedAt ? new Date(p.exportedAt).toLocaleString() : '';

      Alert.alert(
        isArabic ? 'تأكيد استعادة النسخة الاحتياطية 📥' : 'Confirm Backup Restore 📥',
        isArabic
          ? `ملف النسخة الاحتياطية (${pickRes.fileName || ''}) يحتوي على:\n` +
            `• ${count} معاملة\n` +
            `• ${archiveCount} شهور مؤرشفة\n` +
            (dt ? `• تاريخ النسخة: ${dt}\n\n` : '\n') +
            `هل تريد استبدال بيانات التطبيق الحالية بهذه النسخة؟`
          : `This backup (${pickRes.fileName || ''}) contains:\n` +
            `• ${count} transactions\n` +
            `• ${archiveCount} archived months\n` +
            (dt ? `• Date: ${dt}\n\n` : '\n') +
            `Overwrite current app data with this backup?`,
        [
          { text: isArabic ? 'إلغاء' : 'Cancel', style: 'cancel' },
          {
            text: isArabic ? 'نعم، استعادة الآن' : 'Yes, Restore Now',
            onPress: async () => {
              try {
                setBackupBusy(true);
                await restoreFromBackupPayload(p);
                setBackupBusy(false);
                Alert.alert(
                  isArabic ? 'تمت الاستعادة بنجاح 🎉' : 'Restored Successfully 🎉',
                  isArabic
                    ? `تم استعادة ${count} معاملة و ${archiveCount} شهور مؤرشفة وكافة الإعدادات بنجاح.`
                    : `Restored ${count} transactions and ${archiveCount} archived months successfully.`
                );
              } catch (err) {
                setBackupBusy(false);
                Alert.alert(isArabic ? 'فشل الاستعادة' : 'Restore Failed', err?.message || String(err));
              }
            },
          },
        ]
      );
    } catch (e) {
      setBackupBusy(false);
      Alert.alert(isArabic ? 'خطأ' : 'Error', e?.message || 'Failed to restore backup');
    }
  };

  // Zero-out Credit Card Dues Handler
  const handleZeroOutCreditCards = () => {
    const totalDue = balances.totalCcDebt || 0;
    if (totalDue <= 0) {
      Alert.alert(
        isArabic ? 'لا توجد مديونيات مستحقة 💳' : 'No Dues 💳',
        isArabic
          ? 'رصيد مديونية بطاقات الائتمان هو صفر (0) بالفعل.'
          : 'All credit card debts are already zero.'
      );
      return;
    }

    Alert.alert(
      isArabic ? 'تصفير مستحقات بطاقات الائتمان 💳' : 'Zero-Out Credit Card Dues 💳',
      isArabic
        ? `إجمالي المستحق حالياً: ${formatAmount(totalDue)} ${currency.symbol}\n` +
          `• البنك العربي (CC AR): ${formatAmount(balances.ccArDebt)} ${currency.symbol}\n` +
          `• كريدي أجريكول (CC CA): ${formatAmount(balances.ccCaDebt)} ${currency.symbol}\n\n` +
          `اختر البطاقة المراد تصفير مديونيتها:`
        : `Total Due: ${formatAmount(totalDue)} ${currency.symbol}\n` +
          `Select card to zero-out:`,
      [
        { text: isArabic ? 'إلغاء' : 'Cancel', style: 'cancel' },
        {
          text: isArabic ? 'تصفير العربي فقط' : 'Zero Arab Bank only',
          onPress: async () => {
            await zeroOutCreditCardDues('cc_ar');
            Alert.alert(
              isArabic ? 'تم التصفير بنجاح' : 'Success',
              isArabic ? 'تم تصفير مديونية كارت البنك العربي بنجاح وأصبح 0.' : 'Arab Bank dues zeroed out.'
            );
          },
        },
        {
          text: isArabic ? 'تصفير أجريكول فقط' : 'Zero Crédit Agricole only',
          onPress: async () => {
            await zeroOutCreditCardDues('cc_ca');
            Alert.alert(
              isArabic ? 'تم التصفير بنجاح' : 'Success',
              isArabic ? 'تم تصفير مديونية كارت كريدي أجريكول بنجاح وأصبح 0.' : 'Crédit Agricole dues zeroed out.'
            );
          },
        },
        {
          text: isArabic ? 'تصفير جميع الكروت ⚡' : 'Zero All Cards ⚡',
          style: 'destructive',
          onPress: async () => {
            await zeroOutCreditCardDues('all');
            Alert.alert(
              isArabic ? 'تم تصفير كافة البطاقات 🎉' : 'All Cards Zeroed Out 🎉',
              isArabic
                ? 'تم تصفير مستحقات جميع بطاقات الائتمان بالكامل وأصبح رصيد المديونية 0.'
                : 'All credit card debts have been completely zeroed out.'
            );
          },
        },
      ]
    );
  };

  // Export All Records to Real .XLSX Excel File
  const handleExportAllToExcel = () => {
    const defaultName = buildExcelFileName();
    Alert.alert(
      isArabic ? 'تصدير كافة السجلات إلى إكسيل (.xlsx) 📊' : 'Export All Records to Excel (.xlsx) 📊',
      isArabic
        ? `سيتم استخراج كافة معاملات وسجلات التطبيق إلى ملف إكسيل حقيقي (.xlsx) باسم:\n«${defaultName}»\n\nكيف ترغب في تصدير الملف؟`
        : `Export all app records as a real .xlsx Excel file "${defaultName}".\nChoose destination:`,
      [
        { text: isArabic ? 'إلغاء' : 'Cancel', style: 'cancel' },
        {
          text: isArabic ? 'حفظ في مجلد بالموبايل 📁' : 'Save to Phone Folder 📁',
          onPress: async () => {
            try {
              setBackupBusy(true);
              const res = await saveExcelToChosenFolder({
                transactions,
                archivedMonths,
                balances,
                currencySymbol: currency.symbol,
                isArabic,
                allExpenseCategories,
                allPaymentMethods,
              });
              setBackupBusy(false);
              if (res.success) {
                Alert.alert(
                  isArabic ? 'تم الحفظ بنجاح 🎉' : 'Saved Successfully 🎉',
                  isArabic
                    ? `تم حفظ ملف الإكسيل «${res.fileName}» بنجاح في:\n${res.location || 'المجلد المختار'}`
                    : `Saved "${res.fileName}" successfully to ${res.location}`
                );
              } else if (!res.cancelled) {
                Alert.alert(isArabic ? 'خطأ' : 'Error', res.error || (isArabic ? 'تعذر حفظ الملف' : 'Save failed'));
              }
            } catch (err) {
              setBackupBusy(false);
              Alert.alert(isArabic ? 'خطأ' : 'Error', isArabic ? 'حدث خطأ أثناء الحفظ' : 'Error saving file');
            }
          },
        },
        {
          text: isArabic ? 'مشاركة الملف 📤' : 'Share File 📤',
          onPress: async () => {
            try {
              setBackupBusy(true);
              const res = await shareExcelFile({
                transactions,
                archivedMonths,
                balances,
                currencySymbol: currency.symbol,
                isArabic,
                allExpenseCategories,
                allPaymentMethods,
              });
              setBackupBusy(false);
              if (!res.success) {
                Alert.alert(isArabic ? 'خطأ' : 'Error', res.error || (isArabic ? 'تعذر مشاركة الملف' : 'Share failed'));
              }
            } catch (err) {
              setBackupBusy(false);
              Alert.alert(isArabic ? 'خطأ' : 'Error', isArabic ? 'حدث خطأ أثناء المشاركة' : 'Error sharing file');
            }
          },
        },
      ]
    );
  };

  // Share financial summary
  const handleShareSummary = async () => {
    try {
      const summaryText = isArabic
        ? `📊 *U3mXpns - الملخص المالي للدورة*
----------------------------------
💰 إجمالي السيولة الخارجة (Total Outflow): ${formatAmount(balances.totalOutflow)} ${currency.symbol}
🔻 الاستهلاك الفعلي (بدون تحويلات): ${formatAmount(totalExpense)} ${currency.symbol}
💵 صافي المتبقي (بعد CC): ${formatAmount(remainingBalance)} ${currency.symbol}
🎯 رأس مال البداية: ${formatAmount(monthlyBudget)} ${currency.symbol}
💳 مستحق قبل ${balances.currentMonthDueDate}: ${formatAmount(balances.totalCcDueThisMonth)} ${currency.symbol}
💳 مستحق قبل ${balances.nextMonthDueDate}: ${formatAmount(balances.totalCcDueNextMonth)} ${currency.symbol}
📝 عدد المعاملات: ${transactions.length}
----------------------------------
تم التصدير من تطبيق U3mXpns للأندرويد`
        : `📊 *U3mXpns - Monthly Financial Summary*
----------------------------------
💰 Total Outflow: ${formatAmount(balances.totalOutflow)} ${currency.symbol}
🔻 Actual Spent (No Switch): ${formatAmount(totalExpense)} ${currency.symbol}
💵 Net Available (After Cards): ${formatAmount(remainingBalance)} ${currency.symbol}
🎯 Starting Capital Base: ${formatAmount(monthlyBudget)} ${currency.symbol}
💳 Due Before ${balances.currentMonthDueDate}: ${formatAmount(balances.totalCcDueThisMonth)} ${currency.symbol}
💳 Due Before ${balances.nextMonthDueDate}: ${formatAmount(balances.totalCcDueNextMonth)} ${currency.symbol}
📝 Total Transactions: ${transactions.length}
----------------------------------
Generated by U3mXpns for Android`;

      await Share.share({
        message: summaryText,
      });
    } catch (error) {
      console.log('Share error:', error);
    }
  };

  // Reset demo data
  const handleResetSampleData = () => {
    Alert.alert(
      isArabic ? 'تسكين بيانات وهمية لتجربة التطبيق' : 'Load Mock Data for Testing',
      isArabic
        ? 'سيؤدي هذا إلى تحميل معاملات وأرصدة تجريبية لفحص وتجربة التطبيق.'
        : 'This will populate sample transactions and balances for app testing.',
      [
        { text: isArabic ? 'إلغاء' : 'Cancel', style: 'cancel' },
        {
          text: isArabic ? 'نعم، تسكين البيانات' : 'Yes, Load Data',
          onPress: async () => {
            await loadSampleData();
            Alert.alert(
              isArabic ? 'تم التسكين بنجاح' : 'Loaded',
              isArabic ? 'تم تسكين البيانات الوهمية بنجاح.' : 'Sample test data has been populated.'
            );
          },
        },
      ]
    );
  };

  // Clear all data (transactions + starting balances + carry-overs + custom cards + certificates + archive -> full blank reset)
  const handleClearAll = () => {
    Alert.alert(
      isArabic ? 'مسح جميع البيانات والبدء من الصفر' : 'Clear All Data & Reset to Zero',
      isArabic
        ? 'تحذير: سيتم مسح كل المعاملات في السجلات، وكافة المبالغ الأساسية والمتبقية وديون الكروت والكروت المضافة والشهادات والأرشيف نهائياً ليصبح التطبيق فارغاً وجاهزاً لأي مستخدم جديد.'
        : 'Warning: This will permanently wipe all transactions, starting balances, remaining amounts, card debts, custom cards, certificates, and archives so the app starts completely blank.',
      [
        { text: isArabic ? 'إلغاء' : 'Cancel', style: 'cancel' },
        {
          text: isArabic ? 'نعم، مسح الكل' : 'Yes, Clear Everything',
          style: 'destructive',
          onPress: async () => {
            await clearAllData();
            Alert.alert(
              isArabic ? 'تم المسح بالكامل ✅' : 'Cleared Completely ✅',
              isArabic
                ? 'تم مسح جميع المعاملات والأرصدة الأساسية والمتبقية وأصبح التطبيق فارغاً وجاهزاً للاستخدام.'
                : 'All transactions and balances have been wiped. The app is now completely blank.'
            );
          },
        },
      ]
    );
  };

  // Flexible Salary-Cycle Rollover (independent of calendar day 1)
  const handleOpenRollover = () => {
    setRolloverModalVisible(true);
  };

  // تعديل الوان 999 — Clean Executive Banking Light Mode Cards (crisp white surfaces + subtle teal/navy banking accents)
  const BLUE_SHADES = [
    { bg: '#115E59', border: '#0F766E', iconBg: '#0F766E', iconColor: '#CCFBF1', title: '#FFFFFF', sub: '#E6F4F1' }, // 0: Language (Hero Banking Teal)
    { bg: '#FFFFFF', border: '#DCE5E1', iconBg: '#E6F4F1', iconColor: '#0F766E', title: '#0F172A', sub: '#475569' }, // 1: Dark Mode / Display
    { bg: '#FFFFFF', border: '#DCE5E1', iconBg: '#E6F4F1', iconColor: '#0F766E', title: '#0F172A', sub: '#475569' }, // 2: Security / Categories / Banks
    { bg: '#FFFFFF', border: '#DCE5E1', iconBg: '#EEF2F6', iconColor: '#1E3A5F', title: '#0F172A', sub: '#475569' }, // 3: Startup CC Alert
    { bg: '#FFFFFF', border: '#DCE5E1', iconBg: '#EEF2F6', iconColor: '#1E3A5F', title: '#0F172A', sub: '#475569' }, // 4: Notifications
    { bg: '#FFFFFF', border: '#DCE5E1', iconBg: '#FDF2F2', iconColor: '#C81E1E', title: '#0F172A', sub: '#475569' }, // 5: Zero Out CC
    { bg: '#FFFFFF', border: '#DCE5E1', iconBg: '#E6F4F1', iconColor: '#0F766E', title: '#0F172A', sub: '#475569' }, // 6: Edit Cycle
    { bg: '#FFFFFF', border: '#DCE5E1', iconBg: '#E6F4F1', iconColor: '#0F766E', title: '#0F172A', sub: '#475569' }, // 7: Certificates
    { bg: '#FFFFFF', border: '#DCE5E1', iconBg: '#E6F4F1', iconColor: '#0F766E', title: '#0F172A', sub: '#475569' }, // 8: Category Budgets
    { bg: '#F0FAF8', border: '#99D5C9', iconBg: '#0F766E', iconColor: '#FFFFFF', title: '#115E59', sub: '#334155' }, // 9: Rollover Month
    { bg: '#FFFFFF', border: '#DCE5E1', iconBg: '#EEF2F6', iconColor: '#1E3A5F', title: '#0F172A', sub: '#475569' }, // 10: Save Backup
    { bg: '#FFFFFF', border: '#DCE5E1', iconBg: '#EEF2F6', iconColor: '#1E3A5F', title: '#0F172A', sub: '#475569' }, // 11: Share Backup
    { bg: '#FFFFFF', border: '#DCE5E1', iconBg: '#E6F4F1', iconColor: '#047857', title: '#0F172A', sub: '#475569' }, // 12: Export Excel
    { bg: '#FFFFFF', border: '#DCE5E1', iconBg: '#EEF2F6', iconColor: '#1E3A5F', title: '#0F172A', sub: '#475569' }, // 13: Restore Backup
    { bg: '#FFFFFF', border: '#DCE5E1', iconBg: '#EEF2F6', iconColor: '#1E3A5F', title: '#0F172A', sub: '#475569' }, // 14: Share Summary
    { bg: '#FFFFFF', border: '#DCE5E1', iconBg: '#FEF9EC', iconColor: '#B45309', title: '#0F172A', sub: '#475569' }, // 15: Sample Data
    { bg: '#FDF2F2', border: '#F8B4B4', iconBg: '#C81E1E', iconColor: '#FFFFFF', title: '#9B1C1C', sub: '#7F1D1D' }, // 16: Clear Data
  ];

  const cardTheme = (idx) => {
    if (isDarkMode) {
      return {
        cardStyle: { backgroundColor: themeColors.surface, borderColor: themeColors.border, borderWidth: 1 },
        iconBoxStyle: { backgroundColor: themeColors.surfaceSecondary, borderWidth: 1, borderColor: themeColors.border },
        iconColor: themeColors.primary,
        titleStyle: { color: themeColors.textPrimary, fontWeight: '800' },
        subStyle: { color: themeColors.textSecondary },
      };
    }
    const s = BLUE_SHADES[Math.min(idx, BLUE_SHADES.length - 1)];
    return {
      cardStyle: { backgroundColor: s.bg, borderColor: s.border, borderWidth: 1.5 },
      iconBoxStyle: { backgroundColor: s.iconBg },
      iconColor: s.iconColor,
      titleStyle: { color: s.title, fontWeight: '800' },
      subStyle: { color: s.sub },
    };
  };

  const renderCategoryHeader = ({ key, icon, iconBg, iconColor, titleAr, titleEn, subAr, subEn }) => {
    const isOpen = Boolean(expandedCategories[key]);
    return (
      <View
        onLayout={(e) => {
          categoryYRef.current[key] = e.nativeEvent.layout.y;
        }}
      >
        <TouchableOpacity
          onPress={() => toggleSettingsCategory(key)}
          activeOpacity={0.8}
          style={[
            {
              flexDirection: isArabic ? 'row-reverse' : 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingVertical: isOpen ? 16 : 15,
              paddingHorizontal: 14,
              borderRadius: isOpen ? 16 : 18,
              marginBottom: isOpen ? 8 : 12,
              backgroundColor: isOpen
                ? '#1E3A5F'
                : (isDarkMode ? themeColors.surface : '#FFFFFF'),
              borderWidth: isOpen ? 2 : 1.5,
              borderColor: isOpen
                ? '#60A5FA'
                : (isDarkMode ? themeColors.border : themeColors.primaryLight),
              ...(isOpen ? { elevation: 6 } : {}),
            },
            SHADOWS.small,
          !isOpen && themeColors.isGradient && { experimental_backgroundImage: themeColors.cardGradientCss },
        ]}
      >
        <View style={{ flexDirection: isArabic ? 'row-reverse' : 'row', alignItems: 'center', gap: 12, flex: 1 }}>
          <View
            style={[
              {
                width: 44,
                height: 44,
                borderRadius: 13,
                backgroundColor: isOpen
                  ? 'rgba(255,255,255,0.20)'
                  : (isDarkMode ? themeColors.surfaceSecondary : iconBg),
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: isOpen || isDarkMode ? 1 : 0,
                borderColor: isOpen ? 'rgba(255,255,255,0.32)' : themeColors.border,
              },
            ]}
          >
            <MaterialCommunityIcons
              name={icon}
              size={23}
              color={isOpen ? '#FFFFFF' : (isDarkMode ? themeColors.primary : iconColor)}
            />
          </View>
          <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
            <Text
              style={{
                fontSize: isOpen ? 15 : 14.5,
                fontWeight: '900',
                color: isOpen ? '#FFFFFF' : (isDarkMode ? themeColors.textPrimary : '#0F172A'),
                textAlign: isArabic ? 'right' : 'left',
              }}
            >
              {isArabic ? titleAr : titleEn}
            </Text>
            <Text
              style={{
                fontSize: 11,
                fontWeight: '600',
                color: isOpen
                  ? 'rgba(255,255,255,0.86)'
                  : (isDarkMode ? themeColors.textSecondary : '#64748B'),
                marginTop: 2,
                textAlign: isArabic ? 'right' : 'left',
              }}
              numberOfLines={2}
            >
              {isArabic ? subAr : subEn}
            </Text>
          </View>
        </View>
        <View
          style={{
            width: 32,
            height: 32,
            borderRadius: 16,
            backgroundColor: isOpen
              ? 'rgba(255,255,255,0.22)'
              : (isDarkMode ? themeColors.surfaceSecondary : themeColors.primaryUltraLight),
            borderWidth: isOpen ? 1 : 0,
            borderColor: isOpen ? 'rgba(255,255,255,0.40)' : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
            marginLeft: isArabic ? 0 : 8,
            marginRight: isArabic ? 8 : 0,
          }}
        >
          <MaterialCommunityIcons
            name={isOpen ? 'close' : 'chevron-down'}
            size={21}
            color={isOpen ? '#FFFFFF' : (isDarkMode ? themeColors.primary : themeColors.primaryDark)}
          />
        </View>
      </TouchableOpacity>
      </View>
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
      <View
        style={[
          styles.header,
          {
            flexDirection: isArabic ? 'row-reverse' : 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: isDarkMode ? themeColors.surface : '#FFFFFF',
            borderBottomColor: isDarkMode ? themeColors.border : themeColors.primaryLight,
          },
          themeColors.isGradient && { experimental_backgroundImage: themeColors.cardGradientCss },
        ]}
      >
        <View style={{ width: 36 }} />
        <Text style={[styles.headerTitle, { textAlign: 'center', flex: 1 }, isDarkMode && { color: themeColors.textPrimary }]}>
          {isArabic ? 'الإعدادات والبيانات' : 'Settings & Data'}
        </Text>
        {onClose ? (
          <TouchableOpacity
            onPress={onClose}
            activeOpacity={0.75}
            style={{
              width: 36,
              height: 36,
              borderRadius: 11,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: isDarkMode ? themeColors.surfaceSecondary : '#F1F5F9',
              borderWidth: 1,
              borderColor: isDarkMode ? themeColors.border : '#E2E8F0',
            }}
          >
            <MaterialCommunityIcons name="close" size={21} color={isDarkMode ? themeColors.textPrimary : COLORS.textPrimary} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 36 }} />
        )}
      </View>

      <ScrollView
        ref={settingsScrollRef}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={true}
        contentContainerStyle={[
          styles.scrollContent,
          {
            backgroundColor: 'transparent',
            paddingBottom: socksDrawerOpen
              ? Math.max(keyboardHeight + 40, Math.round(winHeight * 0.6))
              : 16,
          },
        ]}
      >
        <View style={{ width: '100%' }}>
          {/* ============================================================
              CATEGORY 1: المظهر والثيمات واللغة (Appearance, Themes & Language)
             ============================================================ */}
          {renderCategoryHeader({
            key: 'appearance',
            icon: 'palette-swatch-outline',
            iconBg: themeColors.primaryLight,
            iconColor: themeColors.primaryDark,
            titleAr: '1. المظهر والثيمات واللغة 🎨',
            titleEn: '1. Appearance, Light Themes & Language 🎨',
            subAr: 'اللغة • الألوان الفاتحة والتدرج القطري • الوضع الليلي • شريط الأزرار',
            subEn: 'Language • Light Palettes & Diagonal Gradients • Dark Mode • Toolbar',
          })}

          {expandedCategories.appearance && (
            <View style={styles.categoryBodyBox}>
              {/* App Language */}
              <View
                style={[
                  styles.languageCard,
                  cardTheme(0).cardStyle,
                  !isDarkMode && { backgroundColor: themeColors.primaryDark, borderColor: themeColors.primary },
                  !isDarkMode && themeColors.isGradient && { experimental_backgroundImage: themeColors.heroGradientCss },
                ]}
              >
                <View style={[styles.langButtonsRow, isArabic && { flexDirection: 'row-reverse' }]}>
                  <TouchableOpacity
                    style={[styles.langBtn, language === 'en' && styles.langBtnActive]}
                    onPress={() => setLanguage('en')}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons
                      name="alphabet-latin"
                      size={20}
                      color={language === 'en' ? '#0A2647' : '#E0F2FE'}
                    />
                    <Text style={[styles.langBtnText, language === 'en' && styles.langBtnTextActive]}>
                      English (LTR)
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.langBtn, language === 'ar' && styles.langBtnActive]}
                    onPress={() => setLanguage('ar')}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons
                      name="abjad-arabic"
                      size={20}
                      color={language === 'ar' ? '#0A2647' : '#E0F2FE'}
                    />
                    <Text style={[styles.langBtnText, language === 'ar' && styles.langBtnTextActive]}>
                      العربية (RTL)
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* App Color Theme + Quick Diagonal Gradient Selector */}
              <View
                style={[
                  styles.settingItem,
                  cardTheme(1).cardStyle,
                  { flexDirection: 'column', alignItems: 'stretch', gap: 10 },
                ]}
              >
                <TouchableOpacity
                  style={{ flexDirection: isArabic ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between' }}
                  onPress={() => setThemeModalVisible(true)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                    <View
                      style={[
                        styles.iconBox,
                        { backgroundColor: themeColors.primary },
                        themeColors.isGradient && { experimental_backgroundImage: themeColors.heroGradientCss },
                      ]}
                    >
                      <MaterialCommunityIcons name="palette-outline" size={20} color="#FFFFFF" />
                    </View>
                    <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                      <Text style={[styles.settingTitle, cardTheme(1).titleStyle, isArabic && { textAlign: 'right' }]}>
                        {isArabic ? 'ثيمات التطبيق الفاتحة والمتدرجة 🎨✨' : 'Light & Gradient App Themes 🎨✨'}
                      </Text>
                      <Text style={[styles.settingSubtitle, cardTheme(1).subStyle, isArabic && { textAlign: 'right' }]}>
                        {isArabic
                          ? `الحالي: ${COLOR_PALETTES[colorPalette]?.nameAr || 'بنكي زمردي'} (${GRADIENT_MODES[activeGradientMode]?.nameAr || 'لون ثابت'}) • اضغط لاختيار الألوان`
                          : `Current: ${COLOR_PALETTES[colorPalette]?.nameEn || 'Emerald'} (${GRADIENT_MODES[activeGradientMode]?.nameEn || 'Solid'})`}
                      </Text>
                    </View>
                  </View>
                  <MaterialCommunityIcons
                    name={isArabic ? 'chevron-left' : 'chevron-right'}
                    size={22}
                    color={themeColors.primary}
                  />
                </TouchableOpacity>

                {/* Quick Diagonal Gradient Mode Chips right here */}
                <View style={{ flexDirection: isArabic ? 'row-reverse' : 'row', flexWrap: 'wrap', gap: 7 }}>
                  {Object.values(GRADIENT_MODES).map((gm) => {
                    const active = activeGradientMode === gm.id;
                    return (
                      <TouchableOpacity
                        key={gm.id}
                        onPress={() => updateAlertPrefs({ themeGradientMode: gm.id })}
                        activeOpacity={0.8}
                        style={[
                          {
                            paddingHorizontal: 10,
                            paddingVertical: 7,
                            borderRadius: 10,
                            backgroundColor: active
                              ? themeColors.primary
                              : (isDarkMode ? themeColors.surfaceSecondary : '#F1F5F9'),
                            borderWidth: 1,
                            borderColor: active
                              ? themeColors.primaryDark
                              : (isDarkMode ? themeColors.border : '#CBD5E1'),
                          },
                          active && gm.angle && { experimental_backgroundImage: themeColors.heroGradientCss },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '800',
                            color: active ? '#FFFFFF' : (isDarkMode ? themeColors.textPrimary : '#334155'),
                          }}
                        >
                          {isArabic ? gm.nameAr : gm.nameEn}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Hero Glass Animated Background Opacity Control */}
              {(() => {
                const rawOp = typeof alertPrefs?.heroVideoOpacity === 'number' ? alertPrefs.heroVideoOpacity : 1;
                const heroOp = Math.max(0, Math.min(1, Math.round(rawOp * 100) / 100));
                const heroPct = Math.round(heroOp * 100);
                const presets = [
                  { val: 0, labelAr: 'إيقاف (0%)', labelEn: 'Off (0%)' },
                  { val: 0.25, labelAr: '25%', labelEn: '25%' },
                  { val: 0.5, labelAr: '50%', labelEn: '50%' },
                  { val: 0.75, labelAr: '75%', labelEn: '75%' },
                  { val: 1, labelAr: 'كامل (100%)', labelEn: 'Full (100%)' },
                ];
                return (
                  <View
                    style={[
                      styles.settingItem,
                      cardTheme(1).cardStyle,
                      { flexDirection: 'column', alignItems: 'stretch', gap: 10 },
                    ]}
                  >
                    <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                      <View style={[styles.iconBox, cardTheme(1).iconBoxStyle]}>
                        <MaterialCommunityIcons name="animation-play-outline" size={20} color={cardTheme(1).iconColor} />
                      </View>
                      <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                        <Text style={[styles.settingTitle, cardTheme(1).titleStyle, isArabic && { textAlign: 'right' }]}>
                          {isArabic ? 'خلفية المستطيل الزجاجي المتحركة 🎬' : 'Glass Card Animated Background 🎬'}
                        </Text>
                        <Text style={[styles.settingSubtitle, cardTheme(1).subStyle, isArabic && { textAlign: 'right' }]}>
                          {isArabic
                            ? `درجة ظهور الفيديو خلف الرصيد: ${heroPct === 0 ? 'مغلق (0%)' : `${heroPct}%`}`
                            : `Video visibility behind balance: ${heroPct === 0 ? 'Off (0%)' : `${heroPct}%`}`}
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <TouchableOpacity
                          onPress={() => updateAlertPrefs({ heroVideoOpacity: Math.max(0, Math.round((heroOp - 0.1) * 10) / 10) })}
                          activeOpacity={0.75}
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: 8,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: isDarkMode ? themeColors.surfaceSecondary : '#F1F5F9',
                            borderWidth: 1,
                            borderColor: isDarkMode ? themeColors.border : '#CBD5E1',
                          }}
                        >
                          <Text style={{ fontSize: 16, fontWeight: '900', color: isDarkMode ? themeColors.textPrimary : '#334155' }}>−</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => updateAlertPrefs({ heroVideoOpacity: Math.min(1, Math.round((heroOp + 0.1) * 10) / 10) })}
                          activeOpacity={0.75}
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: 8,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: isDarkMode ? themeColors.surfaceSecondary : '#F1F5F9',
                            borderWidth: 1,
                            borderColor: isDarkMode ? themeColors.border : '#CBD5E1',
                          }}
                        >
                          <Text style={{ fontSize: 16, fontWeight: '900', color: isDarkMode ? themeColors.textPrimary : '#334155' }}>+</Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    <View style={{ flexDirection: isArabic ? 'row-reverse' : 'row', flexWrap: 'wrap', gap: 7 }}>
                      {presets.map((p) => {
                        const active = Math.abs(heroOp - p.val) < 0.03;
                        return (
                          <TouchableOpacity
                            key={String(p.val)}
                            onPress={() => updateAlertPrefs({ heroVideoOpacity: p.val })}
                            activeOpacity={0.8}
                            style={{
                              paddingHorizontal: 10,
                              paddingVertical: 7,
                              borderRadius: 10,
                              backgroundColor: active
                                ? themeColors.primary
                                : (isDarkMode ? themeColors.surfaceSecondary : '#F1F5F9'),
                              borderWidth: 1,
                              borderColor: active
                                ? themeColors.primaryDark
                                : (isDarkMode ? themeColors.border : '#CBD5E1'),
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 11,
                                fontWeight: '800',
                                color: active ? '#FFFFFF' : (isDarkMode ? themeColors.textPrimary : '#334155'),
                              }}
                            >
                              {isArabic ? p.labelAr : p.labelEn}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    {/* Toggle for showing/hiding the thick crystal glass frame */}
                    <View
                      style={{
                        flexDirection: isArabic ? 'row-reverse' : 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingTop: 8,
                        marginTop: 2,
                        borderTopWidth: 1,
                        borderTopColor: isDarkMode ? themeColors.border : '#E2E8F0',
                      }}
                    >
                      <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                        <Text
                          style={{
                            fontSize: 12.5,
                            fontWeight: '800',
                            color: isDarkMode ? themeColors.textPrimary : '#1E293B',
                            textAlign: isArabic ? 'right' : 'left',
                          }}
                        >
                          {isArabic ? 'إظهار المستطيل الزجاجي 🪟' : 'Show Crystal Glass Frame 🪟'}
                        </Text>
                        <Text
                          style={{
                            fontSize: 11,
                            color: isDarkMode ? themeColors.textSecondary : '#64748B',
                            textAlign: isArabic ? 'right' : 'left',
                          }}
                        >
                          {isArabic
                            ? 'عند الإغلاق تظهر الكتابة فوق الفيديو مباشرة'
                            : 'When off, text sits directly over the video'}
                        </Text>
                      </View>
                      <Switch
                        value={alertPrefs?.showHeroGlassFrame !== false}
                        onValueChange={(val) => updateAlertPrefs({ showHeroGlassFrame: val })}
                        trackColor={{ false: '#CBD5E1', true: themeColors.primaryLight }}
                        thumbColor={alertPrefs?.showHeroGlassFrame !== false ? themeColors.primary : '#94A3B8'}
                      />
                    </View>
                  </View>
                );
              })()}

              {/* Dark Mode Switch */}
              <View style={[styles.settingItem, cardTheme(1).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}>
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(1).iconBoxStyle]}>
                    <MaterialCommunityIcons
                      name={isDarkMode ? 'weather-sunny' : 'weather-night'}
                      size={20}
                      color={cardTheme(1).iconColor}
                    />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(1).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'الوضع المظلم (Dark Mode) 🌙' : 'Dark Mode (الوضع المظلم) 🌙'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(1).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'التبديل بين الثيم الداكن للراحة البصرية والثيم الفاتح'
                        : 'Toggle between dark theme for eye comfort and light theme'}
                    </Text>
                  </View>
                </View>
                <Switch
                  value={isDarkMode}
                  onValueChange={toggleDarkMode}
                  trackColor={isDarkMode ? { false: themeColors.border, true: themeColors.primaryDark } : { false: '#64748B', true: '#7DD3FC' }}
                  thumbColor={isDarkMode ? themeColors.primary : '#F8FAFC'}
                />
              </View>

              {/* 80s Olive Monochrome Dark Mode Style */}
              <View style={[styles.settingItem, cardTheme(1).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}>
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(1).iconBoxStyle]}>
                    <MaterialCommunityIcons name="monitor" size={20} color={cardTheme(1).iconColor} />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(1).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'وضع ليلي مونوكروم زيتوني (كمبيوتر الثمانينات 🫒🖥️)' : '80s Olive Monochrome Dark Mode 🫒🖥️'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(1).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'تلوين كافة شاشات الوضع الليلي والتحليلات بدرجات الزيتوني المونوكروم الكلاسيكي'
                        : 'Classic 1980s olive monochrome CRT look across all Dark Mode screens & Insights'}
                    </Text>
                  </View>
                </View>
                <Switch
                  value={alertPrefs?.darkModeStyle === 'olive80s'}
                  onValueChange={(val) => {
                    updateAlertPrefs({ darkModeStyle: val ? 'olive80s' : 'soft' });
                    if (val && !isDarkMode) {
                      toggleDarkMode();
                    }
                  }}
                  trackColor={isDarkMode ? { false: themeColors.border, true: themeColors.primaryDark } : { false: '#64748B', true: '#84A955' }}
                  thumbColor={alertPrefs?.darkModeStyle === 'olive80s' ? (isDarkMode ? themeColors.primary : '#556B2F') : '#F8FAFC'}
                />
              </View>

              {/* Top Action Bar Buttons Color Picker */}
              <View style={[styles.settingItem, cardTheme(1).cardStyle, { flexDirection: 'column', alignItems: 'stretch', gap: 10 }]}>
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(1).iconBoxStyle]}>
                    <MaterialCommunityIcons name="format-color-fill" size={20} color={cardTheme(1).iconColor} />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(1).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'لون أزرار الشريط المتحرك أعلى الشاشة 🎨' : 'Top Action Bar Buttons Color 🎨'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(1).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'اختر لون أزرار الشريط المتحرك (شامل ألوان فاتحة وداكنة)'
                        : 'Customize the scrolling toolbar button color (includes light & dark presets)'}
                    </Text>
                  </View>
                </View>
                <View style={{ flexDirection: isArabic ? 'row-reverse' : 'row', flexWrap: 'wrap', gap: 8 }}>
                  {Object.values(TOOLBAR_COLOR_PRESETS).map((preset) => {
                    const selected = (alertPrefs?.toolbarColor || 'navy') === preset.id;
                    return (
                      <TouchableOpacity
                        key={preset.id}
                        onPress={() => updateAlertPrefs({ toolbarColor: preset.id })}
                        activeOpacity={0.8}
                        style={{
                          flexDirection: isArabic ? 'row-reverse' : 'row',
                          alignItems: 'center',
                          gap: 6,
                          paddingHorizontal: 10,
                          paddingVertical: 7,
                          borderRadius: 10,
                          backgroundColor: preset.bg,
                          borderWidth: selected ? 2.5 : 1,
                          borderColor: selected ? themeColors.primary : preset.border,
                        }}
                      >
                        {selected && <MaterialCommunityIcons name="check-circle" size={14} color={preset.text} />}
                        <Text style={{ color: preset.text, fontSize: 11.5, fontWeight: '800' }}>
                          {isArabic ? preset.nameAr.replace(' (افتراضي)', '') : preset.nameEn.replace(' (Default)', '')}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Lock Action Bar Auto-Scroll Switch */}
              <View style={[styles.settingItem, cardTheme(1).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}>
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(1).iconBoxStyle]}>
                    <MaterialCommunityIcons
                      name={alertPrefs?.toolbarScrollLocked ? 'pin' : 'gesture-swipe-horizontal'}
                      size={20}
                      color={cardTheme(1).iconColor}
                    />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(1).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'تثبيت حركة شريط الأزرار 📌' : 'Lock Action Bar Scrolling 📌'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(1).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'إيقاف الحركة التلقائية البطيئة لشريط الأزرار أسفل عنوان التطبيق'
                        : 'Stop the slow auto-scroll of the top action bar on the home screen'}
                    </Text>
                  </View>
                </View>
                <Switch
                  value={alertPrefs?.toolbarScrollLocked === true}
                  onValueChange={(val) => updateAlertPrefs({ toolbarScrollLocked: val })}
                  trackColor={isDarkMode ? { false: themeColors.border, true: themeColors.primaryDark } : { false: '#64748B', true: '#7DD3FC' }}
                  thumbColor={alertPrefs?.toolbarScrollLocked ? '#0284C7' : '#F8FAFC'}
                />
              </View>
            </View>
          )}

          {/* ============================================================
              CATEGORY 2: الحسابات والميزانية والشهر المالي (Accounts, Budget & Cycle)
             ============================================================ */}
          {renderCategoryHeader({
            key: 'finance',
            icon: 'bank-outline',
            iconBg: '#E6F4F1',
            iconColor: '#0F766E',
            titleAr: '2. الحسابات والميزانية والشهر المالي 🏦',
            titleEn: '2. Accounts, Budget & Monthly Cycle 🏦',
            subAr: 'ترحيل الشهر • أرصدة البداية • البنوك والكروت • البنود • الشهادات',
            subEn: 'Rollover • Starting Balances • Banks & Cards • Categories • Certificates',
          })}

          {expandedCategories.finance && (
            <View style={styles.categoryBodyBox}>
              {/* Rollover & Open New Month */}
              <TouchableOpacity
                style={[styles.settingItem, cardTheme(9).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={handleOpenRollover}
                activeOpacity={0.8}
              >
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(9).iconBoxStyle]}>
                    <MaterialCommunityIcons name="calendar-sync" size={20} color={cardTheme(9).iconColor} />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(9).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'ترحيل وفتح شهر جديد 🗓️' : 'Rollover & Open New Month 🗓️'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(9).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'حفظ معاملات الشهر في الشهور السابقة وتصفير السجلات وترحيل الكاش ومستحقات الكروت'
                        : 'Archive past month to history, reset logs, and roll over cash & CC dues'}
                    </Text>
                  </View>
                </View>
                <MaterialCommunityIcons name={isArabic ? 'chevron-left' : 'chevron-right'} size={20} color={cardTheme(9).titleStyle.color} />
              </TouchableOpacity>

              {/* Edit Current Cycle Balances & Dates */}
              <TouchableOpacity
                style={[styles.settingItem, cardTheme(6).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={() => setBudgetModalVisible(true)}
                activeOpacity={0.7}
              >
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(6).iconBoxStyle]}>
                    <MaterialCommunityIcons name="calendar-edit" size={20} color={cardTheme(6).iconColor} />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(6).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'تعديل أرصدة البداية وتواريخ الدورة الحالية' : 'Edit Current Cycle Balances & Dates'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(6).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? `تعديل يدوي لأرصدة بداية الدورة الحالية (${balances?.cycleStartDate} إلى ${balances?.cycleEndDate})`
                        : `Manually edit current cycle starting balances & dates (${balances?.cycleStartDate} to ${balances?.cycleEndDate})`}
                    </Text>
                  </View>
                </View>
                <MaterialCommunityIcons name={isArabic ? 'chevron-left' : 'chevron-right'} size={20} color={cardTheme(6).iconColor} />
              </TouchableOpacity>

              {/* Add & Manage Banks & Cards */}
              <TouchableOpacity
                style={[styles.settingItem, cardTheme(2).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={() => setBanksModalVisible(true)}
                activeOpacity={0.7}
              >
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(2).iconBoxStyle]}>
                    <MaterialCommunityIcons name="bank-plus" size={20} color={cardTheme(2).iconColor} />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(2).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'إضافة وحذف البنوك والكروت الأساسية 🏦' : 'Add & Delete Primary Banks & Cards 🏦'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(2).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'إنشاء أو حذف كروت ديبيت/كريديت (جاري، توفير، ميزة، ائتمان) بما فيها الكروت الأساسية'
                        : 'Create or delete Debit/Credit cards (Current, Savings, Meeza, Credit) including defaults'}
                    </Text>
                  </View>
                </View>
                <MaterialCommunityIcons name={isArabic ? 'chevron-left' : 'chevron-right'} size={20} color={cardTheme(2).iconColor} />
              </TouchableOpacity>

              {/* Manage & Delete Categories */}
              <TouchableOpacity
                style={[styles.settingItem, cardTheme(2).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={() => setManageCategoriesVisible(true)}
                activeOpacity={0.7}
              >
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(2).iconBoxStyle]}>
                    <MaterialCommunityIcons name="shape-outline" size={20} color={cardTheme(2).iconColor} />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(2).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'بنود الإنفاق 🏷️' : 'Manage Categories 🏷️'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(2).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'حذف أي بند (افتراضي أو مخصص) أو استعادة البنود الافتراضية'
                        : 'Delete any category (built-in or custom) or restore defaults'}
                    </Text>
                  </View>
                </View>
                <MaterialCommunityIcons name={isArabic ? 'chevron-left' : 'chevron-right'} size={20} color={cardTheme(2).iconColor} />
              </TouchableOpacity>

              {/* Category Budgets & Overspending Alerts */}
              <TouchableOpacity
                style={[styles.settingItem, cardTheme(8).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={() => setCategoryBudgetsModalVisible(true)}
                activeOpacity={0.7}
              >
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(8).iconBoxStyle]}>
                    <MaterialCommunityIcons name="target" size={20} color={cardTheme(8).iconColor} />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(8).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'ميزانيات البنود وتنبيهات التجاوز 🎯' : 'Category Budgets & Alerts 🎯'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(8).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'حدد حداً أقصى للمصاريف لكل بند مع تنبيه فوري عند التجاوز'
                        : 'Set monthly limits per category with instant warning alerts upon overspending'}
                    </Text>
                  </View>
                </View>
                <MaterialCommunityIcons name={isArabic ? 'chevron-left' : 'chevron-right'} size={20} color={cardTheme(8).iconColor} />
              </TouchableOpacity>

              {/* Bank Certificates & Deposits */}
              <TouchableOpacity
                style={[styles.settingItem, cardTheme(7).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={() => setCertificatesModalVisible(true)}
                activeOpacity={0.7}
              >
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(7).iconBoxStyle]}>
                    <MaterialCommunityIcons name="certificate-outline" size={20} color={cardTheme(7).iconColor} />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(7).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'الشهادات والودائع البنكية (عائد تلقائي للوارد) 📜' : 'Bank Certificates & Deposits (Auto Yield) 📜'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(7).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? `فائدة ثابتة/متغيرة، عائد يومي أو شهري يُضاف تلقائياً للوارد (${(certificates || []).length} مسجل)`
                        : `Fixed/variable rate, daily or monthly yield auto-credited to Income (${(certificates || []).length} saved)`}
                    </Text>
                  </View>
                </View>
                <MaterialCommunityIcons name={isArabic ? 'chevron-left' : 'chevron-right'} size={20} color={cardTheme(7).iconColor} />
              </TouchableOpacity>

              {/* Zero-Out Credit Card Dues */}
              <TouchableOpacity
                style={[styles.settingItem, cardTheme(5).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={handleZeroOutCreditCards}
                activeOpacity={0.8}
              >
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(5).iconBoxStyle]}>
                    <MaterialCommunityIcons name="credit-card-refund-outline" size={20} color={cardTheme(5).iconColor} />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(5).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'تصفير مستحقات بطاقات الائتمان 💳' : 'Zero-Out Credit Card Dues 💳'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(5).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? `إجمالي المستحق حالياً: ${formatAmount(balances.totalCcDebt)} ${currency.symbol} • اضغط لتصفير مديونية الكروت`
                        : `Current Dues: ${formatAmount(balances.totalCcDebt)} ${currency.symbol} • Tap to zero out card debts`}
                    </Text>
                  </View>
                </View>
                <MaterialCommunityIcons name={isArabic ? 'chevron-left' : 'chevron-right'} size={20} color={cardTheme(5).iconColor} />
              </TouchableOpacity>
            </View>
          )}

          {/* ============================================================
              CATEGORY 3: الأمان والتنبيهات والمساعد الصوتي (Security, Reminders & Voice)
             ============================================================ */}
          {renderCategoryHeader({
            key: 'security',
            icon: 'shield-lock-outline',
            iconBg: '#EEF2FF',
            iconColor: '#1E3A8A',
            titleAr: '3. الأمان والتنبيهات والمساعد الصوتي 🔒',
            titleEn: '3. Security, Reminders & Voice 🔒',
            subAr: 'قفل البصمة والرقم السري • تنبيهات سداد الكروت • التذكير اليومي • الحفظ الصوتي',
            subEn: 'Fingerprint & PIN Lock • Card Due Alerts • Daily 11 PM Reminder • Voice Auto-Save',
          })}

          {expandedCategories.security && (
            <View style={styles.categoryBodyBox}>
              {/* Biometric & PIN Lock */}
              <TouchableOpacity
                style={[styles.settingItem, cardTheme(2).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={() => {
                  setPinInput(appPin || '');
                  setPinConfirmInput(appPin || '');
                  setSecretMode(appPin && !/^\d+$/.test(appPin) ? 'password' : 'pin');
                  setShowSecretChars(false);
                  setSecurityModalVisible(true);
                }}
                activeOpacity={0.8}
              >
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(2).iconBoxStyle]}>
                    <MaterialCommunityIcons name="fingerprint" size={22} color={cardTheme(2).iconColor} />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(2).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'تأمين وقفل التطبيق بالبصمة والرقم السري 🔒' : 'Biometric Fingerprint & PIN Lock 🔒'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(2).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? `البصمة (${biometricEnabled ? 'مفعل' : 'متوقف'}) • قفل تلقائي بعد دقيقة (${autoLockAfterMinute ? 'مفعل' : 'متوقف'}) • رمز سري (${appPin ? 'مفعل' : 'غير محدد'})`
                        : `Fingerprint (${biometricEnabled ? 'On' : 'Off'}) • 1-Min Auto-Lock (${autoLockAfterMinute ? 'On' : 'Off'}) • PIN (${appPin ? 'Set' : 'None'})`}
                    </Text>
                  </View>
                </View>
                <MaterialCommunityIcons name={isArabic ? 'chevron-left' : 'chevron-right'} size={20} color={cardTheme(2).iconColor} />
              </TouchableOpacity>

              {/* Startup CC Alert */}
              <View style={[styles.settingItem, cardTheme(3).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}>
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(3).iconBoxStyle]}>
                    <MaterialCommunityIcons name="bell-alert-outline" size={20} color={cardTheme(3).iconColor} />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(3).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'تنبيه سداد الكروت عند فتح التطبيق' : 'Startup Credit Card Due Alert'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(3).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'إظهار نافذة التذكير بمستحقات الكروت تلقائياً عند بداية تشغيل التطبيق'
                        : 'Automatically show due card amounts popup when opening the app'}
                    </Text>
                  </View>
                </View>
                <Switch
                  value={alertPrefs?.startupAlertEnabled !== false}
                  onValueChange={(val) => updateAlertPrefs({ startupAlertEnabled: val })}
                  trackColor={isDarkMode ? { false: themeColors.border, true: themeColors.primaryDark } : { false: '#64748B', true: '#7DD3FC' }}
                  thumbColor={alertPrefs?.startupAlertEnabled !== false ? '#0284C7' : '#F8FAFC'}
                />
              </View>

              {/* Phone Notifications (20th to 25th) */}
              <View style={[styles.settingItem, cardTheme(4).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}>
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(4).iconBoxStyle]}>
                    <MaterialCommunityIcons name="cellphone-message" size={20} color={cardTheme(4).iconColor} />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(4).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'إشعارات الهاتف من يوم 20 إلى 25 بالشهر' : 'Phone Notifications (20th to 25th of Month)'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(4).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'إرسال تذكير يومي الساعة 12:00 ظهراً من يوم 20 حتى 25 بمستحقات الكروت'
                        : 'Daily phone notification at 12:00 PM from the 20th to 25th'}
                    </Text>
                  </View>
                </View>
                <Switch
                  value={alertPrefs?.phoneNotificationsEnabled !== false}
                  onValueChange={(val) => updateAlertPrefs({ phoneNotificationsEnabled: val })}
                  trackColor={isDarkMode ? { false: themeColors.border, true: themeColors.primaryDark } : { false: '#64748B', true: '#7DD3FC' }}
                  thumbColor={alertPrefs?.phoneNotificationsEnabled !== false ? '#0284C7' : '#F8FAFC'}
                />
              </View>

              {/* Daily 11 PM Reminder */}
              <View style={[styles.settingItem, cardTheme(4).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}>
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(4).iconBoxStyle]}>
                    <MaterialCommunityIcons name="bell-ring-outline" size={20} color={cardTheme(4).iconColor} />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(4).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'تنبيه يومي الساعة 11 مساءً لتسجيل المصروفات 🕚' : 'Daily 11:00 PM Expense Reminder 🕚'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(4).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'إشعار يومي الساعة 11:00 مساءً لتذكيرك بإدخال مصروفات اليوم'
                        : 'Daily phone notification at 11:00 PM reminding you to log today’s expenses'}
                    </Text>
                  </View>
                </View>
                <Switch
                  value={alertPrefs?.dailyExpenseReminderEnabled !== false}
                  onValueChange={(val) => updateAlertPrefs({ dailyExpenseReminderEnabled: val })}
                  trackColor={isDarkMode ? { false: themeColors.border, true: themeColors.primaryDark } : { false: '#64748B', true: '#7DD3FC' }}
                  thumbColor={alertPrefs?.dailyExpenseReminderEnabled !== false ? '#0284C7' : '#F8FAFC'}
                />
              </View>

              {/* Loan & Purchase Installments Reminders */}
              <TouchableOpacity
                style={[styles.settingItem, cardTheme(4).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={() => setInstallmentsModalVisible(true)}
                activeOpacity={0.8}
              >
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(4).iconBoxStyle]}>
                    <MaterialCommunityIcons name="calendar-clock" size={20} color="#7C3AED" />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(4).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'تذكير أقساط القروض والمشتريات 📅' : 'Loan & Installment Reminders 📅'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(4).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'إدارة مواعيد الأقساط وتفعيل تنبيه تلقائي قبل موعد الاستحقاق'
                        : 'Manage loan and purchase installments with automatic reminders'}
                    </Text>
                  </View>
                </View>
                <MaterialCommunityIcons
                  name={isArabic ? 'chevron-left' : 'chevron-right'}
                  size={22}
                  color={cardTheme(4).iconColor}
                />
              </TouchableOpacity>

              {/* Bank SMS Auto-Reader Toggle */}
              <View style={[styles.settingItem, cardTheme(4).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}>
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(4).iconBoxStyle]}>
                    <MaterialCommunityIcons name="message-text-outline" size={20} color="#059669" />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(4).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'قراءة رسائل البنوك تلقائياً 📩' : 'Auto-Read Bank SMS 📩'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(4).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'فحص رسائل البنوك وسؤالك قبل تسجيلها كمصروف أو وارد'
                        : 'Detect bank SMS and ask before logging as expense or income'}
                    </Text>
                  </View>
                </View>
                <Switch
                  value={bankSmsEnabledState}
                  onValueChange={handleToggleBankSms}
                  trackColor={isDarkMode ? { false: themeColors.border, true: themeColors.primaryDark } : { false: '#64748B', true: '#6EE7B7' }}
                  thumbColor={bankSmsEnabledState ? '#059669' : '#F8FAFC'}
                />
              </View>

              <TouchableOpacity
                style={[styles.settingItem, cardTheme(4).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={handleScanBankSmsNow}
                activeOpacity={0.8}
              >
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(4).iconBoxStyle]}>
                    <MaterialCommunityIcons name="magnify-scan" size={20} color="#0284C7" />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(4).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'فحص رسائل البنوك الآن' : 'Scan Bank SMS Now'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(4).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'البحث عن رسائل بنكية جديدة في آخر 14 يوماً واقتراح تسجيلها'
                        : 'Scan last 14 days for new bank SMS to log'}
                    </Text>
                  </View>
                </View>
                <MaterialCommunityIcons
                  name={isArabic ? 'chevron-left' : 'chevron-right'}
                  size={22}
                  color={cardTheme(4).iconColor}
                />
              </TouchableOpacity>

              {/* Uber Notifications Permission (com.ubercab only, 100% offline) */}
              <TouchableOpacity
                style={[styles.settingItem, cardTheme(4).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={async () => {
                  await refreshUberState();
                  setUberPermissionVisible(true);
                }}
                activeOpacity={0.8}
              >
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(4).iconBoxStyle]}>
                    <MaterialCommunityIcons name="car-connected" size={20} color="#0F172A" />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(4).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'إشعارات أوبر (أوفلاين 100%) 🚗' : 'Uber Notifications (100% Offline) 🚗'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(4).subStyle, isArabic && { textAlign: 'right' }]}>
                      {uberPermissionEnabled
                        ? isArabic
                          ? 'مفعّل — يقرأ إشعارات أوبر (com.ubercab) فقط'
                          : 'Enabled — reads Uber (com.ubercab) notifications only'
                        : isArabic
                        ? 'غير مفعّل — اضغط لفتح إعدادات الوصول إلى الإشعارات'
                        : 'Disabled — tap to open Notification Access settings'}
                    </Text>
                  </View>
                </View>
                <MaterialCommunityIcons
                  name={isArabic ? 'chevron-left' : 'chevron-right'}
                  size={22}
                  color={cardTheme(4).iconColor}
                />
              </TouchableOpacity>

              {/* Pending Uber Trips Screen */}
              <TouchableOpacity
                style={[styles.settingItem, cardTheme(4).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={async () => {
                  clearQuietUberNotification();
                  const { pendingTrips } = await syncUberEventsFromNative(addTransaction);
                  setUberPendingTrips(pendingTrips || []);
                  const granted = await isUberNotificationAccessEnabled();
                  setUberPermissionEnabled(granted);
                  setUberPendingVisible(true);
                }}
                activeOpacity={0.8}
              >
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(4).iconBoxStyle]}>
                    <MaterialCommunityIcons name="car-clock" size={20} color="#D97706" />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(4).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'رحلات أوبر المستنية' : 'Pending Uber Trips'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(4).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? `${uberPendingTrips.length} رحلة بانتظار إدخال المبلغ (يدوي أو بالصوت)`
                        : `${uberPendingTrips.length} trip(s) waiting for amount (manual or voice)`}
                    </Text>
                  </View>
                </View>
                <MaterialCommunityIcons
                  name={isArabic ? 'chevron-left' : 'chevron-right'}
                  size={22}
                  color={cardTheme(4).iconColor}
                />
              </TouchableOpacity>

              {/* Smart Voice Auto-Save */}
              <View style={[styles.settingItem, cardTheme(4).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}>
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(4).iconBoxStyle]}>
                    <MaterialCommunityIcons name="microphone-check" size={20} color={cardTheme(4).iconColor} />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(4).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'حفظ تلقائي للمساعد الصوتي الذكي' : 'Smart Voice Auto-Save'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(4).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'حفظ المصروف تلقائياً بعد نطق التأكيد والرجوع للرئيسية (أوقفه للتأكيد اليدوي)'
                        : 'Automatically save and return home after voice readback'}
                    </Text>
                  </View>
                </View>
                <Switch
                  value={alertPrefs?.voiceAutoSaveEnabled !== false}
                  onValueChange={(val) => updateAlertPrefs({ voiceAutoSaveEnabled: val })}
                  trackColor={isDarkMode ? { false: themeColors.border, true: themeColors.primaryDark } : { false: '#64748B', true: '#7DD3FC' }}
                  thumbColor={alertPrefs?.voiceAutoSaveEnabled !== false ? '#0284C7' : '#F8FAFC'}
                />
              </View>

              {/* 70% Consumption Startup 2-Second Siren Toggle */}
              <View style={[styles.settingItem, cardTheme(4).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}>
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, { backgroundColor: '#FEE2E2' }]}>
                    <MaterialCommunityIcons name="alarm-light-outline" size={20} color="#DC2626" />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(4).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'صفارة إنذار (ثانيتين) عند وصول الصرف 70% 🚨' : '2s Startup Siren at 70% Spending 🚨'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(4).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'إصدار صفارة إنذار لمدة ثانيتين عند تشغيل التطبيق إذا وصلت نسبة المصروفات 70%'
                        : 'Play a 2-second siren alert on startup when spending reaches 70%'}
                    </Text>
                  </View>
                </View>
                <Switch
                  value={alertPrefs?.sirenOn70PercentEnabled !== false}
                  onValueChange={(val) => updateAlertPrefs({ sirenOn70PercentEnabled: val })}
                  trackColor={isDarkMode ? { false: themeColors.border, true: themeColors.primaryDark } : { false: '#64748B', true: '#FCA5A5' }}
                  thumbColor={alertPrefs?.sirenOn70PercentEnabled !== false ? '#DC2626' : '#F8FAFC'}
                />
              </View>

              {/* 70% Consumption 12-Hour Siren Notification Toggle */}
              <View style={[styles.settingItem, cardTheme(4).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}>
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, { backgroundColor: '#FEF3C7' }]}>
                    <MaterialCommunityIcons name="bell-alert-outline" size={20} color="#D97706" />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(4).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'إشعار سرينة كل 12 ساعة (مراقبة المصروفات بحذر شديد)' : '12h Siren Alert: Monitor Expenses Strictly'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(4).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'إرسال إشعار للموبايل بصوت تنبيه كل 12 ساعة عند وصول المصروفات إلى 70%'
                        : 'Send a mobile notification every 12 hours when spending reaches 70%'}
                    </Text>
                  </View>
                </View>
                <Switch
                  value={alertPrefs?.siren12hNotificationEnabled !== false}
                  onValueChange={(val) => updateAlertPrefs({ siren12hNotificationEnabled: val })}
                  trackColor={isDarkMode ? { false: themeColors.border, true: themeColors.primaryDark } : { false: '#64748B', true: '#FCD34D' }}
                  thumbColor={alertPrefs?.siren12hNotificationEnabled !== false ? '#D97706' : '#F8FAFC'}
                />
              </View>
            </View>
          )}

          {/* ============================================================
              CATEGORY 4: النسخ الاحتياطي والبيانات والمساعدة (Backup, Data & Help)
             ============================================================ */}
          {renderCategoryHeader({
            key: 'data',
            icon: 'database-sync-outline',
            iconBg: '#E0F2FE',
            iconColor: '#0369A1',
            titleAr: '4. النسخ الاحتياطي والبيانات وعن التطبيق 💾',
            titleEn: '4. Backup, Excel, Help & About 💾',
            subAr: 'حفظ واستعادة النسخة • تصدير إكسيل • دليل المميزات • تصفير البيانات • عن التطبيق',
            subEn: 'Save & Restore Backup • Export Excel • Help Guide • Reset Data • About App',
          })}

          {expandedCategories.data && (
            <View style={styles.categoryBodyBox}>
              {/* Save Backup */}
              <TouchableOpacity
                style={[styles.settingItem, cardTheme(10).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={handleSaveBackupToDevice}
                disabled={backupBusy}
                activeOpacity={0.7}
              >
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(10).iconBoxStyle]}>
                    <MaterialCommunityIcons name="folder-download" size={20} color={cardTheme(10).iconColor} />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(10).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'حفظ نسخة احتياطية على الموبايل 💾' : 'Save Backup to Phone Folder 💾'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(10).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'اختر مجلداً في ذاكرة الموبايل أو بطاقة الذاكرة لحفظ ملف النسخة الاحتياطية'
                        : 'Choose any folder on device or SD card to save the backup file'}
                    </Text>
                  </View>
                </View>
                <MaterialCommunityIcons name={isArabic ? 'chevron-left' : 'chevron-right'} size={20} color={cardTheme(10).titleStyle.color} />
              </TouchableOpacity>

              {/* Share Backup */}
              <TouchableOpacity
                style={[styles.settingItem, cardTheme(11).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={handleShareBackupFile}
                disabled={backupBusy}
                activeOpacity={0.7}
              >
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(11).iconBoxStyle]}>
                    <MaterialCommunityIcons name="share-variant" size={20} color={cardTheme(11).iconColor} />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(11).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'مشاركة / إرسال ملف النسخة الاحتياطية 📤' : 'Share / Export Backup File 📤'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(11).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'إرسال ملف النسخة (.json) عبر واتساب أو جوجل درايف أو البريد'
                        : 'Send .json backup file via WhatsApp, Drive, or Email'}
                    </Text>
                  </View>
                </View>
                <MaterialCommunityIcons name={isArabic ? 'chevron-left' : 'chevron-right'} size={20} color={cardTheme(11).titleStyle.color} />
              </TouchableOpacity>

              {/* Restore Backup */}
              <TouchableOpacity
                style={[styles.settingItem, cardTheme(13).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={handleRestoreBackup}
                disabled={backupBusy}
                activeOpacity={0.7}
              >
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(13).iconBoxStyle]}>
                    <MaterialCommunityIcons name="file-upload" size={20} color={cardTheme(13).iconColor} />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(13).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'استعادة نسخة احتياطية من الهاتف 📥' : 'Restore Backup from File 📥'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(13).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'حدد ملف النسخة الاحتياطية (.json) لاستعادة كافة المعاملات وأرشيف الشهور'
                        : 'Pick a .json backup file to restore all transactions and history'}
                    </Text>
                  </View>
                </View>
                <MaterialCommunityIcons name={isArabic ? 'chevron-left' : 'chevron-right'} size={20} color={cardTheme(13).titleStyle.color} />
              </TouchableOpacity>

              {/* Export All Records to Excel */}
              <TouchableOpacity
                style={[styles.settingItem, cardTheme(12).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={handleExportAllToExcel}
                disabled={backupBusy}
                activeOpacity={0.8}
              >
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(12).iconBoxStyle]}>
                    <MaterialCommunityIcons name="file-excel-outline" size={20} color={cardTheme(12).iconColor} />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(12).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'تصدير كافة السجلات إلى إكسيل (.xlsx) 📊' : 'Export All Records to Excel (.xlsx) 📊'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(12).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'إنشاء ملف إكسيل حقيقي باسم "مصروفاتي_[تاريخ_اليوم].xlsx" وحفظه أو مشاركته'
                        : 'Generate true .xlsx file and save to folder or share'}
                    </Text>
                  </View>
                </View>
                <MaterialCommunityIcons name={isArabic ? 'chevron-left' : 'chevron-right'} size={20} color={cardTheme(12).titleStyle.color} />
              </TouchableOpacity>

              {/* Share Summary */}
              <TouchableOpacity
                style={[styles.settingItem, cardTheme(14).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={handleShareSummary}
                activeOpacity={0.7}
              >
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(14).iconBoxStyle]}>
                    <MaterialCommunityIcons name="share-variant-outline" size={20} color={cardTheme(14).iconColor} />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(14).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'مشاركة الملخص المالي' : 'Share Financial Summary'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(14).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'إرسال التقرير الشهري عبر واتساب أو نسخه كنص'
                        : 'Export monthly summary via WhatsApp or copy text'}
                    </Text>
                  </View>
                </View>
                <MaterialCommunityIcons name={isArabic ? 'chevron-left' : 'chevron-right'} size={20} color={cardTheme(14).titleStyle.color} />
              </TouchableOpacity>

              {/* Help & Full Features Guide */}
              <TouchableOpacity
                style={[
                  styles.settingItem,
                  isDarkMode
                    ? { backgroundColor: themeColors.surface, borderColor: themeColors.border, borderWidth: 1 }
                    : { backgroundColor: '#1E3A5F', borderColor: '#334E73', borderWidth: 1.5 },
                  isArabic && { flexDirection: 'row-reverse' },
                ]}
                onPress={() => setHelpModalVisible(true)}
                activeOpacity={0.8}
              >
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, isDarkMode ? { backgroundColor: themeColors.primaryLight } : { backgroundColor: '#0F766E' }]}>
                    <MaterialCommunityIcons name="help-circle-outline" size={22} color={isDarkMode ? themeColors.primary : '#FFFFFF'} />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, { color: '#FFFFFF', fontWeight: '800' }, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'المساعدة ودليل الاستخدام ومميزات التطبيق ❓✨' : 'Help Guide & All App Features ❓✨'}
                    </Text>
                    <Text style={[styles.settingSubtitle, { color: isDarkMode ? themeColors.textSecondary : '#DBEAFE' }, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'شرح مبسط خطوة بخطوة للمستخدم الجديد + استعراض كافة إمكانيات ومميزات مصروفي'
                        : 'Step-by-step beginner guide + complete showcase of all Masrofy features'}
                    </Text>
                  </View>
                </View>
                <MaterialCommunityIcons name={isArabic ? 'chevron-left' : 'chevron-right'} size={20} color={isDarkMode ? themeColors.primary : '#FFFFFF'} />
              </TouchableOpacity>

              {/* Load Sample Data */}
              <TouchableOpacity
                style={[styles.settingItem, cardTheme(15).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={handleResetSampleData}
                activeOpacity={0.7}
              >
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(15).iconBoxStyle]}>
                    <MaterialCommunityIcons name="database-refresh-outline" size={20} color={cardTheme(15).iconColor} />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(15).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'تسكين بيانات وهمية لتجربة التطبيق' : 'Load Mock Data for Testing'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(15).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'تحميل معاملات وأرصدة تجريبية لاختبار شاشات وميزات التطبيق'
                        : 'Populate sample transactions and balances for app testing'}
                    </Text>
                  </View>
                </View>
                <MaterialCommunityIcons name={isArabic ? 'chevron-left' : 'chevron-right'} size={20} color={cardTheme(15).titleStyle.color} />
              </TouchableOpacity>

              {/* Clear All Data */}
              <TouchableOpacity
                style={[styles.settingItem, cardTheme(16).cardStyle, isArabic && { flexDirection: 'row-reverse' }]}
                onPress={handleClearAll}
                activeOpacity={0.7}
              >
                <View style={[styles.settingRight, isArabic && { flexDirection: 'row-reverse' }]}>
                  <View style={[styles.iconBox, cardTheme(16).iconBoxStyle]}>
                    <MaterialCommunityIcons name="trash-can-outline" size={20} color={cardTheme(16).iconColor} />
                  </View>
                  <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                    <Text style={[styles.settingTitle, cardTheme(16).titleStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic ? 'مسح جميع البيانات' : 'Clear All Data'}
                    </Text>
                    <Text style={[styles.settingSubtitle, cardTheme(16).subStyle, isArabic && { textAlign: 'right' }]}>
                      {isArabic
                        ? 'مسح كل المعاملات والأرصدة الأساسية والمتبقية والبدء من الصفر لأي مستخدم'
                        : 'Wipe all transactions, starting balances & dues to start completely blank'}
                    </Text>
                  </View>
                </View>
                <MaterialCommunityIcons name={isArabic ? 'chevron-left' : 'chevron-right'} size={20} color={cardTheme(16).titleStyle.color} />
              </TouchableOpacity>

              {/* About App Section */}
              <Text style={[styles.sectionHeader, isArabic && { textAlign: 'right' }, isDarkMode && { color: themeColors.textSecondary }]}>
                {isArabic ? 'عن التطبيق' : 'About App'}
              </Text>
              {isArabic ? (
                <View
                  style={{
                    alignSelf: 'center',
                    width: Math.min(winWidth - 56, 290),
                    aspectRatio: 545 / 773,
                    borderRadius: 16,
                    overflow: 'hidden',
                    backgroundColor: 'transparent',
                  }}
                >
                  <Image
                    source={ABOUT_AR_PLAQUE}
                    style={{ width: '100%', height: '100%' }}
                    resizeMode="contain"
                  />
                </View>
              ) : (
                <View style={[styles.aboutCard, isDarkMode && { backgroundColor: themeColors.surface, borderColor: themeColors.border, borderWidth: 1 }]}>
                  <View style={styles.aboutHeader}>
                    <View style={[styles.aboutLogo, isDarkMode && { backgroundColor: themeColors.primaryLight, borderWidth: 1, borderColor: 'rgba(0, 230, 118, 0.35)' }]}>
                      <MaterialCommunityIcons name="wallet" size={28} color={isDarkMode ? themeColors.primary : '#9F1239'} />
                    </View>
                    <View style={{ flex: 1, alignItems: 'flex-start', marginLeft: 12 }}>
                      <Text style={styles.aboutName}>
                        U3Xpnss - Masrofy Expense & Card Tracker
                      </Text>
                      <Text style={[styles.aboutVersion, isDarkMode && { color: themeColors.textSecondary }]}>
                        Version 2.5.0 for Android (EN / AR)
                      </Text>
                      <Text style={{ fontSize: 12.5, fontWeight: '800', color: isDarkMode ? themeColors.primary : '#38BDF8', marginTop: 4 }}>
                        Developed by Yousry Mahmoud Naiem
                      </Text>
                    </View>
                  </View>
                  <View style={[styles.aboutDivider, isDarkMode && { backgroundColor: themeColors.border }]} />
                  <Text style={[styles.aboutDesc, { textAlign: 'left' }]}>
                    A 100% offline personal tracker for monthly expenses, remaining liquidity, top spending, and credit card due reminders to avoid late fees. It is NOT a banking/payment app like InstaPay, never connects online, and NEVER asks for card numbers, account numbers, or confidential credentials.
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* Standalone Socks Drawer / Cookie Jar Image Card at Bottom of Settings */}
          <View
            onLayout={(e) => {
              socksDrawerYRef.current = e.nativeEvent.layout.y;
            }}
            style={{
              marginTop: 6,
              marginBottom: 8,
              borderRadius: 16,
              overflow: 'hidden',
              borderWidth: 1.5,
              borderColor: isDarkMode ? themeColors.border : '#8B5A2B',
              backgroundColor: isDarkMode ? '#26170E' : '#FDF6E9',
            }}
          >
            <TouchableOpacity
              onPress={() => {
                setSocksDrawerOpen((prev) => {
                  const next = !prev;
                  if (next) {
                    scrollSocksDrawerToTop();
                  }
                  return next;
                });
              }}
              activeOpacity={0.85}
              style={{ position: 'relative' }}
            >
              <Image
                source={SOCKS_DRAWER_IMAGE}
                style={{ width: '100%', height: 240 }}
                resizeMode="cover"
              />
              <View
                style={[
                  {
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: 'rgba(20, 12, 6, 0.72)',
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    flexDirection: isArabic ? 'row-reverse' : 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  },
                ]}
              >
                <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                  <Text style={{ fontSize: 15, fontWeight: '900', color: '#FDE8C8' }}>
                    {isArabic ? '🧦 صندوق درج الشرابات' : '🍪 Cookie Jar Drawer'}
                  </Text>
                  <Text style={{ fontSize: 11, fontWeight: '600', color: '#E5D3B3', marginTop: 1 }}>
                    {isArabic
                      ? socksDrawerOpen
                        ? 'اضغط لإغلاق الصندوق'
                        : 'اضغط على الدرج لفتح صندوق النص وكتابة ملاحظات الطوارئ'
                      : socksDrawerOpen
                      ? 'Tap to close drawer'
                      : 'Tap drawer to open text box for emergency notes'}
                  </Text>
                </View>
                <MaterialCommunityIcons
                  name={socksDrawerOpen ? 'chevron-up' : 'chevron-down'}
                  size={22}
                  color="#FDE8C8"
                />
              </View>
            </TouchableOpacity>

            {socksDrawerOpen && (
              <View
                style={{
                  padding: 12,
                  borderTopWidth: 1.5,
                  borderTopColor: isDarkMode ? '#6B4423' : '#C89D6C',
                  backgroundColor: isDarkMode ? '#1C110A' : '#FDF6E9',
                }}
              >
                <TextInput
                  value={bkpMoney}
                  onChangeText={updateBkpMoney}
                  onFocus={scrollSocksDrawerToTop}
                  multiline
                  autoFocus={true}
                  placeholder={
                    isArabic
                      ? 'اكتب هنا مبالغ الطوارئ أو ملاحظات درج الشرابات...'
                      : 'Write your emergency cash or cookie jar notes here...'
                  }
                  placeholderTextColor={isDarkMode ? '#A68A6D' : '#8C6D4F'}
                  style={{
                    fontSize: 15,
                    fontWeight: '700',
                    lineHeight: 22,
                    color: isDarkMode ? '#FBEAD3' : '#3B2314',
                    backgroundColor: isDarkMode ? '#2B1B10' : '#FFFFFF',
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: isDarkMode ? '#6B4423' : '#D6B892',
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    minHeight: 84,
                    textAlign: isArabic ? 'right' : 'left',
                    textAlignVertical: 'top',
                  }}
                />
              </View>
            )}
          </View>

          <View style={{ height: 6 }} />
        </View>
      </ScrollView>

      {/* Set Budget Modal */}
      <SetBudgetModal
        visible={budgetModalVisible}
        onClose={() => setBudgetModalVisible(false)}
      />

      {/* Manage Custom Banks & Cards Modal */}
      <ManageBanksModal
        visible={banksModalVisible}
        onClose={() => setBanksModalVisible(false)}
      />

      {/* Rollover & Open New Month Modal */}
      <RolloverModal
        visible={rolloverModalVisible}
        onClose={() => setRolloverModalVisible(false)}
      />

      {/* Category Budgets & Overspending Alerts Modal */}
      <CategoryBudgetsModal
        visible={categoryBudgetsModalVisible}
        onClose={() => setCategoryBudgetsModalVisible(false)}
      />

      {/* Manage & Delete Categories Modal */}
      <ManageCategoriesModal
        visible={manageCategoriesVisible}
        onClose={() => setManageCategoriesVisible(false)}
      />

      {/* Bank Certificates & Deposits Modal */}
      <CertificatesModal
        visible={certificatesModalVisible}
        onClose={() => setCertificatesModalVisible(false)}
      />

      {/* Help & All Features Modal */}
      <HelpAndFeaturesModal
        visible={helpModalVisible}
        onClose={() => setHelpModalVisible(false)}
      />

      {/* Loans & Purchase Installments Modal */}
      <InstallmentsModal
        visible={installmentsModalVisible}
        onClose={() => setInstallmentsModalVisible(false)}
        isArabic={isArabic}
        currency={currency}
        formatAmount={formatAmount}
        paymentMethods={allPaymentMethods}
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

      {/* Pending Uber Trips Modal */}
      <UberPendingTripsModal
        visible={uberPendingVisible}
        trips={uberPendingTrips}
        isArabic={isArabic}
        currency={currency}
        permissionEnabled={uberPermissionEnabled}
        onClose={() => setUberPendingVisible(false)}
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
        }}
        onDeleteTrip={async (trip) => {
          const next = await removePendingUberTripById(trip.id);
          setUberPendingTrips(next);
        }}
        onOpenPermissionSettings={() => setUberPermissionVisible(true)}
      />

      {/* Uber Notification Access Permission Modal */}
      <UberPermissionModal
        visible={uberPermissionVisible}
        isArabic={isArabic}
        isGranted={uberPermissionEnabled}
        onClose={() => {
          setUberPermissionVisible(false);
          refreshUberState();
        }}
        onSettingsOpened={() => setUberPermissionVisible(false)}
      />

      {/* Bank SMS Prompt Modal */}
      <BankSmsPromptModal
        visible={smsQueue.length > 0}
        items={smsQueue}
        currentIndex={smsIndex}
        isArabic={isArabic}
        currency={currency}
        formatAmount={formatAmount}
        onAcceptExpense={(item) => {
          addTransaction({
            type: 'expense',
            amount: item.amount,
            paymentMethod: item.paymentMethod || 'dc',
            categoryId: 'misc',
            note: item.note,
            date: item.dateStr,
          });
          advanceSmsQueue(item.id);
        }}
        onAcceptIncome={(item) => {
          addTransaction({
            type: 'income',
            amount: item.amount,
            paymentMethod: item.paymentMethod || 'dc',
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

      {/* Dedicated App Color Theme Selection Modal */}
      <Modal
        visible={themeModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setThemeModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalSheet,
              isDarkMode && { backgroundColor: themeColors.surface },
              { paddingBottom: Math.max(insets.bottom, 16) + 12 },
            ]}
          >
            <View style={[styles.modalHeader, isArabic && { flexDirection: 'row-reverse' }, isDarkMode && { borderBottomColor: themeColors.border }]}>
              <Text style={[styles.modalTitle, isDarkMode && { color: themeColors.textPrimary }]}>
                {isArabic ? '🎨 اختيار ثيم وألوان التطبيق' : '🎨 Choose App Color Theme'}
              </Text>
              <TouchableOpacity onPress={() => setThemeModalVisible(false)} style={{ padding: 4 }}>
                <MaterialCommunityIcons name="close" size={22} color={isDarkMode ? themeColors.textPrimary : COLORS.textPrimary} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ padding: 16 }}>
              {/* 1. Diagonal Gradient & Color Style Picker */}
              <View
                style={{
                  backgroundColor: isDarkMode ? themeColors.surfaceSecondary : '#F8FAFC',
                  borderRadius: 14,
                  padding: 12,
                  borderWidth: 1,
                  borderColor: isDarkMode ? themeColors.border : '#E2E8F0',
                  marginBottom: 16,
                }}
              >
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '900',
                    color: isDarkMode ? themeColors.textPrimary : '#0F172A',
                    marginBottom: 4,
                    textAlign: isArabic ? 'right' : 'left',
                  }}
                >
                  {isArabic ? '✨ نمط التدرج اللوني (Diagonal Gradient / متدرج):' : '✨ Gradient Style (Diagonal / Solid):'}
                </Text>
                <Text
                  style={{
                    fontSize: 11,
                    color: isDarkMode ? themeColors.textSecondary : '#64748B',
                    marginBottom: 10,
                    textAlign: isArabic ? 'right' : 'left',
                  }}
                >
                  {isArabic
                    ? 'يمكنك تفعيل التدرج القطري المائل (Diagonal Gradient) مع أي ثيم فاتح أو كلاسيكي:'
                    : 'Enable smooth diagonal gradient shading across screens and cards with any theme:'}
                </Text>
                <View style={{ flexDirection: isArabic ? 'row-reverse' : 'row', flexWrap: 'wrap', gap: 8 }}>
                  {Object.values(GRADIENT_MODES).map((gm) => {
                    const isSelected = activeGradientMode === gm.id;
                    return (
                      <TouchableOpacity
                        key={gm.id}
                        onPress={() => updateAlertPrefs({ themeGradientMode: gm.id })}
                        activeOpacity={0.8}
                        style={[
                          {
                            width: '48%',
                            paddingVertical: 10,
                            paddingHorizontal: 10,
                            borderRadius: 12,
                            borderWidth: isSelected ? 2 : 1,
                            borderColor: isSelected ? themeColors.primary : (isDarkMode ? themeColors.border : '#CBD5E1'),
                            backgroundColor: isSelected
                              ? themeColors.primary
                              : (isDarkMode ? themeColors.surface : '#FFFFFF'),
                            flexDirection: isArabic ? 'row-reverse' : 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                          },
                          isSelected && gm.angle && { experimental_backgroundImage: themeColors.heroGradientCss },
                        ]}
                      >
                        <MaterialCommunityIcons
                          name={gm.icon || 'gradient-horizontal'}
                          size={16}
                          color={isSelected ? '#FFFFFF' : (isDarkMode ? themeColors.primary : themeColors.primaryDark)}
                        />
                        <Text
                          style={{
                            fontSize: 11.5,
                            fontWeight: '800',
                            color: isSelected ? '#FFFFFF' : (isDarkMode ? themeColors.textPrimary : '#1E293B'),
                          }}
                          numberOfLines={1}
                        >
                          {isArabic ? gm.nameAr : gm.nameEn}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* 2. Bright Light & Pastel Themes */}
              <Text
                style={{
                  fontSize: 13.5,
                  fontWeight: '900',
                  color: isDarkMode ? themeColors.primary : '#0F172A',
                  marginBottom: 8,
                  textAlign: isArabic ? 'right' : 'left',
                }}
              >
                {isArabic ? '☀️ ألوان فاتحة ومشرقة (Light & Pastel Themes):' : '☀️ Bright Light & Pastel Themes:'}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 }}>
                {lightPalettesList.map((pal) => {
                  const selected = colorPalette === pal.id;
                  const stops = pal.gradientStops || ['#FFFFFF', pal.primaryUltraLight, pal.primaryLight];
                  const heroStops = pal.heroGradientStops || [pal.primaryDark, pal.primary, pal.primaryLight];
                  const previewAngle = GRADIENT_MODES[activeGradientMode]?.angle || '135deg';
                  return (
                    <TouchableOpacity
                      key={pal.id}
                      onPress={() => setColorPalette(pal.id)}
                      activeOpacity={0.8}
                      style={[
                        {
                          width: '48%',
                          padding: 12,
                          borderRadius: 14,
                          borderWidth: selected ? 2.5 : 1.5,
                          borderColor: selected ? pal.primary : '#CBD5E1',
                          backgroundColor: pal.primaryUltraLight,
                          flexDirection: isArabic ? 'row-reverse' : 'row',
                          alignItems: 'center',
                          gap: 8,
                        },
                        {
                          experimental_backgroundImage: `linear-gradient(${previewAngle}, ${stops[0]} 0%, ${stops[1]} 52%, ${stops[2]} 100%)`,
                        },
                      ]}
                    >
                      <View
                        style={[
                          {
                            width: 26,
                            height: 26,
                            borderRadius: 13,
                            backgroundColor: pal.primary,
                            borderWidth: 1.5,
                            borderColor: '#FFFFFF',
                          },
                          {
                            experimental_backgroundImage: `linear-gradient(${previewAngle}, ${heroStops[0]} 0%, ${heroStops[1]} 55%, ${heroStops[2]} 100%)`,
                          },
                        ]}
                      />
                      <Text style={{ fontWeight: '900', fontSize: 12, color: '#0F172A', flex: 1, textAlign: isArabic ? 'right' : 'left' }}>
                        {isArabic ? pal.nameAr : pal.nameEn}
                      </Text>
                      {selected && <MaterialCommunityIcons name="check-circle" size={20} color={pal.primaryDark} />}
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* 3. Classic & Executive Banking Themes */}
              <Text
                style={{
                  fontSize: 13.5,
                  fontWeight: '900',
                  color: isDarkMode ? themeColors.textPrimary : '#334155',
                  marginBottom: 8,
                  textAlign: isArabic ? 'right' : 'left',
                }}
              >
                {isArabic ? '🏛️ ثيمات كلاسيكية وبنكية (Classic Themes):' : '🏛️ Classic & Banking Themes:'}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {classicPalettesList.map((pal) => {
                  const selected = colorPalette === pal.id;
                  const stops = isDarkMode
                    ? (pal.darkGradientStops || ['#121716', '#1A2421', '#23312D'])
                    : (pal.gradientStops || ['#FFFFFF', pal.primaryUltraLight, pal.primaryLight]);
                  const previewAngle = GRADIENT_MODES[activeGradientMode]?.angle;
                  return (
                    <TouchableOpacity
                      key={pal.id}
                      onPress={() => setColorPalette(pal.id)}
                      activeOpacity={0.8}
                      style={[
                        {
                          width: '48%',
                          padding: 12,
                          borderRadius: 14,
                          borderWidth: selected ? 2.5 : 1.5,
                          borderColor: selected ? (isDarkMode ? pal.darkPrimary : pal.primary) : (isDarkMode ? '#334155' : '#CBD5E1'),
                          backgroundColor: isDarkMode ? (pal.darkCardBg || '#1E293B') : pal.primaryUltraLight,
                          flexDirection: isArabic ? 'row-reverse' : 'row',
                          alignItems: 'center',
                          gap: 8,
                        },
                        previewAngle && {
                          experimental_backgroundImage: `linear-gradient(${previewAngle}, ${stops[0]} 0%, ${stops[1]} 52%, ${stops[2]} 100%)`,
                        },
                      ]}
                    >
                      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: isDarkMode ? pal.darkPrimary : pal.primary }} />
                      <Text style={{ fontWeight: '900', fontSize: 12, color: isDarkMode ? '#F8FAFC' : '#0F172A', flex: 1, textAlign: isArabic ? 'right' : 'left' }}>
                        {isArabic ? pal.nameAr : pal.nameEn}
                      </Text>
                      {selected && <MaterialCommunityIcons name="check-circle" size={20} color={isDarkMode ? pal.darkPrimary : pal.primary} />}
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                style={[
                  styles.modalPrimaryBtn,
                  { backgroundColor: themeColors.primary, marginTop: 18 },
                  themeColors.isGradient && { experimental_backgroundImage: themeColors.heroGradientCss },
                ]}
                onPress={() => setThemeModalVisible(false)}
              >
                <Text style={styles.modalPrimaryBtnText}>{isArabic ? 'تم وتطبيق الثيم ✓' : 'Done & Apply ✓'}</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Dedicated Security & Biometric Fingerprint Lock Modal */}
      <Modal
        visible={securityModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setSecurityModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalSheet,
              isDarkMode && { backgroundColor: themeColors.surface },
              { paddingBottom: Math.max(insets.bottom, 16) + 12 },
            ]}
          >
            <View style={[styles.modalHeader, isArabic && { flexDirection: 'row-reverse' }, isDarkMode && { borderBottomColor: themeColors.border }]}>
              <Text style={[styles.modalTitle, isDarkMode && { color: themeColors.textPrimary }]}>
                {isArabic ? '🔒 تأمين التطبيق بالبصمة والرقم السري' : '🔒 Fingerprint & PIN Security Lock'}
              </Text>
              <TouchableOpacity onPress={() => setSecurityModalVisible(false)} style={{ padding: 4 }}>
                <MaterialCommunityIcons name="close" size={22} color={isDarkMode ? themeColors.textPrimary : COLORS.textPrimary} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ padding: 16 }}>
              {/* 1. Fingerprint / Biometric Login Toggle */}
              <View style={[styles.securityRowCard, isArabic && { flexDirection: 'row-reverse' }, isDarkMode && { backgroundColor: themeColors.surfaceSecondary, borderColor: themeColors.border }]}>
                <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                  <Text style={[styles.securityRowTitle, isDarkMode && { color: themeColors.textPrimary }, isArabic && { textAlign: 'right' }]}>
                    {isArabic ? '👆 الدخول ببصمة الإصبع (Fingerprint)' : '👆 Fingerprint / Biometric Login'}
                  </Text>
                  <Text style={[styles.securityRowSub, isArabic && { textAlign: 'right' }]}>
                    {isArabic
                      ? 'طلب بصمة الإصبع عند فتح تطبيق مصروفي لحماية بياناتك المالية'
                      : 'Require fingerprint authentication when opening Masrofy'}
                  </Text>
                </View>
                <Switch
                  value={biometricEnabled}
                  onValueChange={(v) => setBiometricEnabled(v)}
                  trackColor={{ false: '#64748B', true: themeColors.primaryLight }}
                  thumbColor={biometricEnabled ? themeColors.primary : '#F8FAFC'}
                />
              </View>

              {/* 2. 2-Minute Background Auto-Lock Toggle */}
              <View style={[styles.securityRowCard, isArabic && { flexDirection: 'row-reverse' }, isDarkMode && { backgroundColor: themeColors.surfaceSecondary, borderColor: themeColors.border }]}>
                <View style={[{ flex: 1 }, isArabic && { alignItems: 'flex-end' }]}>
                  <Text style={[styles.securityRowTitle, isDarkMode && { color: themeColors.textPrimary }, isArabic && { textAlign: 'right' }]}>
                    {isArabic ? '⏱️ خروج وقفل تلقائي بعد دقيقتين في الخلفية' : '⏱️ Auto-Lock After 2 Minutes in Background'}
                  </Text>
                  <Text style={[styles.securityRowSub, isArabic && { textAlign: 'right' }]}>
                    {isArabic
                      ? 'إغلاق التطبيق وقفل الشاشة تلقائياً عند تركه في الخلفية لمدة دقيقتين (120 ثانية)'
                      : 'Automatically lock the app if left in the background for 2 minutes (120s)'}
                  </Text>
                </View>
                <Switch
                  value={autoLockAfterMinute}
                  onValueChange={(v) => setAutoLockAfterMinute(v)}
                  trackColor={{ false: '#64748B', true: themeColors.primaryLight }}
                  thumbColor={autoLockAfterMinute ? themeColors.primary : '#F8FAFC'}
                />
              </View>

              {/* 3. Test Fingerprint / Lock App Now Button */}
              {biometricHardwareAvailable && (
                <TouchableOpacity
                  style={[styles.modalPrimaryBtn, { backgroundColor: '#0284C7', marginBottom: 14, flexDirection: isArabic ? 'row-reverse' : 'row' }]}
                  onPress={async () => {
                    const ok = await unlockAppWithBiometrics();
                    Alert.alert(
                      ok ? (isArabic ? 'تم التحقق بالبصمة بنجاح ✅' : 'Fingerprint Verified ✅') : (isArabic ? 'لم يكتمل التحقق' : 'Not Verified'),
                      ok
                        ? (isArabic ? 'مستشعر البصمة يعمل بنجاح لتأمين تطبيق مصروفي.' : 'Fingerprint authentication is working properly.')
                        : (isArabic ? 'تم إلغاء البصمة أو لم يتم التعرف عليها.' : 'Fingerprint scan was cancelled or not recognized.')
                    );
                  }}
                >
                  <MaterialCommunityIcons name="fingerprint" size={20} color="#FFFFFF" />
                  <Text style={styles.modalPrimaryBtnText}>
                    {isArabic ? 'فحص وتجربة البصمة الآن 👆' : 'Test Fingerprint Sensor Now 👆'}
                  </Text>
                </TouchableOpacity>
              )}

              {/* 4. Custom App Password / PIN Code (Independent from Device Unlock PIN, alongside Fingerprint) */}
              <Text style={[styles.securityRowTitle, { marginTop: 6, marginBottom: 4 }, isDarkMode && { color: themeColors.textPrimary }, isArabic && { textAlign: 'right' }]}>
                {isArabic ? '🔑 كلمة سر أو PIN خاص بمصروفي (مستقل عن قفل الجهاز)' : '🔑 Custom Masrofy Password or PIN (Independent of Device Lock)'}
              </Text>
              <Text style={[styles.securityRowSub, { marginBottom: 8 }, isArabic && { textAlign: 'right' }]}>
                {isArabic
                  ? 'عيّن رمز PIN أو كلمة سر خاصة بالتطبيق فقط ومختلفة عن رمز فتح الهاتف (تظل البصمة تعمل كالمعتاد):'
                  : 'Set a custom PIN or password exclusively for Masrofy, separate from your phone lock (Fingerprint stays active):'}
              </Text>

              {/* Mode Switcher: PIN vs Password */}
              <View style={{ flexDirection: isArabic ? 'row-reverse' : 'row', gap: 8, marginBottom: 10 }}>
                <TouchableOpacity
                  style={{
                    flex: 1,
                    paddingVertical: 8,
                    borderRadius: 10,
                    alignItems: 'center',
                    backgroundColor: secretMode === 'pin' ? themeColors.primary : (isDarkMode ? themeColors.surfaceSecondary : '#F1F5F9'),
                    borderWidth: 1,
                    borderColor: secretMode === 'pin' ? themeColors.primaryDark : (isDarkMode ? themeColors.border : '#CBD5E1'),
                  }}
                  onPress={() => setSecretMode('pin')}
                >
                  <Text style={{ fontSize: 12, fontWeight: '800', color: secretMode === 'pin' ? '#FFFFFF' : (isDarkMode ? themeColors.textSecondary : '#475569') }}>
                    {isArabic ? '🔢 رمز PIN (أرقام)' : '🔢 PIN Code (Digits)'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{
                    flex: 1,
                    paddingVertical: 8,
                    borderRadius: 10,
                    alignItems: 'center',
                    backgroundColor: secretMode === 'password' ? themeColors.primary : (isDarkMode ? themeColors.surfaceSecondary : '#F1F5F9'),
                    borderWidth: 1,
                    borderColor: secretMode === 'password' ? themeColors.primaryDark : (isDarkMode ? themeColors.border : '#CBD5E1'),
                  }}
                  onPress={() => setSecretMode('password')}
                >
                  <Text style={{ fontSize: 12, fontWeight: '800', color: secretMode === 'password' ? '#FFFFFF' : (isDarkMode ? themeColors.textSecondary : '#475569') }}>
                    {isArabic ? '🔤 كلمة سر (حروف وأرقام)' : '🔤 Password (Letters & Digits)'}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={{ position: 'relative' }}>
                <TextInput
                  style={[
                    styles.pinInputBox,
                    { paddingLeft: isArabic ? 40 : 12, paddingRight: isArabic ? 12 : 40 },
                    isArabic && { textAlign: 'right' },
                    isDarkMode && { color: themeColors.textPrimary, borderColor: themeColors.border, backgroundColor: themeColors.surfaceSecondary },
                  ]}
                  placeholder={
                    secretMode === 'pin'
                      ? (isArabic ? 'أدخل رمز PIN (4 إلى 12 رقم)' : 'Enter PIN (4 to 12 digits)')
                      : (isArabic ? 'أدخل كلمة السر الخاصة بمصروفي (4 أحرف فأكثر)' : 'Enter custom password (4+ chars)')
                  }
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType={secretMode === 'pin' ? 'numeric' : 'default'}
                  maxLength={secretMode === 'pin' ? 12 : 32}
                  secureTextEntry={!showSecretChars}
                  autoCapitalize="none"
                  value={pinInput}
                  onChangeText={setPinInput}
                />
                <TouchableOpacity
                  onPress={() => setShowSecretChars((v) => !v)}
                  style={{ position: 'absolute', top: 10, [isArabic ? 'left' : 'right']: 10, padding: 2 }}
                >
                  <MaterialCommunityIcons
                    name={showSecretChars ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={isDarkMode ? themeColors.textSecondary : '#64748B'}
                  />
                </TouchableOpacity>
              </View>

              <TextInput
                style={[
                  styles.pinInputBox,
                  isArabic && { textAlign: 'right' },
                  isDarkMode && { color: themeColors.textPrimary, borderColor: themeColors.border, backgroundColor: themeColors.surfaceSecondary },
                ]}
                placeholder={
                  secretMode === 'pin'
                    ? (isArabic ? 'تأكيد رمز الـ PIN' : 'Confirm PIN')
                    : (isArabic ? 'تأكيد كلمة السر' : 'Confirm Password')
                }
                placeholderTextColor={COLORS.textMuted}
                keyboardType={secretMode === 'pin' ? 'numeric' : 'default'}
                maxLength={secretMode === 'pin' ? 12 : 32}
                secureTextEntry={!showSecretChars}
                autoCapitalize="none"
                value={pinConfirmInput}
                onChangeText={setPinConfirmInput}
              />

              <View style={{ flexDirection: isArabic ? 'row-reverse' : 'row', gap: 8 }}>
                <TouchableOpacity
                  style={[styles.modalPrimaryBtn, { flex: 1, backgroundColor: themeColors.primary }]}
                  onPress={async () => {
                    const clean = (pinInput || '').trim();
                    const confirmClean = (pinConfirmInput || '').trim();
                    if (clean) {
                      if (clean.length < 4) {
                        Alert.alert(
                          isArabic ? 'تنبيه' : 'Alert',
                          isArabic ? 'يجب أن لا تقل كلمة السر أو الرمز عن 4 خانات' : 'PIN / Password must be at least 4 characters'
                        );
                        return;
                      }
                      if (secretMode === 'pin' && !/^\d+$/.test(clean)) {
                        Alert.alert(
                          isArabic ? 'تنبيه' : 'Alert',
                          isArabic ? 'رمز الـ PIN يجب أن يحتوي على أرقام فقط (أو اختر وضع «كلمة سر»)' : 'PIN must contain digits only (or switch to Password mode)'
                        );
                        return;
                      }
                      if (clean !== confirmClean) {
                        Alert.alert(
                          isArabic ? 'عدم تطابق' : 'Mismatch',
                          isArabic ? 'كلمة السر / الرمز غير متطابق مع خانة التأكيد، يرجى المراجعة.' : 'PIN / Password and confirmation do not match.'
                        );
                        return;
                      }
                    }
                    await setOrUpdateAppPin(clean);
                    Alert.alert(
                      isArabic ? 'تم الحفظ بنجاح 🔒' : 'Saved Successfully 🔒',
                      clean
                        ? (isArabic
                            ? 'تم حفظ كلمة السر / الرمز الخاص بتطبيق مصروفي (مستقل عن رمز الهاتف) مع استمرار عمل البصمة.'
                            : 'Custom Masrofy PIN/Password saved (independent of your phone lock) while keeping Fingerprint active.')
                        : (isArabic ? 'تم إزالة كلمة السر الخاصة والاكتفاء بالبصمة / قفل الهاتف.' : 'Custom password removed.')
                    );
                  }}
                >
                  <MaterialCommunityIcons name="lock-check-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.modalPrimaryBtnText}>{isArabic ? 'حفظ كلمة السر / PIN' : 'Save PIN / Password'}</Text>
                </TouchableOpacity>

                {(appPin || (biometricEnabled && biometricHardwareAvailable)) && (
                  <TouchableOpacity
                    style={[styles.modalPrimaryBtn, { backgroundColor: '#334155', paddingHorizontal: 14 }]}
                    onPress={() => {
                      setSecurityModalVisible(false);
                      lockAppNow();
                    }}
                  >
                    <MaterialCommunityIcons name="lock" size={18} color="#FFFFFF" />
                    <Text style={styles.modalPrimaryBtnText}>{isArabic ? 'قفل الآن' : 'Lock Now'}</Text>
                  </TouchableOpacity>
                )}
              </View>

              {!!appPin && (
                <TouchableOpacity
                  style={{ marginTop: 10, alignItems: 'center', paddingVertical: 6 }}
                  onPress={async () => {
                    await setOrUpdateAppPin('');
                    setPinInput('');
                    setPinConfirmInput('');
                    Alert.alert(
                      isArabic ? 'تم الإلغاء' : 'Removed',
                      isArabic ? 'تم حذف كلمة السر الخاصة بمصروفي.' : 'Custom Masrofy password has been removed.'
                    );
                  }}
                >
                  <Text style={{ color: '#DC2626', fontSize: 12, fontWeight: '800' }}>
                    {isArabic ? '🗑️ حذف كلمة السر الخاصة بمصروفي' : '🗑️ Remove Custom Masrofy Password'}
                  </Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#E2E8F0', // Light gray background instead of white
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
    backgroundColor: '#CBD5E1',
    borderBottomWidth: 1,
    borderBottomColor: '#94A3B8',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  scrollContent: {
    padding: 16,
  },
  categoryBodyBox: {
    paddingHorizontal: 4,
    paddingTop: 2,
    paddingBottom: 8,
    marginBottom: 8,
  },
  sectionHeader: {
    fontSize: 13,
    fontWeight: '800',
    color: '#334155',
    marginBottom: 10,
    marginTop: 14,
    textAlign: 'left',
  },
  languageCard: {
    minHeight: 74,
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
    marginBottom: 10,
    borderWidth: 1.5,
  },
  langButtonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  langBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#144272',
    borderWidth: 1.5,
    borderColor: '#1E5696',
  },
  langBtnActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#7DD3FC',
  },
  langBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#E0F2FE',
  },
  langBtnTextActive: {
    color: '#0A2647',
    fontWeight: '900',
  },
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 64,
    paddingVertical: 9,
    paddingHorizontal: 10,
    marginHorizontal: 6,
    borderRadius: 13,
    marginBottom: 8,
    borderWidth: 1.5,
  },
  dangerItem: {
    borderColor: '#93C5FD',
  },
  settingRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  iconBox: {
    width: 33,
    height: 33,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingTitle: {
    fontSize: 11.8,
    lineHeight: 16.5,
    fontWeight: '800',
    flexShrink: 1,
  },
  settingSubtitle: {
    fontSize: 9.8,
    lineHeight: 14,
    marginTop: 2,
    flexShrink: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  modalTitle: {
    fontSize: 15.5,
    fontWeight: '900',
    color: '#0F172A',
  },
  modalPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
  },
  modalPrimaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  securityRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  securityRowTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  securityRowSub: {
    fontSize: 11,
    lineHeight: 16,
    color: '#64748B',
    marginTop: 2,
  },
  pinInputBox: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 10,
    backgroundColor: '#FFFFFF',
  },
  aboutCard: {
    backgroundColor: '#9F1239',
    borderRadius: 22,
    padding: 22,
    minHeight: 185,
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FB7185',
    width: '100%',
  },
  aboutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    width: '100%',
  },
  aboutLogo: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aboutName: {
    fontSize: 15.5,
    fontWeight: '900',
    color: '#FFFFFF',
    lineHeight: 22,
  },
  aboutVersion: {
    fontSize: 12,
    color: '#E2E8F0',
    marginTop: 3,
    fontWeight: '700',
  },
  aboutDivider: {
    height: 1,
    backgroundColor: '#BE123C',
    marginVertical: 12,
    width: '100%',
  },
  aboutDesc: {
    fontSize: 12.5,
    lineHeight: 20,
    color: '#FFFFFF',
    fontWeight: '600',
  },
});
