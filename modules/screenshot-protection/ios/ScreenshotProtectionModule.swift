import ExpoModulesCore
import UIKit

public class ScreenshotProtectionModule: Module {
  private var screenshotObserver: NSObjectProtocol?
  
  public func definition() -> ModuleDefinition {
    Name("ScreenshotProtection")
    
    AsyncFunction("enableScreenshotDetection") { (promise: Promise) in
      DispatchQueue.main.async {
        self.screenshotObserver = NotificationCenter.default.addObserver(
          forName: UIApplication.userDidTakeScreenshotNotification,
          object: nil,
          queue: .main
        ) { _ in
          // Send event to React Native
          self.sendEvent("onScreenshotDetected", [
            "timestamp": Date().timeIntervalSince1970,
            "platform": "ios"
          ])
        }
        promise.resolve("Screenshot detection enabled")
      }
    }
    
    AsyncFunction("disableScreenshotDetection") { (promise: Promise) in
      DispatchQueue.main.async {
        if let observer = self.screenshotObserver {
          NotificationCenter.default.removeObserver(observer)
          self.screenshotObserver = nil
        }
        promise.resolve("Screenshot detection disabled")
      }
    }
    
    AsyncFunction("isScreenshotDetectionEnabled") { (promise: Promise) in
      promise.resolve(self.screenshotObserver != nil)
    }
    
    // Blur the app when it goes to background to prevent screenshots in app switcher
    AsyncFunction("enableBackgroundBlur") { (promise: Promise) in
      DispatchQueue.main.async {
        guard let window = UIApplication.shared.windows.first else {
          promise.reject("WINDOW_ERROR", "Could not find main window")
          return
        }
        
        // Add blur effect when app goes to background
        NotificationCenter.default.addObserver(
          forName: UIApplication.willResignActiveNotification,
          object: nil,
          queue: .main
        ) { _ in
          let blurEffect = UIBlurEffect(style: .light)
          let blurView = UIVisualEffectView(effect: blurEffect)
          blurView.frame = window.bounds
          blurView.tag = 999 // Tag for easy removal
          window.addSubview(blurView)
        }
        
        NotificationCenter.default.addObserver(
          forName: UIApplication.didBecomeActiveNotification,
          object: nil,
          queue: .main
        ) { _ in
          window.subviews.filter { $0.tag == 999 }.forEach { $0.removeFromSuperview() }
        }
        
        promise.resolve("Background blur enabled")
      }
    }
    
    Events("onScreenshotDetected")
  }
} 