// DesignTrace for macOS.
//
// A small menu-bar app around the DesignTrace engine (cli/designtrace.js, run by
// the Node binary inside this app). While this app is open it records; Quit
// stops everything; opening it again turns it back on.
//
//   - menu-bar icon: open the app screen, open any file's Google Sheet, turn
//     recording off and on, sync now, start at login, quit
//   - one window showing the app screen, which the engine serves on 127.0.0.1
//   - Google sign-in and all outside links open in the normal browser
//
// Nothing here talks to the internet. Only the engine does, and only to Google
// and Figma.

import Cocoa
import WebKit

let enginePort = 47615

func parseJSON(_ data: Data?) -> [String: Any]? {
    guard let data = data, let object = try? JSONSerialization.jsonObject(with: data) else { return nil }
    return object as? [String: Any]
}

final class AppDelegate: NSObject, NSApplicationDelegate, NSMenuDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate {
    /// Only this app and its own window know the key; the engine refuses requests without it.
    private let key = (UUID().uuidString + UUID().uuidString).replacingOccurrences(of: "-", with: "").lowercased()
    private let base = "http://127.0.0.1:\(enginePort)"
    private let logPath = "~/Library/Logs/DesignTrace.log"

    private var statusItem: NSStatusItem?
    private var window: NSWindow?
    private var webView: WKWebView?
    private var engine: Process?
    private var engineInput: Pipe?
    private var timer: Timer?
    private var state: [String: Any] = [:]
    private var engineReady = false
    private var quitting = false
    private var attempts = 0
    private var wantWindow = !CommandLine.arguments.contains("--hidden")

    private func address(_ path: String, _ extra: String = "") -> URL {
        return URL(string: base + path + "?k=" + key + extra)!
    }

    // MARK: start and stop

    func applicationDidFinishLaunching(_ notification: Notification) {
        buildMainMenu()
        buildStatusItem()
        startEngine()
        timer = Timer.scheduledTimer(timeInterval: 0.25, target: self, selector: #selector(waitForEngine), userInfo: nil, repeats: true)
    }

    private func startEngine() {
        guard let resources = Bundle.main.resourceURL else { fail("This copy of DesignTrace is damaged. Download it again."); return }
        let process = Process()
        process.executableURL = resources.appendingPathComponent("node")
        process.arguments = [resources.appendingPathComponent("app/cli/designtrace.js").path]
        var env = ProcessInfo.processInfo.environment
        env["DESIGNTRACE_KEY"] = key
        env["DESIGNTRACE_PORT"] = String(enginePort)
        env["DESIGNTRACE_NATIVE"] = "1"
        env["DESIGNTRACE_APP_PATH"] = Bundle.main.bundlePath
        process.environment = env
        /* the engine watches this pipe: if this app goes away for any reason, the engine stops too */
        let input = Pipe()
        process.standardInput = input
        if let log = openLog() {
            process.standardOutput = log
            process.standardError = log
        }
        process.terminationHandler = { [weak self] finished in
            let code = finished.terminationStatus
            DispatchQueue.main.async { self?.engineStopped(code) }
        }
        do {
            try process.run()
        } catch {
            fail("DesignTrace could not start its engine: " + error.localizedDescription)
            return
        }
        engine = process
        engineInput = input
    }

    /// A fresh log on every start, on this computer only.
    private func openLog() -> FileHandle? {
        let path = NSString(string: logPath).expandingTildeInPath
        let folder = (path as NSString).deletingLastPathComponent
        try? FileManager.default.createDirectory(atPath: folder, withIntermediateDirectories: true)
        FileManager.default.createFile(atPath: path, contents: nil)
        return FileHandle(forWritingAtPath: path)
    }

    @objc private func waitForEngine() {
        if quitting || engineReady { return }
        attempts += 1
        if attempts > 120 {
            fail("DesignTrace did not start. Details are in " + logPath)
            return
        }
        var request = URLRequest(url: URL(string: base + "/api/health")!)
        request.timeoutInterval = 2
        URLSession.shared.dataTask(with: request) { [weak self] data, _, _ in
            let alive = (parseJSON(data)?["app"] as? String) == "designtrace"
            DispatchQueue.main.async { if alive { self?.engineIsReady() } }
        }.resume()
    }

    private func engineIsReady() {
        if engineReady || quitting { return }
        engineReady = true
        timer?.invalidate()
        timer = Timer.scheduledTimer(timeInterval: 5, target: self, selector: #selector(refreshState), userInfo: nil, repeats: true)
        refreshState()
        if wantWindow { showWindow() }
    }

    private func engineStopped(_ code: Int32) {
        if quitting { return }
        engine = nil
        if code == 0 {
            /* "Quit" was pressed on the screen: the engine ended itself, so the app goes too */
            quitting = true
            NSApp.terminate(nil)
            return
        }
        if code == 1 && !engineReady {
            fail("DesignTrace could not start. It may already be running on this computer: look for its icon in the menu bar, or stop the copy running in Terminal. Details are in " + logPath)
        } else {
            fail("The DesignTrace engine stopped unexpectedly. Open DesignTrace again to continue; nothing is lost. Details are in " + logPath)
        }
    }

    func applicationWillTerminate(_ notification: Notification) {
        quitting = true
        timer?.invalidate()
        try? engineInput?.fileHandleForWriting.close()
        if let process = engine, process.isRunning { process.terminate() }
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        return false
    }

    /// Opening the app again while it is running brings its window back.
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        showWindow()
        return true
    }

    // MARK: talking to the engine

    @objc private func refreshState() {
        if quitting || !engineReady { return }
        var request = URLRequest(url: address("/api/state", "&peek=1"))
        request.timeoutInterval = 4
        URLSession.shared.dataTask(with: request) { [weak self] data, _, _ in
            guard let fresh = parseJSON(data) else { return }
            DispatchQueue.main.async { self?.stateArrived(fresh) }
        }.resume()
    }

    private func stateArrived(_ fresh: [String: Any]) {
        state = fresh
        /* off: dimmed, the way macOS shows it for its own icons. A file needs attention: an exclamation mark beside it */
        statusItem?.button?.appearsDisabled = flag("paused")
        statusItem?.button?.title = !flag("paused") && problemCount() > 0 ? " !" : ""
    }

    private func post(_ path: String, _ body: [String: Any], then: @escaping ([String: Any]?) -> Void) {
        var request = URLRequest(url: address(path))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try? JSONSerialization.data(withJSONObject: body)
        request.timeoutInterval = 180
        URLSession.shared.dataTask(with: request) { data, _, _ in
            let reply = parseJSON(data)
            DispatchQueue.main.async { then(reply) }
        }.resume()
    }

    private func files() -> [[String: Any]] {
        return (state["files"] as? [[String: Any]]) ?? []
    }

    private func flag(_ name: String) -> Bool {
        return (state[name] as? Bool) ?? false
    }

    private func isSetUp() -> Bool {
        return flag("client") && flag("google") && flag("figma") && !files().isEmpty
    }

    private func problemCount() -> Int {
        return files().filter { !(($0["problem"] as? String) ?? "").isEmpty }.count
    }

    // MARK: menu-bar icon

    private func buildStatusItem() {
        let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        if let button = item.button {
            if let image = NSImage(named: "MenuBar") {
                image.isTemplate = true
                image.accessibilityDescription = "DesignTrace"
                button.image = image
                button.imagePosition = .imageLeading
            } else {
                button.title = "DT"
            }
            button.toolTip = "DesignTrace"
        }
        let menu = NSMenu()
        menu.delegate = self
        item.menu = menu
        statusItem = item
    }

    private func menuItem(_ title: String, _ action: Selector) -> NSMenuItem {
        let item = NSMenuItem(title: title, action: action, keyEquivalent: "")
        item.target = self
        return item
    }

    func menuNeedsUpdate(_ menu: NSMenu) {
        menu.removeAllItems()
        let list = files()
        let problems = problemCount()
        var headline = "Recording " + String(list.count) + (list.count == 1 ? " Figma file" : " Figma files")
        if !engineReady {
            headline = "Starting…"
        } else if !isSetUp() {
            headline = "Set-up is not finished"
        } else if flag("paused") {
            headline = "DesignTrace is off"
        } else if problems > 0 {
            headline = "Running, but " + String(problems) + (problems == 1 ? " file needs attention" : " files need attention")
        }
        let top = NSMenuItem(title: headline, action: nil, keyEquivalent: "")
        top.isEnabled = false
        menu.addItem(top)
        menu.addItem(NSMenuItem.separator())
        menu.addItem(menuItem(isSetUp() ? "Open DesignTrace…" : "Finish set-up…", #selector(openWindow)))
        for file in list {
            guard let name = file["name"] as? String, let sheet = file["sheetUrl"] as? String else { continue }
            let item = menuItem("Open sheet: " + name, #selector(openSheet(_:)))
            item.representedObject = sheet
            menu.addItem(item)
        }
        menu.addItem(NSMenuItem.separator())
        if isSetUp() {
            menu.addItem(menuItem(flag("paused") ? "Turn on" : "Turn off (pause recording)", #selector(togglePaused)))
            if !flag("paused") { menu.addItem(menuItem("Sync now", #selector(syncNow))) }
        }
        let login = menuItem("Start at login", #selector(toggleStartAtLogin))
        login.state = flag("startAtLogin") ? .on : .off
        menu.addItem(login)
        menu.addItem(NSMenuItem.separator())
        menu.addItem(menuItem("Quit DesignTrace (stops recording)", #selector(quit)))
    }

    @objc private func openWindow() {
        showWindow()
    }

    @objc private func openSheet(_ sender: NSMenuItem) {
        guard let text = sender.representedObject as? String, text.hasPrefix("https://"), let link = URL(string: text) else { return }
        NSWorkspace.shared.open(link)
    }

    @objc private func syncNow() {
        post("/api/sync", [:]) { [weak self] _ in self?.refreshState() }
    }

    @objc private func togglePaused() {
        post("/api/settings", ["paused": !flag("paused")]) { [weak self] _ in self?.refreshState() }
    }

    @objc private func toggleStartAtLogin() {
        post("/api/settings", ["startAtLogin": !flag("startAtLogin")]) { [weak self] reply in
            if let message = reply?["error"] as? String { self?.tell(message) }
            self?.refreshState()
        }
    }

    @objc private func quit() {
        NSApp.terminate(nil)
    }

    // MARK: the window

    private func showWindow() {
        wantWindow = true
        if !engineReady { return }
        if window == nil {
            let frame = NSRect(x: 0, y: 0, width: 1080, height: 820)
            let view = WKWebView(frame: frame, configuration: WKWebViewConfiguration())
            view.navigationDelegate = self
            view.uiDelegate = self
            let made = NSWindow(contentRect: frame, styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
            made.title = "DesignTrace"
            made.appearance = NSAppearance(named: .darkAqua)       /* the screen is dark, so the title bar is too */
            made.backgroundColor = NSColor(srgbRed: 0.106, green: 0.106, blue: 0.106, alpha: 1)
            view.underPageBackgroundColor = made.backgroundColor
            made.isReleasedWhenClosed = false
            made.minSize = NSSize(width: 480, height: 420)
            made.contentView = view
            made.delegate = self
            made.center()
            made.setFrameAutosaveName("DesignTraceWindow")
            window = made
            webView = view
        }
        if webView?.url == nil { webView?.load(URLRequest(url: address("/"))) }
        /* while the window is open the app is a normal app (Dock icon, Edit menu, Cmd+V works) */
        NSApp.setActivationPolicy(.regular)
        NSApp.activate(ignoringOtherApps: true)
        window?.makeKeyAndOrderFront(nil)
    }

    func windowWillClose(_ notification: Notification) {
        /* closing the window does not stop anything: back to a menu-bar icon only */
        NSApp.setActivationPolicy(.accessory)
    }

    private func isOurs(_ link: URL) -> Bool {
        return link.scheme == "http" && link.host == "127.0.0.1" && link.port == enginePort
    }

    /// Google sign-in, the Google Sheets and Figma all open in the person's normal browser.
    private func openOutside(_ link: URL) {
        if link.scheme == "https" || isOurs(link) { NSWorkspace.shared.open(link) }
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let link = navigationAction.request.url else {
            decisionHandler(.cancel)
            return
        }
        if isOurs(link) && navigationAction.targetFrame != nil {
            decisionHandler(.allow)
            return
        }
        decisionHandler(.cancel)
        openOutside(link)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let link = navigationAction.request.url { openOutside(link) }
        return nil
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.load(URLRequest(url: address("/")))
    }

    // MARK: small things

    private func buildMainMenu() {
        let main = NSMenu()
        let appItem = NSMenuItem()
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "Close Window", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        appMenu.addItem(NSMenuItem.separator())
        appMenu.addItem(withTitle: "Quit DesignTrace", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appItem.submenu = appMenu
        main.addItem(appItem)
        let editItem = NSMenuItem()
        let edit = NSMenu(title: "Edit")
        edit.addItem(withTitle: "Undo", action: Selector(("undo:")), keyEquivalent: "z")
        edit.addItem(withTitle: "Redo", action: Selector(("redo:")), keyEquivalent: "Z")
        edit.addItem(NSMenuItem.separator())
        edit.addItem(withTitle: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        edit.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        edit.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        edit.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editItem.submenu = edit
        main.addItem(editItem)
        NSApp.mainMenu = main
    }

    private func tell(_ text: String) {
        NSApp.activate(ignoringOtherApps: true)
        let alert = NSAlert()
        alert.messageText = "DesignTrace"
        alert.informativeText = text
        alert.runModal()
    }

    private func fail(_ text: String) {
        if quitting { return }
        quitting = true
        timer?.invalidate()
        tell(text)
        NSApp.terminate(nil)
    }
}

let application = NSApplication.shared
let delegate = AppDelegate()
application.delegate = delegate
application.setActivationPolicy(.accessory)
application.run()
