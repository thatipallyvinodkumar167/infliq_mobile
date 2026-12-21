package com.infliq.screenshotprotection

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.Promise
import android.view.WindowManager
import androidx.appcompat.app.AppCompatActivity

class ScreenshotProtectionModule : Module() {
  override fun definition() = ModuleDefinition {
    name("ScreenshotProtection")

    asyncFunction("enableSecureMode") { promise: Promise ->
      try {
        val activity = appContext.currentActivity as? AppCompatActivity
        activity?.runOnUiThread {
          activity.window.setFlags(
            WindowManager.LayoutParams.FLAG_SECURE,
            WindowManager.LayoutParams.FLAG_SECURE
          )
          promise.resolve("Screenshot protection enabled")
        }
      } catch (e: Exception) {
        promise.reject("ENABLE_ERROR", e.message, e)
      }
    }

    asyncFunction("disableSecureMode") { promise: Promise ->
      try {
        val activity = appContext.currentActivity as? AppCompatActivity
        activity?.runOnUiThread {
          activity.window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
          promise.resolve("Screenshot protection disabled")
        }
      } catch (e: Exception) {
        promise.reject("DISABLE_ERROR", e.message, e)
      }
    }

    asyncFunction("isSecureModeEnabled") { promise: Promise ->
      try {
        val activity = appContext.currentActivity as? AppCompatActivity
        val isSecure = activity?.window?.attributes?.flags?.and(
          WindowManager.LayoutParams.FLAG_SECURE
        ) != 0
        promise.resolve(isSecure)
      } catch (e: Exception) {
        promise.reject("CHECK_ERROR", e.message, e)
      }
    }
  }
} 