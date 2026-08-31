package net.ada.herz.webgui;

import net.ada.herz.webgui.impl.JSWebGUIPlatform;

public class WebGUIAPI {
    private static IWebGUIPlatform platform;

    public static IWebGUIPlatform getAPI() {
        return platform;
    }

    public WebGUIAPI() {
        platform = new JSWebGUIPlatform();
    }
}
