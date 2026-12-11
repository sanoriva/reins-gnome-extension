import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';

import { DesktopService } from './service.js';

/** While it is on, Reins AI can reach the desktop through it (see service.js); off, nothing is left behind. */
export default class ReinsExtension extends Extension {
  enable() {
    this._service = new DesktopService();
  }

  disable() {
    this._service?.destroy();
    this._service = null;
  }
}
