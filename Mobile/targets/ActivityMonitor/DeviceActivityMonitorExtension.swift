import DeviceActivity
import Foundation
import UserNotifications

class DeviceActivityMonitorExtension: DeviceActivityMonitor {
  override func intervalDidStart(for activity: DeviceActivityName) {
    super.intervalDidStart(for: activity)
    ShieldEngine.refreshShields()
  }

  override func intervalDidEnd(for activity: DeviceActivityName) {
    super.intervalDidEnd(for: activity)
    ShieldEngine.refreshShields()
  }

  override func intervalWillEndWarning(for activity: DeviceActivityName) {
    super.intervalWillEndWarning(for: activity)
    ShieldEngine.refreshShields()
  }

  override func eventDidReachThreshold(_ event: DeviceActivityEvent.Name, activity: DeviceActivityName) {
    super.eventDidReachThreshold(event, activity: activity)
    let name = activity.rawValue.split(separator: "|").map(String.init)
    let parts = event.rawValue.split(separator: "|").map(String.init)
    guard name.count == 2, name[0] == "day", parts.count == 2, let minutes = Int(parts[1]),
          let rules = ShieldEngine.rules(),
          let rule = rules.rules.first(where: { $0.limitId == name[1] }),
          ShieldEngine.budget(rule) == minutes
    else { return }

    if parts[0] == "reach" {
      ShieldEngine.markSpent(rule.limitId)
      ShieldEngine.refreshShields()
      if rules.notifyWarnings {
        notify(event.rawValue, rules.text("reachedTitle"), rules.text("limitBody", name: rule.name))
      }
    } else if rules.notifyWarnings {
      let left = minutes - minutes * rules.warnPercent / 100
      notify(event.rawValue, rules.text("warningTitle"), rules.text("warningBody", name: rule.name, minutes: left))
    }
  }

  private func notify(_ id: String, _ title: String, _ body: String) {
    let content = UNMutableNotificationContent()
    content.title = title
    content.body = body
    content.sound = .default
    UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: id, content: content, trigger: nil))
  }
}
