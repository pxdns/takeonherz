package net.ada.herz.webgui.components;

import java.util.ArrayList;
import java.util.List;

/**
 * Builder for a <herz-panel> custom element.
 *
 * A panel is a draggable, titled container. Add child HTML strings to it.
 *
 * Usage:
 *   String html = new HerzPanel("settings-panel", "Settings")
 *       .draggable(true)
 *       .child(new HerzButton("btn-close", "Close").toHTML())
 *       .child(new HerzSlider("vol", 0, 100, 50).label("Volume").toHTML())
 *       .toHTML();
 */
public class HerzPanel {

    private final String id;
    private final String title;
    private boolean draggable = true;
    private boolean closeable = true;
    private final List<String> children = new ArrayList<>();

    public HerzPanel(String id, String title) {
        this.id = id;
        this.title = title;
    }

    public HerzPanel draggable(boolean draggable) {
        this.draggable = draggable;
        return this;
    }

    public HerzPanel closeable(boolean closeable) {
        this.closeable = closeable;
        return this;
    }

    public HerzPanel child(String html) {
        children.add(html);
        return this;
    }

    public String toHTML() {
        StringBuilder sb = new StringBuilder();
        sb.append("<herz-panel id=\"").append(id).append("\"")
          .append(" title=\"").append(title).append("\"")
          .append(draggable ? " draggable" : "")
          .append(closeable ? " closeable" : "")
          .append(">");
        for (String child : children) {
            sb.append(child);
        }
        sb.append("</herz-panel>");
        return sb.toString();
    }

    public String getId() { return id; }
}
