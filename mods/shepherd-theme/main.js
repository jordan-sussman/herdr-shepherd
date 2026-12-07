// Appearance and terminal colors for the Shepherd layout, in one popup.
import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { appHome, layout, notify, readTextFile, shared, theme, writeTextFile } from "herdr";

// The Shepherd layout names its own light theme: shepherd-light-ink has dark terminals, shepherd-light light ones.
const TERMINALS = { dark: "shepherd-light-ink", match: "shepherd-light" };

const settingsPath = () => `${appHome()}/settings.json`;

// settings() leaves out `appearance`, so read the file.
async function readAppearance() {
  return JSON.parse((await readTextFile(settingsPath())) ?? "{}").appearance ?? "system";
}

async function setAppearance(value) {
  const path = settingsPath();
  const text = await readTextFile(path);
  const s = JSON.parse(text ?? "{}");
  if (value === "system") delete s.appearance; else s.appearance = value;
  await writeTextFile(path, JSON.stringify(s, null, 2) + "\n", text);
}

// Edit only `theme` in the file: layout.set would also save the current clicks into it.
async function setTerminals(value) {
  const path = `${appHome()}/layouts/shepherd.json`;
  const text = await readTextFile(path);
  const l = JSON.parse(text);
  l.theme = { light: TERMINALS[value], dark: "shepherd-dark" };
  await writeTextFile(path, JSON.stringify(l, null, 2) + "\n", text);
}

export default class Theme extends View {
  init(_props, cx) {
    cx.spawn(async cx => { this.appearance = await readAppearance(); cx.notify(); });
  }

  segment(t, id, choices, current, pick) {
    return h_flex().h(32).p(2).gap(2).rounded_full().border(1).border_color(t.border).bg(t.surface)
      .children(choices.map(([value, label]) => {
        const on = value === current;
        return h_flex().id(`${id}-${value}`).flex_1().h(26).items_center().justify_center().rounded_full().text_size(13)
          .bg(on ? t.solid : "#00000000").text_color(on ? t.solid_foreground : t.foreground)
          .when(!on, el => el.cursor_pointer().hover(s => s.bg(t.hover)))
          .cursor_pointer().on_click((_e, cx) => { if (!on) pick(value, cx); })
          .child(label);
      }));
  }

  row(t, label, control) {
    return v_flex().gap(8)
      .child(div().font_family("IBM Plex Mono").text_size(11).text_color(t.muted).child(label))
      .child(control);
  }

  render() {
    const t = theme();
    const appearance = this.appearance;
    const onShepherd = shared("layout") === "shepherd";
    const terminals = layout()?.theme?.light === TERMINALS.match ? "match" : "dark";
    return v_flex().size_full().p(16).gap(16).text_color(t.foreground)
      .child(this.row(t, "APPEARANCE", this.segment(t, "appearance",
        [["light", "Light"], ["dark", "Dark"], ["system", "System"]], appearance,
        (value, cx) => cx.spawn(async cx => {
          try { await setAppearance(value); this.appearance = value; cx.notify(); }
          catch (e) { notify({ title: "Couldn't change the appearance", body: String(e?.message ?? e), level: "error" }); }
        }))))
      .child(onShepherd
        ? this.row(t, "TERMINALS IN LIGHT MODE", this.segment(t, "terminals",
            [["dark", "Dark"], ["match", "Match theme"]], terminals,
            value => setTerminals(value).catch(e => notify({ title: "Couldn't change the terminal colors", body: String(e?.message ?? e), level: "error" }))))
        : div().text_size(12).text_color(t.dim).child("Terminal colors are set by the Shepherd layout."));
  }
}
