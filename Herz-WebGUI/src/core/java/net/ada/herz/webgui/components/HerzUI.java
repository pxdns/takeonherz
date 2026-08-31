package net.ada.herz.webgui.components;

import net.ada.herz.webgui.IWebGUI;
import net.ada.herz.webgui.IWebGUIPlatform;
import net.ada.herz.webgui.listener.IWebGUIClickListener;
import net.ada.herz.webgui.listener.IWebGUIGenericListener;

/**
 * High-level helper for building Herz GUI windows using the component library.
 *
 * Example — a settings panel with a slider and a close button:
 *
 *   HerzUI ui = new HerzUI(platform, "my-settings");
 *   ui.bootstrap();   // registers herz-* custom elements (call once per session)
 *
 *   HerzPanel panel = new HerzPanel("panel-settings", "Settings")
 *       .child(new HerzSlider("vol", 0f, 100f, 50f).label("Volume").toHTML())
 *       .child(new HerzButton("btn-close", "Close").variant("danger").toHTML());
 *
 *   ui.window(panel)
 *     .onClick("btn-close", e -> ui.close())
 *     .onEvent("vol", "change", e -> System.out.println("volume changed"))
 *     .show();
 */
public class HerzUI {

    private final IWebGUIPlatform platform;
    private final String windowId;

    private IWebGUI bootstrapGUI;
    private IWebGUI windowGUI;

    public HerzUI(IWebGUIPlatform platform, String windowId) {
        this.platform = platform;
        this.windowId = windowId;
    }

    /**
     * Inject the custom element definitions into the page.
     * Safe to call multiple times — the JS guards against double-registration.
     */
    public HerzUI bootstrap() {
        bootstrapGUI = platform.generateGUIObject(windowId + "-hz-components");
        bootstrapGUI.setHTMLComponent("")
                    .setCSSComponent(HerzComponents.CSS)
                    .setJSComponent(HerzComponents.JS);
        bootstrapGUI.flush();
        platform.addGUI(bootstrapGUI);
        return this;
    }

    /**
     * Build a GUI window from a HerzPanel.
     * Call onClick / onEvent before show() to wire up listeners.
     */
    public HerzUI window(HerzPanel panel) {
        windowGUI = platform.generateGUIObject(windowId);
        windowGUI.setHTMLComponent(panel.toHTML())
                 .setCSSComponent("")
                 .setJSComponent("");
        windowGUI.flush();
        return this;
    }

    /**
     * Build a GUI window from raw HTML (for custom layouts).
     */
    public HerzUI window(String html) {
        windowGUI = platform.generateGUIObject(windowId);
        windowGUI.setHTMLComponent(html)
                 .setCSSComponent("")
                 .setJSComponent("");
        windowGUI.flush();
        return this;
    }

    public HerzUI onClick(String elementId, IWebGUIClickListener listener) {
        platform.addClickListener(elementId, listener);
        return this;
    }

    public HerzUI onEvent(String elementId, String type, IWebGUIGenericListener listener) {
        platform.addEventListener(elementId, type, listener);
        return this;
    }

    public HerzUI show() {
        if (windowGUI != null) platform.addGUI(windowGUI);
        return this;
    }

    public void close() {
        if (windowGUI != null) platform.removeWindow(windowGUI);
    }

    public IWebGUI getWindowGUI() {
        return windowGUI;
    }
}
