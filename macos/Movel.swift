import AppKit

final class Launcher: NSObject, NSApplicationDelegate, NSWindowDelegate {
    let home = FileManager.default.homeDirectoryForCurrentUser
    let address = URL(string: "http://localhost:3000")!
    let status = NSTextField(wrappingLabelWithString: "Starting Movel…")
    let openButton = NSButton(title: "Open Movel", target: nil, action: nil)
    let backupButton = NSButton(title: "Backup Database…", target: nil, action: nil)
    let restoreButton = NSButton(title: "Restore Database…", target: nil, action: nil)
    var window: NSWindow!
    var server: Process?
    var maintenance: Process?
    var pendingRestore: URL?
    var quitting = false
    var logURL: URL { support.appendingPathComponent("logs/launcher.log") }
    var support: URL { home.appendingPathComponent("Library/Application Support/Movel") }
    var script: URL? {
        guard let file = Bundle.main.url(forResource: "project", withExtension: "txt"),
              let project = try? String(contentsOf: file, encoding: .utf8) else { return nil }
        return URL(fileURLWithPath: project.trimmingCharacters(in: .newlines))
            .appendingPathComponent("macos/movel.sh")
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        installMenu()
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 490, height: 240),
                          styleMask: [.titled, .closable, .miniaturizable],
                          backing: .buffered, defer: false)
        window.title = "Movel"
        window.delegate = self
        let title = NSTextField(labelWithString: "Movel")
        title.font = .systemFont(ofSize: 28, weight: .semibold)
        let credit = NSTextField(labelWithString: "Created by Mehar Singh Kapoor")
        credit.textColor = .secondaryLabelColor
        openButton.target = self
        openButton.action = #selector(openBrowser)
        openButton.keyEquivalent = "\r"
        backupButton.target = self
        backupButton.action = #selector(chooseBackup)
        restoreButton.target = self
        restoreButton.action = #selector(chooseRestore)
        let logButton = NSButton(title: "Show Logs", target: self, action: #selector(openLogs))
        let buttons = NSStackView(views: [openButton, backupButton, restoreButton, logButton])
        let stack = NSStackView(views: [title, status, buttons, credit])
        stack.orientation = .vertical
        stack.alignment = .leading
        stack.spacing = 16
        stack.translatesAutoresizingMaskIntoConstraints = false
        let container = NSView()
        window.contentView = container
        container.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: container.leadingAnchor, constant: 23),
            stack.trailingAnchor.constraint(equalTo: container.trailingAnchor, constant: -23),
            stack.centerYAnchor.constraint(equalTo: container.centerYAnchor),
            status.widthAnchor.constraint(equalTo: stack.widthAnchor)
        ])
        window.center()
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        start()
    }

    func installMenu() {
        let menu = NSMenu()
        let appItem = NSMenuItem()
        menu.addItem(appItem)
        let appMenu = NSMenu()
        appItem.submenu = appMenu
        let show = appMenu.addItem(withTitle: "Open Movel", action: #selector(openBrowser), keyEquivalent: "o")
        show.target = self
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Quit Movel", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        NSApp.mainMenu = menu
    }

    func setStatus(_ message: String, ready: Bool = false) {
        status.stringValue = message
        openButton.isEnabled = ready
        backupButton.isEnabled = ready
        restoreButton.isEnabled = ready
    }

    func run(_ arguments: [String], output: Pipe? = nil, finished: @escaping (Int32) -> Void) throws -> Process {
        guard let script = script, FileManager.default.isExecutableFile(atPath: script.path) else {
            throw NSError(domain: "Movel", code: 1, userInfo: [
                NSLocalizedDescriptionKey: "The Movel checkout moved. Run macos/install.sh from its new location."
            ])
        }
        try FileManager.default.createDirectory(at: logURL.deletingLastPathComponent(),
                                                withIntermediateDirectories: true,
                                                attributes: [.posixPermissions: 0o700])
        if !FileManager.default.fileExists(atPath: logURL.path) {
            FileManager.default.createFile(atPath: logURL.path, contents: nil, attributes: [.posixPermissions: 0o600])
        }
        let log = try FileHandle(forWritingTo: logURL)
        try log.seekToEnd()
        let process = Process()
        process.executableURL = script
        process.arguments = arguments
        process.standardOutput = output ?? log
        process.standardError = log
        process.terminationHandler = { process in
            DispatchQueue.main.async { finished(process.terminationStatus) }
        }
        try process.run()
        return process
    }

    func start(autoOpen: Bool = true) {
        setStatus("Starting Movel. The first launch or an update may take a few minutes.")
        let output = Pipe()
        output.fileHandleForReading.readabilityHandler = { [weak self] handle in
            let data = handle.availableData
            if data.isEmpty {
                handle.readabilityHandler = nil
            } else {
                DispatchQueue.main.async {
                    guard let self, self.server?.isRunning == true,
                          String(decoding: data, as: UTF8.self).contains("READY") else { return }
                    self.setStatus("Movel is running. Quit this launcher to stop its services.", ready: true)
                    if autoOpen { self.openBrowser() }
                }
            }
        }
        do {
            server = try run(["start"], output: output) { [weak self] code in
                guard let self else { return }
                self.server = nil
                if self.quitting {
                    NSApp.reply(toApplicationShouldTerminate: true)
                } else if let file = self.pendingRestore {
                    self.pendingRestore = nil
                    self.runMaintenance("restore", file: file)
                } else {
                    self.setStatus("Movel stopped (exit \(code)). See launcher.log for details, then reopen Movel.")
                    self.showError("Movel stopped", self.lastLogLine())
                }
            }
        } catch {
            setStatus(error.localizedDescription)
            showError("Could not start Movel", error.localizedDescription)
        }
    }

    @objc func openBrowser() {
        guard openButton.isEnabled else { return }
        NSWorkspace.shared.open(address)
    }

    @objc func openLogs() { NSWorkspace.shared.open(logURL.deletingLastPathComponent()) }

    @objc func chooseBackup() {
        let panel = NSSavePanel()
        panel.title = "Backup Movel Database"
        let date = ISO8601DateFormatter().string(from: Date()).replacingOccurrences(of: ":", with: "-")
        panel.nameFieldStringValue = "Movel-\(date).dump"
        if panel.runModal() == .OK, let file = panel.url { runMaintenance("backup", file: file) }
    }

    @objc func chooseRestore() {
        let panel = NSOpenPanel()
        panel.title = "Select a Movel database backup"
        panel.canChooseDirectories = false
        if panel.runModal() != .OK { return }
        guard let file = panel.url else { return }
        let alert = NSAlert()
        alert.messageText = "Restore this database backup?"
        alert.informativeText = "The backup will replace the saved account data in Movel. Movel makes a copy of the current database before restoring."
        alert.addButton(withTitle: "Cancel")
        alert.addButton(withTitle: "Restore")
        if alert.runModal() != .alertSecondButtonReturn { return }
        setStatus("Stopping Movel for the restore…")
        pendingRestore = file
        server?.terminate()
    }

    func runMaintenance(_ operation: String, file: URL) {
        setStatus(operation == "backup" ? "Backing up the database…" : "Restoring the database…")
        do {
            maintenance = try run([operation, file.path]) { [weak self] code in
                guard let self else { return }
                self.maintenance = nil
                if code != 0 {
                    self.showError("Database \(operation) failed", self.lastLogLine())
                }
                if operation == "restore" {
                    self.start(autoOpen: false)
                    if code == 0 {
                        let alert = NSAlert()
                        alert.messageText = "Database restored"
                        alert.informativeText = "A copy of the previous database is in Library/Application Support/Movel/backups."
                        alert.runModal()
                    }
                } else {
                    self.setStatus(code == 0 ? "Database backup saved." : "Backup failed. Movel is still running.",
                                   ready: self.server?.isRunning == true)
                }
            }
        } catch {
            showError("Database \(operation) failed", error.localizedDescription)
            if operation == "restore" { start(autoOpen: false) }
            else { setStatus("Backup failed. Movel is still running.", ready: server?.isRunning == true) }
        }
    }

    func lastLogLine() -> String {
        guard let log = try? FileHandle(forReadingFrom: logURL),
              let end = try? log.seekToEnd() else { return "Open the Logs folder for details." }
        try? log.seek(toOffset: end > 4096 ? end - 4096 : 0)
        let text = String(decoding: log.readDataToEndOfFile(), as: UTF8.self)
        return text.split(whereSeparator: \.isNewline).last.map(String.init) ?? "Open the Logs folder for details."
    }

    func showError(_ title: String, _ message: String) {
        let alert = NSAlert()
        alert.alertStyle = .warning
        alert.messageText = title
        alert.informativeText = message
        alert.runModal()
    }

    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        if maintenance?.isRunning == true {
            showError("A database operation is running", "Wait until the operation finishes before quitting.")
            return .terminateCancel
        }
        guard let server else { return .terminateNow }
        quitting = true
        setStatus("Stopping Movel…")
        if server.isRunning { server.terminate() }
        return .terminateLater
    }

    func windowShouldClose(_ sender: NSWindow) -> Bool {
        NSApp.terminate(nil)
        return false
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        window.makeKeyAndOrderFront(nil)
        return true
    }
}

let application = NSApplication.shared
let launcher = Launcher()
application.delegate = launcher
application.setActivationPolicy(.regular)
application.run()
