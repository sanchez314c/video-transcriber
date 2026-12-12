/*
 * App-drawn resize grab strips on the visible panel edge.
 *
 * Only active where the app draws its own shadow and the system resize border is off
 * (app chrome on Linux and Windows — see window-chrome.js). On macOS and compositor
 * chrome (Hyprland) the native/compositor resize already sits on the visible edge, so
 * this script renders nothing.
 *
 * Loaded from index.html after window-chrome.js / window-resize.js.
 */
(function () {
  'use strict';

  var api = window.electronAPI;
  var chrome = window.WindowChrome;
  var resize = window.WindowResize;
  if (!api || !chrome || !resize) return;
  if (!chrome.usesAppDrawnResize(api.platform, api.windowChrome)) return;

  var PANEL_INSET = 40; // must match body padding (the shadow margin) in styles.css
  var EDGE = 8;
  var CORNER = 18;
  var MIN_SIZE = { width: 800, height: 600 }; // matches minWidth/minHeight in main.js

  var CURSORS = {
    top: 'ns-resize',
    bottom: 'ns-resize',
    left: 'ew-resize',
    right: 'ew-resize',
    'top-left': 'nwse-resize',
    'bottom-right': 'nwse-resize',
    'top-right': 'nesw-resize',
    'bottom-left': 'nesw-resize',
  };

  // Each strip is centered on the visible panel edge (PANEL_INSET from the window
  // edge), so the grab sits where the user sees the panel, not out in the margin.
  function placement(edge) {
    var near = PANEL_INSET - EDGE / 2;
    var cornerNear = PANEL_INSET - CORNER / 2;
    var mid = PANEL_INSET + CORNER / 2;
    switch (edge) {
      case 'top':
        return { top: near, left: mid, right: mid, height: EDGE };
      case 'bottom':
        return { bottom: near, left: mid, right: mid, height: EDGE };
      case 'left':
        return { left: near, top: mid, bottom: mid, width: EDGE };
      case 'right':
        return { right: near, top: mid, bottom: mid, width: EDGE };
      case 'top-left':
        return { top: cornerNear, left: cornerNear, width: CORNER, height: CORNER };
      case 'top-right':
        return { top: cornerNear, right: cornerNear, width: CORNER, height: CORNER };
      case 'bottom-left':
        return { bottom: cornerNear, left: cornerNear, width: CORNER, height: CORNER };
      case 'bottom-right':
        return { bottom: cornerNear, right: cornerNear, width: CORNER, height: CORNER };
    }
  }

  var drag = null; // { edge, startX, startY, start, frame, lastX, lastY }

  resize.RESIZE_EDGES.forEach(function (edge) {
    var strip = document.createElement('div');
    strip.setAttribute('data-resize-edge', edge);

    var style = strip.style;
    style.position = 'fixed';
    style.zIndex = '2147483647';
    style.cursor = CURSORS[edge];
    style.webkitAppRegion = 'no-drag'; // the drag handle must not swallow the grab
    var pos = placement(edge);
    Object.keys(pos).forEach(function (key) {
      style[key] = pos[key] + 'px';
    });

    strip.addEventListener('pointerdown', function (event) {
      if (event.button !== 0) return;
      event.preventDefault();
      strip.setPointerCapture(event.pointerId);
      var state = {
        edge: edge,
        startX: event.screenX,
        startY: event.screenY,
        start: null,
        frame: null,
        lastX: event.screenX,
        lastY: event.screenY,
      };
      drag = state;
      api.windowGetBounds().then(function (bounds) {
        if (drag === state && bounds) state.start = bounds;
      });
    });

    strip.addEventListener('pointermove', function (event) {
      var state = drag;
      if (!state) return;
      state.lastX = event.screenX;
      state.lastY = event.screenY;
      if (state.frame !== null || !state.start) return;
      state.frame = requestAnimationFrame(function () {
        state.frame = null;
        if (!state.start) return;
        var next = resize.resizedBounds(
          state.start,
          state.edge,
          state.lastX - state.startX,
          state.lastY - state.startY,
          MIN_SIZE
        );
        api.windowSetBounds(next);
      });
    });

    function endDrag(event) {
      var state = drag;
      if (state && state.frame !== null) cancelAnimationFrame(state.frame);
      drag = null;
      if (strip.hasPointerCapture && strip.hasPointerCapture(event.pointerId)) {
        strip.releasePointerCapture(event.pointerId);
      }
    }

    strip.addEventListener('pointerup', endDrag);
    strip.addEventListener('pointercancel', endDrag);

    document.body.appendChild(strip);
  });
})();
