import { View, div, image } from "gpui-kit";
import { v_flex } from "gpui-base";
import { theme, window } from "herdr";

// Like the sidebar sheep: hard cuts only. A double nibble every 6 s, and a cloud that steps 2 pt at a time.
const NIBBLE = [[6000, true], [200, false], [200, true], [200, false]];
const CLOUD_MS = 333, CLOUD_FROM = -24, CLOUD_TO = 264;
const isLight = c => [1, 3, 5].reduce((sum, i) => sum + parseInt(c.slice(i, i + 2), 16), 0) > 3 * 128;
const shown = () => window()?.visible !== false;

// The sheet when no space is open. shepherd-tabs shows it in place of the tab block, because a block
// can't round its corners and a rounded parent would switch off the pane corners.
export default class Empty extends View {
  init(_props, cx) {
    this.nibble = false;
    this.cloud = CLOUD_FROM;
    const nibble = i => cx => {
      this.nibble = NIBBLE[i][1];
      if (shown()) cx.notify();
      const next = (i + 1) % NIBBLE.length;
      cx.timer.after(NIBBLE[next][0], nibble(next));
    };
    cx.timer.after(NIBBLE[0][0], nibble(0));
    const drift = cx => {
      this.cloud = this.cloud >= CLOUD_TO ? CLOUD_FROM : this.cloud + 2;
      if (shown()) cx.notify();
      cx.timer.after(CLOUD_MS, drift);
    };
    cx.timer.after(CLOUD_MS, drift);
  }

  render() {
    const t = theme();
    const art = name => `mods/shepherd-empty/${name}-${isLight(t.chrome) ? "light" : "dark"}.png`;
    return v_flex().size_full().items_center().justify_center().gap(8)
      .child(div().relative().w(256).h(88).mb(14).overflow_hidden()
        .child(image(art("cloud")).absolute().left(this.cloud).top(6).w(20).h(6))
        .child(image(art(`hills-${this.nibble ? "b" : "a"}`)).absolute().left(0).top(0).w(256).h(88)))
      .child(div().text_size(15).font_semibold().text_color(t.foreground).child("No space open"))
      .child(div().text_size(13).text_color(t.muted).child("A space keeps a folder, its terminals, and its agents together."));
  }
}
