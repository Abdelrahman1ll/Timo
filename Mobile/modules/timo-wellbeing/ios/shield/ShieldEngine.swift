// Shared by the app module and the three Screen Time extensions.
// plugins/with-shield-engine.js copies this file into each extension at prebuild: edit it here.
import DeviceActivity
import FamilyControls
import Foundation
import ManagedSettings
import Security

struct ShieldRules: Decodable {
  struct Window: Decodable { let days: [Int]; let start: Int; let end: Int }
  struct Exemption: Decodable { let clientId: String; let localDate: String; let expiresAt: Double }
  struct Rule: Decodable {
    let limitId: String
    let name: String
    let packages: [String]
    let minutes: [String: Int]
    let windows: [Window]
    let allowExceptions: Bool
    let exceptionMinutes: Int
    let maxExceptionsPerDay: Int
    let exceptions: [Exemption]
  }
  struct Focus: Decodable { let endsAt: Double; let packages: [String] }

  let warnPercent: Int
  let notifyWarnings: Bool
  let strings: [String: String]
  let rules: [Rule]
  let focus: Focus?

  func text(_ key: String, name: String = "", minutes: Int = 0) -> String {
    (strings[key] ?? "")
      .replacingOccurrences(of: "{name}", with: name)
      .replacingOccurrences(of: "{minutes}", with: String(minutes))
  }
}

struct GrantedExemption: Codable {
  let clientId: String
  let limitId: String
  let grantedAt: String
  let expiresAt: String
  let expiresAtMs: Double
  let localDate: String
  var collected: Bool
}

struct ShieldTokens {
  var applications = Set<ApplicationToken>()
  var categories = Set<ActivityCategoryToken>()
  var isEmpty: Bool { applications.isEmpty && categories.isEmpty }
}

/// What is blocking the app or category the user is looking at.
struct ShieldReason {
  let rule: ShieldRules.Rule?
  let name: String
  let bodyKey: String
}

enum ShieldEngine {
  static let appGroup = "group.com.timo.app"
  static let selectionPrefix = "ios:selection:"
  private static let shortestInterval: TimeInterval = 15 * 60

  static var defaults: UserDefaults { UserDefaults(suiteName: appGroup) ?? .standard }

  static var enabled: Bool { defaults.bool(forKey: "enabled") }

  static func rules() -> ShieldRules? {
    guard let json = defaults.string(forKey: "rules") else { return nil }
    return try? JSONDecoder().decode(ShieldRules.self, from: Data(json.utf8))
  }

  static func save(rulesJson json: String) throws {
    _ = try JSONDecoder().decode(ShieldRules.self, from: Data(json.utf8))
    defaults.set(json, forKey: "rules")
    apply()
  }

  static func setEnabled(_ value: Bool) {
    defaults.set(value, forKey: "enabled")
    apply()
  }

  // MARK: - Selections

  static func saveSelection(_ selection: FamilyActivitySelection, id: String) throws {
    let data = try JSONEncoder().encode(selection)
    try saveSelectionBackup(data, id: id)
    defaults.set(data, forKey: "selection|\(id)")
  }

  static func selection(id: String) -> FamilyActivitySelection? {
    let key = "selection|\(id)"
    if let data = defaults.data(forKey: key), let selection = try? JSONDecoder().decode(FamilyActivitySelection.self, from: data) {
      return selection
    }
    guard let data = selectionBackup(id: id) else { return nil }
    defaults.set(data, forKey: key)
    return try? JSONDecoder().decode(FamilyActivitySelection.self, from: data)
  }

  private static func selectionBackupQuery(id: String) -> [String: Any] {
    [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: "com.timo.app.family-control-selection",
      kSecAttrAccount as String: id,
    ]
  }

  private static func selectionBackup(id: String) -> Data? {
    var query = selectionBackupQuery(id: id)
    query[kSecReturnData as String] = true
    query[kSecMatchLimit as String] = kSecMatchLimitOne
    var result: CFTypeRef?
    let status = SecItemCopyMatching(query as CFDictionary, &result)
    guard status == errSecSuccess else {
      if status != errSecItemNotFound {
        NSLog("Timo: could not restore Screen Time selection (%d)", status)
      }
      return nil
    }
    return result as? Data
  }

  private static func saveSelectionBackup(_ data: Data, id: String) throws {
    let query = selectionBackupQuery(id: id)
    let attributes = [kSecValueData as String: data]
    var status = SecItemUpdate(query as CFDictionary, attributes as CFDictionary)
    if status == errSecItemNotFound {
      var item = query
      item[kSecValueData as String] = data
      item[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
      status = SecItemAdd(item as CFDictionary, nil)
      if status == errSecDuplicateItem {
        status = SecItemUpdate(query as CFDictionary, attributes as CFDictionary)
      }
    }
    guard status == errSecSuccess else {
      throw NSError(domain: NSOSStatusErrorDomain, code: Int(status), userInfo: [NSLocalizedDescriptionKey: "Could not securely save the Screen Time selection."])
    }
  }

  static func tokens(_ identifiers: [String]) -> ShieldTokens {
    var result = ShieldTokens()
    for identifier in identifiers where identifier.hasPrefix(selectionPrefix) {
      guard let picked = selection(id: String(identifier.dropFirst(selectionPrefix.count))) else { continue }
      result.applications.formUnion(picked.applicationTokens)
      result.categories.formUnion(picked.categoryTokens)
    }
    return result
  }

  // MARK: - Evaluation

  static func localDate(_ date: Date = Date()) -> String {
    let parts = Calendar.current.dateComponents([.year, .month, .day], from: date)
    return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
  }

  /// ISO weekday: Monday is 1.
  static func weekday(_ date: Date = Date()) -> Int {
    (Calendar.current.component(.weekday, from: date) + 5) % 7 + 1
  }

  static func budget(_ rule: ShieldRules.Rule) -> Int? { rule.minutes[String(weekday())] }

  static func inWindow(_ window: ShieldRules.Window, at date: Date = Date()) -> Bool {
    let parts = Calendar.current.dateComponents([.hour, .minute], from: date)
    let minute = (parts.hour ?? 0) * 60 + (parts.minute ?? 0)
    let today = weekday(date)
    if window.start <= window.end {
      return window.days.contains(today) && minute >= window.start && minute < window.end
    }
    let yesterday = today == 1 ? 7 : today - 1
    return (window.days.contains(today) && minute >= window.start)
      || (window.days.contains(yesterday) && minute < window.end)
  }

  static func markSpent(_ limitId: String) { defaults.set(localDate(), forKey: "spent|\(limitId)") }

  static func isSpent(_ rule: ShieldRules.Rule) -> Bool {
    budget(rule) == 0 || (budget(rule) != nil && defaults.string(forKey: "spent|\(rule.limitId)") == localDate())
  }

  private static func exemptions(_ rule: ShieldRules.Rule) -> [(id: String, date: String, expires: Double)] {
    var seen = Set<String>()
    let synced = rule.exceptions.map { ($0.clientId, $0.localDate, $0.expiresAt) }
    let local = granted().filter { $0.limitId == rule.limitId }.map { ($0.clientId, $0.localDate, $0.expiresAtMs) }
    return (synced + local).filter { seen.insert($0.0).inserted }.map { (id: $0.0, date: $0.1, expires: $0.2) }
  }

  static func isExempt(_ rule: ShieldRules.Rule) -> Bool {
    let now = Date().timeIntervalSince1970 * 1000
    return exemptions(rule).contains { $0.expires > now }
  }

  static func exemptionsLeft(_ rule: ShieldRules.Rule) -> Int {
    guard rule.allowExceptions else { return 0 }
    return max(0, rule.maxExceptionsPerDay - exemptions(rule).filter { $0.date == localDate() }.count)
  }

  static func shouldBlock(_ rule: ShieldRules.Rule) -> Bool {
    !isExempt(rule) && (isSpent(rule) || rule.windows.contains { inWindow($0) })
  }

  static func reason(application: ApplicationToken?, category: ActivityCategoryToken?) -> ShieldReason? {
    guard let current = rules() else { return nil }
    func covers(_ identifiers: [String]) -> Bool {
      let set = tokens(identifiers)
      if let application, set.applications.contains(application) { return true }
      if let category, set.categories.contains(category) { return true }
      return false
    }
    if let focus = current.focus, focus.endsAt > Date().timeIntervalSince1970 * 1000, covers(focus.packages) {
      return ShieldReason(rule: nil, name: "", bodyKey: "focusBody")
    }
    guard let rule = current.rules.first(where: { covers($0.packages) && shouldBlock($0) }) else { return nil }
    let scheduled = rule.windows.contains { inWindow($0) }
    return ShieldReason(rule: rule, name: rule.name, bodyKey: scheduled ? "scheduleBody" : "limitBody")
  }

  // MARK: - Shields

  private static func shield(_ name: String, _ set: ShieldTokens?) {
    let store = ManagedSettingsStore(named: ManagedSettingsStore.Name(name))
    guard let set, !set.isEmpty else {
      store.clearAllSettings()
      return
    }
    store.shield.applications = set.applications.isEmpty ? nil : set.applications
    store.shield.applicationCategories = set.categories.isEmpty ? nil : .specific(set.categories)
  }

  static func refreshShields() {
    let current = enabled ? rules() : nil
    var known = Set<String>()
    for rule in current?.rules ?? [] {
      known.insert(rule.limitId)
      shield("limit|\(rule.limitId)", shouldBlock(rule) ? tokens(rule.packages) : nil)
    }
    // Clear shields left behind by limits that no longer exist.
    for id in defaults.stringArray(forKey: "shielded") ?? [] where !known.contains(id) {
      shield("limit|\(id)", nil)
    }
    defaults.set(Array(known), forKey: "shielded")

    // A focus session blocks even when limit monitoring is off.
    let focus = rules()?.focus
    let running = (focus?.endsAt ?? 0) > Date().timeIntervalSince1970 * 1000
    shield("focus", running ? tokens(focus?.packages ?? []) : nil)
  }

  // MARK: - Scheduling

  static func apply() {
    refreshShields()
    let current = rules()
    let signature = scheduleSignature(current)
    // Restarting an activity can reset its usage count, so only do it when the plan changed.
    guard signature != defaults.string(forKey: "signature") else { return }
    defaults.set(signature, forKey: "signature")

    let center = DeviceActivityCenter()
    center.stopMonitoring()
    guard let current else { return }
    if let focus = current.focus {
      reshield("focus", at: Date(timeIntervalSince1970: focus.endsAt / 1000))
    }
    guard enabled else { return }
    for rule in current.rules {
      monitorBudget(rule, warnPercent: current.warnPercent, center: center)
      for (index, window) in rule.windows.enumerated() {
        let schedule = DeviceActivitySchedule(
          intervalStart: DateComponents(hour: window.start / 60, minute: window.start % 60),
          intervalEnd: DateComponents(hour: window.end / 60, minute: window.end % 60),
          repeats: true
        )
        start(center, "window|\(rule.limitId)|\(index)", schedule)
      }
    }
  }

  private static func scheduleSignature(_ current: ShieldRules?) -> String {
    guard let current else { return "none" }
    let rules = current.rules.map { rule in
      let minutes = rule.minutes.sorted { $0.key < $1.key }.map { "\($0.key)=\($0.value)" }.joined(separator: ",")
      let windows = rule.windows.map { "\($0.days)\($0.start)-\($0.end)" }.joined(separator: ",")
      return "\(rule.limitId):\(rule.packages.sorted()):\(minutes):\(windows)"
    }.sorted()
    return "\(enabled)|\(current.warnPercent)|\(current.focus?.endsAt ?? 0)|\(rules)"
  }

  /// One repeating day activity with a threshold per distinct budget; the monitor checks which applies today.
  private static func monitorBudget(_ rule: ShieldRules.Rule, warnPercent: Int, center: DeviceActivityCenter) {
    let set = tokens(rule.packages)
    let budgets = Set(rule.minutes.values).filter { $0 > 0 }
    guard !set.isEmpty, !budgets.isEmpty else { return }
    var events: [DeviceActivityEvent.Name: DeviceActivityEvent] = [:]
    func event(_ minutes: Int) -> DeviceActivityEvent {
      let threshold = DateComponents(minute: minutes)
      if #available(iOS 17.4, *) {
        return DeviceActivityEvent(
          applications: set.applications, categories: set.categories, threshold: threshold, includesPastActivity: true
        )
      }
      return DeviceActivityEvent(applications: set.applications, categories: set.categories, threshold: threshold)
    }
    for minutes in budgets {
      events[DeviceActivityEvent.Name("reach|\(minutes)")] = event(minutes)
      let warning = minutes * warnPercent / 100
      if warning > 0 && warning < minutes {
        events[DeviceActivityEvent.Name("warn|\(minutes)")] = event(warning)
      }
    }
    let day = DeviceActivitySchedule(
      intervalStart: DateComponents(hour: 0, minute: 0),
      intervalEnd: DateComponents(hour: 23, minute: 59),
      repeats: true
    )
    start(center, "day|\(rule.limitId)", day, events)
  }

  /// Wakes the monitor at `date`. Intervals must last 15 minutes, so shorter waits use the end warning.
  static func reshield(_ name: String, at date: Date) {
    let now = Date()
    guard date > now else { return }
    let end = max(date, now.addingTimeInterval(shortestInterval + 60))
    let fields: Set<Calendar.Component> = [.year, .month, .day, .hour, .minute, .second]
    let lead = Int(end.timeIntervalSince(date))
    let schedule = DeviceActivitySchedule(
      intervalStart: Calendar.current.dateComponents(fields, from: now),
      intervalEnd: Calendar.current.dateComponents(fields, from: end),
      repeats: false,
      warningTime: lead > 0 ? DateComponents(minute: lead / 60, second: lead % 60) : nil
    )
    start(DeviceActivityCenter(), "until|\(name)", schedule)
  }

  private static func start(
    _ center: DeviceActivityCenter,
    _ name: String,
    _ schedule: DeviceActivitySchedule,
    _ events: [DeviceActivityEvent.Name: DeviceActivityEvent] = [:]
  ) {
    do {
      try center.startMonitoring(DeviceActivityName(name), during: schedule, events: events)
    } catch {
      // The system caps the number of activities and refuses very short windows.
      NSLog("Timo: could not monitor %@: %@", name, error.localizedDescription)
    }
  }

  // MARK: - Exceptions granted on the shield

  static func granted() -> [GrantedExemption] {
    guard let data = defaults.data(forKey: "granted") else { return [] }
    return (try? JSONDecoder().decode([GrantedExemption].self, from: data)) ?? []
  }

  private static func saveGranted(_ list: [GrantedExemption]) {
    defaults.set(try? JSONEncoder().encode(list), forKey: "granted")
  }

  static func grant(_ rule: ShieldRules.Rule) {
    guard exemptionsLeft(rule) > 0 else { return }
    let now = Date()
    let until = now.addingTimeInterval(Double(rule.exceptionMinutes) * 60)
    let formatter = ISO8601DateFormatter()
    formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    let today = localDate()
    let kept = granted().filter { $0.localDate == today || !$0.collected }
    saveGranted(kept + [
      GrantedExemption(
        clientId: UUID().uuidString.lowercased(),
        limitId: rule.limitId,
        grantedAt: formatter.string(from: now),
        expiresAt: formatter.string(from: until),
        expiresAtMs: until.timeIntervalSince1970 * 1000,
        localDate: today,
        collected: false
      )
    ])
    refreshShields()
    reshield("limit|\(rule.limitId)", at: until)
  }

  static func drain() -> [[String: String]] {
    let all = granted()
    let result = all.filter { !$0.collected }.map {
      [
        "clientId": $0.clientId, "limitId": $0.limitId, "grantedAt": $0.grantedAt,
        "expiresAt": $0.expiresAt, "localDate": $0.localDate,
      ]
    }
    saveGranted(all.map { var item = $0; item.collected = true; return item })
    return result
  }
}
