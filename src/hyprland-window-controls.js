const { execFile } = require('child_process');

/**
 * Minimize and maximize on Hyprland.
 *
 * Electron's minimize()/maximize() do nothing there: Hyprland has no minimize, and
 * desktops such as Omarchy suppress app maximize requests. So the window buttons send
 * the same commands the desktop's own title bar uses, addressed to this window (found
 * by the main process pid). Only used when window-chrome.js detection reports
 * Hyprland; on failure the caller falls back to Electron's own minimize()/maximize().
 */

/** Runs a command and resolves its stdout (5s timeout), so tests can fake it. */
function execFilePort(file, args) {
  return new Promise(function (resolve, reject) {
    execFile(file, args.slice(), { timeout: 5000 }, function (error, stdout) {
      if (error) reject(error);
      else resolve(String(stdout));
    });
  });
}

class HyprlandWindowControls {
  /**
   * @param {function(string, readonly string[]): Promise<string>} exec
   * @param {number} pid - the main process pid, used to find this app's own window.
   */
  constructor(exec, pid) {
    this.exec = exec;
    this.pid = pid;
  }

  async toggleMaximize() {
    const address = await this.address();
    if (!address) return false;
    const reply = await this.dispatch(
      'hl.dsp.window.fullscreen({ mode = "maximized", action = "toggle", window = "address:' +
        address +
        '" })'
    );
    if (reply === 'ok') return true;
    // Hyprland before the Lua config API: focus the window, then the classic dispatcher.
    await this.exec('hyprctl', ['dispatch', 'focuswindow', 'address:' + address]).catch(function () {
      return '';
    });
    return (
      (
        await this.exec('hyprctl', ['dispatch', 'fullscreen', '1']).catch(function () {
          return '';
        })
      ).trim() === 'ok'
    );
  }

  async minimize() {
    const address = await this.address();
    if (!address) return false;
    // Omarchy's own minimize parks the window where its dock can bring it back.
    try {
      await this.exec('omarchy-hyprland-window-minimize', [address]);
      return true;
    } catch {
      // Not Omarchy: park it on a special workspace (Hyprland's stand-in for minimize).
    }
    const reply = await this.dispatch(
      'hl.dsp.window.move({ workspace = "special:minimized", follow = false, window = "address:' +
        address +
        '" })'
    );
    if (reply === 'ok') return true;
    return (
      (
        await this.exec('hyprctl', [
          'dispatch',
          'movetoworkspacesilent',
          'special:minimized,address:' + address,
        ]).catch(function () {
          return '';
        })
      ).trim() === 'ok'
    );
  }

  async dispatch(command) {
    return (
      await this.exec('hyprctl', ['dispatch', command]).catch(function () {
        return '';
      })
    ).trim();
  }

  /** Finds this app's own window address among Hyprland's clients, by pid. */
  async address() {
    try {
      const clients = JSON.parse(await this.exec('hyprctl', ['clients', '-j']));
      const own = clients.find(
        (client) => client.pid === this.pid && typeof client.address === 'string'
      );
      return own ? own.address : null;
    } catch {
      return null;
    }
  }
}

module.exports = { HyprlandWindowControls, execFilePort };
