import ManagedSettings

class ShieldActionExtension: ShieldActionDelegate {
  override func handle(
    action: ShieldAction, for application: ApplicationToken,
    completionHandler: @escaping (ShieldActionResponse) -> Void
  ) {
    respond(action, ShieldEngine.reason(application: application, category: nil), completionHandler)
  }

  override func handle(
    action: ShieldAction, for category: ActivityCategoryToken,
    completionHandler: @escaping (ShieldActionResponse) -> Void
  ) {
    respond(action, ShieldEngine.reason(application: nil, category: category), completionHandler)
  }

  private func respond(
    _ action: ShieldAction, _ reason: ShieldReason?, _ completion: @escaping (ShieldActionResponse) -> Void
  ) {
    guard action == .secondaryButtonPressed, let rule = reason?.rule else {
      completion(.close)
      return
    }
    ShieldEngine.grant(rule)
    completion(.defer)
  }
}
