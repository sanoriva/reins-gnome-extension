import Meta from 'gi://Meta';

/** GNOME 45 to 48 maximize a window in the ways asked for: both. */
export function maximize(window) {
  window.maximize(Meta.MaximizeFlags.BOTH);
}

export function unmaximize(window) {
  window.unmaximize(Meta.MaximizeFlags.BOTH);
}
