package net.ada.herz.webgui.components;

/**
 * Provides the JS and CSS that register <herz-button>, <herz-slider>,
 * and <herz-panel> as browser custom elements.
 *
 * Inject this once into your WebGUI context before using any herz-* elements:
 *
 *   IWebGUI gui = platform.generateGUIObject("herz-components");
 *   gui.setJSComponent(HerzComponents.JS)
 *      .setCSSComponent(HerzComponents.CSS)
 *      .setHTMLComponent("")
 *      .flush();
 *   platform.addGUI(gui);
 */
public final class HerzComponents {

    private HerzComponents() {}

    public static final String CSS =
        ":root {" +
        "  --hz-bg: #1a1a1a;" +
        "  --hz-fg: #e0e0e0;" +
        "  --hz-accent: #5a9fd4;" +
        "  --hz-accent-hover: #7ab8e8;" +
        "  --hz-danger: #c0392b;" +
        "  --hz-danger-hover: #e74c3c;" +
        "  --hz-border: rgba(255,255,255,0.15);" +
        "  --hz-radius: 4px;" +
        "  --hz-font: 'Segoe UI', system-ui, sans-serif;" +
        "}" +
        "herz-button, herz-slider, herz-panel { display: block; }";

    public static final String JS =
        "(function() {" +
        "  if (customElements.get('herz-button')) return;" +

        // ---- herz-button ----
        "  class HerzButton extends HTMLElement {" +
        "    constructor() {" +
        "      super();" +
        "      this.attachShadow({ mode: 'open' });" +
        "    }" +
        "    connectedCallback() { this._render(); }" +
        "    static get observedAttributes() { return ['variant','disabled']; }" +
        "    attributeChangedCallback() { this._render(); }" +
        "    _render() {" +
        "      const variant = this.getAttribute('variant') || 'default';" +
        "      const disabled = this.hasAttribute('disabled');" +
        "      const accentVar = variant === 'danger' ? 'var(--hz-danger)' :" +
        "                        variant === 'primary' ? 'var(--hz-accent)' : 'rgba(255,255,255,0.12)';" +
        "      const hoverVar  = variant === 'danger' ? 'var(--hz-danger-hover)' :" +
        "                        variant === 'primary' ? 'var(--hz-accent-hover)' : 'rgba(255,255,255,0.2)';" +
        "      this.shadowRoot.innerHTML = `" +
        "        <style>" +
        "          :host { display: inline-block; }" +
        "          button {" +
        "            background: ${accentVar};" +
        "            color: var(--hz-fg, #e0e0e0);" +
        "            border: 1px solid var(--hz-border, rgba(255,255,255,0.15));" +
        "            border-radius: var(--hz-radius, 4px);" +
        "            font-family: var(--hz-font, sans-serif);" +
        "            font-size: 13px;" +
        "            padding: 6px 14px;" +
        "            cursor: pointer;" +
        "            transition: background 0.15s;" +
        "            opacity: ${disabled ? '0.45' : '1'};" +
        "            pointer-events: ${disabled ? 'none' : 'auto'};" +
        "          }" +
        "          button:hover { background: ${hoverVar}; }" +
        "        </style>" +
        "        <button part='button'><slot></slot></button>" +
        "      `;" +
        "      this.shadowRoot.querySelector('button').addEventListener('click', (e) => {" +
        "        if (!this.hasAttribute('disabled')) {" +
        "          this.dispatchEvent(new CustomEvent('hz-click', { bubbles: true, composed: true }));" +
        "        }" +
        "      });" +
        "    }" +
        "  }" +
        "  customElements.define('herz-button', HerzButton);" +

        // ---- herz-slider ----
        "  class HerzSlider extends HTMLElement {" +
        "    constructor() {" +
        "      super();" +
        "      this.attachShadow({ mode: 'open' });" +
        "    }" +
        "    connectedCallback() { this._render(); }" +
        "    static get observedAttributes() { return ['min','max','value','step','label']; }" +
        "    attributeChangedCallback() { this._render(); }" +
        "    _render() {" +
        "      const min   = this.getAttribute('min')   || '0';" +
        "      const max   = this.getAttribute('max')   || '100';" +
        "      const value = this.getAttribute('value') || '50';" +
        "      const step  = this.getAttribute('step')  || '1';" +
        "      const label = this.getAttribute('label') || '';" +
        "      this.shadowRoot.innerHTML = `" +
        "        <style>" +
        "          :host { display: block; padding: 4px 0; }" +
        "          .wrap { display: flex; align-items: center; gap: 8px; font-family: var(--hz-font, sans-serif); font-size: 13px; color: var(--hz-fg, #e0e0e0); }" +
        "          label { min-width: 60px; }" +
        "          input[type=range] { flex: 1; accent-color: var(--hz-accent, #5a9fd4); cursor: pointer; }" +
        "          .val { min-width: 36px; text-align: right; }" +
        "        </style>" +
        "        <div class='wrap'>" +
        "          ${label ? `<label>${label}</label>` : ''}" +
        "          <input type='range' min='${min}' max='${max}' value='${value}' step='${step}' part='input'>" +
        "          <span class='val'>${value}</span>" +
        "        </div>" +
        "      `;" +
        "      const input = this.shadowRoot.querySelector('input');" +
        "      const display = this.shadowRoot.querySelector('.val');" +
        "      input.addEventListener('input', (e) => {" +
        "        display.textContent = e.target.value;" +
        "        this.setAttribute('value', e.target.value);" +
        "        this.dispatchEvent(new CustomEvent('change', { bubbles: true, composed: true, detail: { value: parseFloat(e.target.value) } }));" +
        "      });" +
        "    }" +
        "    get value() { const i = this.shadowRoot && this.shadowRoot.querySelector('input'); return i ? i.value : this.getAttribute('value'); }" +
        "  }" +
        "  customElements.define('herz-slider', HerzSlider);" +

        // ---- herz-panel ----
        "  class HerzPanel extends HTMLElement {" +
        "    constructor() {" +
        "      super();" +
        "      this.attachShadow({ mode: 'open' });" +
        "      this._x = 80; this._y = 80;" +
        "      this._dragging = false;" +
        "    }" +
        "    connectedCallback() { this._render(); }" +
        "    static get observedAttributes() { return ['title','draggable','closeable']; }" +
        "    attributeChangedCallback() { this._render(); }" +
        "    _render() {" +
        "      const title    = this.getAttribute('title') || '';" +
        "      const closeable = this.hasAttribute('closeable');" +
        "      const draggable = this.hasAttribute('draggable');" +
        "      this.shadowRoot.innerHTML = `" +
        "        <style>" +
        "          :host { display: block; position: fixed; top: ${this._y}px; left: ${this._x}px; z-index: 9000; min-width: 220px; background: var(--hz-bg, #1a1a1a); border: 1px solid var(--hz-border, rgba(255,255,255,0.15)); border-radius: var(--hz-radius, 4px); font-family: var(--hz-font, sans-serif); color: var(--hz-fg, #e0e0e0); box-shadow: 0 4px 20px rgba(0,0,0,0.5); }" +
        "          .titlebar { display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; border-bottom: 1px solid var(--hz-border, rgba(255,255,255,0.1)); cursor: ${draggable ? 'move' : 'default'}; user-select: none; font-size: 13px; font-weight: 600; }" +
        "          .close { background: none; border: none; color: var(--hz-fg, #e0e0e0); cursor: pointer; font-size: 16px; padding: 0 2px; opacity: 0.6; }" +
        "          .close:hover { opacity: 1; }" +
        "          .body { padding: 10px 12px; }" +
        "        </style>" +
        "        <div class='titlebar' part='titlebar'>" +
        "          <span>${title}</span>" +
        "          ${closeable ? `<button class='close' part='close-btn'>&#x2715;</button>` : ''}" +
        "        </div>" +
        "        <div class='body' part='body'><slot></slot></div>" +
        "      `;" +
        "      if (closeable) {" +
        "        this.shadowRoot.querySelector('.close').addEventListener('click', () => {" +
        "          this.dispatchEvent(new CustomEvent('hz-close', { bubbles: true, composed: true }));" +
        "          this.remove();" +
        "        });" +
        "      }" +
        "      if (draggable) {" +
        "        const titlebar = this.shadowRoot.querySelector('.titlebar');" +
        "        titlebar.addEventListener('mousedown', (e) => {" +
        "          this._dragging = true;" +
        "          this._ox = e.clientX - this._x;" +
        "          this._oy = e.clientY - this._y;" +
        "        });" +
        "        document.addEventListener('mousemove', (e) => {" +
        "          if (!this._dragging) return;" +
        "          this._x = e.clientX - this._ox;" +
        "          this._y = e.clientY - this._oy;" +
        "          this.style.left = this._x + 'px';" +
        "          this.style.top  = this._y + 'px';" +
        "        });" +
        "        document.addEventListener('mouseup', () => { this._dragging = false; });" +
        "      }" +
        "    }" +
        "  }" +
        "  customElements.define('herz-panel', HerzPanel);" +

        "})();";
}
