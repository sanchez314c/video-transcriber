/**
 * Keyboard zoom for every webContents surface (windows, BrowserViews, webviews).
 *
 * Ported from meta-mover's ZoomShortcuts (commit 65b0092): Electron's default
 * menu registers zoom-out as CmdOrCtrl+-, which misses on Linux keyboard
 * layouts that report the key differently, so zoom-in works but zoom-out does
 * not. Handling before-input-event by key value works on every layout and
 * platform.
 */

const STEP = 0.5;
const MIN_LEVEL = -3;
const MAX_LEVEL = 4;

const clamp = (level) => Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, level));

/**
 * Returns the new zoom level for a zoom shortcut, or null if the key is not one.
 * @param {{ type: string, key: string, control: boolean, meta: boolean, shift: boolean, alt: boolean }} input
 * @param {number} current
 * @param {string} platform
 * @returns {number|null}
 */
function nextZoomLevel(input, current, platform) {
  if (input.type !== 'keyDown' || input.alt) return null;
  const modifier = platform === 'darwin' ? input.meta : input.control;
  if (!modifier) return null;
  switch (input.key) {
    case '-':
    case '_':
    case 'Subtract':
      return clamp(current - STEP);
    case '=':
    case '+':
    case 'Add':
      return clamp(current + STEP);
    case '0':
      return 0;
    default:
      return null;
  }
}

/**
 * Attaches Ctrl+= / Ctrl+- / Ctrl+0 (Cmd on macOS) zoom handling to a
 * webContents-like object in the main process.
 * @param {Electron.WebContents} contents
 * @param {string} platform
 */
function attachZoomShortcuts(contents, platform) {
  contents.on('before-input-event', (event, input) => {
    const next = nextZoomLevel(input, contents.getZoomLevel(), platform);
    if (next === null) return;
    event.preventDefault();
    contents.setZoomLevel(next);
  });
}

module.exports = { nextZoomLevel, attachZoomShortcuts, ZOOM_STEP: STEP, ZOOM_MIN_LEVEL: MIN_LEVEL, ZOOM_MAX_LEVEL: MAX_LEVEL };
