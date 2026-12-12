/*
 * Who draws the frameless window's edge and shadow.
 *
 * - 'app': the renderer draws a rounded shadow inside a transparent margin. Works on
 *   every desktop, but the resize grab sits on the true window edge, outside the
 *   visible panel, so the app draws its own grab strips there.
 * - 'compositor': the window is exactly the panel; the compositor rounds it and draws
 *   the shadow, so resizing grabs the visible edge. Only safe where the compositor
 *   does this for frameless windows. Hyprland does; GNOME, KDE, macOS and Windows do
 *   not, so they stay on 'app'.
 *
 * Shared by the main process and preload (CommonJS) and the renderer (loaded as a
 * plain script in index.html, exposing window.WindowChrome).
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.WindowChrome = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /**
   * Hyprland (HYPRLAND_INSTANCE_SIGNATURE or XDG_CURRENT_DESKTOP containing Hyprland)
   * on Linux = 'compositor'; everything else = 'app'.
   */
  function detectWindowChrome(platform, env) {
    if (platform !== 'linux') return 'app';
    if (env.HYPRLAND_INSTANCE_SIGNATURE) return 'compositor';
    if (/\bhyprland\b/i.test(env.XDG_CURRENT_DESKTOP || '')) return 'compositor';
    return 'app';
  }

  /**
   * True when the app must draw its own resize grab on the visible panel edge: it draws
   * its own shadow (so the system border sits out in the margin) and the OS lets apps
   * move and resize their windows. macOS keeps its native resize.
   */
  function usesAppDrawnResize(platform, chrome) {
    return chrome === 'app' && (platform === 'linux' || platform === 'win32');
  }

  /**
   * Native Wayland does not let apps move their own window, so left/top resize cannot
   * work. On Linux desktops that need app-drawn resize, run through XWayland (X11)
   * instead.
   */
  function needsX11ForAppResize(platform, env) {
    return platform === 'linux' && detectWindowChrome(platform, env) === 'app';
  }

  return {
    detectWindowChrome: detectWindowChrome,
    usesAppDrawnResize: usesAppDrawnResize,
    needsX11ForAppResize: needsX11ForAppResize,
  };
});
