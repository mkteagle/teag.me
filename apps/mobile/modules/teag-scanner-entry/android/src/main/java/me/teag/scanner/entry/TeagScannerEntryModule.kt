package me.teag.scanner.entry

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.SystemClock
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.concurrent.atomic.AtomicReference

private data class LockedScan(val value: String, val timestamp: Long)

internal object ScannerEntry {
  private val pendingScan = AtomicReference<LockedScan?>(null)

  fun intent(context: Context): Intent? = context.packageManager
    .getLaunchIntentForPackage(context.packageName)
    ?.setAction(Intent.ACTION_VIEW)
    ?.setData(Uri.parse("teagme-scanner://scan"))

  fun open(context: Context, value: String?) {
    pendingScan.set(value?.let { LockedScan(it, SystemClock.elapsedRealtime()) })
    intent(context)?.let { context.startActivity(it) }
  }

  fun take(): Map<String, String>? {
    val scan = pendingScan.getAndSet(null) ?: return null
    if (SystemClock.elapsedRealtime() - scan.timestamp > 30_000) return null
    return mapOf("kind" to "scan", "value" to scan.value)
  }
}

class TeagScannerEntryModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("TeagScannerEntry")
    Function("customChallenge") { Challenge.custom(requireNotNull(appContext.reactContext)) }
    Function("challengeDay") { Challenge.day(requireNotNull(appContext.reactContext)) }
    Function("challengeAllowed") { Challenge.allowed(requireNotNull(appContext.reactContext)) }
    AsyncFunction("initializeChallenge") { Challenge.initialize(requireNotNull(appContext.reactContext)) }
    Function("challengeEnabled") { Challenge.enabled(requireNotNull(appContext.reactContext)) }
    AsyncFunction("setChallengeEnabled") { enabled: Boolean -> Challenge.setEnabled(requireNotNull(appContext.reactContext), enabled) }
    AsyncFunction("challengeImage") { text: String -> Challenge.image(requireNotNull(appContext.reactContext), text) }
    Function("takePendingEntry") { ScannerEntry.take() }
  }
}
