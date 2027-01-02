# PROJECT_CONTEXT.md — Masrofy (مصروفي)

> Single source of truth for `d:\Downloads\antigravity\masrofy` (`com.masrofy.app`, v2.4.6). Read this first; update after every change.

## 1. Overview
- **What it does:** 100% offline personal expense, cash/bank account, credit-card billing cycle, certificate/deposit yield, and Egyptian Arabic voice finance tracker.
- **Target user:** Bilingual Arabic (default, Egyptian Arabic) / English user managing salary cycles, cash, Bank 1 (`dc`), custom debit/credit cards (e.g. Meeza), Arab Bank (`cc_ar`), and Crédit Agricole (`cc_ca`).

## 2. Tech Stack
- **Framework & Runtime:** Expo `~58.0.23`, React `19.3.0`, React Native `0.88.1` (New Architecture / Fabric enabled), Android package `com.masrofy.app`.
- **Storage & Native:** `@react-native-async-storage/async-storage` `2.2.0` (100% local, no Firebase/cloud DB); custom Kotlin module `VoiceInputModule.kt` (`SpeechRecognizer`, Samsung/Google/Default `TextToSpeech`, `AudioTrack` 2s siren, `BiometricPrompt`, `KeyguardManager`, camera capture, `finishAndRemoveTask`).
- **Libraries:** `expo-notifications`, `expo-speech`, `expo-file-system`, `expo-sharing`, `expo-document-picker`, `@expo/vector-icons`, `react-native-safe-area-context`, `xlsx`.

## 3. Project Structure
- `App.js`: Root entry, splash screen, biometric/PIN lock gate, deep-link handler (`masrofy://assistant`, `masrofy://voice`), bottom 4-tab navigation.
- `app.json` / `package.json`: Expo config, Android permissions, dependencies.
- `android/app/src/main/java/com/masrofy/app/VoiceInputModule.kt`: Native 1-shot/continuous speech recognition, Samsung/Google/Default TTS, 2s PCM siren (`playSirenAlert`), biometrics, camera, task close.
- `src/context/ExpenseContext.js`: Global state, accounting/CC billing engine, 2-min (`120000ms`) background auto-lock, certificate auto-yield, notification sync.
- `src/constants/theme.js`: 24 solid & gradient light/dark palettes ported from `U3m Alarm` (`COLOR_PALETTES`, `GRADIENT_MODES`, `getThemeColors`).
- `src/constants/categories.js` & `currencies.js`: Expense/income categories and payment methods (`dc` = `حساب بنكي`).
- `src/screens/HomeScreen.js`: Main dashboard, collapsible Month/Recent-Tx cards, crimson CC startup reminder, 70% startup siren, floating Voice FAB.
- `src/screens/InsightsScreen.js`: Analytics, daily spending breakdown (includes `cc_pyd` settlements), burn rate, days remaining.
- `src/screens/HistoryScreen.js`: Full searchable/editable transaction history & archived months viewer.
- `src/screens/SettingsScreen.js`: 4 collapsible categories, standalone Socks Drawer image card (`assets/socks-drawer.jpg`), 24 themes & gradient picker, 70% siren/12h alert toggles, security/backup.
- `src/components/BalanceCard.js`: Gross available, card debts, consumption badge, collapsible «تفاصيل الكاش والبطاقات» 2-col grid with 2x tap-to-zoom modal.
- `src/components/VoiceQueryModal.js`: Conversational voice assistant with pinned top answer card, `1.25x` TTS, and `"سجل المصاريف دي"` handoff.
- `src/components/AddTransactionModal.js`: Expense / CC payment (`cc_pyd` with dynamic `25/MM` due date) / Income / Transfer entry + voice dictation.
- `src/components/TopSpendingChart.js`, `TransactionItem.js`, `SetBudgetModal.js`, `RolloverModal.js`, `ManageBanksModal.js`, `ManageCategoriesModal.js`, `CategoryBudgetsModal.js`, `CertificatesModal.js`, `ExcelSheetEntryModal.js`, `SmartFeaturesModal.js`, `HelpAndFeaturesModal.js`: Supporting modals and charts.
- `src/utils/smartFinancialQuery.js`: Offline Egyptian Arabic/English NLP query engine (`stripDatesForSpeech`, `مش فاهم ؟ عيد السؤال` fallback).
- `src/utils/voiceAssistant.js` & `smartVoiceFlow.js`: Native speech/TTS wrapper (`rate = 1.25`) and multi-slot spoken expense parser.
- `src/utils/notificationHelper.js`, `backupHelper.js`, `excelHelper.js`, `biometricHelper.js`: Notifications (20th–25th CC, 11 PM daily, 12h 70% siren), JSON backup, `.xlsx` export, biometrics.
- `__tests__/smartFinancialQuery.test.mjs`: Node unit tests (`node --test`).
- `.github/workflows/build-apk.yml`: GitHub Actions Cloud Release APK workflow.

## 4. Screens & Features Status
- **Home (`HomeScreen`, `BalanceCard`, `TopSpendingChart`):** Working — collapsible Month/Cash&Cards/TopSpending/RecentTx cards, 2x tile zoom modal, crimson CC reminder, 70% 2s siren, reduced footer gap.
- **Voice Assistant (`VoiceQueryModal`, `VoiceInputModule.kt`):** Working — `1.25x` native Samsung/Google/Default TTS, no numeric dates in speech, pinned top answer card, `masrofy://assistant` widget deep-link.
- **Add/Edit & CC Payment (`AddTransactionModal`):** Working — dynamic current-month `25/MM` due label, voice dictation, receipt photo.
- **Insights / History / Settings:** Working — 24 `U3m Alarm` themes + diagonal/vertical gradients, standalone Socks Drawer image card, 2-min background auto-lock, 70% siren & 12h alert switches.

## 5. Design Decisions & Special Setup
- **Hardware Rule (NO LOCAL BUILDS):** Never run `gradlew` or local builds; all APKs build on GitHub Actions Cloud (`.github/workflows/build-apk.yml`). Do not auto-download artifacts unless asked.
- **Fabric CSS Gradients:** Uses React Native `0.88.1` `experimental_backgroundImage: 'linear-gradient(...)'` (no third-party gradient dependency).
- **Widget Integration:** `galarm_enhanced` widget launches `masrofy://assistant` (with `masrofy://voice` fallback).
- **Local Verification Commands:**
  - `node --test __tests__/smartFinancialQuery.test.mjs`
  - `node -e "const fs=require('fs'),p=require('@babel/parser'); ..."`

## 6. Changelog
- **2027-01-02 (local):** Applied warm cream minimalist grouped-card theme to expenses lists (`HistoryScreen.js`, `HomeScreen.js`, `TransactionItem.js` `grouped`/`isLast` props with `#FCFBF8` surface, `#EEE9DF` hairline dividers, `#ECE6DA` beige icon/amount pills, `#1F1E1A` ink) and added selectable `warmCream` («كريمي دافئ 🤍») palette to `src/constants/theme.js`.
- **2027-01-02 (local):** Added 100% offline Uber (`com.ubercab` only) expense tracking via Android `NotificationListenerService` (`UberNotificationListenerService.kt`, `UberReminderReceiver.kt`, `AndroidManifest.xml`, `VoiceInputModule.kt`), auto-logging amounts as Cash/`trns` with dedup, saving no-amount trips as pending with quiet delayed reminder `"عندك رحلة أوبر مستنية، حط المبلغ"`, `masrofy://uber-pending` deep-link, `UberPermissionModal.js`, `UberPendingTripsModal.js` (manual + voice input, delete), Home pending counter, Settings entries, and `__tests__/uberParser.test.mjs`.
- **2026-12-29 (local):** Updated in-app `HelpAndFeaturesModal.js` with marketing-grade Help & Features covering all latest updates (hundreds of natural voice keywords, Bank SMS confirmation reader, Loans & Installments reminders, FIFO Card Dues, quick-save buttons) and added `MASROFY_FEATURES.md`, `MASROFY_HELP.md`, and `MASROFY_VIDEO_SCRIPT.md`.
- **2026-12-29 (local):** Added extra Save buttons next to `طريقة الدفع / الحساب` and above `التاريخ` (`AddTransactionModal.js`); added `ديبيت`/`دبيت`/`debit` variants to voice payment dictionary (`smartVoiceFlow.js`, `smartFinancialQuery.js`); added loan & installment purchase reminders with Android notifications (`installmentHelper.js`, `InstallmentsModal.js`, `HomeScreen.js`, `SettingsScreen.js`); added native Android bank SMS reader & confirmation prompt (`READ_SMS` in `AndroidManifest.xml`/`app.json`, `VoiceInputModule.kt`, `bankSmsHelper.js`, `BankSmsPromptModal.js`).
- **2026-12-22 (local):** Added Cards filter choice modal in `HistoryScreen.js` (Card Payment Records `cc_pyd` vs. Card Dues Records), with `src/utils/cardDuesHelper.js` calculating unpaid/partially paid remaining balances oldest-first (FIFO after carryover), partial-due display & `سداد المتبقي` support in `TransactionItem.js` and `ExpenseContext.js`, plus `__tests__/cardDuesHelper.test.mjs`.
- **2026-12-15 (local):** Replaced `expo-av` (which crashed on RN `0.88.1` Fabric) with native Fresco animated GIF (`assets/glass-bg-anim.gif`, `expo.gif.enabled=true`, `opacity: 0.58`, `scale: 1.12`) inside `HeroGlassCard` (`CrystalGlassCard.js`).
- **2026-12-14 (local):** Expanded `smartVoiceFlow.js` Egyptian Arabic vocabulary across all categories (including `نيفين`/`NVN`, `ملابس`/`فسحة` -> `misc`, `أدوية`/`علاج`/`دكتور`/`أشعة`/`تحاليل` -> `mdsn`, `بنزين`/`أوبر`/`تاكسي`/`مواصلات` -> `trns`, `خضروات`/`بطيخ`/`فراولة`/`جبنة`/`أوردر`/`السلطان أيوب` -> `food`).
- **2026-12-14 (local):** Switched `AddTransactionModal.js` follow-up slot answers (`awaitingSlot`) to instant `startSingleShotVoiceListening` with `12s` TTS fallback delay so first voice reply is accepted immediately, and expanded `smartVoiceFlow.js` Egyptian Arabic vocabulary (fuel, fruits, groceries, maintenance, bills, medical, personal).
- **2026-12-14 (local):** Fixed single-shot `SpeechRecognizer` retry & `"ar-EG" -> "ar"` fallback in `VoiceInputModule.kt`, added `90ms` audio-focus release delay before starting mic and surfaced real speech/mic errors instead of generic `"مش فاهم"` in `VoiceQueryModal.js`.
- **2026-12-14 (local):** Refined `HeroGlassCard` (`assets/gemini-crystal-glass-v8.png`, +25% rim, smaller/softer top-left reflection triangle, seamless top inner shadow) and added subtle inner shadow to `consumptionBox` in `BalanceCard.js` (`minHeight: 204`, wider margin, larger `26px` balances, dynamic badge glow); made `InsightsScreen.js` KPI numbers bolder (`23px`/`18.5px`, `900`).
- **2026-12-14 (local):** Auto-scrolled Socks Drawer card to top of `SettingsScreen.js` when opened/focused so the keyboard never covers the input; renamed `حساب بنكي 1` to `حساب بنكي` across UI/constants/queries and normalized legacy `البنك الأهلي ميزة` custom account name to `حساب ميزة` on load/restore in `ExpenseContext.js`.
- **2026-12-13 (local):** Moved «تفاصيل الكاش والبطاقات» below Add Expense / above Month Data (`BalanceCard.js`), moved taller (`240px`) Socks Drawer card to bottom of `SettingsScreen.js`, and minimized bottom safe-area/padding margins on `InsightsScreen.js`, `HistoryScreen.js`, and `SettingsScreen.js`.
- **2026-12-13 (`18a32a1`):** Collapsible recent txs, removed Home insights row, 2x Cash/Cards tile zoom, crimson CC reminder, 2-min lock, 24 U3m Alarm themes, `حساب بنكي 1`, dynamic `25/MM` CC due, 70% 2s siren + 12h alert, `1.25x` speech without numeric dates, standalone Socks Drawer image card, updated Help modal (`VoiceInputModule.kt`, `HomeScreen.js`, `BalanceCard.js`, `SettingsScreen.js`, `theme.js`, `ExpenseContext.js`, `notificationHelper.js`, `smartFinancialQuery.js`, `voiceAssistant.js`, `AddTransactionModal.js`, `HelpAndFeaturesModal.js`, `assets/socks-drawer.jpg`).
- **2026-12-08 (`8449c8d`):** Added native Samsung/Google/Default TTS, pinned answer card at top of `VoiceQueryModal`, expanded Egyptian Arabic question bank, shortened unknown fallback to `مش فاهم ؟ عيد السؤال` (`VoiceInputModule.kt`, `VoiceQueryModal.js`, `voiceAssistant.js`, `smartFinancialQuery.js`, `HomeScreen.js`, `App.js`).
- **2026-12-08 (`8815f9f`):** Collapsible Cash & Cards grid with `+ أضف كارت جديد`, cycle date stacked vertically, `cc_pyd` included in daily/today/yesterday totals, floating Voice FAB (`BalanceCard.js`, `ExpenseContext.js`, `InsightsScreen.js`, `HomeScreen.js`, `VoiceQueryModal.js`, `App.js`).

## 7. Known Issues & Remaining Work
- `masrofy` local root has untracked/deleted legacy artifact files (`Masrofy-Release-APK.zip`, `masrofy.apk.old`, `WhatsApp Image...`) — keep unstaged on commits.
- Cloud build `49141335013` for commit `18a32a1` is running on GitHub Actions; verify APK on device once downloaded.
