import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const BUTTONS = new Set([Clutter.BUTTON_PRIMARY, Clutter.BUTTON_MIDDLE, Clutter.BUTTON_SECONDARY]);
const TURNS = {
  up: Clutter.ScrollDirection.UP,
  down: Clutter.ScrollDirection.DOWN,
  left: Clutter.ScrollDirection.LEFT,
  right: Clutter.ScrollDirection.RIGHT,
};
const MAX_NOTCHES = 100;

/** The virtual devices take the time in microseconds of the monotonic clock. */
const now = () => GLib.get_monotonic_time();
const pressedOrNot = (pressed) => (pressed ? Clutter.ButtonState.PRESSED : Clutter.ButtonState.RELEASED);
const keyState = (pressed) => (pressed ? Clutter.KeyState.PRESSED : Clutter.KeyState.RELEASED);

/** GNOME 50 and later reach it through the stage; before, Clutter gave it. */
function backend() {
  return global.stage.context?.get_backend() ?? Clutter.get_default_backend();
}

/** A mouse and a keyboard of their own, like the ones GNOME's remote desktop uses. What is held is remembered. */
export class Hands {
  #pointer;
  #keyboard;
  #buttons = new Set();
  #keys = new Set();
  /** Text waiting to go to the app, all in one piece: see #commit. */
  #waiting = '';
  #sending = 0;

  constructor() {
    const seat = backend().get_default_seat();
    this.#pointer = seat.create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
    this.#keyboard = seat.create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
  }

  position() {
    const [x, y] = global.get_pointer();
    return [x, y];
  }

  moveTo(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('The point is not a number.');
    this.#pointer.notify_absolute_motion(now(), x, y);
  }

  button(button, pressed) {
    if (!BUTTONS.has(button)) throw new Error(`There is no button ${button}.`);
    this.#pointer.notify_button(now(), button, pressedOrNot(pressed));
    if (pressed) this.#buttons.add(button);
    else this.#buttons.delete(button);
  }

  wheel(turn, notches) {
    const direction = TURNS[turn];
    if (direction === undefined) throw new Error(`The wheel does not turn "${turn}".`);
    for (let notch = 0; notch < Math.min(notches, MAX_NOTCHES); notch++) {
      this.#pointer.notify_discrete_scroll(now(), direction, Clutter.ScrollSource.WHEEL);
    }
  }

  key(keysym, pressed) {
    if (!keysym) throw new Error('There is no key 0.');
    this.#keyboard.notify_keyval(now(), keysym, keyState(pressed));
    if (pressed) this.#keys.add(keysym);
    else this.#keys.delete(keysym);
  }

  /**
   * Text, as GNOME's on-screen keyboard types it: to an app with a text field that takes input methods (GTK, Qt…), the
   * text itself, so any letter arrives; to any other, its keys, so only the letters of the keyboard. Says which.
   */
  type(text) {
    if (Main.inputMethod.currentFocus) {
      this.#commit(text);
      return 'text';
    }
    for (const letter of text) {
      const keysym = Clutter.unicode_to_keysym(letter.codePointAt(0));
      this.key(keysym, true);
      this.key(keysym, false);
    }
    return 'keys';
  }

  /**
   * GNOME sends the app each text at once, but the app takes it only when GNOME says "done", a moment later and once for
   * all, and a newer text replaces one not taken yet (Wayland's text-input-v3). So the text waits and goes in one piece
   * from a task of the same priority as GNOME's "done" (the events' priority, plus one): tasks of one priority run in the
   * order they were made, so each piece is followed by its "done" before the next one goes.
   */
  #commit(text) {
    this.#waiting += text;
    this.#sending ||= GLib.idle_add(GLib.PRIORITY_DEFAULT + 1, () => {
      Main.inputMethod.commit(this.#waiting);
      this.#waiting = '';
      this.#sending = 0;
      return GLib.SOURCE_REMOVE;
    });
  }

  /** Nothing stays held when Reins AI leaves. */
  releaseAll() {
    for (const button of [...this.#buttons]) this.button(button, false);
    for (const keysym of [...this.#keys]) this.key(keysym, false);
  }

  destroy() {
    this.releaseAll();
    if (this.#sending) GLib.source_remove(this.#sending);
    this.#sending = 0;
    this.#pointer = null;
    this.#keyboard = null;
  }
}
