// singl minimal loader: loads chrome/*.uc.js from the profile into browser windows (this first line is skipped by Firefox).
// Profiles without chrome/*.uc.js files are not affected.
try {
  (function () {
    const Ci = Components.interfaces;
    const Cc = Components.classes;
    let registered = null; // null: not tried yet, false: no scripts, array: file names
    // registerChrome() returns a handle that unregisters the package when it is
    // garbage-collected: keep it for the whole session, or windows opened later
    // (e.g. a private window) silently get no scripts.
    let chromeHandle = null;

    // Firefox no longer loads scripts from file:// URIs, so the profile's
    // chrome/ folder is registered as chrome://singl-loader/content/
    function register() {
      if (registered !== null) return registered;
      registered = false;
      let dir;
      try {
        dir = Services.dirsvc.get("UChrm", Ci.nsIFile);
      } catch (e) {
        return registered;
      }
      if (!dir.exists() || !dir.isDirectory()) return registered;
      const names = [];
      const entries = dir.directoryEntries;
      while (entries.hasMoreElements()) {
        const f = entries.nextFile;
        if (f && f.isFile() && f.leafName.endsWith(".uc.js")) names.push(f.leafName);
      }
      if (!names.length) return registered;
      names.sort();
      const manifest = dir.clone();
      manifest.append("chrome.manifest"); // the file doesn't need to exist, it's only the base URI
      chromeHandle = Cc["@mozilla.org/addons/addon-manager-startup;1"]
        .getService(Ci.amIAddonManagerStartup)
        .registerChrome(Services.io.newFileURI(manifest), [["content", "singl-loader", "./"]]);
      registered = names;
      return registered;
    }

    function loadScripts(win) {
      const names = register();
      if (!names) return;
      for (const name of names) {
        try {
          Services.scriptloader.loadSubScriptWithOptions(
            "chrome://singl-loader/content/" + name,
            { target: win, ignoreCache: true }
          );
        } catch (e) {
          Components.utils.reportError(e);
        }
      }
    }

    Services.obs.addObserver({
      observe(win) {
        win.addEventListener("DOMContentLoaded", () => {
          if (win.location.href === "chrome://browser/content/browser.xhtml") {
            loadScripts(win);
          }
        }, { once: true });
      },
    }, "chrome-document-global-created");
  })();
} catch (e) {
  Components.utils.reportError(e);
}
