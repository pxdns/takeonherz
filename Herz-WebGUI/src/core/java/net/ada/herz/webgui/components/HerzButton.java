package net.ada.herz.webgui.components;

/**
 * Builder for a <herz-button> custom element.
 *
 * Usage:
 *   String html = new HerzButton("btn-quit", "Quit")
 *       .variant("danger")
 *       .toHTML();
 *
 * Wire up interaction via IWebGUIPlatform.addClickListener("btn-quit", ...).
 */
public class HerzButton {

    private final String id;
    private final String label;
    private String variant = "default";   // "default" | "primary" | "danger"
    private boolean disabled = false;

    public HerzButton(String id, String label) {
        this.id = id;
        this.label = label;
    }

    public HerzButton variant(String variant) {
        this.variant = variant;
        return this;
    }

    public HerzButton disabled(boolean disabled) {
        this.disabled = disabled;
        return this;
    }

    public String toHTML() {
        String disabledAttr = disabled ? " disabled" : "";
        return "<herz-button id=\"" + id + "\" variant=\"" + variant + "\"" + disabledAttr + ">"
                + label
                + "</herz-button>";
    }

    public String getId() { return id; }
}
