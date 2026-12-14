// Keyboard shortcuts for main pages (Alt+Shift+key)
// Uses Alt+Shift modifier to avoid overriding browser defaults
// (Ctrl+C=copy, Ctrl+S=save, Ctrl+P=print, etc.)
//
// Uses e.code (physical key position) instead of e.key because
// Alt+Shift can produce accented characters on some OS/browser
// combos (e.g. Alt+Shift+C → Ç on macOS).

/**
 * Manages keyboard shortcuts and help overlay
 * Responsibility: Orchestrate keyboard event handling and overlay UI
 */
class KeyboardShortcutsManager {
    constructor() {
        this.shortcuts = {
            'KeyH': '/',               // home page
            'KeyA': '/about/',         // about page
            'KeyC': '/calendar/',      // community event calendar
            'KeyR': '/resources/',     // community resources
            'KeyM': '/media/',         // media & publicity hub
            'KeyS': '/survey',         // community survey
            'KeyD': '/dashboard',      // accessibility & display preferences
            'KeyP': '/profile',        // profile page
            'KeyL': '/login',          // login page
            'KeyU': '/signup',         // signup page
        };
        this.helpCodes = new Set(['Slash', 'Period']);
        this.overlay = null;
        this.lastFocused = null;
        this.initialize();
    }

    /**
     * Responsibility: Initialize the keyboard shortcuts manager
     */
    initialize() {
        document.addEventListener('keydown', (e) => this.handleKeydown(e));
    }

    /**
     * Responsibility: Create the HTML structure for the overlay
     */
    createOverlayHTML() {
        const div = document.createElement('div');
        div.id = 'keyboard-shortcuts-overlay';
        div.setAttribute('role', 'dialog');
        div.setAttribute('aria-modal', 'true');
        div.setAttribute('aria-labelledby', 'ks-modal-title');
        div.innerHTML = `
            <div class="ks-backdrop" aria-hidden="true"></div>
            <div class="ks-modal">
                <div class="ks-header">
                    <h2 id="ks-modal-title">Keyboard Shortcuts</h2>
                    <button type="button" class="ks-close-btn" aria-label="Close keyboard shortcuts dialog">Close</button>
                </div>
                <p class="ks-hint">Press <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>key</kbd></p>
                <table>
                    <thead><tr><th scope="col">Key</th><th scope="col">Destination</th></tr></thead>
                    <tbody>
                        <tr><td><kbd>H</kbd></td><td>Home</td></tr>
                        <tr><td><kbd>A</kbd></td><td>About</td></tr>
                        <tr><td><kbd>C</kbd></td><td>Event Calendar</td></tr>
                        <tr><td><kbd>R</kbd></td><td>Community Resources</td></tr>
                        <tr><td><kbd>M</kbd></td><td>Media &amp; Publicity Hub</td></tr>
                        <tr><td><kbd>S</kbd></td><td>Community Survey</td></tr>
                        <tr><td><kbd>D</kbd></td><td>Accessibility &amp; Preferences</td></tr>
                        <tr><td><kbd>P</kbd></td><td>Profile</td></tr>
                        <tr><td><kbd>L</kbd></td><td>Login</td></tr>
                        <tr><td><kbd>U</kbd></td><td>Sign Up</td></tr>
                        <tr><td><kbd>?</kbd></td><td>Show this help</td></tr>
                    </tbody>
                </table>
                <p class="ks-close-hint">Press <kbd>Esc</kbd> or select Close to return to the page.</p>
            </div>
        `;
        return div;
    }

    /**
     * Responsibility: Inject CSS styles for the overlay
     */
    injectOverlayStyles() {
        const style = document.createElement('style');
        style.textContent = `
            #keyboard-shortcuts-overlay { position:fixed; inset:0; z-index:999999999; display:flex; align-items:center; justify-content:center; padding:1rem; }
            #keyboard-shortcuts-overlay .ks-backdrop { position:absolute; inset:0; background:rgba(0,0,0,0.72); }
            #keyboard-shortcuts-overlay .ks-modal { position:relative; background:var(--panel, #5b4241); color:var(--pref-text-color, #ffffff); border:2px solid var(--ui-border, rgba(255,255,255,0.54)); border-radius:12px; padding:24px 28px; max-width:440px; width:100%; max-height:90vh; overflow-y:auto; font-family:var(--pref-font-family, system-ui, sans-serif); box-shadow:0 12px 36px rgba(0,0,0,0.45); }
            #keyboard-shortcuts-overlay .ks-header { display:flex; align-items:center; justify-content:space-between; gap:1rem; margin-bottom:0.5rem; }
            #keyboard-shortcuts-overlay .ks-modal h2 { margin:0; font-size:1.35rem; color:var(--pref-text-color, #ffffff); }
            #keyboard-shortcuts-overlay .ks-close-btn { min-height:44px; min-width:44px; padding:0.5rem 1rem; border-radius:8px; border:none; background:var(--pref-accent-color, #fbf7f7); color:var(--pref-btn-ink, #3e2b2a); font-weight:700; cursor:pointer; }
            #keyboard-shortcuts-overlay .ks-hint { margin:0 0 14px; font-size:0.95rem; color:var(--text-muted, #fbf7f7); }
            #keyboard-shortcuts-overlay table { width:100%; border-collapse:collapse; }
            #keyboard-shortcuts-overlay th, #keyboard-shortcuts-overlay td { padding:8px 10px; border-bottom:1px solid var(--ui-border, rgba(255,255,255,0.4)); text-align:left; }
            #keyboard-shortcuts-overlay th:first-child, #keyboard-shortcuts-overlay td:first-child { width:64px; text-align:center; }
            #keyboard-shortcuts-overlay kbd { display:inline-block; background:var(--pref-bg-color, #63504f); border:1px solid var(--ui-border, rgba(255,255,255,0.54)); border-radius:4px; padding:2px 8px; font-size:0.9rem; font-family:inherit; color:var(--pref-text-color, #ffffff); }
            #keyboard-shortcuts-overlay .ks-close-hint { margin:14px 0 0; font-size:0.9rem; color:var(--text-muted, #fbf7f7); text-align:center; }
        `;
        document.head.appendChild(style);
    }

    /**
     * Responsibility: Attach event listeners to overlay elements
     */
    attachOverlayListeners(overlayElement) {
        overlayElement.querySelector('.ks-backdrop').addEventListener('click', () => this.hideHelp());
        const closeBtn = overlayElement.querySelector('.ks-close-btn');
        if (closeBtn) closeBtn.addEventListener('click', () => this.hideHelp());
    }

    /**
     * Responsibility: Initialize the overlay (one-time setup)
     */
    initializeOverlay() {
        this.overlay = this.createOverlayHTML();
        this.injectOverlayStyles();
        this.attachOverlayListeners(this.overlay);
        document.body.appendChild(this.overlay);
    }

    /**
     * Responsibility: Show the help overlay
     */
    showHelp() {
        this.lastFocused = document.activeElement;
        if (!this.overlay) {
            this.initializeOverlay();
        }
        this.overlay.style.display = 'flex';
        const closeBtn = this.overlay.querySelector('.ks-close-btn');
        if (closeBtn) closeBtn.focus();
    }

    /**
     * Responsibility: Hide the help overlay
     */
    hideHelp() {
        if (this.overlay) {
            this.overlay.style.display = 'none';
        }
        if (this.lastFocused && typeof this.lastFocused.focus === 'function') {
            this.lastFocused.focus();
        }
    }

    /**
     * Responsibility: Navigate to a destination URL
     */
    navigate(destination) {
        const baseurl = window.baseurl || '';
        let url = destination;
        if (baseurl && !url.startsWith(baseurl)) {
            url = baseurl + url;
        }
        window.location.href = url;
    }

    /**
     * Responsibility: Check if the active element is in edit mode
     */
    isInEditMode() {
        const tag = document.activeElement?.tagName?.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || document.activeElement?.isContentEditable) {
            return true;
        }
        if (document.activeElement?.closest('.CodeMirror')) {
            return true;
        }
        return false;
    }

    /**
     * Responsibility: Validate if a keyboard event should trigger shortcuts
     */
    isValidShortcutEvent(event) {
        // Must have Alt+Shift modifiers
        if (!event.altKey || !event.shiftKey) {
            return false;
        }
        // Cannot have Ctrl/Meta to avoid browser shortcuts
        if (event.metaKey || event.ctrlKey) {
            return false;
        }
        // Cannot be in edit mode
        if (this.isInEditMode()) {
            return false;
        }
        return true;
    }

    /**
     * Responsibility: Route keyboard code to appropriate shortcut handler
     */
    processShortcut(code) {
        // Help overlay
        if (this.helpCodes.has(code)) {
            this.showHelp();
            return true;
        }

        // Navigate shortcuts
        if (this.shortcuts[code]) {
            this.navigate(this.shortcuts[code]);
            return true;
        }

        return false;
    }

    /**
     * Responsibility: Handle keydown events
     */
    handleKeydown(event) {
        // Close overlay on Escape
        if (event.key === 'Escape' && this.overlay && this.overlay.style.display !== 'none') {
            this.hideHelp();
            event.preventDefault();
            return;
        }

        // Process shortcuts if event is valid
        if (this.isValidShortcutEvent(event)) {
            if (this.processShortcut(event.code)) {
                event.preventDefault();
            }
        }
    }
}

// Some layouts include this file through more than one shared template.
// Keep one manager per page so shortcuts and the help overlay are not duplicated.
function initializeKeyboardShortcuts() {
    if (!window.__ocsKeyboardShortcutsManager) {
        window.__ocsKeyboardShortcutsManager = new KeyboardShortcutsManager();
    }
}

// Initialize the manager when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeKeyboardShortcuts);
} else {
    initializeKeyboardShortcuts();
}
