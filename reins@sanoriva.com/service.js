import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import { Hands } from './hands.js';
import { Owner } from './owner.js';
import { pictureOfArea } from './pictures.js';
import { arrangeWindow, focusWindow, listWindows } from './windows.js';

/** What Reins AI and this extension speak; Reins AI asks for an update when it needs a newer one. */
const VERSION = 1;
const PATH = '/com/sanoriva/Reins/Desktop';
const NOT_ALLOWED = 'com.sanoriva.Reins.Error.NotAllowed';
const FAILED = 'com.sanoriva.Reins.Error.Failed';

const INTERFACE = `<node>
  <interface name="com.sanoriva.Reins.Desktop1">
    <method name="Hello">
      <arg type="s" direction="in" name="key"/>
      <arg type="u" direction="out" name="version"/>
    </method>
    <method name="Windows">
      <arg type="s" direction="out" name="windows"/>
    </method>
    <method name="Focus">
      <arg type="t" direction="in" name="id"/>
      <arg type="b" direction="out" name="done"/>
    </method>
    <method name="Arrange">
      <arg type="t" direction="in" name="id"/>
      <arg type="s" direction="in" name="action"/>
      <arg type="(iiii)" direction="in" name="place"/>
      <arg type="s" direction="out" name="why"/>
    </method>
    <method name="Picture">
      <arg type="(iiii)" direction="in" name="area"/>
      <arg type="ay" direction="out" name="png"/>
    </method>
    <method name="Pointer">
      <arg type="(dd)" direction="out" name="at"/>
    </method>
    <method name="MoveTo">
      <arg type="d" direction="in" name="x"/>
      <arg type="d" direction="in" name="y"/>
    </method>
    <method name="Button">
      <arg type="u" direction="in" name="button"/>
      <arg type="b" direction="in" name="pressed"/>
    </method>
    <method name="Wheel">
      <arg type="s" direction="in" name="turn"/>
      <arg type="u" direction="in" name="notches"/>
    </method>
    <method name="Type">
      <arg type="s" direction="in" name="text"/>
      <arg type="s" direction="out" name="how"/>
    </method>
    <method name="Key">
      <arg type="u" direction="in" name="keysym"/>
      <arg type="b" direction="in" name="pressed"/>
    </method>
  </interface>
</node>`;

const NOTHING = new GLib.Variant('()', []);
const bytesReply = (bytes) =>
  GLib.Variant.new_tuple([GLib.Variant.new_from_bytes(new GLib.VariantType('ay'), bytes, true)]);

/**
 * The desktop for Reins AI, on the session bus, in GNOME Shell's own connection. Only the owner (owner.js) is answered:
 * any other caller gets NotAllowed, and nothing is done for it.
 */
export class DesktopService {
  #hands = new Hands();
  #owner = new Owner(() => this.#hands.releaseAll());
  #exported;

  constructor() {
    this.#exported = Gio.DBusExportedObject.wrapJSObject(INTERFACE, this.#methods());
    this.#exported.export(Gio.DBus.session, PATH);
  }

  destroy() {
    this.#owner.release();
    this.#exported.unexport();
    this.#hands.destroy();
  }

  #methods() {
    const hands = this.#hands;
    return {
      HelloAsync: ([key], invocation) => this.#hello(key, invocation),
      WindowsAsync: this.#owned(() => new GLib.Variant('(s)', [JSON.stringify(listWindows())])),
      FocusAsync: this.#owned((id) => new GLib.Variant('(b)', [focusWindow(id)])),
      ArrangeAsync: this.#owned((id, action, place) => new GLib.Variant('(s)', [arrangeWindow(id, action, place)])),
      PictureAsync: this.#owned(async (area) => bytesReply(await pictureOfArea(...area))),
      PointerAsync: this.#owned(() => new GLib.Variant('((dd))', [hands.position()])),
      MoveToAsync: this.#owned((x, y) => hands.moveTo(x, y)),
      ButtonAsync: this.#owned((button, pressed) => hands.button(button, pressed)),
      WheelAsync: this.#owned((turn, notches) => hands.wheel(turn, notches)),
      TypeAsync: this.#owned((text) => new GLib.Variant('(s)', [hands.type(text)])),
      KeyAsync: this.#owned((keysym, pressed) => hands.key(keysym, pressed)),
    };
  }

  async #hello(key, invocation) {
    if (!(await this.#owner.claim(invocation.get_sender(), key))) {
      invocation.return_dbus_error(NOT_ALLOWED, 'That is not the key of Reins AI.');
      return;
    }
    invocation.return_value(new GLib.Variant('(u)', [VERSION]));
  }

  /** A method only the owner may call; what it returns is the reply (nothing, if it returns nothing). */
  #owned(handler) {
    return async (parameters, invocation) => {
      if (!this.#owner.is(invocation.get_sender())) {
        invocation.return_dbus_error(NOT_ALLOWED, 'Only Reins AI, with its key, may use this.');
        return;
      }
      try {
        invocation.return_value((await handler(...parameters)) ?? NOTHING);
      } catch (error) {
        invocation.return_dbus_error(FAILED, String(error?.message ?? error));
      }
    };
  }
}
