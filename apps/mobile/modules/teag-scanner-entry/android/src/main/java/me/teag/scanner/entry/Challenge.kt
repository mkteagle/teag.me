package me.teag.scanner.entry

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import com.google.firebase.messaging.FirebaseMessaging
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.qrcode.QRCodeWriter
import java.io.File
import java.util.Calendar
import java.util.concurrent.TimeUnit

internal object Challenge {
  const val TOPIC = "scanner-android-challenge"
  private const val CHANNEL = "qr-challenge"
  private const val ID = 1401
  private const val DAYS = 14
  private fun prefs(context: Context) = context.getSharedPreferences(CHANNEL, Context.MODE_PRIVATE)
  private fun manager(context: Context) = context.getSystemService(NotificationManager::class.java)

  fun allowed(context: Context): Boolean {
    val notifications = manager(context)
    if (!notifications.areNotificationsEnabled()) return false
    if (Build.VERSION.SDK_INT >= 26) {
      notifications.createNotificationChannel(
        NotificationChannel(CHANNEL, "Daily QR challenge", NotificationManager.IMPORTANCE_DEFAULT)
      )
      return notifications.getNotificationChannel(CHANNEL)?.importance != NotificationManager.IMPORTANCE_NONE
    }
    return true
  }

  // Day one starts on first launch. Subsequent challenges unlock at local noon.
  private fun deadline(start: Long, days: Int) = Calendar.getInstance().apply {
    timeInMillis = start
    add(Calendar.DATE, days)
    set(Calendar.HOUR_OF_DAY, 12)
    set(Calendar.MINUTE, 0)
    set(Calendar.SECOND, 0)
    set(Calendar.MILLISECOND, 0)
  }.timeInMillis

  fun day(context: Context): Int {
    val start = prefs(context).getLong("start", 0L)
    if (start == 0L) return 0
    val now = System.currentTimeMillis()
    return (1..DAYS).firstOrNull { now < deadline(start, it) } ?: 0
  }

  @Synchronized
  fun initialize(context: Context): Boolean {
    val state = prefs(context)
    if (state.contains("start")) {
      syncTopic(context)
      return false
    }
    state.edit().putLong("start", System.currentTimeMillis()).apply()
    if (allowed(context)) setEnabled(context, true)
    return true
  }

  fun enabled(context: Context) = prefs(context).getBoolean("enabled", false)

  @Synchronized
  fun setEnabled(context: Context, enabled: Boolean): Boolean {
    val state = prefs(context)
    if (!enabled) {
      state.edit().putBoolean("enabled", false).apply()
      WorkManager.getInstance(context).cancelUniqueWork(CHANNEL)
      manager(context).cancel(ID)
      syncTopic(context)
      return false
    }
    val current = day(context)
    if (current == 0 || !allowed(context)) return false
    val start = state.getLong("start", 0L)
    val jobs = (current..DAYS).map { day ->
      val delay = if (day == current) 0L else deadline(start, day - 1) - System.currentTimeMillis()
      OneTimeWorkRequestBuilder<ChallengeWorker>()
        .setInputData(workDataOf("start" to start, "day" to day))
        .setInitialDelay(delay, TimeUnit.MILLISECONDS)
        .build()
    }
    state.edit().putBoolean("enabled", true).apply()
    WorkManager.getInstance(context).enqueueUniqueWork(CHANNEL, ExistingWorkPolicy.REPLACE, jobs)
    syncTopic(context)
    return true
  }

  @Synchronized
  fun syncTopic(context: Context, tokenChanged: Boolean = false) {
    val state = prefs(context)
    val subscribe = enabled(context) && day(context) > 0 && allowed(context)
    val messaging = FirebaseMessaging.getInstance()
    if (subscribe && (tokenChanged || !state.getBoolean("subscribed", false))) {
      messaging.isAutoInitEnabled = true
      messaging.subscribeToTopic(TOPIC).addOnSuccessListener {
        state.edit().putBoolean("subscribed", true).apply()
        if (!enabled(context)) syncTopic(context)
      }
    } else if (!subscribe && state.getBoolean("subscribed", false)) {
      messaging.isAutoInitEnabled = false
      messaging.unsubscribeFromTopic(TOPIC).addOnSuccessListener {
        state.edit().remove("subscribed").apply()
        if (enabled(context) && day(context) > 0 && allowed(context)) syncTopic(context)
      }
    }
  }

  fun custom(context: Context): Map<String, String>? {
    val state = prefs(context)
    if (day(context) != state.getInt("customDay", -1)) return null
    return mapOf("question" to (state.getString("question", null) ?: return null),
      "answer" to (state.getString("answer", null) ?: return null))
  }

  @Synchronized
  fun receive(context: Context, data: Map<String, String>) {
    val state = prefs(context)
    val number = day(context)
    if (!enabled(context) || number == 0 || !allowed(context)) {
      syncTopic(context)
      return
    }
    val issued = data["issuedAt"]?.toLongOrNull() ?: return
    if (issued <= state.getLong("issuedAt", 0L)) return
    val title = data["title"]?.takeIf { it.length in 1..60 } ?: return
    val body = data["body"]?.takeIf { it.length in 1..140 } ?: return
    val question = data["question"]?.takeIf { it.length in 1..240 } ?: return
    val answer = data["answer"]?.takeIf { it.length in 1..180 } ?: return
    state.edit().putInt("customDay", number).putString("question", question)
      .putString("answer", answer).putLong("issuedAt", issued).apply()
    notifyChallenge(context, state.getLong("start", 0L), number, title, body)
  }

  @Synchronized
  fun deliver(context: Context, start: Long, number: Int) {
    val state = prefs(context)
    if (!enabled(context) || start != state.getLong("start", 0L) || number != day(context) ||
      number <= state.getInt("sent", 0) || !allowed(context)) return
    notifyChallenge(context, start, number, "Mystery QR • Day $number of $DAYS", "Scan today’s code to uncover a riddle.")
  }

  private fun notifyChallenge(context: Context, start: Long, number: Int, title: String, body: String) {
    val state = prefs(context)
    val intent = ScannerEntry.intent(context)?.setData(Uri.parse("teagme-scanner://challenge")) ?: return
    val tap = PendingIntent.getActivity(context, ID, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    val notification = NotificationCompat.Builder(context, CHANNEL)
      .setSmallIcon(R.drawable.ic_teag_scan)
      .setContentTitle(title)
      .setContentText(body)
      .setStyle(NotificationCompat.BigTextStyle().bigText(body))
      .setContentIntent(tap)
      .setTimeoutAfter((deadline(start, number) - System.currentTimeMillis()).coerceAtLeast(1))
      .setAutoCancel(true)
      .build()
    try {
      manager(context).notify(ID, notification)
      state.edit().putInt("sent", number).apply()
    } catch (_: SecurityException) {
      // Permission can be revoked between the check and delivery.
    }
  }

  fun image(context: Context, text: String): String {
    val size = 512
    val matrix = QRCodeWriter().encode(text, BarcodeFormat.QR_CODE, size, size, mapOf(EncodeHintType.CHARACTER_SET to "UTF-8"))
    val pixels = IntArray(size * size) { if (matrix[it % size, it / size]) Color.BLACK else Color.WHITE }
    val bitmap = Bitmap.createBitmap(pixels, size, size, Bitmap.Config.ARGB_8888)
    val file = File(context.cacheDir, "challenge-${text.hashCode()}.png")
    file.outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
    return Uri.fromFile(file).toString()
  }
}

class ChallengeWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
  override fun doWork(): Result {
    Challenge.deliver(applicationContext, inputData.getLong("start", -1L), inputData.getInt("day", -1))
    return Result.success()
  }
}
