import UIKit
import Capacitor

/// Contrôleur de l'app : la page web en plein écran, avec par-dessus une vraie barre de titre et une vraie
/// barre d'onglets iOS (effet verre sur iOS 26). Les écrans restent en web ; la page pilote les barres
/// par le module `NativeChrome` (apps/web/src/native/chrome.ts).
class AppViewController: CAPBridgeViewController {
    let navBar = UINavigationBar()
    /// Fond flouté derrière la barre de titre (et la barre d'état), visible une fois le grand titre défilé :
    /// une UINavigationBar seule n'a pas de fond sous iOS 26, faute de vue défilante à suivre.
    let navBackground = UIVisualEffectView(effect: UIBlurEffect(style: .systemChromeMaterial))
    let tabBar = UITabBar()
    private let navItem = UINavigationItem(title: "")
    private weak var chromePlugin: NativeChromePlugin?
    private var tabsVisible = false
    private var titleVisible = false

    override func capacitorDidLoad() {
        let plugin = NativeChromePlugin()
        chromePlugin = plugin
        bridge?.registerPluginInstance(plugin)
    }

    override func viewDidLoad() {
        super.viewDidLoad()

        // Barre de titre : transparente en haut de page (le grand titre web est visible), floutée une fois défilée.
        navBar.translatesAutoresizingMaskIntoConstraints = false
        navBar.items = [navItem]
        navBar.delegate = self
        setCompact(false)
        navBar.isHidden = true
        navBackground.translatesAutoresizingMaskIntoConstraints = false
        navBackground.isUserInteractionEnabled = false
        navBackground.alpha = 0
        view.addSubview(navBackground)
        view.addSubview(navBar)

        // Barre d'onglets.
        tabBar.translatesAutoresizingMaskIntoConstraints = false
        tabBar.delegate = self
        tabBar.isHidden = true
        view.addSubview(tabBar)

        NSLayoutConstraint.activate([
            navBar.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            navBackground.topAnchor.constraint(equalTo: view.topAnchor),
            navBackground.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            navBackground.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            navBackground.bottomAnchor.constraint(equalTo: navBar.bottomAnchor),
            navBar.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            navBar.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            tabBar.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            tabBar.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            tabBar.trailingAnchor.constraint(equalTo: view.trailingAnchor),
        ])
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        reportLayout()
    }

    /// Hauteurs occupées en haut et en bas, en points CSS : la page s'en sert comme marges.
    func layoutInfo() -> [String: Any] {
        let top = titleVisible ? navBar.frame.maxY : view.safeAreaInsets.top
        let bottom = tabsVisible ? view.bounds.height - tabBar.frame.minY : view.safeAreaInsets.bottom
        return ["top": Double(top), "bottom": Double(bottom), "tabs": tabsVisible, "titleBar": titleVisible]
    }

    private var lastLayout: [String: Double] = [:]
    func reportLayout() {
        let info = layoutInfo()
        let key = ["top": info["top"] as? Double ?? 0, "bottom": info["bottom"] as? Double ?? 0]
        guard key != lastLayout else { return }
        lastLayout = key
        chromePlugin?.notifyListeners("layout", data: info)
    }

    // MARK: Onglets

    private let symbols = ["house", "person.3", "calendar", "bubble.left.and.bubble.right", "ellipsis"]
    private let selectedSymbols = ["house.fill", "person.3.fill", "calendar", "bubble.left.and.bubble.right.fill", "ellipsis"]

    func setTabs(labels: [String], selected: Int, visible: Bool) {
        if tabBar.items?.map({ $0.title ?? "" }) != labels {
            tabBar.items = labels.enumerated().map { index, label in
                let item = UITabBarItem(
                    title: label,
                    image: UIImage(systemName: symbols[index % symbols.count]),
                    selectedImage: UIImage(systemName: selectedSymbols[index % selectedSymbols.count])
                )
                item.tag = index
                return item
            }
        }
        let items = tabBar.items ?? []
        tabBar.selectedItem = selected >= 0 && selected < items.count ? items[selected] : nil
        tabsVisible = visible
        tabBar.isHidden = !visible
        view.setNeedsLayout()
        view.layoutIfNeeded()
        reportLayout()
    }

    // MARK: Barre de titre

    func setTitleBar(title: String, back: String?, compact: Bool, visible: Bool) {
        titleVisible = visible
        navBar.isHidden = !visible
        navItem.title = compact ? title : ""
        if let back {
            let button = UIBarButtonItem(
                image: UIImage(systemName: "chevron.backward"),
                style: .plain,
                target: self,
                action: #selector(backTapped)
            )
            button.accessibilityLabel = back
            navItem.leftBarButtonItem = button
        } else {
            navItem.leftBarButtonItem = nil
        }
        setCompact(compact)
        let backgroundAlpha: CGFloat = visible && compact ? 1 : 0
        if navBackground.alpha != backgroundAlpha {
            UIView.animate(withDuration: 0.2) { self.navBackground.alpha = backgroundAlpha }
        }
        view.setNeedsLayout()
        view.layoutIfNeeded()
        reportLayout()
    }

    private func setCompact(_ compact: Bool) {
        let appearance = UINavigationBarAppearance()
        if compact {
            appearance.configureWithDefaultBackground()
        } else {
            appearance.configureWithTransparentBackground()
        }
        navBar.standardAppearance = appearance
        navBar.scrollEdgeAppearance = appearance
        navBar.compactAppearance = appearance
    }

    @objc private func backTapped() {
        chromePlugin?.notifyListeners("back", data: [:])
    }
}

extension AppViewController: UITabBarDelegate {
    func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) {
        UISelectionFeedbackGenerator().selectionChanged()
        chromePlugin?.notifyListeners("tab", data: ["index": item.tag])
    }
}

extension AppViewController: UINavigationBarDelegate {
    func position(for bar: UIBarPositioning) -> UIBarPosition {
        .topAttached
    }
}

/// Module appelé par la page (apps/web/src/native/chrome.ts).
@objc(NativeChromePlugin)
public class NativeChromePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NativeChromePlugin"
    public let jsName = "NativeChrome"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setTabs", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setTitleBar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getLayout", returnType: CAPPluginReturnPromise),
    ]

    private var controller: AppViewController? {
        bridge?.viewController as? AppViewController
    }

    @objc func setTabs(_ call: CAPPluginCall) {
        let labels = call.getArray("labels", String.self) ?? []
        let selected = call.getInt("selected") ?? -1
        let visible = call.getBool("visible") ?? true
        DispatchQueue.main.async {
            self.controller?.setTabs(labels: labels, selected: selected, visible: visible)
            call.resolve(self.controller?.layoutInfo() ?? [:])
        }
    }

    @objc func setTitleBar(_ call: CAPPluginCall) {
        let title = call.getString("title") ?? ""
        let back = call.getString("back")
        let compact = call.getBool("compact") ?? false
        let visible = call.getBool("visible") ?? true
        DispatchQueue.main.async {
            self.controller?.setTitleBar(title: title, back: back, compact: compact, visible: visible)
            call.resolve(self.controller?.layoutInfo() ?? [:])
        }
    }

    @objc func getLayout(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve(self.controller?.layoutInfo() ?? [:])
        }
    }
}
