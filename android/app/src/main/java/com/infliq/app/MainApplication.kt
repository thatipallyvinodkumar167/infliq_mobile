package com.infliq.app

import android.app.Application
import android.content.res.Configuration

import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.ReactPackage
import com.facebook.react.ReactHost
import com.facebook.react.common.ReleaseLevel
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint

import expo.modules.ApplicationLifecycleDispatcher
import expo.modules.ExpoReactHostFactory

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    ExpoReactHostFactory.getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          // add(MyReactNativePackage())
        }
    )
  }

  override fun onCreate() {
    super.onCreate()
    try {
      val appCls = Class.forName("com.google.firebase.FirebaseApp")
      val apps = appCls.getMethod("getApps", android.content.Context::class.java).invoke(null, this) as? List<*>
      if (apps.isNullOrEmpty()) {
        val builderCls = Class.forName("com.google.firebase.FirebaseOptions\$Builder")
        val builder = builderCls.getDeclaredConstructor().newInstance()
        builderCls.getMethod("setApplicationId", String::class.java).invoke(builder, "1:000000000000:android:0000000000000000")
        builderCls.getMethod("setApiKey", String::class.java).invoke(builder, "local-dev-placeholder")
        builderCls.getMethod("setProjectId", String::class.java).invoke(builder, "infliq-local-dev")
        val options = builderCls.getMethod("build").invoke(builder)
        val optionsCls = Class.forName("com.google.firebase.FirebaseOptions")
        appCls.getMethod("initializeApp", android.content.Context::class.java, optionsCls).invoke(null, this, options)
      }
    } catch (_: Throwable) {
      // Ignore if Firebase SDK is not present
    }
    DefaultNewArchitectureEntryPoint.releaseLevel = try {
      ReleaseLevel.valueOf(BuildConfig.REACT_NATIVE_RELEASE_LEVEL.uppercase())
    } catch (e: IllegalArgumentException) {
      ReleaseLevel.STABLE
    }
    loadReactNative(this)
    ApplicationLifecycleDispatcher.onApplicationCreate(this)
  }

  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    ApplicationLifecycleDispatcher.onConfigurationChanged(this, newConfig)
  }
}
