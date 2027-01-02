package com.masrofy.app

import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.hardware.biometrics.BiometricManager
import android.hardware.biometrics.BiometricPrompt
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.CancellationSignal
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.provider.Settings
import android.provider.Telephony
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import androidx.core.content.FileProvider
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.modules.core.DeviceEventManagerModule
import org.json.JSONArray
import java.io.File
import java.util.Locale
import java.util.UUID
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import kotlin.math.PI
import kotlin.math.sin

class VoiceInputModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private var speechRecognizer: SpeechRecognizer? = null
    private var cameraPromise: Promise? = null
    private var pendingPhotoFile: File? = null

    private val mainHandler = Handler(Looper.getMainLooper())
    private var isSessionActive = false
    private var isSingleShotMode = false
    private var sessionId = 0L
    private var silenceRetryCount = 0
    private var serverDisconnectRetryCount = 0
    private var currentLanguage = DEFAULT_LOCALE
    private val accumulatedText = StringBuilder()
    private var latestPartialText = ""
    private var finalizeRunnable: Runnable? = null
    private var restartRunnable: Runnable? = null

    private var samsungTts: TextToSpeech? = null
    private var samsungTtsReady = false
    private var samsungTtsInitFailed = false
    private var activeSamsungPromise: Promise? = null
    private var activeSamsungUtteranceId: String? = null

    private var googleTts: TextToSpeech? = null
    private var googleTtsReady = false
    private var googleTtsInitFailed = false
    private var activeGooglePromise: Promise? = null
    private var activeGoogleUtteranceId: String? = null

    private var defaultTts: TextToSpeech? = null
    private var defaultTtsReady = false
    private var defaultTtsInitFailed = false
    private var activeDefaultPromise: Promise? = null
    private var activeDefaultUtteranceId: String? = null

    private val sirenSeq = AtomicInteger(0)
    private val sirenLock = Any()
    private var activeSirenTrack: AudioTrack? = null

    companion object {
        private const val REQUEST_CAMERA_CAPTURE = 4109
        private const val REQUEST_DEVICE_CREDENTIAL = 4110

        // Speech recognition tuning constants (kept in one place)
        const val DEFAULT_LOCALE = "ar-EG"
        const val FALLBACK_LOCALE = "ar"
        const val COMPLETE_SILENCE_LENGTH_MILLIS = 3500L
        const val POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS = 3000L
        const val MINIMUM_SPEECH_LENGTH_MILLIS = 5000L
        private const val POST_SPEECH_GRACE_MS = 3500L
        private const val MAX_SILENCE_RETRIES = 2
        private const val SERVER_DISCONNECTED_RETRY_DELAY_MS = 600L
        private const val ERROR_SERVER_DISCONNECTED = 11
    }

    private var credentialPromise: Promise? = null

    private val activityEventListener: ActivityEventListener = object : BaseActivityEventListener() {
        override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
            if (requestCode == REQUEST_CAMERA_CAPTURE) {
                val promise = cameraPromise
                val file = pendingPhotoFile
                cameraPromise = null
                pendingPhotoFile = null
                if (promise != null) {
                    if (resultCode == Activity.RESULT_OK && file != null && file.exists() && file.length() > 0) {
                        promise.resolve(Uri.fromFile(file).toString())
                    } else {
                        try { file?.delete() } catch (_: Exception) {}
                        promise.resolve(null)
                    }
                }
            } else if (requestCode == REQUEST_DEVICE_CREDENTIAL) {
                val promise = credentialPromise
                credentialPromise = null
                promise?.resolve(resultCode == Activity.RESULT_OK)
            }
        }
    }

    init {
        reactContext.addActivityEventListener(activityEventListener)
    }

    override fun getName(): String = "VoiceInputModule"

    private fun emitEvent(eventName: String, params: com.facebook.react.bridge.WritableMap?) {
        if (reactContext.hasActiveReactInstance()) {
            reactContext
                .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit(eventName, params)
        }
    }

    @ReactMethod
    fun addListener(eventName: String) {
        // Required for NativeEventEmitter
    }

    @ReactMethod
    fun removeListeners(count: Int) {
        // Required for NativeEventEmitter
    }

    @ReactMethod
    fun isAvailable(promise: Promise) {
        UiThreadUtil.runOnUiThread {
            try {
                promise.resolve(SpeechRecognizer.isRecognitionAvailable(reactContext))
            } catch (e: Exception) {
                promise.resolve(false)
            }
        }
    }

    private fun cancelPendingTimers() {
        finalizeRunnable?.let { mainHandler.removeCallbacks(it) }
        finalizeRunnable = null
        restartRunnable?.let { mainHandler.removeCallbacks(it) }
        restartRunnable = null
    }

    private fun buildCombinedTranscript(): String {
        val acc = accumulatedText.toString().trim()
        val partial = latestPartialText.trim()
        return when {
            acc.isNotEmpty() && partial.isNotEmpty() -> {
                if (acc.endsWith(partial)) acc else "$acc $partial"
            }
            acc.isNotEmpty() -> acc
            else -> partial
        }
    }

    private fun scheduleFinalize(activeSessionId: Long, delayMs: Long = POST_SPEECH_GRACE_MS) {
        finalizeRunnable?.let { mainHandler.removeCallbacks(it) }
        val runnable = Runnable {
            if (!isSessionActive || sessionId != activeSessionId) return@Runnable
            val finalResult = buildCombinedTranscript()
            isSessionActive = false
            cancelPendingTimers()
            accumulatedText.clear()
            latestPartialText = ""
            destroyRecognizer()
            emitEvent("VoiceInputEnd", Arguments.createMap())
            if (finalResult.isNotEmpty()) {
                val map = Arguments.createMap().apply {
                    putString("text", finalResult)
                }
                emitEvent("VoiceInputResult", map)
            } else {
                val map = Arguments.createMap().apply {
                    putInt("code", SpeechRecognizer.ERROR_NO_MATCH)
                    putString("message", "لم يتم اكتشاف كلمات")
                }
                emitEvent("VoiceInputError", map)
            }
        }
        finalizeRunnable = runnable
        mainHandler.postDelayed(runnable, delayMs)
    }

    private fun scheduleRestartRecognizer(activeSessionId: Long, delayMs: Long = 180L) {
        restartRunnable?.let { mainHandler.removeCallbacks(it) }
        val runnable = Runnable {
            if (!isSessionActive || sessionId != activeSessionId) return@Runnable
            startRecognizerAttempt(activeSessionId, currentLanguage, emitReadyEvent = false)
        }
        restartRunnable = runnable
        mainHandler.postDelayed(runnable, delayMs)
    }

    private fun startRecognizerAttempt(activeSessionId: Long, lang: String, emitReadyEvent: Boolean) {
        if (!isSessionActive || sessionId != activeSessionId) return

        destroyRecognizer()

        val recognizer = SpeechRecognizer.createSpeechRecognizer(reactContext)
        speechRecognizer = recognizer

        recognizer.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {
                if (!isSessionActive || sessionId != activeSessionId) return
                if (emitReadyEvent) {
                    emitEvent("VoiceInputReady", Arguments.createMap())
                }
            }

            override fun onBeginningOfSpeech() {
                if (!isSessionActive || sessionId != activeSessionId) return
                // User started speaking again — cancel pending finalize countdown
                finalizeRunnable?.let { mainHandler.removeCallbacks(it) }
                finalizeRunnable = null
            }

            override fun onRmsChanged(rmsdB: Float) {}

            override fun onBufferReceived(buffer: ByteArray?) {}

            override fun onEndOfSpeech() {
                // Do not emit VoiceInputEnd here; wait for the grace period to finish
                // so the user can pause comfortably mid-sentence.
            }

            override fun onError(error: Int) {
                if (!isSessionActive || sessionId != activeSessionId) return

                // Handle ERROR_SERVER_DISCONNECTED (11): cancel(), destroy(), recreate after ~600ms, retry
                if (error == ERROR_SERVER_DISCONNECTED) {
                    if (serverDisconnectRetryCount < MAX_SILENCE_RETRIES) {
                        serverDisconnectRetryCount += 1
                        try { speechRecognizer?.cancel() } catch (_: Exception) {}
                        destroyRecognizer()
                        scheduleRestartRecognizer(activeSessionId, SERVER_DISCONNECTED_RETRY_DELAY_MS)
                        return
                    }
                }

                // Fallback from ar-EG to ar if locale unsupported or no-match on first attempt
                if (currentLanguage == DEFAULT_LOCALE && (error == SpeechRecognizer.ERROR_CLIENT || error == SpeechRecognizer.ERROR_NO_MATCH) && silenceRetryCount == 0) {
                    currentLanguage = FALLBACK_LOCALE
                }

                val isRecoverableError =
                    error == SpeechRecognizer.ERROR_NO_MATCH ||
                    error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT ||
                    error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY ||
                    error == SpeechRecognizer.ERROR_CLIENT

                if (isRecoverableError) {
                    val allowedRetries = if (isSingleShotMode) 1 else MAX_SILENCE_RETRIES
                    if (silenceRetryCount < allowedRetries) {
                        silenceRetryCount += 1
                        if (buildCombinedTranscript().isNotEmpty() && finalizeRunnable == null) {
                            scheduleFinalize(activeSessionId, POST_SPEECH_GRACE_MS)
                        }
                        scheduleRestartRecognizer(activeSessionId, 260L)
                        return
                    }
                }

                // Retries exhausted or fatal error: keep & emit any partial/accumulated text collected so far
                if (buildCombinedTranscript().isNotEmpty()) {
                    scheduleFinalize(activeSessionId, 40L)
                    return
                }

                isSessionActive = false
                cancelPendingTimers()
                latestPartialText = ""
                destroyRecognizer()

                val message = when (error) {
                    SpeechRecognizer.ERROR_NO_MATCH -> "لم يتم التعرف على كلام واضح، حاول مرة أخرى"
                    SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "انتهت مهلة الانتظار دون صوت"
                    SpeechRecognizer.ERROR_AUDIO -> "خطأ في تسجيل الصوت"
                    SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "يرجى منح صلاحية الميكروفون"
                    SpeechRecognizer.ERROR_NETWORK,
                    SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "خطأ في الشبكة أثناء التعرف الصوتي"
                    ERROR_SERVER_DISCONNECTED -> "انقطع الاتصال بخدمة الصوت، حاول مرة أخرى"
                    else -> "خطأ في التعرف الصوتي ($error)"
                }
                val map = Arguments.createMap().apply {
                    putInt("code", error)
                    putString("message", message)
                }
                emitEvent("VoiceInputError", map)
            }

            override fun onResults(results: Bundle?) {
                if (!isSessionActive || sessionId != activeSessionId) return

                val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                val text = matches?.firstOrNull { !it.isNullOrBlank() }?.trim() ?: ""
                latestPartialText = ""
                if (text.isNotEmpty()) {
                    silenceRetryCount = 0
                    if (accumulatedText.isNotEmpty()) {
                        accumulatedText.append(' ')
                    }
                    accumulatedText.append(text)

                    val partialMap = Arguments.createMap().apply {
                        putString("text", accumulatedText.toString().trim())
                    }
                    emitEvent("VoiceInputPartial", partialMap)

                    if (isSingleShotMode) {
                        scheduleFinalize(activeSessionId, 80L)
                    } else {
                        // Give the user a grace period to continue speaking before finalizing
                        scheduleFinalize(activeSessionId, POST_SPEECH_GRACE_MS)
                        scheduleRestartRecognizer(activeSessionId, 180L)
                    }
                } else if (accumulatedText.isNotEmpty()) {
                    if (finalizeRunnable == null) {
                        scheduleFinalize(activeSessionId, if (isSingleShotMode) 80L else POST_SPEECH_GRACE_MS)
                    }
                    val allowedRetries = if (isSingleShotMode) 0 else MAX_SILENCE_RETRIES
                    if (silenceRetryCount < allowedRetries) {
                        silenceRetryCount += 1
                        scheduleRestartRecognizer(activeSessionId, 220L)
                    }
                } else {
                    val allowedRetries = if (isSingleShotMode) 0 else MAX_SILENCE_RETRIES
                    if (silenceRetryCount < allowedRetries) {
                        silenceRetryCount += 1
                        scheduleRestartRecognizer(activeSessionId, 260L)
                    } else {
                        isSessionActive = false
                        cancelPendingTimers()
                        latestPartialText = ""
                        destroyRecognizer()
                        val map = Arguments.createMap().apply {
                            putInt("code", SpeechRecognizer.ERROR_NO_MATCH)
                            putString("message", "لم يتم اكتشاف كلمات")
                        }
                        emitEvent("VoiceInputError", map)
                    }
                }
            }

            override fun onPartialResults(partialResults: Bundle?) {
                if (!isSessionActive || sessionId != activeSessionId) return

                val matches = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                val text = matches?.firstOrNull { !it.isNullOrBlank() }?.trim() ?: ""
                if (text.isNotEmpty()) {
                    // User is actively speaking — keep session open & reset silence retries
                    silenceRetryCount = 0
                    latestPartialText = text
                    finalizeRunnable?.let { mainHandler.removeCallbacks(it) }
                    finalizeRunnable = null

                    val combined = buildCombinedTranscript()
                    val map = Arguments.createMap().apply {
                        putString("text", combined)
                    }
                    emitEvent("VoiceInputPartial", map)
                }
            }

            override fun onEvent(eventType: Int, params: Bundle?) {}
        })

        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang)
            putExtra(RecognizerIntent.EXTRA_ONLY_RETURN_LANGUAGE_PREFERENCE, false)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
            putExtra(
                RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS,
                COMPLETE_SILENCE_LENGTH_MILLIS
            )
            putExtra(
                RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS,
                POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS
            )
            putExtra(
                RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS,
                MINIMUM_SPEECH_LENGTH_MILLIS
            )
        }

        recognizer.startListening(intent)
    }

    @ReactMethod
    fun startListening(languageCode: String, promise: Promise) {
        startListeningInternal(languageCode, singleShot = false, promise = promise)
    }

    @ReactMethod
    fun startSingleShotListening(languageCode: String, promise: Promise) {
        startListeningInternal(languageCode, singleShot = true, promise = promise)
    }

    private fun startListeningInternal(languageCode: String, singleShot: Boolean, promise: Promise) {
        UiThreadUtil.runOnUiThread {
            try {
                if (!SpeechRecognizer.isRecognitionAvailable(reactContext)) {
                    promise.reject("UNAVAILABLE", "Speech recognition is not available on this device")
                    return@runOnUiThread
                }

                // Stop any active TTS playback before opening the mic so audio focus is clean
                stopSamsungTtsInternal()
                stopGoogleTtsInternal()
                stopDefaultTtsInternal()
                cancelPendingTimers()
                destroyRecognizer()

                sessionId += 1
                val activeSessionId = sessionId
                isSessionActive = true
                isSingleShotMode = singleShot
                silenceRetryCount = 0
                serverDisconnectRetryCount = 0
                accumulatedText.clear()
                latestPartialText = ""
                currentLanguage = if (languageCode.isBlank()) DEFAULT_LOCALE else languageCode

                startRecognizerAttempt(activeSessionId, currentLanguage, emitReadyEvent = true)
                promise.resolve(true)
            } catch (e: Exception) {
                isSessionActive = false
                cancelPendingTimers()
                promise.reject("START_ERROR", e.message ?: "Failed to start speech recognition")
            }
        }
    }

    @ReactMethod
    fun finishListening(promise: Promise) {
        UiThreadUtil.runOnUiThread {
            try {
                val finalResult = buildCombinedTranscript()
                isSessionActive = false
                sessionId += 1
                cancelPendingTimers()
                accumulatedText.clear()
                latestPartialText = ""
                destroyRecognizer()
                emitEvent("VoiceInputEnd", Arguments.createMap())
                if (finalResult.isNotEmpty()) {
                    val map = Arguments.createMap().apply {
                        putString("text", finalResult)
                    }
                    emitEvent("VoiceInputResult", map)
                }
                promise.resolve(finalResult)
            } catch (e: Exception) {
                promise.resolve("")
            }
        }
    }

    @ReactMethod
    fun stopListening(promise: Promise) {
        UiThreadUtil.runOnUiThread {
            try {
                isSessionActive = false
                sessionId += 1
                cancelPendingTimers()
                accumulatedText.clear()
                latestPartialText = ""
                destroyRecognizer()
                promise.resolve(true)
            } catch (e: Exception) {
                promise.resolve(false)
            }
        }
    }

    @ReactMethod
    fun isBiometricAvailable(promise: Promise) {
        UiThreadUtil.runOnUiThread {
            try {
                var available = false
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    val bm = reactContext.getSystemService(Context.BIOMETRIC_SERVICE) as? BiometricManager
                    if (bm != null) {
                        val canAuth = bm.canAuthenticate(
                            BiometricManager.Authenticators.BIOMETRIC_WEAK or
                                BiometricManager.Authenticators.BIOMETRIC_STRONG
                        )
                        available = canAuth == BiometricManager.BIOMETRIC_SUCCESS
                    }
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    val hasFpFeature = reactContext.packageManager.hasSystemFeature(PackageManager.FEATURE_FINGERPRINT)
                    val keyguard = reactContext.getSystemService(Context.KEYGUARD_SERVICE) as? KeyguardManager
                    available = hasFpFeature && (keyguard?.isDeviceSecure == true)
                }
                if (!available && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    val keyguard = reactContext.getSystemService(Context.KEYGUARD_SERVICE) as? KeyguardManager
                    if (keyguard != null && keyguard.isDeviceSecure) {
                        available = true
                    }
                }
                promise.resolve(available)
            } catch (e: Exception) {
                promise.resolve(false)
            }
        }
    }

    @ReactMethod
    fun authenticateBiometric(title: String, subtitle: String, cancelText: String, promise: Promise) {
        UiThreadUtil.runOnUiThread {
            val settled = AtomicBoolean(false)
            fun resolveOnce(result: Boolean) {
                if (settled.compareAndSet(false, true)) {
                    promise.resolve(result)
                }
            }

            try {
                val activity = reactContext.currentActivity
                if (activity == null) {
                    resolveOnce(false)
                    return@runOnUiThread
                }

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    val executor = androidx.core.content.ContextCompat.getMainExecutor(activity)
                    val cancellationSignal = CancellationSignal()
                    val promptTitle = if (title.isNotBlank()) title else "تأكيد الهوية بالبصمة"
                    val promptSub = if (subtitle.isNotBlank()) subtitle else "ضع إصبعك على مستشعر البصمة لفتح تطبيق مصروفي"
                    val negText = if (cancelText.isNotBlank()) cancelText else "إلغاء"

                    val builder = BiometricPrompt.Builder(activity)
                        .setTitle(promptTitle)
                        .setSubtitle(promptSub)

                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                        builder.setAllowedAuthenticators(
                            BiometricManager.Authenticators.BIOMETRIC_WEAK or
                                BiometricManager.Authenticators.BIOMETRIC_STRONG or
                                BiometricManager.Authenticators.DEVICE_CREDENTIAL
                        )
                    } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        @Suppress("DEPRECATION")
                        builder.setDeviceCredentialAllowed(true)
                    } else {
                        builder.setNegativeButton(negText, executor) { _, _ ->
                            resolveOnce(false)
                        }
                    }

                    val prompt = builder.build()
                    prompt.authenticate(
                        cancellationSignal,
                        executor,
                        object : BiometricPrompt.AuthenticationCallback() {
                            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult?) {
                                super.onAuthenticationSucceeded(result)
                                resolveOnce(true)
                            }

                            override fun onAuthenticationError(errorCode: Int, errString: CharSequence?) {
                                super.onAuthenticationError(errorCode, errString)
                                resolveOnce(false)
                            }
                        }
                    )
                } else {
                    resolveOnce(false)
                }
            } catch (e: Exception) {
                resolveOnce(false)
            }
        }
    }

    @ReactMethod
    fun authenticateBiometricOnly(title: String, subtitle: String, cancelText: String, promise: Promise) {
        UiThreadUtil.runOnUiThread {
            val settled = AtomicBoolean(false)
            fun resolveOnce(result: Boolean) {
                if (settled.compareAndSet(false, true)) {
                    promise.resolve(result)
                }
            }

            try {
                val activity = reactContext.currentActivity
                if (activity == null) {
                    resolveOnce(false)
                    return@runOnUiThread
                }

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    val executor = androidx.core.content.ContextCompat.getMainExecutor(activity)
                    val cancellationSignal = CancellationSignal()
                    val promptTitle = if (title.isNotBlank()) title else "تأكيد الهوية بالبصمة"
                    val promptSub = if (subtitle.isNotBlank()) subtitle else "ضع إصبعك على مستشعر البصمة لفتح تطبيق مصروفي"
                    val negText = if (cancelText.isNotBlank()) cancelText else "استخدام كلمة سر مصروفي"

                    val builder = BiometricPrompt.Builder(activity)
                        .setTitle(promptTitle)
                        .setSubtitle(promptSub)
                        .setNegativeButton(negText, executor) { _, _ ->
                            resolveOnce(false)
                        }

                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                        builder.setAllowedAuthenticators(
                            BiometricManager.Authenticators.BIOMETRIC_WEAK or
                                BiometricManager.Authenticators.BIOMETRIC_STRONG
                        )
                    }

                    val prompt = builder.build()
                    prompt.authenticate(
                        cancellationSignal,
                        executor,
                        object : BiometricPrompt.AuthenticationCallback() {
                            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult?) {
                                super.onAuthenticationSucceeded(result)
                                resolveOnce(true)
                            }

                            override fun onAuthenticationError(errorCode: Int, errString: CharSequence?) {
                                super.onAuthenticationError(errorCode, errString)
                                resolveOnce(false)
                            }
                        }
                    )
                } else {
                    resolveOnce(false)
                }
            } catch (e: Exception) {
                resolveOnce(false)
            }
        }
    }

    @ReactMethod
    fun authenticateDeviceCredential(title: String, subtitle: String, promise: Promise) {
        UiThreadUtil.runOnUiThread {
            try {
                val activity = reactContext.currentActivity
                if (activity == null) {
                    promise.resolve(false)
                    return@runOnUiThread
                }
                val keyguard = reactContext.getSystemService(Context.KEYGUARD_SERVICE) as? KeyguardManager
                if (keyguard == null || !keyguard.isDeviceSecure) {
                    promise.resolve(false)
                    return@runOnUiThread
                }
                @Suppress("DEPRECATION")
                val intent = keyguard.createConfirmDeviceCredentialIntent(
                    if (title.isNotBlank()) title else "الرقم السري - مصروفي",
                    if (subtitle.isNotBlank()) subtitle else "أدخل رمز الهاتف لفتح تطبيق مصروفي"
                )
                if (intent == null) {
                    promise.resolve(false)
                    return@runOnUiThread
                }
                credentialPromise = promise
                activity.startActivityForResult(intent, REQUEST_DEVICE_CREDENTIAL)
            } catch (e: Exception) {
                credentialPromise = null
                promise.resolve(false)
            }
        }
    }

    @ReactMethod
    fun openCamera(promise: Promise) {
        UiThreadUtil.runOnUiThread {
            try {
                val activity = reactContext.currentActivity
                if (activity == null) {
                    promise.reject("NO_ACTIVITY", "No active activity")
                    return@runOnUiThread
                }
                val photoFile = File(reactContext.filesDir, "receipt_${System.currentTimeMillis()}.jpg")
                val authority = "${reactContext.packageName}.fileprovider"
                val photoUri = FileProvider.getUriForFile(reactContext, authority, photoFile)

                val intent = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                    putExtra(MediaStore.EXTRA_OUTPUT, photoUri)
                    addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                cameraPromise = promise
                pendingPhotoFile = photoFile
                activity.startActivityForResult(intent, REQUEST_CAMERA_CAPTURE)
            } catch (e: Exception) {
                cameraPromise = null
                pendingPhotoFile = null
                promise.reject("CAMERA_ERROR", e.message ?: "Failed to open camera")
            }
        }
    }

    private fun settleActiveSamsungPromise(value: Boolean) {
        val p = activeSamsungPromise
        activeSamsungPromise = null
        activeSamsungUtteranceId = null
        if (p != null) {
            try { p.resolve(value) } catch (_: Exception) {}
        }
    }

    private fun stopSamsungTtsInternal() {
        try {
            samsungTts?.stop()
        } catch (_: Exception) {}
        settleActiveSamsungPromise(true)
    }

    @ReactMethod
    fun stopSamsungTts(promise: Promise) {
        UiThreadUtil.runOnUiThread {
            stopSamsungTtsInternal()
            promise.resolve(true)
        }
    }

    private fun dispatchSamsungSpeak(tts: TextToSpeech, text: String, languageCode: String, rate: Float, promise: Promise) {
        try {
            stopSamsungTtsInternal()
            val isEn = languageCode.startsWith("en", ignoreCase = true)
            var langRes = tts.setLanguage(if (isEn) Locale.US else Locale("ar", "EG"))
            if (langRes == TextToSpeech.LANG_MISSING_DATA || langRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                langRes = tts.setLanguage(if (isEn) Locale.ENGLISH else Locale("ar"))
            }
            if (langRes == TextToSpeech.LANG_MISSING_DATA || langRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                promise.resolve(false)
                return
            }

            tts.setSpeechRate(rate.coerceIn(0.6f, 2.0f))
            tts.setPitch(1.0f)

            val uttId = "smt_${UUID.randomUUID()}"
            activeSamsungPromise = promise
            activeSamsungUtteranceId = uttId

            tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(utteranceId: String?) {}
                override fun onDone(utteranceId: String?) {
                    UiThreadUtil.runOnUiThread {
                        if (activeSamsungUtteranceId == utteranceId) {
                            settleActiveSamsungPromise(true)
                        }
                    }
                }
                @Deprecated("Deprecated in Java")
                override fun onError(utteranceId: String?) {
                    UiThreadUtil.runOnUiThread {
                        if (activeSamsungUtteranceId == utteranceId) {
                            settleActiveSamsungPromise(false)
                        }
                    }
                }
                override fun onError(utteranceId: String?, errorCode: Int) {
                    UiThreadUtil.runOnUiThread {
                        if (activeSamsungUtteranceId == utteranceId) {
                            settleActiveSamsungPromise(false)
                        }
                    }
                }
                override fun onStop(utteranceId: String?, interrupted: Boolean) {
                    UiThreadUtil.runOnUiThread {
                        if (activeSamsungUtteranceId == utteranceId) {
                            settleActiveSamsungPromise(true)
                        }
                    }
                }
            })

            val params = Bundle()
            val status = tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, uttId)
            if (status != TextToSpeech.SUCCESS) {
                settleActiveSamsungPromise(false)
            }
        } catch (_: Exception) {
            settleActiveSamsungPromise(false)
        }
    }

    @ReactMethod
    fun speakWithSamsungTts(text: String, languageCode: String, rateDouble: Double, promise: Promise) {
        UiThreadUtil.runOnUiThread {
            try {
                if (text.isBlank() || samsungTtsInitFailed) {
                    promise.resolve(false)
                    return@runOnUiThread
                }
                val rate = if (rateDouble > 0.0) rateDouble.toFloat() else 1.05f
                val existing = samsungTts
                if (existing != null && samsungTtsReady) {
                    dispatchSamsungSpeak(existing, text, languageCode, rate, promise)
                    return@runOnUiThread
                }

                // Initialize Samsung TTS engine explicitly ("com.samsung.SMT") with a 2.5s init timeout so it NEVER hangs
                val initSettled = AtomicBoolean(false)
                var initTts: TextToSpeech? = null
                val initTimeoutRunnable = Runnable {
                    if (initSettled.compareAndSet(false, true)) {
                        samsungTtsReady = false
                        samsungTtsInitFailed = true
                        try { initTts?.shutdown() } catch (_: Exception) {}
                        promise.resolve(false)
                    }
                }
                mainHandler.postDelayed(initTimeoutRunnable, 2500L)

                initTts = TextToSpeech(reactContext, { status ->
                    UiThreadUtil.runOnUiThread {
                        mainHandler.removeCallbacks(initTimeoutRunnable)
                        if (!initSettled.compareAndSet(false, true)) {
                            try { initTts?.shutdown() } catch (_: Exception) {}
                            return@runOnUiThread
                        }
                        val engine = initTts
                        if (status == TextToSpeech.SUCCESS && engine != null) {
                            samsungTts = engine
                            samsungTtsReady = true
                            samsungTtsInitFailed = false
                            dispatchSamsungSpeak(engine, text, languageCode, rate, promise)
                        } else {
                            samsungTtsReady = false
                            samsungTtsInitFailed = true
                            try { engine?.shutdown() } catch (_: Exception) {}
                            promise.resolve(false)
                        }
                    }
                }, "com.samsung.SMT")
            } catch (_: Exception) {
                samsungTtsInitFailed = true
                promise.resolve(false)
            }
        }
    }

    private fun settleActiveGooglePromise(value: Boolean) {
        val p = activeGooglePromise
        activeGooglePromise = null
        activeGoogleUtteranceId = null
        if (p != null) {
            try { p.resolve(value) } catch (_: Exception) {}
        }
    }

    private fun stopGoogleTtsInternal() {
        try {
            googleTts?.stop()
        } catch (_: Exception) {}
        settleActiveGooglePromise(true)
    }

    @ReactMethod
    fun stopGoogleTts(promise: Promise) {
        UiThreadUtil.runOnUiThread {
            stopGoogleTtsInternal()
            promise.resolve(true)
        }
    }

    private fun dispatchGoogleSpeak(
        tts: TextToSpeech,
        text: String,
        languageCode: String,
        preferMale: Boolean,
        rate: Float,
        promise: Promise
    ) {
        try {
            stopGoogleTtsInternal()
            val isEn = languageCode.startsWith("en", ignoreCase = true)
            var langRes = tts.setLanguage(if (isEn) Locale.US else Locale("ar", "EG"))
            if (!isEn && (langRes == TextToSpeech.LANG_MISSING_DATA || langRes == TextToSpeech.LANG_NOT_SUPPORTED)) {
                langRes = tts.setLanguage(Locale("ar", "XA"))
            }
            if (langRes == TextToSpeech.LANG_MISSING_DATA || langRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                langRes = tts.setLanguage(if (isEn) Locale.ENGLISH else Locale("ar"))
            }
            if (langRes == TextToSpeech.LANG_MISSING_DATA || langRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                promise.resolve(false)
                return
            }

            if (!isEn && preferMale && Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                try {
                    val arVoices = tts.voices?.filter { v ->
                        v?.locale?.language?.startsWith("ar", ignoreCase = true) == true
                    } ?: emptyList()
                    if (arVoices.isNotEmpty()) {
                        val scored = arVoices.maxByOrNull { v ->
                            val name = (v.name ?: "").lowercase(Locale.ROOT)
                            var score = 0
                            if (Regex("(ard|are|male|man|rajul)", RegexOption.IGNORE_CASE).containsMatchIn(name)) score += 100
                            if (!v.isNetworkConnectionRequired) score += 20
                            if (v.locale.country.equals("EG", ignoreCase = true)) score += 10
                            score
                        }
                        if (scored != null) {
                            val name = (scored.name ?: "").lowercase(Locale.ROOT)
                            if (Regex("(ard|are|male|man|rajul)", RegexOption.IGNORE_CASE).containsMatchIn(name)) {
                                tts.voice = scored
                            }
                        }
                    }
                } catch (_: Exception) {}
            }

            tts.setSpeechRate(rate.coerceIn(0.6f, 2.0f))
            tts.setPitch(1.0f)

            val uttId = "gtts_${UUID.randomUUID()}"
            activeGooglePromise = promise
            activeGoogleUtteranceId = uttId

            tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(utteranceId: String?) {}
                override fun onDone(utteranceId: String?) {
                    UiThreadUtil.runOnUiThread {
                        if (activeGoogleUtteranceId == utteranceId) {
                            settleActiveGooglePromise(true)
                        }
                    }
                }
                @Deprecated("Deprecated in Java")
                override fun onError(utteranceId: String?) {
                    UiThreadUtil.runOnUiThread {
                        if (activeGoogleUtteranceId == utteranceId) {
                            settleActiveGooglePromise(false)
                        }
                    }
                }
                override fun onError(utteranceId: String?, errorCode: Int) {
                    UiThreadUtil.runOnUiThread {
                        if (activeGoogleUtteranceId == utteranceId) {
                            settleActiveGooglePromise(false)
                        }
                    }
                }
                override fun onStop(utteranceId: String?, interrupted: Boolean) {
                    UiThreadUtil.runOnUiThread {
                        if (activeGoogleUtteranceId == utteranceId) {
                            settleActiveGooglePromise(true)
                        }
                    }
                }
            })

            val params = Bundle()
            val status = tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, uttId)
            if (status != TextToSpeech.SUCCESS) {
                settleActiveGooglePromise(false)
            }
        } catch (_: Exception) {
            settleActiveGooglePromise(false)
        }
    }

    @ReactMethod
    fun speakWithGoogleTts(
        text: String,
        languageCode: String,
        preferMale: Boolean,
        rateDouble: Double,
        promise: Promise
    ) {
        UiThreadUtil.runOnUiThread {
            try {
                if (text.isBlank() || googleTtsInitFailed) {
                    promise.resolve(false)
                    return@runOnUiThread
                }
                val rate = if (rateDouble > 0.0) rateDouble.toFloat() else 1.1f
                val existing = googleTts
                if (existing != null && googleTtsReady) {
                    dispatchGoogleSpeak(existing, text, languageCode, preferMale, rate, promise)
                    return@runOnUiThread
                }

                // Initialize Google TTS engine explicitly ("com.google.android.tts") with a 2.5s init timeout
                val initSettled = AtomicBoolean(false)
                var initTts: TextToSpeech? = null
                val initTimeoutRunnable = Runnable {
                    if (initSettled.compareAndSet(false, true)) {
                        googleTtsReady = false
                        googleTtsInitFailed = true
                        try { initTts?.shutdown() } catch (_: Exception) {}
                        promise.resolve(false)
                    }
                }
                mainHandler.postDelayed(initTimeoutRunnable, 2500L)

                initTts = TextToSpeech(reactContext, { status ->
                    UiThreadUtil.runOnUiThread {
                        mainHandler.removeCallbacks(initTimeoutRunnable)
                        if (!initSettled.compareAndSet(false, true)) {
                            try { initTts?.shutdown() } catch (_: Exception) {}
                            return@runOnUiThread
                        }
                        val engine = initTts
                        if (status == TextToSpeech.SUCCESS && engine != null) {
                            googleTts = engine
                            googleTtsReady = true
                            googleTtsInitFailed = false
                            dispatchGoogleSpeak(engine, text, languageCode, preferMale, rate, promise)
                        } else {
                            googleTtsReady = false
                            googleTtsInitFailed = true
                            try { engine?.shutdown() } catch (_: Exception) {}
                            promise.resolve(false)
                        }
                    }
                }, "com.google.android.tts")
            } catch (_: Exception) {
                googleTtsInitFailed = true
                promise.resolve(false)
            }
        }
    }

    private fun settleActiveDefaultPromise(value: Boolean) {
        val p = activeDefaultPromise
        activeDefaultPromise = null
        activeDefaultUtteranceId = null
        if (p != null) {
            try { p.resolve(value) } catch (_: Exception) {}
        }
    }

    private fun stopDefaultTtsInternal() {
        try {
            defaultTts?.stop()
        } catch (_: Exception) {}
        settleActiveDefaultPromise(true)
    }

    @ReactMethod
    fun stopDefaultTts(promise: Promise) {
        UiThreadUtil.runOnUiThread {
            stopDefaultTtsInternal()
            promise.resolve(true)
        }
    }

    private fun dispatchDefaultSpeak(tts: TextToSpeech, text: String, languageCode: String, rate: Float, promise: Promise) {
        try {
            stopDefaultTtsInternal()
            val isEn = languageCode.startsWith("en", ignoreCase = true)
            var langRes = tts.setLanguage(if (isEn) Locale.US else Locale("ar", "EG"))
            if (!isEn && (langRes == TextToSpeech.LANG_MISSING_DATA || langRes == TextToSpeech.LANG_NOT_SUPPORTED)) {
                langRes = tts.setLanguage(Locale("ar", "XA"))
            }
            if (langRes == TextToSpeech.LANG_MISSING_DATA || langRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                langRes = tts.setLanguage(if (isEn) Locale.ENGLISH else Locale("ar"))
            }
            if (langRes == TextToSpeech.LANG_MISSING_DATA || langRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                promise.resolve(false)
                return
            }

            tts.setSpeechRate(rate.coerceIn(0.6f, 2.0f))
            tts.setPitch(1.0f)

            val uttId = "dtts_${UUID.randomUUID()}"
            activeDefaultPromise = promise
            activeDefaultUtteranceId = uttId

            tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(utteranceId: String?) {}
                override fun onDone(utteranceId: String?) {
                    UiThreadUtil.runOnUiThread {
                        if (activeDefaultUtteranceId == utteranceId) {
                            settleActiveDefaultPromise(true)
                        }
                    }
                }
                @Deprecated("Deprecated in Java")
                override fun onError(utteranceId: String?) {
                    UiThreadUtil.runOnUiThread {
                        if (activeDefaultUtteranceId == utteranceId) {
                            settleActiveDefaultPromise(false)
                        }
                    }
                }
                override fun onError(utteranceId: String?, errorCode: Int) {
                    UiThreadUtil.runOnUiThread {
                        if (activeDefaultUtteranceId == utteranceId) {
                            settleActiveDefaultPromise(false)
                        }
                    }
                }
                override fun onStop(utteranceId: String?, interrupted: Boolean) {
                    UiThreadUtil.runOnUiThread {
                        if (activeDefaultUtteranceId == utteranceId) {
                            settleActiveDefaultPromise(true)
                        }
                    }
                }
            })

            val params = Bundle()
            val status = tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, uttId)
            if (status != TextToSpeech.SUCCESS) {
                settleActiveDefaultPromise(false)
            }
        } catch (_: Exception) {
            settleActiveDefaultPromise(false)
        }
    }

    @ReactMethod
    fun speakWithDefaultTts(text: String, languageCode: String, rateDouble: Double, promise: Promise) {
        UiThreadUtil.runOnUiThread {
            try {
                if (text.isBlank() || defaultTtsInitFailed) {
                    promise.resolve(false)
                    return@runOnUiThread
                }
                val rate = if (rateDouble > 0.0) rateDouble.toFloat() else 1.0f
                val existing = defaultTts
                if (existing != null && defaultTtsReady) {
                    dispatchDefaultSpeak(existing, text, languageCode, rate, promise)
                    return@runOnUiThread
                }

                val initSettled = AtomicBoolean(false)
                var initTts: TextToSpeech? = null
                val initTimeoutRunnable = Runnable {
                    if (initSettled.compareAndSet(false, true)) {
                        defaultTtsReady = false
                        defaultTtsInitFailed = true
                        try { initTts?.shutdown() } catch (_: Exception) {}
                        promise.resolve(false)
                    }
                }
                mainHandler.postDelayed(initTimeoutRunnable, 2500L)

                initTts = TextToSpeech(reactContext) { status ->
                    UiThreadUtil.runOnUiThread {
                        mainHandler.removeCallbacks(initTimeoutRunnable)
                        if (!initSettled.compareAndSet(false, true)) {
                            try { initTts?.shutdown() } catch (_: Exception) {}
                            return@runOnUiThread
                        }
                        val engine = initTts
                        if (status == TextToSpeech.SUCCESS && engine != null) {
                            defaultTts = engine
                            defaultTtsReady = true
                            defaultTtsInitFailed = false
                            dispatchDefaultSpeak(engine, text, languageCode, rate, promise)
                        } else {
                            defaultTtsReady = false
                            defaultTtsInitFailed = true
                            try { engine?.shutdown() } catch (_: Exception) {}
                            promise.resolve(false)
                        }
                    }
                }
            } catch (_: Exception) {
                defaultTtsInitFailed = true
                promise.resolve(false)
            }
        }
    }

    private fun stopSirenInternal() {
        sirenSeq.incrementAndGet()
        synchronized(sirenLock) {
            try {
                activeSirenTrack?.let { track ->
                    try { track.pause() } catch (_: Exception) {}
                    try { track.flush() } catch (_: Exception) {}
                    try { track.stop() } catch (_: Exception) {}
                    try { track.release() } catch (_: Exception) {}
                }
            } catch (_: Exception) {
            } finally {
                activeSirenTrack = null
            }
        }
    }

    @ReactMethod
    fun stopSirenAlert(promise: Promise) {
        try {
            stopSirenInternal()
            promise.resolve(true)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun playSirenAlert(durationMsDouble: Double, promise: Promise) {
        val durationMs = durationMsDouble.toLong().coerceIn(400L, 6000L)
        stopSirenInternal()
        val mySeq = sirenSeq.incrementAndGet()

        Thread {
            var track: AudioTrack? = null
            try {
                val sampleRate = 22050
                val totalSamples = ((sampleRate * durationMs) / 1000L).toInt().coerceAtLeast(1024)
                val pcm = ShortArray(totalSamples)
                var phase = 0.0
                for (i in 0 until totalSamples) {
                    val tSec = i.toDouble() / sampleRate.toDouble()
                    // 4 Hz alternating emergency siren sweep between 660 Hz and 980 Hz
                    val lfo = 0.5 + 0.5 * sin(2.0 * PI * 3.5 * tSec)
                    val freq = 660.0 + 320.0 * lfo
                    phase += (2.0 * PI * freq) / sampleRate.toDouble()
                    val fade = when {
                        i < 440 -> i / 440.0
                        i > totalSamples - 440 -> (totalSamples - i) / 440.0
                        else -> 1.0
                    }
                    pcm[i] = (sin(phase) * 20000.0 * fade).toInt().coerceIn(-32767, 32767).toShort()
                }

                val minBuf = AudioTrack.getMinBufferSize(
                    sampleRate,
                    AudioFormat.CHANNEL_OUT_MONO,
                    AudioFormat.ENCODING_PCM_16BIT
                ).coerceAtLeast(4096)

                val builtTrack = AudioTrack.Builder()
                    .setAudioAttributes(
                        AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_ALARM)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                            .build()
                    )
                    .setAudioFormat(
                        AudioFormat.Builder()
                            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                            .setSampleRate(sampleRate)
                            .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                            .build()
                    )
                    .setBufferSizeInBytes(minBuf * 2)
                    .setTransferMode(AudioTrack.MODE_STREAM)
                    .build()

                track = builtTrack
                synchronized(sirenLock) {
                    if (sirenSeq.get() != mySeq) {
                        try { builtTrack.release() } catch (_: Exception) {}
                        promise.resolve(false)
                        return@Thread
                    }
                    activeSirenTrack = builtTrack
                }

                builtTrack.play()
                var offset = 0
                val chunk = 2048
                while (offset < pcm.size && sirenSeq.get() == mySeq) {
                    val toWrite = minOf(chunk, pcm.size - offset)
                    val written = builtTrack.write(pcm, offset, toWrite)
                    if (written <= 0) break
                    offset += written
                }
                if (sirenSeq.get() == mySeq) {
                    try { builtTrack.stop() } catch (_: Exception) {}
                }
                promise.resolve(true)
            } catch (_: Exception) {
                promise.resolve(false)
            } finally {
                synchronized(sirenLock) {
                    if (activeSirenTrack === track) {
                        activeSirenTrack = null
                    }
                }
                try { track?.release() } catch (_: Exception) {}
            }
        }.start()
    }

    @ReactMethod
    fun hasSmsPermission(promise: Promise) {
        try {
            val granted = ContextCompat.checkSelfPermission(
                reactContext,
                android.Manifest.permission.READ_SMS
            ) == PackageManager.PERMISSION_GRANTED
            promise.resolve(granted)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun readRecentBankSms(sinceTimestampMs: Double, maxCount: Int, promise: Promise) {
        Thread {
            try {
                val granted = ContextCompat.checkSelfPermission(
                    reactContext,
                    android.Manifest.permission.READ_SMS
                ) == PackageManager.PERMISSION_GRANTED
                if (!granted) {
                    promise.resolve(Arguments.createArray())
                    return@Thread
                }

                val limit = if (maxCount in 1..200) maxCount else 60
                val minTs = sinceTimestampMs.toLong()
                val projection = arrayOf(
                    Telephony.Sms._ID,
                    Telephony.Sms.ADDRESS,
                    Telephony.Sms.BODY,
                    Telephony.Sms.DATE
                )
                val selection = "${Telephony.Sms.DATE} >= ?"
                val selectionArgs = arrayOf(minTs.toString())
                val sortOrder = "${Telephony.Sms.DATE} DESC"

                val result = Arguments.createArray()
                reactContext.contentResolver.query(
                    Telephony.Sms.Inbox.CONTENT_URI,
                    projection,
                    selection,
                    selectionArgs,
                    sortOrder
                )?.use { cursor ->
                    val idIdx = cursor.getColumnIndex(Telephony.Sms._ID)
                    val addrIdx = cursor.getColumnIndex(Telephony.Sms.ADDRESS)
                    val bodyIdx = cursor.getColumnIndex(Telephony.Sms.BODY)
                    val dateIdx = cursor.getColumnIndex(Telephony.Sms.DATE)
                    var count = 0
                    while (cursor.moveToNext() && count < limit) {
                        val map = Arguments.createMap()
                        map.putString("id", if (idIdx >= 0) cursor.getString(idIdx) ?: "" else "")
                        map.putString("address", if (addrIdx >= 0) cursor.getString(addrIdx) ?: "" else "")
                        map.putString("body", if (bodyIdx >= 0) cursor.getString(bodyIdx) ?: "" else "")
                        map.putDouble("date", if (dateIdx >= 0) cursor.getLong(dateIdx).toDouble() else 0.0)
                        result.pushMap(map)
                        count += 1
                    }
                }
                promise.resolve(result)
            } catch (e: Exception) {
                promise.resolve(Arguments.createArray())
            }
        }.start()
    }

    @ReactMethod
    fun isNotificationListenerEnabled(promise: Promise) {
        try {
            val enabledPackages = NotificationManagerCompat.getEnabledListenerPackages(reactContext)
            promise.resolve(enabledPackages.contains(reactContext.packageName))
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun openNotificationListenerSettings(promise: Promise) {
        UiThreadUtil.runOnUiThread {
            try {
                val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                reactContext.startActivity(intent)
                promise.resolve(true)
            } catch (_: Exception) {
                try {
                    val fallback = Intent(Settings.ACTION_SETTINGS).apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    reactContext.startActivity(fallback)
                    promise.resolve(true)
                } catch (_: Exception) {
                    promise.resolve(false)
                }
            }
        }
    }

    @ReactMethod
    fun getUberStoredEvents(promise: Promise) {
        try {
            val prefs = reactContext.getSharedPreferences(
                UberNotificationListenerService.PREFS_NAME,
                Context.MODE_PRIVATE
            )
            val autoArrRaw = try {
                JSONArray(prefs.getString(UberNotificationListenerService.KEY_AUTO_EXPENSES, "[]") ?: "[]")
            } catch (_: Exception) {
                JSONArray()
            }
            val pendingArrRaw = try {
                JSONArray(prefs.getString(UberNotificationListenerService.KEY_PENDING_TRIPS, "[]") ?: "[]")
            } catch (_: Exception) {
                JSONArray()
            }

            val autoExpenses = Arguments.createArray()
            for (i in 0 until autoArrRaw.length()) {
                val obj = autoArrRaw.optJSONObject(i) ?: continue
                val map = Arguments.createMap().apply {
                    putString("id", obj.optString("id", ""))
                    putDouble("amount", obj.optDouble("amount", 0.0))
                    putDouble("timestampMs", obj.optLong("timestampMs", 0L).toDouble())
                    putString("dateStr", obj.optString("dateStr", ""))
                    putString("timeStr", obj.optString("timeStr", ""))
                    putString("categoryId", obj.optString("categoryId", "trns"))
                    putString("paymentMethod", obj.optString("paymentMethod", "csh"))
                    putString("note", obj.optString("note", ""))
                }
                autoExpenses.pushMap(map)
            }

            val pendingTrips = Arguments.createArray()
            for (i in 0 until pendingArrRaw.length()) {
                val obj = pendingArrRaw.optJSONObject(i) ?: continue
                val map = Arguments.createMap().apply {
                    putString("id", obj.optString("id", ""))
                    putDouble("timestampMs", obj.optLong("timestampMs", 0L).toDouble())
                    putString("dateStr", obj.optString("dateStr", ""))
                    putString("timeStr", obj.optString("timeStr", ""))
                }
                pendingTrips.pushMap(map)
            }

            val result = Arguments.createMap().apply {
                putArray("autoExpenses", autoExpenses)
                putArray("pendingTrips", pendingTrips)
            }
            promise.resolve(result)
        } catch (_: Exception) {
            val empty = Arguments.createMap().apply {
                putArray("autoExpenses", Arguments.createArray())
                putArray("pendingTrips", Arguments.createArray())
            }
            promise.resolve(empty)
        }
    }

    @ReactMethod
    fun consumeUberAutoExpenses(ids: ReadableArray, promise: Promise) {
        try {
            val toRemove = mutableSetOf<String>()
            for (i in 0 until ids.size()) {
                val id = ids.getString(i)
                if (!id.isNullOrBlank()) toRemove.add(id)
            }
            val prefs = reactContext.getSharedPreferences(
                UberNotificationListenerService.PREFS_NAME,
                Context.MODE_PRIVATE
            )
            val arr = try {
                JSONArray(prefs.getString(UberNotificationListenerService.KEY_AUTO_EXPENSES, "[]") ?: "[]")
            } catch (_: Exception) {
                JSONArray()
            }
            val kept = JSONArray()
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                val id = obj.optString("id", "")
                if (!toRemove.contains(id)) kept.put(obj)
            }
            prefs.edit().putString(UberNotificationListenerService.KEY_AUTO_EXPENSES, kept.toString()).apply()
            promise.resolve(true)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun removeUberPendingTrip(tripId: String, promise: Promise) {
        try {
            val prefs = reactContext.getSharedPreferences(
                UberNotificationListenerService.PREFS_NAME,
                Context.MODE_PRIVATE
            )
            val arr = try {
                JSONArray(prefs.getString(UberNotificationListenerService.KEY_PENDING_TRIPS, "[]") ?: "[]")
            } catch (_: Exception) {
                JSONArray()
            }
            val kept = JSONArray()
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                if (obj.optString("id", "") != tripId) kept.put(obj)
            }
            prefs.edit().putString(UberNotificationListenerService.KEY_PENDING_TRIPS, kept.toString()).apply()
            if (kept.length() == 0) {
                UberNotificationListenerService.cancelQuietNotification(reactContext)
            }
            promise.resolve(true)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun clearUberPendingNotification(promise: Promise) {
        try {
            UberNotificationListenerService.cancelQuietNotification(reactContext)
            promise.resolve(true)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun finishAndRemoveTask() {
        UiThreadUtil.runOnUiThread {
            val activity = reactApplicationContext.currentActivity
            try {
                if (activity != null) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                        activity.finishAndRemoveTask()
                    } else {
                        activity.finish()
                    }
                }
            } catch (_: Exception) {
                try {
                    activity?.finish()
                } catch (_: Exception) {
                }
            }
        }
    }

    private fun destroyRecognizer() {
        try {
            speechRecognizer?.stopListening()
            speechRecognizer?.destroy()
        } catch (_: Exception) {
        } finally {
            speechRecognizer = null
        }
    }

    override fun invalidate() {
        super.invalidate()
        stopSirenInternal()
        UiThreadUtil.runOnUiThread {
            isSessionActive = false
            sessionId += 1
            cancelPendingTimers()
            destroyRecognizer()
            stopSamsungTtsInternal()
            try { samsungTts?.shutdown() } catch (_: Exception) {}
            samsungTts = null
            samsungTtsReady = false
            stopGoogleTtsInternal()
            try { googleTts?.shutdown() } catch (_: Exception) {}
            googleTts = null
            googleTtsReady = false
            stopDefaultTtsInternal()
            try { defaultTts?.shutdown() } catch (_: Exception) {}
            defaultTts = null
            defaultTtsReady = false
        }
    }
}
