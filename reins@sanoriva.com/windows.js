import Meta from 'gi://Meta';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import { maximize, unmaximize } from './maximize.js';

/** The windows of apps; menus, tooltips and the desktop itself are left out. */
const LISTED = new Set([
  Meta.WindowType.NORMAL,
  Meta.WindowType.DIALOG,
  Meta.WindowType.MODAL_DIALOG,
  Meta.WindowType.UTILITY,
]);

function appWindows() {
  return global
    .get_window_actors()
    .map((actor) => actor.meta_window)
    .filter((window) => LISTED.has(window.get_window_type()));
}

function describe(window) {
  const { x, y, width, height } = window.get_frame_rect();
  const title = window.get_title() ?? '';
  return { id: window.get_id(), title, pid: window.get_pid(), x, y, width, height, minimized: window.minimized };
}

/** The window in front and every window, the one on top first and the minimized ones last. */
export function listWindows() {
  const onTop = global.display.sort_windows_by_stacking(appWindows()).reverse();
  const shown = onTop.filter((window) => !window.minimized);
  const hidden = onTop.filter((window) => window.minimized);
  const front = global.display.focus_window;
  return { front: front ? front.get_id() : 0, windows: [...shown, ...hidden].map(describe) };
}

function findWindow(id) {
  return appWindows().find((window) => window.get_id() === id);
}

/** Brings it to the front, on its workspace; false if it is no longer open. */
export function focusWindow(id) {
  const window = findWindow(id);
  if (!window) return false;
  Main.activateWindow(window);
  return true;
}

function backToNormal(window) {
  if (window.is_fullscreen()) window.unmake_fullscreen();
  unmaximize(window);
  if (window.minimized) window.unminimize();
}

const ARRANGE = {
  minimize: (window) => window.minimize(),
  maximize: (window) => maximize(window),
  fullscreen: (window) => window.make_fullscreen(),
  restore: (window) => backToNormal(window),
  place: (window, [x, y, width, height]) => {
    backToNormal(window);
    window.move_resize_frame(true, x, y, width, height);
  },
};

/** Why it could not, or '' when done. `place`: where it goes, for 'place'. */
export function arrangeWindow(id, action, place) {
  const window = findWindow(id);
  if (!window) return 'The window is no longer open.';
  const arrange = ARRANGE[action];
  if (!arrange) return `There is no "${action}": ${Object.keys(ARRANGE).join(', ')}.`;
  arrange(window, place);
  return '';
}
