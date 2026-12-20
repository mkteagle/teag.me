package me.teag.scanner.entry

import android.Manifest
import android.app.KeyguardManager
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.view.WindowManager
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.annotation.OptIn
import androidx.camera.core.CameraSelector
import androidx.camera.core.ExperimentalGetImage
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.google.mlkit.vision.barcode.BarcodeScannerOptions
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.common.InputImage

class LockedScannerActivity : ComponentActivity() {
  private val scanner by lazy {
    BarcodeScanning.getClient(
      BarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_QR_CODE).build()
    )
  }
  private val cameraExecutor by lazy { ContextCompat.getMainExecutor(this) }
  private lateinit var hint: TextView
  private lateinit var openButton: Button
  private var analysis: ImageAnalysis? = null
  private var value: String? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    window.addFlags(WindowManager.LayoutParams.FLAG_SECURE or WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

    val preview = PreviewView(this).apply { implementationMode = PreviewView.ImplementationMode.COMPATIBLE }
    val panel = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      setBackgroundColor(0xdd16191c.toInt())
    }
    hint = TextView(this).apply {
      setText(R.string.teag_locked_hint)
      setTextColor(Color.WHITE)
      textSize = 16f
      gravity = Gravity.CENTER
      accessibilityLiveRegion = TextView.ACCESSIBILITY_LIVE_REGION_POLITE
    }
    openButton = Button(this).apply {
      setText(R.string.teag_locked_open)
      setTextColor(Color.BLACK)
      backgroundTintList = ColorStateList.valueOf(0xfff5c531.toInt())
      setOnClickListener { unlockToOpen() }
    }
    panel.addView(hint)
    panel.addView(openButton)
    val screen = FrameLayout(this).apply {
      setBackgroundColor(Color.BLACK)
      addView(preview, FrameLayout.LayoutParams(-1, -1))
      addView(panel, FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM))
    }
    val padding = (16 * resources.displayMetrics.density).toInt()
    ViewCompat.setOnApplyWindowInsetsListener(panel) { view, insets ->
      val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
      view.setPadding(padding + bars.left, padding, padding + bars.right, padding + bars.bottom)
      insets
    }
    setContentView(screen)

    if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
      startCamera(preview)
    } else {
      hint.setText(R.string.teag_locked_unavailable)
    }
  }

  private fun startCamera(preview: PreviewView) {
    val provider = ProcessCameraProvider.getInstance(this)
    provider.addListener({
      if (isFinishing || isDestroyed) return@addListener
      try {
        val cameraPreview = Preview.Builder().build().apply { surfaceProvider = preview.surfaceProvider }
        val frames = ImageAnalysis.Builder().setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST).build()
        provider.get().bindToLifecycle(this, CameraSelector.DEFAULT_BACK_CAMERA, cameraPreview, frames)
        analysis = frames
        frames.setAnalyzer(cameraExecutor, ::readFrame)
      } catch (_: Exception) {
        hint.setText(R.string.teag_locked_unavailable)
      }
    }, cameraExecutor)
  }

  @OptIn(ExperimentalGetImage::class)
  private fun readFrame(frame: ImageProxy) {
    val image = frame.image
    if (image == null || value != null || isDestroyed) {
      frame.close()
      return
    }
    scanner.process(InputImage.fromMediaImage(image, frame.imageInfo.rotationDegrees))
      .addOnCompleteListener(cameraExecutor) { task ->
        frame.close()
        if (isFinishing || isDestroyed || value != null || !task.isSuccessful) return@addOnCompleteListener
        val result = task.result.firstOrNull()?.rawValue
        if (result.isNullOrEmpty() || result.toByteArray().size > 8_192) return@addOnCompleteListener

        value = result
        analysis?.clearAnalyzer()
        hint.setText(R.string.teag_locked_found)
        openButton.setText(R.string.teag_locked_preview)
      }
  }

  private fun unlockToOpen() {
    val keyguard = getSystemService(KeyguardManager::class.java)
    if (!keyguard.isKeyguardLocked) {
      openApp()
      return
    }
    openButton.isEnabled = false
    keyguard.requestDismissKeyguard(this, object : KeyguardManager.KeyguardDismissCallback() {
      override fun onDismissSucceeded() = openApp()
      override fun onDismissCancelled() { openButton.isEnabled = true }
      override fun onDismissError() { openButton.isEnabled = true }
    })
  }

  private fun openApp() {
    if (isFinishing || isDestroyed) return
    ScannerEntry.open(this, value)
    finishAndRemoveTask()
  }

  override fun onDestroy() {
    analysis?.clearAnalyzer()
    if (analysis != null) scanner.close()
    super.onDestroy()
  }
}
