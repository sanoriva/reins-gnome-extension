import Gio from 'gi://Gio';
import Shell from 'gi://Shell';

Gio._promisify(Shell.Screenshot.prototype, 'screenshot_area');

const MAX_SIDE = 16384;

/** A PNG of a part of the screen, in GNOME's coordinates, as bytes. Without the shutter sound or flash. */
export async function pictureOfArea(x, y, width, height) {
  const isArea = [x, y, width, height].every(Number.isInteger) && width > 0 && height > 0;
  if (!isArea || width > MAX_SIDE || height > MAX_SIDE) throw new Error('That is not a part of the screen.');
  const stream = Gio.MemoryOutputStream.new_resizable();
  await new Shell.Screenshot().screenshot_area(x, y, width, height, stream);
  stream.close(null);
  return stream.steal_as_bytes();
}
