internal import ExpoAppIntents
internal import ExpoModulesCore

/// Registered Expo inline module that wires app-target App Intents code to expo-app-intents.
/// Do not change the name of this class.
final class AppIntentsSetup: Module {
  public func definition() -> ExpoModulesCore.ModuleDefinition {
    Name("AppIntentsSetup")
    Constant("supportsBankTransfers") { true }

    Function("configurePayments") { (token: String, sources: [String: String]) in
      PaymentNoticeStore.configure(token: token, sources: sources)
    }
    Function("configurePaymentRules") { (token: String, sources: [String: String], rules: [String: String]) in
      PaymentNoticeStore.configure(token: token, sources: sources, rules: rules)
    }
    Function("readPayment") { (token: String, id: String) -> [String: String]? in
      try PaymentNoticeStore.read(token: token, id: id)
    }
    Function("forgetPayment") { (id: String) in
      try PaymentNoticeStore.remove(id: id)
    }
  }
}
