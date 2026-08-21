import AppKit
import Foundation
import WebKit

private let appURL = URL(string: "http://127.0.0.1:3000/")!
private let serviceLabel = "top.lantian.lanji.local"

final class LanjiNavigationDelegate: NSObject, WKNavigationDelegate {
    var onNavigationFinished: ((URL?) -> Void)?

    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.cancel)
            return
        }

        if url.host == "localhost" || url.host == "127.0.0.1" || url.scheme == "about" {
            decisionHandler(.allow)
        } else {
            NSWorkspace.shared.open(url)
            decisionHandler(.cancel)
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        onNavigationFinished?(webView.url)
    }
}

final class LanjiAppDelegate: NSObject, NSApplicationDelegate {
    private var window: NSWindow?
    private var webView: WKWebView?
    private let navigationDelegate = LanjiNavigationDelegate()
    private var didRequestServiceStart = false

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.regular)
        navigationDelegate.onNavigationFinished = { url in
            guard url?.host == "127.0.0.1" else { return }
            UserDefaults.standard.set(url?.absoluteString, forKey: "lastSuccessfulURL")
            UserDefaults.standard.set(Date(), forKey: "lastSuccessfulLoad")
        }
        configureMainMenu()
        configureWindow()
        showLaunchScreen()
        loadAppWhenReady(remainingAttempts: 24)
        showWindow()
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        false
    }

    func applicationShouldHandleReopen(
        _ sender: NSApplication,
        hasVisibleWindows flag: Bool
    ) -> Bool {
        showWindow()
        showLaunchScreen()
        loadAppWhenReady(remainingAttempts: 24)
        return true
    }

    @objc private func reloadPage() {
        showWindow()
        loadAppWhenReady(remainingAttempts: 24)
    }

    @objc private func openInBrowser() {
        NSWorkspace.shared.open(appURL)
    }

    private func configureMainMenu() {
        let mainMenu = NSMenu()

        let appItem = NSMenuItem()
        mainMenu.addItem(appItem)
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "关于岚迹", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        appMenu.addItem(NSMenuItem.separator())
        appMenu.addItem(withTitle: "退出岚迹", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appItem.submenu = appMenu

        let viewItem = NSMenuItem()
        mainMenu.addItem(viewItem)
        let viewMenu = NSMenu(title: "显示")
        viewMenu.addItem(withTitle: "重新载入", action: #selector(reloadPage), keyEquivalent: "r")
        viewMenu.addItem(withTitle: "在浏览器中打开", action: #selector(openInBrowser), keyEquivalent: "o")
        viewItem.submenu = viewMenu

        NSApp.mainMenu = mainMenu
    }

    private func configureWindow() {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()

        let appWebView = WKWebView(frame: .zero, configuration: configuration)
        appWebView.navigationDelegate = navigationDelegate
        webView = appWebView

        let appWindow = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 1280, height: 820),
            styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView],
            backing: .buffered,
            defer: false
        )
        appWindow.title = "岚迹"
        appWindow.titleVisibility = .hidden
        appWindow.titlebarAppearsTransparent = true
        appWindow.minSize = NSSize(width: 900, height: 640)
        appWindow.isReleasedWhenClosed = false
        appWindow.center()
        appWindow.contentView = appWebView
        window = appWindow
    }

    private func showWindow() {
        window?.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    private func showLaunchScreen(message: String = "正在打开你的本地工作台…") {
        let page = """
        <!doctype html>
        <html lang="zh-CN">
        <meta charset="utf-8">
        <meta name="color-scheme" content="light">
        <style>
          html,body{height:100%;margin:0;background:#fff;color:#171717;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif}
          main{height:100%;display:grid;place-items:center;text-align:center}
          div{display:grid;gap:14px}
          strong{font-family:"Songti SC",STSong,serif;font-size:34px;font-weight:500;letter-spacing:.08em}
          p{margin:0;color:#777;font-size:13px}
        </style>
        <main><div><strong>岚迹</strong><p>\(message)</p></div></main>
        </html>
        """
        webView?.loadHTMLString(page, baseURL: nil)
    }

    private func loadAppWhenReady(remainingAttempts: Int) {
        var request = URLRequest(url: appURL)
        request.timeoutInterval = 1
        request.cachePolicy = .reloadIgnoringLocalCacheData

        URLSession.shared.dataTask(with: request) { [weak self] _, response, _ in
            guard let self else { return }
            let ready = (response as? HTTPURLResponse)?.statusCode == 200
            DispatchQueue.main.async {
                if ready {
                    self.webView?.load(URLRequest(url: appURL))
                    return
                }

                if !self.didRequestServiceStart {
                    self.didRequestServiceStart = true
                    self.startLocalService()
                }

                if remainingAttempts > 0 {
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
                        self.loadAppWhenReady(remainingAttempts: remainingAttempts - 1)
                    }
                } else {
                    self.showLaunchScreen(message: "本地服务未启动，请按提示完成安装")
                    self.showServiceError()
                }
            }
        }.resume()
    }

    private func startLocalService() {
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/bin/launchctl")
        process.arguments = [
            "kickstart",
            "gui/\(getuid())/\(serviceLabel)",
        ]
        try? process.run()
    }

    private func showServiceError() {
        let alert = NSAlert()
        alert.messageText = "岚迹本地服务未能启动"
        alert.informativeText = "请先在项目目录运行 npm run local:install，然后重新打开岚迹。"
        alert.alertStyle = .warning
        alert.addButton(withTitle: "知道了")
        alert.runModal()
    }
}

@main
enum LanjiApplication {
    static func main() {
        let application = NSApplication.shared
        let delegate = LanjiAppDelegate()
        application.delegate = delegate
        application.run()
    }
}
