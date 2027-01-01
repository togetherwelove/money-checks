import Foundation

// Expo persists invocations in UserDefaults. Keep notification text out of that queue.
enum PaymentNoticeStore {
  static let action = "preparePaymentEntry"
  private static let bindingKey = "paymentNotifications.binding"
  private static let directoryName = "PaymentNotifications"
  private static let retention: TimeInterval = 24 * 60 * 60
  private static let lock = NSLock()

  private static var directory: URL {
    URL.applicationSupportDirectory.appendingPathComponent(directoryName, isDirectory: true)
  }

  private static var binding: [String: Any]? {
    UserDefaults.standard.dictionary(forKey: bindingKey)
  }

  static func isLinked(_ token: String) -> Bool {
    lock.withLock { binding?["token"] as? String == token }
  }

  static func configure(token: String, sources: [String: String], rules: [String: String] = [:]) {
    lock.withLock {
      if token.isEmpty || binding?["token"] as? String != token {
        if binding != nil { PaymentAlert.clear(before: Date()) }
        UserDefaults.standard.removeObject(forKey: bindingKey)
        purge(all: true)
      }
      if !token.isEmpty {
        if binding?["sources"] as? [String: String] != sources || binding?["rules"] as? [String: String] != rules {
          UserDefaults.standard.set(["token": token, "sources": sources, "rules": rules], forKey: bindingKey)
        }
        purge(all: false)
      }
    }
  }

  static func enqueue(app: String, text: String) throws -> (token: String, id: String, kind: PaymentNoticeFilter.Kind)? {
    try lock.withLock {
      let name = app.lowercased().replacingOccurrences(of: #"[\s._-]"#, with: "", options: .regularExpression)
      guard let binding, let token = binding["token"] as? String,
            let sources = binding["sources"] as? [String: String],
            let source = sources[name], !source.isEmpty else { return nil }
      let rules = binding["rules"] as? [String: String] ?? [:]
      guard let notice = PaymentNoticeFilter.candidate(text, source: source, rules: rules) else { return nil }

      var folder = directory
      try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      try folder.setResourceValues(values)
      purge(all: false)

      let id = UUID().uuidString
      let data = try JSONEncoder().encode([
        "token": token, "source": source, "text": notice.text, "kind": notice.kind.rawValue
      ])
      try data.write(to: folder.appendingPathComponent(id),
                     options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
      return (token, id, notice.kind)
    }
  }

  static func read(token: String, id: String) throws -> [String: String]? {
    try lock.withLock {
      guard UUID(uuidString: id) != nil, binding?["token"] as? String == token else { return nil }
      let file = directory.appendingPathComponent(id)
      do {
        let record = try JSONDecoder().decode([String: String].self, from: Data(contentsOf: file))
        return record["token"] == token ? record : nil
      } catch CocoaError.fileReadNoSuchFile {
        return nil
      }
    }
  }

  static func remove(id: String) throws {
    guard UUID(uuidString: id) != nil else { return }
    try lock.withLock {
      do {
        try FileManager.default.removeItem(at: directory.appendingPathComponent(id))
      } catch CocoaError.fileNoSuchFile { }
    }
  }

  private static func purge(all: Bool) {
    let files = try? FileManager.default.contentsOfDirectory(
      at: directory, includingPropertiesForKeys: [.creationDateKey])
    let cutoff = Date().addingTimeInterval(-retention)
    for file in files ?? [] where UUID(uuidString: file.lastPathComponent) != nil {
      let created = try? file.resourceValues(forKeys: [.creationDateKey]).creationDate
      if all || (created ?? .distantFuture) < cutoff {
        try? FileManager.default.removeItem(at: file)
      }
    }
  }
}
