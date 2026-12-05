import ManagedSettings
import ManagedSettingsUI
import UIKit

class ShieldConfigurationExtension: ShieldConfigurationDataSource {
  override func configuration(shielding application: Application) -> ShieldConfiguration {
    make(ShieldEngine.reason(application: application.token, category: nil), name: application.localizedDisplayName)
  }

  override func configuration(shielding application: Application, in category: ActivityCategory) -> ShieldConfiguration {
    make(ShieldEngine.reason(application: application.token, category: category.token), name: application.localizedDisplayName)
  }

  private func make(_ reason: ShieldReason?, name: String?) -> ShieldConfiguration {
    guard let reason, let rules = ShieldEngine.rules() else { return ShieldConfiguration() }
    let label = reason.name.isEmpty ? (name ?? "") : reason.name
    let iris = UIColor(red: 75 / 255, green: 77 / 255, blue: 237 / 255, alpha: 1)
    var extra: ShieldConfiguration.Label?
    if let rule = reason.rule, ShieldEngine.exemptionsLeft(rule) > 0 {
      extra = .init(text: rules.text("allowMore", minutes: rule.exceptionMinutes), color: .white)
    }
    return ShieldConfiguration(
      backgroundColor: UIColor(red: 43 / 255, green: 45 / 255, blue: 119 / 255, alpha: 1),
      title: .init(text: rules.text("blockedTitle", name: label), color: .white),
      subtitle: .init(text: rules.text(reason.bodyKey, name: label), color: .white),
      primaryButtonLabel: .init(text: rules.text("goHome"), color: iris),
      primaryButtonBackgroundColor: .white,
      secondaryButtonLabel: extra
    )
  }
}
