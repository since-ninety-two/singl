# singl — tabs and the address bar in one row

A Firefox userChrome tweak for small screens. There's no separate address bar.
**Double-click a tab, and the address bar opens in that tab's place.** Press
Enter and it's gone again, leaving just the tabs. That frees one whole toolbar
row for the page.

![Normal state](screenshots/1-normal.png)
![Editing: the active tab expands into the address bar](screenshots/2-address-bar.png)
![Floating bookmarks strip](screenshots/3-bookmarks.png)

Demo video: [`screenshots/singl-demo.mp4`](screenshots/singl-demo.mp4)

## Features

- **Address bar = expanded tab.** Double-click a tab, or press Cmd/Ctrl+L or
  Cmd/Ctrl+T. The tab grows with a springy animation, the other tabs make room,
  and the URL field covers it exactly. The bar closes on:
  - Enter or Esc;
  - a click anywhere else;
  - switching tabs.

  The tab then animates back to its natural width.
- **Back / forward / reload stay in the tab row**, at the start. Downloads, 🧩
  extensions and ☰ menu move to the end.
- **★ button → floating bookmarks strip.**
  - It has tab-style rounded corners and doesn't touch the window edges.
  - It overlays the page, so the content doesn't jump.
  - It closes on a click anywhere, on Esc, or after you open a bookmark.
  - Cmd/Ctrl+Shift+B works too.
- **The address bar's own popups work.** That includes the search engine
  switcher and the site info panel. The bar stays open while they're open.
- **⚠ on tabs showing plain-http sites.** The URL is hidden most of the time,
  so this is your hint that a page isn't encrypted. Localhost is exempt.
- **Loading progress line** at the bottom of each tab.
- Respects the system **Reduce motion** setting.

## Requirements

- **Firefox 162+**. It was built and tested on 162.0.1. Other recent versions
  will probably work, but Firefox internals change, so no promises.
- **macOS or Windows.**
  - macOS is tested.
  - The Windows install scripts are written but haven't been tested on a real
    Windows machine yet. Please report back!
  - Linux should work with a manual install (see below).
- Firefox from **mozilla.org**. The Microsoft Store and Mac App Store versions
  have a read-only install folder, so the loader can't be installed there.
- singl needs **JavaScript (a `.uc.js` script), not only CSS**. CSS alone
  can't react to double-clicks or track the tab's width. Firefox has no
  official way to run such scripts, so a small *autoconfig loader* goes into
  the Firefox install folder.

> ⚠️ An autoconfig loader runs code with full browser privileges. Only
> install scripts you've read. `singl.uc.js` is ~500 lines with comments:
> please skim it first.

## Install

**Back up your profile first.** In `about:support`, click *Profile Folder →
Open Folder*, close Firefox, and copy the folder somewhere.

The installers:
- copy the loader;
- copy `userChrome.css` and `singl.uc.js` into your profile's `chrome/`
  folder;
- enable `toolkit.legacyUserProfileCustomizations.stylesheets`;
- turn off "close tab on double-click".

An existing `userChrome.css` is **backed up and replaced**, not merged. To
keep your own CSS, paste it back below singl's afterwards.

### macOS

1. Quit Firefox (Cmd+Q).
2. Open **Terminal.app** in the downloaded folder and run:
   ```bash
   ./install-macos.sh
   ```
   This installs into your default profile. To pick a profile, run
   `./install-macos.sh "/path/to/profile"`. You can see profiles in
   `about:profiles`.
3. Start Firefox.

If macOS says *"Operation not permitted"*, check System Settings → Privacy
& Security → **App Management** and allow Terminal. That setting protects
apps in /Applications from being modified.

### Windows

1. Close Firefox.
2. Double-click **`install-windows.bat`** and accept the administrator
   prompt. Admin rights are needed to write into
   `C:\Program Files\Mozilla Firefox`.
   - For another profile or install folder, run in PowerShell:
     `.\install-windows.ps1 -ProfileDir "C:\...\Profiles\xxxx.default-release" -FirefoxDir "D:\Firefox"`
3. Start Firefox.

### Manual install (Linux, or if you prefer)

1. **The loader.**
   - If you already use [fx-autoconfig](https://github.com/MrOtherGuy/fx-autoconfig),
     skip this step and put `singl.uc.js` in `chrome/JS/` instead. It has
     the usual `==UserScript==` header. This setup should work but hasn't
     been tested with fx-autoconfig yet.
   - Otherwise copy:
     - `loader/config.js` → the Firefox install folder (next to the
       `firefox` / `firefox.exe` binary). On macOS that's
       `Firefox.app/Contents/Resources/`.
     - `loader/config-prefs.js` → `defaults/pref/` inside that same folder.
2. Copy `chrome/userChrome.css` and `chrome/singl.uc.js` into
   `<profile>/chrome/`.
3. In `about:config`, set:
   - `toolkit.legacyUserProfileCustomizations.stylesheets` = `true`
   - `browser.tabs.closeTabByDblclick` = `false`
4. Restart Firefox. If scripts don't load, open `about:support` and click
   *Clear startup cache*.

## After a Firefox update

Firefox updates can delete the loader from the install folder. The profile
files stay. If singl suddenly stops working (the address bar is missing),
just run the installer again.

## Uninstall

1. Run `uninstall-macos.sh` or `uninstall-windows.bat`.
2. **Delete or restore `<profile>/chrome/userChrome.css`.** Without the
   script, singl's CSS keeps the address bar hidden.
3. For an emergency way out, start Firefox in Troubleshoot Mode (hold Shift
   on Windows, Option on macOS, while launching). It ignores userChrome.css
   and scripts.

## Customizing

| What | Where |
|---|---|
| How much the tab grows / minimum bar width | `EXTRA` and `MIN_W` at the top of `singl.uc.js` |
| Animation curves | `--sg-ease-open` / `--sg-ease-close` in `userChrome.css` |
| Open / close speed | the `280ms` / `200ms` transitions on `.tabbrowser-tab[sg-tab]` |
| Bookmarks strip look | the `#PersonalToolbar` block |
| No ⚠ marker | delete the `[sg-insecure]` rule |
| No loading line | delete the `[sg-loading]` rules |

## Known limitations

- Other nav-bar buttons are hidden: home, sidebar, and extension buttons
  pinned to the toolbar. Extensions stay reachable through 🧩. Pinned
  extensions don't move to the tab row.
- Back/forward/reload are moved with DOM tricks because Firefox doesn't let
  CustomizableUI move them. Don't use *Customize Toolbar* while singl is
  active.
- Tested with horizontal tabs only. Vertical tabs / sidebar revamp are not
  supported.
- Compact density (`browser.uidensity = 1`) and the default density both
  work.

## License

MIT, see [LICENSE](LICENSE).
