import ExpoModulesCore
import FamilyControls
import ManagedSettings
import SwiftUI

public class TimoWellbeingModule: Module {
  /// Its own store, so clearing the app shields never lifts the removal lock.
  private let removalGuard = ManagedSettingsStore(named: ManagedSettingsStore.Name("removalGuard"))

  public func definition() -> ModuleDefinition {
    Name("TimoWellbeing")

    AsyncFunction("getCapabilities") { () -> [String: Bool] in
      let approved = AuthorizationCenter.shared.authorizationStatus == .approved
      // iOS has no separate overlay, alarm or battery permission for shields.
      return [
        "usageAccess": approved,
        "overlay": approved,
        "exactAlarms": true,
        "batteryUnrestricted": true,
        "monitoring": ShieldEngine.enabled,
        "deviceAdmin": false,
        "deviceOwner": false,
        "uninstallBlocked": approved && self.removalGuard.application.denyAppRemoval == true,
        "servicesProtected": false,
        "wholePhoneLimitActive": false,
        "guard": false,
      ]
    }

    AsyncFunction("requestPermission") { (kind: String) async throws in
      if kind == "usageAccess" {
        try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
      }
      if kind == "removalGuard" {
        // A parent in Family Sharing has to approve this, so the child can't withdraw it alone.
        try await AuthorizationCenter.shared.requestAuthorization(for: .child)
        // iOS can't protect one app: this stops every app on the phone from being deleted.
        self.removalGuard.application.denyAppRemoval = true
      }
    }

    // The server has accepted the parent's password.
    AsyncFunction("removeWithParentApproval") {
      self.removalGuard.application.denyAppRemoval = nil
    }

    AsyncFunction("setRules") { (json: String) throws in
      try ShieldEngine.save(rulesJson: json)
    }

    AsyncFunction("setMonitoring") { (enabled: Bool) in
      ShieldEngine.setEnabled(enabled)
    }

    AsyncFunction("drainExceptions") { () -> [[String: String]] in
      ShieldEngine.drain()
    }

    AsyncFunction("pickApps") { (selectionId: String, title: String, promise: Promise) in
      guard let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.reject("ERR_NO_VIEW", "There is no screen to present the app picker from.")
        return
      }
      var host: UIViewController?
      let picker = AppPicker(title: title, selection: ShieldEngine.selection(id: selectionId) ?? .init()) { picked in
        host?.dismiss(animated: true)
        host = nil
        guard let picked else {
          promise.resolve(nil)
          return
        }
        do {
          try ShieldEngine.saveSelection(picked, id: selectionId)
          promise.resolve([
            "selectionId": selectionId,
            "applications": picked.applicationTokens.count,
            "categories": picked.categoryTokens.count,
          ] as [String: Any])
        } catch {
          promise.reject("ERR_SAVE_SELECTION", error.localizedDescription)
        }
      }
      let controller = UIHostingController(rootView: picker)
      // Closing only through the buttons guarantees the promise settles.
      controller.isModalInPresentation = true
      host = controller
      presenter.present(controller, animated: true)
    }
    .runOnQueue(.main)
  }
}

private struct AppPicker: View {
  let title: String
  @State var selection: FamilyActivitySelection
  let finish: (FamilyActivitySelection?) -> Void

  var body: some View {
    NavigationView {
      FamilyActivityPicker(selection: $selection)
        .navigationTitle(title)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
          ToolbarItem(placement: .cancellationAction) {
            Button(role: .cancel) { finish(nil) } label: { Image(systemName: "xmark") }
          }
          ToolbarItem(placement: .confirmationAction) {
            Button { finish(selection) } label: { Image(systemName: "checkmark") }
          }
        }
    }
  }
}
