package net.ada.herz.webgui.components;

/**
 * Builder for a <herz-slider> custom element.
 *
 * Usage:
 *   String html = new HerzSlider("vol-slider", 0, 100, 50)
 *       .step(5)
 *       .label("Volume")
 *       .toHTML();
 *
 * Read the current value via:
 *   IWebGUIPlatform.getValueFromInputElement("vol-slider")
 *
 * React to changes via:
 *   IWebGUIPlatform.addEventListener("vol-slider", "change", e -> { ... })
 */
public class HerzSlider {

    private final String id;
    private final float min;
    private final float max;
    private final float value;
    private float step = 1f;
    private String label = "";

    public HerzSlider(String id, float min, float max, float value) {
        this.id = id;
        this.min = min;
        this.max = max;
        this.value = value;
    }

    public HerzSlider step(float step) {
        this.step = step;
        return this;
    }

    public HerzSlider label(String label) {
        this.label = label;
        return this;
    }

    public String toHTML() {
        String labelAttr = label.isEmpty() ? "" : " label=\"" + label + "\"";
        return "<herz-slider id=\"" + id + "\""
                + " min=\"" + min + "\""
                + " max=\"" + max + "\""
                + " value=\"" + value + "\""
                + " step=\"" + step + "\""
                + labelAttr
                + "></herz-slider>";
    }

    public String getId() { return id; }
}
