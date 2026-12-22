// ==UserScript==
// @name           singl
// @description    Tabs and the address bar in a single row: the address bar appears in place of the active tab.
// @include        main
// ==/UserScript==
//
// Loaded into every browser window (chrome://browser/content/browser.xhtml).
// Works with fx-autoconfig (put it in chrome/JS/) or with the minimal loader in ../loader/.
(function () {
  "use strict";

  const EXTRA = 90;    // px the tab grows on each side while editing
  const MIN_W = 460;   // minimum width of the address bar

  function init() {
    const doc = document;
    const root = doc.documentElement;
    const navBar = doc.getElementById("nav-bar");
    const tabsToolbar = doc.getElementById("TabsToolbar");
    const urlbar = window.gURLBar;
    if (!navBar || !tabsToolbar || !urlbar || !window.gBrowser) {
      return;
    }

    // 1) Bookmarks star + back / forward / reload at the start of the tab row.
    //    Firefox won't let CustomizableUI move back/forward, so the DOM nodes
    //    are moved into our own group before the tabs (this window only).
    const items = tabsToolbar.querySelector(".toolbar-items");
    if (items && !doc.getElementById("sg-nav-buttons")) {
      const group = doc.createXULElement("hbox");
      group.id = "sg-nav-buttons";
      group.setAttribute("align", "center");
      group.append(createBookmarksButton());
      for (const id of ["back-button", "forward-button", "stop-reload-button"]) {
        const el = doc.getElementById(id);
        if (el) group.append(el);
      }
      items.before(group);
    }

    // Star button: toggles the floating bookmarks toolbar
    function createBookmarksButton() {
      const btn = doc.createXULElement("toolbarbutton");
      btn.id = "sg-bookmarks-button";
      btn.className = "toolbarbutton-1";
      btn.setAttribute("tooltiptext", "Bookmarks Toolbar");
      btn.addEventListener("command", () => toggleBookmarks());
      // Filled star while the toolbar is open (also when opened via menu / Cmd+Shift+B)
      const tb = doc.getElementById("PersonalToolbar");
      const sync = () => {
        const open = !!tb && !tb.collapsed;
        btn.toggleAttribute("checked", open);
        root.toggleAttribute("sg-bm-open", open);
        if (open) positionBookmarks();
      };
      if (tb) {
        new MutationObserver(sync).observe(tb, { attributes: true, attributeFilter: ["collapsed"] });
      }
      sync();
      return btn;
    }

    // --- Bookmarks toolbar: a floating strip, closed by clicking anywhere ---
    const BM_PREF = "browser.toolbars.bookmarks.visibility";
    const bmBar = () => doc.getElementById("PersonalToolbar");
    const bookmarksOpen = () => !!bmBar() && !bmBar().collapsed;

    function setBookmarksVisible(visible) {
      const state = visible ? "always" : "never";
      Services.prefs.setCharPref(BM_PREF, state);
      // Without Firefox's own animation (persist=false, animated=false): it fights
      // ours and made the strip flash full-width while closing.
      window.setToolbarVisibility(bmBar(), state, false, false);
    }

    function positionBookmarks() {
      root.style.setProperty("--sg-bm-top", tabsToolbar.getBoundingClientRect().bottom + "px");
    }

    let bmCloseTimer = 0;
    function openBookmarks() {
      const bar = bmBar();
      if (!bar) return;
      window.clearTimeout(bmCloseTimer);
      bar.removeAttribute("sg-closing");
      positionBookmarks();
      setBookmarksVisible(true);
    }

    function closeBookmarks() {
      const bar = bmBar();
      if (!bookmarksOpen() || bar.hasAttribute("sg-closing")) return;
      bar.setAttribute("sg-closing", "");  // fade-out animation
      bmCloseTimer = window.setTimeout(() => {
        setBookmarksVisible(false);          // collapse first...
        bar.removeAttribute("sg-closing");   // ...then drop the flag (or the animation replays)
      }, 140);
    }

    function toggleBookmarks() {
      if (bookmarksOpen() && !bmBar().hasAttribute("sg-closing")) closeBookmarks();
      else openBookmarks();
    }

    // 2) Downloads, extensions and the ☰ menu go to the end of the tab row (this window only).
    let anchor = items;
    for (const id of ["downloads-button", "unified-extensions-button", "PanelUI-button"]) {
      const el = doc.getElementById(id);
      if (el && anchor && el.parentNode !== tabsToolbar) {
        anchor.after(el);
        anchor = el;
      }
    }

    // 3) Address bar = expanded tab.
    //    The tab itself animates wider (other tabs and buttons make room) and
    //    the address bar covers exactly its area on every frame.
    let sgTab = null;       // the tab the address bar is shown over
    let releaseTimer = 0;
    let trackUntil = 0;
    let trackFrame = 0;

    const bgRect = tab => (tab.querySelector(".tab-background") || tab).getBoundingClientRect();

    function setBox(r) {
      navBar.style.setProperty("--sg-top", r.top + "px");
      navBar.style.setProperty("--sg-left", r.left + "px");
      navBar.style.setProperty("--sg-width", r.width + "px");
      navBar.style.setProperty("--sg-height", r.height + "px");
    }

    // The bar follows the tab's edges while its width animates
    function track(ms) {
      trackUntil = Math.max(trackUntil, performance.now() + ms);
      if (trackFrame) return;
      const step = () => {
        trackFrame = 0;
        if (sgTab && sgTab.isConnected) setBox(bgRect(sgTab));
        if (performance.now() < trackUntil) trackFrame = window.requestAnimationFrame(step);
      };
      step();
    }

    function ensureVisible(tab) {
      try {
        gBrowser.tabContainer.arrowScrollbox.ensureElementIsVisible(tab, true);
      } catch (e) {}
    }

    // How wide the tab may grow while every other tab keeps its minimum width
    function targetWidth(tab, cur) {
      const want = Math.max(cur + 2 * EXTRA, MIN_W);
      const box = gBrowser.tabContainer.arrowScrollbox.getBoundingClientRect();
      const others = gBrowser.visibleTabs.filter(t => t !== tab && !t.pinned);
      const minTab = others.length ? (parseFloat(getComputedStyle(others[0]).minWidth) || 76) : 0;
      const newTabBtn = doc.getElementById("tabs-newtab-button");
      const btnW = newTabBtn ? newTabBtn.getBoundingClientRect().width : 0;
      const room = box.width - btnW - others.length * minTab - 4;
      return Math.max(cur, Math.min(want, room));
    }

    // The tab's width without the address bar, measured instantly (no animation).
    // Used when closing: the width at opening time can be wrong, e.g. a brand-new
    // tab is only a few px wide at the moment the address bar opens.
    function naturalWidth(tab) {
      // sg-instant disables our transition (the userChrome.css rule beats inline
      // styles); the inline "transition: none" disables Firefox's own.
      root.setAttribute("sg-instant", "");
      tab.style.setProperty("transition", "none", "important");
      tab.removeAttribute("sg-tab");
      const natural = tab.getBoundingClientRect().width;
      tab.setAttribute("sg-tab", "");
      tab.getBoundingClientRect();
      tab.style.removeProperty("transition");
      root.removeAttribute("sg-instant");
      return natural;
    }

    function releaseTab() {
      window.clearTimeout(releaseTimer);
      releaseTimer = 0;
      if (sgTab) {
        sgTab.removeAttribute("sg-tab");
        sgTab.removeAttribute("sg-closing");
        sgTab.style.removeProperty("--sg-tab-w");
      }
      sgTab = null;
    }

    function show() {
      const tab = gBrowser.selectedTab;
      if (root.hasAttribute("sg-editing") && sgTab === tab) {
        track(60);
        return;
      }
      releaseTab();
      ensureVisible(tab);
      const cur = tab.getBoundingClientRect().width;
      sgTab = tab;
      // Start: lock the tab at its current width, without animation
      root.setAttribute("sg-instant", "");
      tab.style.setProperty("--sg-tab-w", cur + "px");
      tab.setAttribute("sg-tab", "");
      setBox(bgRect(tab));
      tab.getBoundingClientRect();
      root.removeAttribute("sg-instant");
      // Animate: the tab grows, the bar follows it
      root.setAttribute("sg-editing", "");
      tab.style.setProperty("--sg-tab-w", targetWidth(tab, cur) + "px");
      track(450);
      window.setTimeout(() => {
        if (sgTab === tab) ensureVisible(tab);
      }, 320);
    }

    function hide() {
      if (!root.hasAttribute("sg-editing")) return;
      root.removeAttribute("sg-editing");
      if (!sgTab || !sgTab.isConnected) {
        releaseTab();
        return;
      }
      // Animate: the tab returns to its natural width, the bar fades out.
      // Measure now, start shrinking on the next frame: otherwise Firefox would
      // start the transition from the measured state and the tab would jump.
      const tab = sgTab;
      const natural = naturalWidth(tab);
      track(320);
      window.requestAnimationFrame(() => {
        if (sgTab !== tab || root.hasAttribute("sg-editing")) return;
        tab.setAttribute("sg-closing", "");
        tab.style.setProperty("--sg-tab-w", natural + "px");
        track(300);
        window.clearTimeout(releaseTimer);
        releaseTimer = window.setTimeout(releaseTab, 260);
      });
    }

    function focusContent() {
      window.setTimeout(() => {
        if (urlbar.focused) {
          gBrowser.selectedBrowser.focus();
        }
      }, 0);
    }

    const input = urlbar.inputField;
    input.addEventListener("focus", show);

    // An open popup that belongs to the address bar (search engine switcher,
    // site identity panel, ...): keep the bar open while it is shown, otherwise
    // the popup would stay visible but unclickable.
    function barPopup() {
      for (const p of doc.querySelectorAll("panel, menupopup")) {
        if ((p.state === "open" || p.state === "showing") &&
            (navBar.contains(p) || (p.anchorNode && navBar.contains(p.anchorNode)))) {
          return p;
        }
      }
      return null;
    }

    let barPointerAt = 0; // last time the mouse was pressed inside the address bar
    function maybeHide() {
      if (!root.hasAttribute("sg-editing") || urlbar.focused) return;
      const popup = barPopup();
      if (popup) {
        popup.addEventListener("popuphidden", () => window.setTimeout(maybeHide, 0), { once: true });
        return;
      }
      // Focus is still on a button inside the address bar (e.g. keyboard navigation)
      const active = doc.activeElement;
      if (active && active !== doc.body && navBar.contains(active)) return;
      hide();
    }

    // Focus left the address bar
    navBar.addEventListener("focusout", e => {
      if (e.relatedTarget && navBar.contains(e.relatedTarget)) return;
      // A button inside the bar opens its popup a moment later: wait for it
      const pressedInside = performance.now() - barPointerAt < 500;
      window.setTimeout(maybeHide, pressedInside ? 150 : 0);
    });
    input.addEventListener("keydown", e => {
      if (e.isComposing) return;
      if (e.key === "Enter" || e.key === "Escape") {
        // Firefox handles the key first (navigate / revert), then we hide
        focusContent();
      }
    });

    // The bar may already be focused (e.g. the browser started with a new tab)
    if (urlbar.focused) show();

    // Switching tabs moves the bar (if it kept focus) or closes it
    gBrowser.tabContainer.addEventListener("TabSelect", () => {
      if (!root.hasAttribute("sg-editing")) return;
      root.removeAttribute("sg-editing");
      releaseTab();
      if (urlbar.focused) show();
    });
    gBrowser.tabContainer.addEventListener("TabClose", e => {
      if (e.target === sgTab) {
        root.removeAttribute("sg-editing");
        releaseTab();
      }
    });
    window.addEventListener("resize", () => {
      if (sgTab) track(60);
    });

    // A click anywhere outside the address bar (tab row, next to the tab,
    // buttons) closes it. Clicking the page closes it anyway, since focus moves there.
    window.addEventListener("mousedown", e => {
      if (!root.hasAttribute("sg-editing")) return;
      const t = e.target;
      if (navBar.contains(t)) {
        barPointerAt = performance.now();
        return;
      }
      // Popups opened from the address bar (e.g. site information)
      if (t.closest && t.closest("panel, menupopup")) return;
      gBrowser.selectedBrowser.focus();
    }, true);

    // --- Closing the bookmarks toolbar ---
    // It always starts closed (it's transient, like a menu)
    if (bookmarksOpen()) setBookmarksVisible(false);

    // Invisible layer over the page: clicking the page closes the toolbar
    if (!doc.getElementById("sg-bm-scrim")) {
      const scrim = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
      scrim.id = "sg-bm-scrim";
      doc.getElementById("navigator-toolbox").append(scrim);
    }

    // A click anywhere outside the toolbar closes it (in the tab row the
    // click still does its job, e.g. switches the tab)
    window.addEventListener("mousedown", e => {
      if (!bookmarksOpen()) return;
      const t = e.target;
      const bar = bmBar();
      if (bar.contains(t)) return;                                 // the toolbar and its folders
      if (t.closest && t.closest("#sg-bookmarks-button")) return;  // the star toggles by itself
      if (t.closest && t.closest("menupopup, panel")) return;      // context menus etc.
      closeBookmarks();
      if (t.id === "sg-bm-scrim") e.preventDefault();
    }, true);

    // Opening a bookmark (also one inside a folder) closes the toolbar
    bmBar()?.addEventListener("command", e => {
      if (e.target.localName === "menu" || e.target.getAttribute("type") === "menu") return;
      window.setTimeout(closeBookmarks, 0);
    });

    // Esc closes the bookmarks toolbar
    window.addEventListener("keydown", e => {
      if (e.key === "Escape" && bookmarksOpen()) closeBookmarks();
    }, true);

    window.addEventListener("resize", () => {
      if (bookmarksOpen()) positionBookmarks();
    });

    // 4) Double-click a tab: the address bar opens in its place.
    gBrowser.tabContainer.addEventListener("dblclick", e => {
      if (e.button !== 0) return;
      const tab = e.target.closest(".tabbrowser-tab");
      if (!tab) return; // empty space: Firefox opens a new tab as usual
      if (e.target.closest(".tab-close-button, .tab-icon-overlay, .tab-audio-button")) return;
      e.preventDefault();
      e.stopPropagation();
      const edit = () => {
        urlbar.focus();
        urlbar.select();
      };
      if (gBrowser.selectedTab === tab && !gBrowser.tabContainer.hasAttribute("sg-switching")) {
        edit();
        return;
      }
      // After a tab switch Firefox asynchronously gives focus back to the page,
      // so focus the address bar only once the switch has finished.
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        window.removeEventListener("TabSwitchDone", finish);
        if (gBrowser.selectedTab === tab) window.setTimeout(edit, 0);
      };
      window.addEventListener("TabSwitchDone", finish);
      window.setTimeout(finish, 400);
      gBrowser.selectedTab = tab;
    }, true);

    // The first click of a double-click already switches the tab: remember a
    // switch is in progress and wait for TabSwitchDone.
    gBrowser.tabContainer.addEventListener("TabSelect", () => {
      gBrowser.tabContainer.setAttribute("sg-switching", "");
    });
    window.addEventListener("TabSwitchDone", () => {
      gBrowser.tabContainer.removeAttribute("sg-switching");
    });

    // 5) ⚠ on tabs showing insecure (plain http) sites — the URL is hidden, so
    //    this is the only always-visible hint that a page isn't encrypted.
    const LOCAL_HOSTS = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|.+\.localhost)$/;

    function isInsecure(uri) {
      try {
        return !!uri && uri.schemeIs("http") && !LOCAL_HOSTS.test(uri.host);
      } catch (e) {
        return false;
      }
    }

    function updateTabSecurity(tab, uri) {
      if (!tab || !tab.isConnected) return;
      if (!uri) {
        uri = tab.linkedBrowser?.currentURI;
        // Not yet loaded (restored) tabs: the URL lives in SessionStore
        if (!uri || uri.spec === "about:blank") {
          try {
            const url = SessionStore.getLazyTabValue(tab, "url");
            if (url) uri = Services.io.newURI(url);
          } catch (e) {}
        }
      }
      tab.toggleAttribute("sg-insecure", isInsecure(uri));
    }

    for (const tab of gBrowser.tabs) updateTabSecurity(tab);
    gBrowser.tabContainer.addEventListener("TabOpen", e => updateTabSecurity(e.target));

    // 6) Loading progress line at the bottom of the tab
    const loads = new WeakMap(); // tab -> { p, timer, fadeTimer }

    function setProgress(tab, p) {
      tab.style.setProperty("--sg-progress", p.toFixed(3));
    }

    function startLoading(tab) {
      let s = loads.get(tab);
      if (s) {
        window.clearInterval(s.timer);
        window.clearTimeout(s.fadeTimer);
      }
      s = { p: 0.08, timer: 0, fadeTimer: 0 };
      loads.set(tab, s);
      tab.removeAttribute("sg-loaded");
      tab.setAttribute("sg-loading-instant", "");
      setProgress(tab, s.p);
      tab.setAttribute("sg-loading", "");
      tab.getBoundingClientRect();
      tab.removeAttribute("sg-loading-instant");
      // Slow trickle while there's no real data (never reaches 90 %)
      s.timer = window.setInterval(() => {
        s.p += (0.9 - s.p) * 0.06;
        setProgress(tab, s.p);
      }, 200);
    }

    function realProgress(tab, fraction) {
      const s = loads.get(tab);
      if (!s) return;
      const p = Math.min(0.95, fraction);
      if (p > s.p) {
        s.p = p;
        setProgress(tab, p);
      }
    }

    function finishLoading(tab) {
      const s = loads.get(tab);
      if (!s) return;
      window.clearInterval(s.timer);
      s.p = 1;
      setProgress(tab, 1);
      // Fill to the end, then fade out
      s.fadeTimer = window.setTimeout(() => {
        tab.setAttribute("sg-loaded", "");
        s.fadeTimer = window.setTimeout(() => {
          tab.removeAttribute("sg-loading");
          tab.removeAttribute("sg-loaded");
          tab.style.removeProperty("--sg-progress");
          loads.delete(tab);
        }, 320);
      }, 220);
    }

    gBrowser.tabContainer.addEventListener("TabClose", e => {
      const s = loads.get(e.target);
      if (s) {
        window.clearInterval(s.timer);
        window.clearTimeout(s.fadeTimer);
        loads.delete(e.target);
      }
    });

    const WPL = Ci.nsIWebProgressListener;
    gBrowser.addTabsProgressListener({
      onStateChange(browser, webProgress, request, flags) {
        if (!webProgress || !webProgress.isTopLevel) return;
        if (!(flags & WPL.STATE_IS_NETWORK)) return;
        const tab = gBrowser.getTabForBrowser(browser);
        if (!tab) return;
        if (flags & WPL.STATE_START) startLoading(tab);
        else if (flags & WPL.STATE_STOP) finishLoading(tab);
      },
      onProgressChange(browser, webProgress, request, curSelf, maxSelf, curTotal, maxTotal) {
        if (maxTotal > 0) realProgress(gBrowser.getTabForBrowser(browser), curTotal / maxTotal);
      },
      onLocationChange(browser, webProgress, request, location) {
        if (webProgress && webProgress.isTopLevel) updateTabSecurity(gBrowser.getTabForBrowser(browser), location);
      },
    });
  }

  if (window.gBrowserInit && gBrowserInit.delayedStartupFinished) {
    init();
  } else {
    const obs = (subject, topic) => {
      if (subject === window) {
        Services.obs.removeObserver(obs, topic);
        init();
      }
    };
    Services.obs.addObserver(obs, "browser-delayed-startup-finished");
  }
})();
