package net.ada.herz.webgui;

public class WebGUIAPI {
    private static IWebGUIPlatform platform;

    public static IWebGUIPlatform getAPI() {
        return platform;
    }
}
