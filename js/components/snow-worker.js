/** PLV — draws the snow on its own thread: a busy page (opening, loading, rendering) cannot make it stutter. */
import { createSnow } from './snow-core.js?v=51';

let snow = null;
self.onmessage = ({ data }) => {
  if (data.canvas) snow = createSnow(data.canvas, (s) => new OffscreenCanvas(s, s));
  if (data.size) snow.resize(data.size);
  if ('run' in data) snow.run(data.run);
};
