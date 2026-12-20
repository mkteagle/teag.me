package me.teag.scanner.entry

import android.app.PendingIntent
import android.content.Intent
import android.os.Build
import android.service.quicksettings.TileService

class ScannerTileService : TileService() {
  override fun onClick() {
    when {
      !isLocked -> openScanner()
      Build.VERSION.SDK_INT < Build.VERSION_CODES.O_MR1 -> unlockAndRun { openScanner() }
      else -> startActivity(Intent(this, LockedScannerActivity::class.java)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK))
    }
  }

  @Suppress("DEPRECATION")
  private fun openScanner() {
    val intent = ScannerEntry.intent(this) ?: return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startActivityAndCollapse(PendingIntent.getActivity(this, 0, intent, PendingIntent.FLAG_IMMUTABLE))
    } else {
      startActivityAndCollapse(intent)
    }
  }
}
