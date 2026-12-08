import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  NativeModules,
  BackHandler,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../constants/theme';
import { useExpense } from '../context/ExpenseContext';
import {
  speakText,
  stopSpeech,
  startSingleShotVoiceListening,
  stopNativeVoiceListening,
  subscribeVoiceEvents,
} from '../utils/voiceAssistant';
import {
  answerConversationalQuestion,
  createConversationState,
} from '../utils/smartFinancialQuery';

export const VoiceQueryModal = ({
  visible,
  onClose,
  onOpenAddExpense,
  autoStartMic = false,
  launchedFromWidget = false,
}) => {
  const {
    transactions,
    archivedMonths,
    balances,
    allExpenseCategories,
    allPaymentMethods,
    budgetStatus,
    todayAndYesterdayTotals,
    currency,
    formatAmount,
    language,
    isArabic,
    isDarkMode,
    themeColors,
  } = useExpense();

  const [userQuery, setUserQuery] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [chatHistory, setChatHistory] = useState([]);
  const [voiceError, setVoiceError] = useState('');

  const convStateRef = useRef(createConversationState());
  const processSpokenQueryRef = useRef(null);
  const autoMicTimerRef = useRef(null);
  const scrollRef = useRef(null);
  const isActiveModalRef = useRef(false);

  const { todayTotal, todayCount, yesterdayTotal, yesterdayCount, todayStr, yesterdayStr } =
    todayAndYesterdayTotals || {
      todayTotal: 0,
      todayCount: 0,
      yesterdayTotal: 0,
      yesterdayCount: 0,
      todayStr: '',
      yesterdayStr: '',
    };

  const stopAllAudio = () => {
    if (autoMicTimerRef.current) {
      clearTimeout(autoMicTimerRef.current);
      autoMicTimerRef.current = null;
    }
    stopNativeVoiceListening();
    stopSpeech();
    setIsListening(false);
    setLiveTranscript('');
  };

  const startListeningForQuestion = async () => {
    setVoiceError('');
    setLiveTranscript('');
    stopSpeech();
    try {
      setIsListening(true);
      await startSingleShotVoiceListening(isArabic ? 'ar-EG' : 'en-US');
    } catch (e) {
      setIsListening(false);
      setVoiceError(
        isArabic
          ? 'تعذر تشغيل الميكروفون، تأكد من منح صلاحية الميكروفون للتطبيق.'
          : 'Could not start microphone. Check audio permissions.'
      );
    }
  };

  const handleAskQuestion = (textToAsk) => {
    const query = String(textToAsk !== undefined ? textToAsk : userQuery || '').trim();
    if (!query) return;

    setUserQuery('');
    setVoiceError('');
    setLiveTranscript('');

    const result = answerConversationalQuestion(
      query,
      {
        transactions,
        archivedMonths,
        balances,
        allExpenseCategories,
        allPaymentMethods,
        budgetStatus,
        currency,
        language,
        now: new Date(),
      },
      convStateRef.current
    );

    if (result?.nextState) {
      convStateRef.current = result.nextState;
    }

    // 1. Direct Handoff to Add Expense Voice Flow ("سجل المصاريف دي" / "سجل مصروف ...")
    if (result?.action === 'OPEN_ADD_EXPENSE_VOICE') {
      stopAllAudio();
      const trailingText = String(result.initialSpokenExpense || '').trim();
      if (typeof onOpenAddExpense === 'function') {
        onOpenAddExpense({
          autoVoice: true,
          initialText: trailingText,
          fromVoiceAssistant: true,
          launchedFromWidget,
        });
      } else if (typeof onClose === 'function') {
        onClose();
      }
      return;
    }

    // 2. Direct Close App Voice Command ("اقفل البرنامج")
    if (result?.action === 'CLOSE_APP') {
      const byeMsg = result.spokenText || (isArabic ? 'تمام، مع السلامة' : 'Alright, goodbye');
      setChatHistory((prev) => [
        ...prev,
        { id: `u_${Date.now()}`, role: 'user', text: query },
        { id: `a_${Date.now() + 1}`, role: 'assistant', text: isArabic ? result.answerAr : result.answerEn },
      ]);
      speakText(byeMsg, { language });
      setTimeout(() => {
        try {
          if (NativeModules.VoiceInputModule?.finishAndRemoveTask) {
            NativeModules.VoiceInputModule.finishAndRemoveTask();
            return;
          }
        } catch (_) {}
        try {
          BackHandler.exitApp();
        } catch (_) {}
      }, 950);
      return;
    }

    // 3. Financial / Conversational Answer -> Append Bubble & Speak Aloud!
    const answerDisplay = isArabic ? result.answerAr : result.answerEn;
    const spokenReply = result.spokenText || answerDisplay;

    setChatHistory((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, role: 'user', text: query },
      { id: `a_${Date.now() + 1}`, role: 'assistant', text: answerDisplay, spokenText: spokenReply },
    ]);

    setTimeout(() => {
      scrollRef.current?.scrollToEnd?.({ animated: true });
    }, 100);

    speakText(spokenReply, { language });
  };

  processSpokenQueryRef.current = handleAskQuestion;

  // Subscribe to native SpeechRecognizer events while modal is visible
  useEffect(() => {
    isActiveModalRef.current = visible;
    if (!visible) {
      stopAllAudio();
      return;
    }

    const unsub = subscribeVoiceEvents({
      onReady: () => {
        if (!isActiveModalRef.current) return;
        setIsListening(true);
        setVoiceError('');
      },
      onPartial: (partial) => {
        if (!isActiveModalRef.current) return;
        if (partial) {
          setLiveTranscript(partial);
        }
      },
      onResult: (finalText) => {
        if (!isActiveModalRef.current) return;
        setIsListening(false);
        setLiveTranscript('');
        const clean = String(finalText || '').trim();
        if (clean && processSpokenQueryRef.current) {
          processSpokenQueryRef.current(clean);
        }
      },
      onError: (err) => {
        if (!isActiveModalRef.current) return;
        setIsListening(false);
        setLiveTranscript('');
        if (err?.message) {
          setVoiceError(err.message);
        }
      },
      onEnd: () => {
        if (!isActiveModalRef.current) return;
        setIsListening(false);
      },
    });

    return () => {
      unsub();
    };
  }, [visible, isArabic]);

  // Reset state & either auto-open Mic (Floating FAB / Widget) or speak overview
  useEffect(() => {
    if (visible) {
      convStateRef.current = createConversationState();
      setUserQuery('');
      setChatHistory([]);
      setVoiceError('');
      setLiveTranscript('');

      if (autoStartMic) {
        if (autoMicTimerRef.current) clearTimeout(autoMicTimerRef.current);
        autoMicTimerRef.current = setTimeout(() => {
          if (isActiveModalRef.current) {
            startListeningForQuestion();
          }
        }, 160);
      } else {
        const greeting = isArabic
          ? `أهلاً بك. مصروف اليوم شامل الكروت ${todayTotal} ${currency.symbol}، وأمس ${yesterdayTotal} ${currency.symbol}. اضغط المايك واسألني أي سؤال.`
          : `Hello. Today's spending including card payments is ${todayTotal} ${currency.symbol}, and yesterday was ${yesterdayTotal} ${currency.symbol}. Tap the mic to ask anything.`;
        speakText(greeting, { language });
      }
    } else {
      stopAllAudio();
    }
    return () => {
      stopAllAudio();
    };
  }, [visible, autoStartMic]);

  const quickPrompts = isArabic
    ? [
        { label: 'صرفت كام النهاردة؟ 🗣️', query: 'صرفت كام النهاردة؟' },
        { label: 'صرفت كام امبارح؟ 🗣️', query: 'صرفت كام امبارح؟' },
        { label: 'أكتر بند صرفت فيه الشهر ده؟ 📊', query: 'إيه أكتر بند صرفت فيه فلوس الشهر ده؟' },
        { label: 'عليا قد إيه كروت الشهر ده؟ 💳', query: 'عليا قد إيه كروت الشهر ده؟' },
        { label: 'فاضل معايا كام سيولة وصافي؟ 💰', query: 'فاضل معايا كام؟' },
        { label: 'سجل المصاريف دي 🎙️', query: 'سجل المصاريف دي', highlight: true },
      ]
    : [
        { label: 'Spent today? 🗣️', query: 'How much did I spend today?' },
        { label: 'Spent yesterday? 🗣️', query: 'How much did I spend yesterday?' },
        { label: 'Top category this month? 📊', query: 'What is my top spending category this month?' },
        { label: 'Credit card dues this month? 💳', query: 'How much do I owe on credit cards this month?' },
        { label: 'Remaining balance? 💰', query: 'How much balance is left?' },
        { label: 'Log new expense 🎙️', query: 'log expense', highlight: true },
      ];

  const handleClosePress = () => {
    stopAllAudio();
    if (typeof onClose === 'function') {
      onClose();
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={handleClosePress}>
      <SafeAreaView
        style={[
          styles.safeArea,
          { backgroundColor: themeColors?.background || COLORS.background },
          themeColors?.isGradient && { experimental_backgroundImage: themeColors.canvasGradientCss },
        ]}
      >
        <View style={styles.container}>
          {/* Header */}
          <View
            style={[
              styles.header,
              isArabic && { flexDirection: 'row-reverse' },
              isDarkMode && { backgroundColor: themeColors.surface, borderBottomColor: themeColors.border },
              themeColors?.isGradient && { experimental_backgroundImage: themeColors.cardGradientCss },
            ]}
          >
            <TouchableOpacity
              onPress={handleClosePress}
              style={[styles.closeBtn, isDarkMode && { backgroundColor: themeColors.surfaceSecondary }]}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons
                name="close"
                size={24}
                color={isDarkMode ? themeColors.textPrimary : COLORS.textPrimary}
              />
            </TouchableOpacity>
            <View style={{ alignItems: 'center', flex: 1 }}>
              <Text style={[styles.headerTitle, isDarkMode && { color: themeColors.textPrimary }]}>
                {isArabic ? 'المساعد الصوتي الذكي لمصروفي 🎙️' : 'Masrofy Smart Voice Assistant 🎙️'}
              </Text>
              <Text style={[styles.headerSubtitle, isDarkMode && { color: themeColors.textSecondary }]}>
                {isArabic
                  ? 'اسأل عن مصاريفك وبنودك ومستحقات الكروت أو قل «سجل المصاريف دي»'
                  : 'Ask about spending, top categories, card dues, or say "Log expense"'}
              </Text>
            </View>
            <View style={{ width: 36 }} />
          </View>

          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Primary Big Voice Microphone Hero Card */}
            <View
              style={[
                styles.micHeroCard,
                SHADOWS.medium,
                {
                  borderColor: isListening
                    ? '#EF4444'
                    : isDarkMode
                    ? themeColors.border
                    : themeColors?.primaryLight || '#BFDBFE',
                  backgroundColor: isDarkMode ? themeColors.surface : '#FFFFFF',
                },
                themeColors?.isGradient && { experimental_backgroundImage: themeColors.cardGradientCss },
              ]}
            >
              <TouchableOpacity
                style={[
                  styles.bigMicCircle,
                  {
                    backgroundColor: isListening ? '#DC2626' : themeColors?.primary || COLORS.primary,
                  },
                  !isListening &&
                    themeColors?.isGradient && {
                      experimental_backgroundImage: themeColors.heroGradientCss,
                    },
                ]}
                onPress={() => {
                  if (isListening) {
                    stopNativeVoiceListening();
                    setIsListening(false);
                  } else {
                    startListeningForQuestion();
                  }
                }}
                activeOpacity={0.82}
              >
                <MaterialCommunityIcons
                  name={isListening ? 'microphone-off' : 'microphone'}
                  size={34}
                  color="#FFFFFF"
                />
              </TouchableOpacity>

              <Text style={[styles.micStatusTitle, isDarkMode && { color: themeColors.textPrimary }]}>
                {isListening
                  ? isArabic
                    ? '🔴 أنصت إليك الآن... اسأل سؤالك أو قل «سجل المصاريف دي»'
                    : '🔴 Listening now... Ask your question or say "Log expense"'
                  : isArabic
                  ? 'اضغط المايك للتحدث مع مصروفي صوتياً'
                  : 'Tap the Mic to ask Masrofy by voice'}
              </Text>

              {liveTranscript ? (
                <View style={styles.liveTranscriptBadge}>
                  <Text style={styles.liveTranscriptText}>{liveTranscript}</Text>
                </View>
              ) : (
                <Text style={[styles.micHintSub, isDarkMode && { color: themeColors.textSecondary }]}>
                  {isArabic
                    ? 'مثال: «صرفت كام النهاردة؟» • «أكتر بند صرفت فيه الشهر ده؟» • «عليا قد إيه كروت الشهر ده؟» • «سجل المصاريف دي»'
                    : 'e.g. "How much spent today?" • "Top category this month?" • "Card dues this month?"'}
                </Text>
              )}

              {voiceError ? <Text style={styles.errorText}>{voiceError}</Text> : null}
            </View>

            {/* Quick Summary Row: Today & Yesterday (Includes Credit Card Payments cc_pyd) */}
            <View style={[styles.summaryGrid, isArabic && { flexDirection: 'row-reverse' }]}>
              <TouchableOpacity
                style={[
                  styles.miniStatCard,
                  {
                    borderColor: '#3B82F6',
                    backgroundColor: isDarkMode ? themeColors.surface : '#EFF6FF',
                  },
                ]}
                onPress={() => handleAskQuestion(isArabic ? 'صرفت كام النهاردة؟' : 'How much did I spend today?')}
                activeOpacity={0.8}
              >
                <View style={[styles.miniStatHeader, isArabic && { flexDirection: 'row-reverse' }]}>
                  <Text style={[styles.miniStatTitle, { color: isDarkMode ? '#60A5FA' : '#1D4ED8' }]}>
                    {isArabic ? 'مصروف اليوم' : 'Today'}
                  </Text>
                  <MaterialCommunityIcons name="volume-high" size={16} color="#2563EB" />
                </View>
                <Text style={[styles.miniStatAmount, { color: isDarkMode ? '#93C5FD' : '#1E40AF' }]}>
                  {formatAmount(todayTotal)} <Text style={styles.miniStatCurrency}>{currency.symbol}</Text>
                </Text>
                <Text style={[styles.miniStatSub, isDarkMode && { color: themeColors.textSecondary }]}>
                  {isArabic ? `${todayCount} معاملة (شامل سداد الكروت)` : `${todayCount} txs (incl. CC paid)`}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.miniStatCard,
                  {
                    borderColor: '#8B5CF6',
                    backgroundColor: isDarkMode ? themeColors.surface : '#F5F3FF',
                  },
                ]}
                onPress={() => handleAskQuestion(isArabic ? 'صرفت كام امبارح؟' : 'How much did I spend yesterday?')}
                activeOpacity={0.8}
              >
                <View style={[styles.miniStatHeader, isArabic && { flexDirection: 'row-reverse' }]}>
                  <Text style={[styles.miniStatTitle, { color: isDarkMode ? '#C4B5FD' : '#6D28D9' }]}>
                    {isArabic ? 'مصروف أمس' : 'Yesterday'}
                  </Text>
                  <MaterialCommunityIcons name="volume-high" size={16} color="#7C3AED" />
                </View>
                <Text style={[styles.miniStatAmount, { color: isDarkMode ? '#DDD6FE' : '#5B21B6' }]}>
                  {formatAmount(yesterdayTotal)} <Text style={styles.miniStatCurrency}>{currency.symbol}</Text>
                </Text>
                <Text style={[styles.miniStatSub, isDarkMode && { color: themeColors.textSecondary }]}>
                  {isArabic ? `${yesterdayCount} معاملة (شامل سداد الكروت)` : `${yesterdayCount} txs (incl. CC paid)`}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Conversational Answers Feed */}
            {chatHistory.length > 0 && (
              <View
                style={[
                  styles.chatContainer,
                  isDarkMode && { backgroundColor: themeColors.surface, borderColor: themeColors.border },
                ]}
              >
                {chatHistory.map((item) => {
                  const isUser = item.role === 'user';
                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.chatBubble,
                        isUser
                          ? [
                              styles.userBubble,
                              {
                                alignSelf: isArabic ? 'flex-end' : 'flex-start',
                                backgroundColor: themeColors?.primary || COLORS.primary,
                              },
                            ]
                          : [
                              styles.assistantBubble,
                              {
                                alignSelf: isArabic ? 'flex-start' : 'flex-end',
                                backgroundColor: isDarkMode ? themeColors.surfaceSecondary : '#ECFDF5',
                                borderColor: isDarkMode ? themeColors.border : '#A7F3D0',
                              },
                            ],
                      ]}
                    >
                      <View style={[styles.bubbleRow, isArabic && { flexDirection: 'row-reverse' }]}>
                        <Text
                          style={[
                            styles.bubbleText,
                            isArabic && { textAlign: 'right' },
                            isUser
                              ? { color: '#FFFFFF' }
                              : { color: isDarkMode ? themeColors.textPrimary : '#064E3B' },
                          ]}
                        >
                          {item.text}
                        </Text>
                        {!isUser && (
                          <TouchableOpacity
                            onPress={() => speakText(item.spokenText || item.text, { language })}
                            style={styles.replayBtn}
                            activeOpacity={0.7}
                          >
                            <MaterialCommunityIcons name="volume-high" size={18} color="#059669" />
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}

            {/* Quick Voice Question Variations & Text Input */}
            <View
              style={[
                styles.queryBox,
                isDarkMode && { backgroundColor: themeColors.surface, borderColor: themeColors.border },
              ]}
            >
              <Text
                style={[
                  styles.queryBoxTitle,
                  isArabic && { textAlign: 'right' },
                  isDarkMode && { color: themeColors.textPrimary },
                ]}
              >
                {isArabic ? 'أسئلة سريعة جاهزة (أو اكتب سؤالك):' : 'Quick Questions (or type yours):'}
              </Text>

              <View style={[styles.pillsWrap, isArabic && { flexDirection: 'row-reverse' }]}>
                {quickPrompts.map((p, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={[
                      styles.queryPill,
                      isDarkMode && { backgroundColor: themeColors.surfaceSecondary, borderColor: themeColors.border },
                      p.highlight && {
                        backgroundColor: '#ECFDF5',
                        borderColor: '#10B981',
                        borderWidth: 1.2,
                      },
                    ]}
                    onPress={() => handleAskQuestion(p.query)}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.queryPillText,
                        isDarkMode && { color: themeColors.textPrimary },
                        p.highlight && { color: '#047857', fontWeight: '800' },
                      ]}
                    >
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={[styles.inputRow, isArabic && { flexDirection: 'row-reverse' }]}>
                <TextInput
                  style={[
                    styles.input,
                    isArabic ? { textAlign: 'right' } : { textAlign: 'left' },
                    isDarkMode && {
                      backgroundColor: themeColors.surfaceSecondary,
                      borderColor: themeColors.border,
                      color: themeColors.textPrimary,
                    },
                  ]}
                  placeholder={
                    isArabic
                      ? 'اكتب سؤالك أو قل: سجل المصاريف دي...'
                      : 'Type question or "log expense"...'
                  }
                  placeholderTextColor={isDarkMode ? themeColors.textMuted : COLORS.textMuted}
                  value={userQuery}
                  onChangeText={setUserQuery}
                  onSubmitEditing={() => handleAskQuestion()}
                  returnKeyType="send"
                />
                <TouchableOpacity
                  style={[
                    styles.sendBtn,
                    { backgroundColor: themeColors?.primary || COLORS.primary },
                    themeColors?.isGradient && { experimental_backgroundImage: themeColors.heroGradientCss },
                  ]}
                  onPress={() => {
                    if (userQuery.trim()) {
                      handleAskQuestion();
                    } else {
                      startListeningForQuestion();
                    }
                  }}
                  activeOpacity={0.75}
                >
                  <MaterialCommunityIcons
                    name={userQuery.trim() ? 'send' : 'microphone'}
                    size={20}
                    color="#FFFFFF"
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Direct Voice Expense Entry Button */}
            {onOpenAddExpense && (
              <TouchableOpacity
                style={[
                  styles.addExpenseLink,
                  isDarkMode && { backgroundColor: themeColors.surface, borderColor: themeColors.primary },
                ]}
                onPress={() => {
                  stopAllAudio();
                  onOpenAddExpense({
                    autoVoice: true,
                    initialText: '',
                    fromVoiceAssistant: true,
                    launchedFromWidget,
                  });
                }}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons
                  name="microphone-plus"
                  size={20}
                  color={isDarkMode ? themeColors.primary : COLORS.primaryDark}
                />
                <Text
                  style={[
                    styles.addExpenseLinkText,
                    isDarkMode && { color: themeColors.primary },
                  ]}
                >
                  {isArabic
                    ? 'افتح شاشة تسجيل مصروف بالأوامر الصوتية الآن 🎙️'
                    : 'Open Voice Expense Entry Screen Now 🎙️'}
                </Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: COLORS.surface,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  headerTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: 10.5,
    color: COLORS.textSecondary,
    marginTop: 2,
    textAlign: 'center',
  },
  scrollContent: {
    padding: 14,
    paddingBottom: 32,
    gap: 12,
  },
  micHeroCard: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  bigMicCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  micStatusTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  micHintSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 5,
    lineHeight: 16,
  },
  liveTranscriptBadge: {
    marginTop: 8,
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  liveTranscriptText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#B91C1C',
    textAlign: 'center',
  },
  errorText: {
    marginTop: 6,
    fontSize: 11.5,
    fontWeight: '700',
    color: '#DC2626',
    textAlign: 'center',
  },
  summaryGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  miniStatCard: {
    flex: 1,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1.3,
  },
  miniStatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  miniStatTitle: {
    fontSize: 12,
    fontWeight: '800',
  },
  miniStatAmount: {
    fontSize: 19,
    fontWeight: '900',
  },
  miniStatCurrency: {
    fontSize: 12,
    fontWeight: '700',
  },
  miniStatSub: {
    fontSize: 9.5,
    color: COLORS.textSecondary,
    marginTop: 3,
    fontWeight: '600',
  },
  chatContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  chatBubble: {
    maxWidth: '92%',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  userBubble: {
    borderBottomRightRadius: 4,
  },
  assistantBubble: {
    borderWidth: 1,
    borderBottomLeftRadius: 4,
  },
  bubbleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  bubbleText: {
    fontSize: 12.5,
    fontWeight: '700',
    lineHeight: 19,
    flexShrink: 1,
  },
  replayBtn: {
    padding: 2,
  },
  queryBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  queryBoxTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  pillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginBottom: 12,
  },
  queryPill: {
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  queryPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    height: 44,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 12.5,
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addExpenseLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    backgroundColor: '#EEF2FF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  addExpenseLinkText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
});
