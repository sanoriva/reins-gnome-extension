import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

/** Reins AI writes it when it starts, readable only by the user. */
const KEY_FILE = GLib.build_filenamev([GLib.get_home_dir(), '.reins', 'desktop-key']);
const MIN_KEY_LENGTH = 32;

Gio._promisify(Gio.File.prototype, 'load_contents_async');

/** Read without blocking GNOME Shell. */
async function readKey() {
  try {
    const [bytes] = await Gio.File.new_for_path(KEY_FILE).load_contents_async(null);
    return new TextDecoder().decode(bytes).trim();
  } catch {
    return '';
  }
}

/** Compared letter by letter to the end, so how long a wrong key takes tells nothing about Reins AI's key. */
function sameKey(given, own) {
  if (typeof given !== 'string' || given.length !== own.length) return false;
  let difference = 0;
  for (let at = 0; at < own.length; at++) difference |= given.charCodeAt(at) ^ own.charCodeAt(at);
  return difference === 0;
}

/**
 * The one connection to the session bus that may use the desktop: the Reins AI that showed the key. It stays the owner
 * while it is connected; when it leaves, `onLeave` lets go of anything it held.
 */
export class Owner {
  #name = null;
  #watch = 0;
  #onLeave;

  constructor(onLeave) {
    this.#onLeave = onLeave;
  }

  /** Whether the key is Reins AI's: then `sender` becomes the owner. */
  async claim(sender, key) {
    const own = await readKey();
    if (own.length < MIN_KEY_LENGTH || !sameKey(key, own)) return false;
    this.release();
    this.#name = sender;
    this.#watch = Gio.bus_watch_name_on_connection(Gio.DBus.session, sender, Gio.BusNameWatcherFlags.NONE, null, () =>
      this.release(),
    );
    return true;
  }

  is(sender) {
    return this.#name !== null && sender === this.#name;
  }

  release() {
    if (this.#watch) Gio.bus_unwatch_name(this.#watch);
    const hadOwner = this.#name !== null;
    this.#watch = 0;
    this.#name = null;
    if (hadOwner) this.#onLeave();
  }
}
