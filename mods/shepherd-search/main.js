// Project search with ripgrep, in the focused pane's repository (else its folder).
import { View, div } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { exec, focused, panes, props, run, settings, setShared, shared, spaces, theme } from "herdr";

// shortcut: results stop at MAX_LINES matches; add paging if that is too few.
const MAX_LINES = 400;

// Opens a file in this tab's Shepherd editor, splitting one off the focused pane when the tab has none.
// shortcut: tracks one editor per tab; an editor the person split off by hand is not reused.
function openInEditor(file, line, on) {
  const tab = spaces().find(s => s.active)?.tabs.find(t => t.active)?.id;
  const editors = shared("shepherd-editor.tabs") ?? {};
  const id = editors[tab];
  if (id && panes().some(p => p.tab === tab && p.mod === "shepherd-editor")) {
    setShared(`shepherd-editor.open:${id}`, { file, line, on, n: Date.now() });
    return;
  }
  const fresh = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const live = new Set(spaces().flatMap(s => s.tabs.map(t => t.id)));
  const kept = Object.fromEntries(Object.entries(editors).filter(([t]) => live.has(t)));
  setShared("shepherd-editor.tabs", { ...kept, [tab]: fresh });
  run("pane.split", { direction: "right", mod: "shepherd-editor", props: { id: fresh, file, line, on } });
}

function location() {
  const space = spaces().find(s => s.active), f = focused();
  const pane = f?.pane ? panes().find(p => p.pane === f.pane) : null;
  return { cwd: pane?.cwd || f?.cwd || space?.folder, on: space?.machine ?? null };
}

export default class Search extends View {
  init(_props, cx) {
    this.groups = [];
    this.input = InputState.new({ placeholder: "Search the project" });
    this.input.on("change", (_e, cx) => {
      const query = this.input.value();
      const asked = this.asked = (this.asked ?? 0) + 1;
      cx.timer.after(250, cx => { if (asked === this.asked) this.search(query, cx); });
    });
    this.input.on("submit", (_e, cx) => this.search(this.input.value(), cx));
  }

  search(query, cx) {
    const asked = this.asked = (this.asked ?? 0) + 1;
    this.error = null; this.limited = false;
    if (query.trim().length < 2) { this.groups = []; this.searching = false; cx.notify(); return; }
    const { cwd, on } = location();
    if (!cwd) { this.error = "No folder"; cx.notify(); return; }
    this.searching = true; cx.notify();
    cx.spawn(async cx => {
      try {
        const top = await exec("git", ["rev-parse", "--show-toplevel"], { cwd, on }).catch(() => null);
        const root = top?.code === 0 ? top.stdout.trim() : cwd;
        // head stops rg once there are enough lines: a one-letter query in a big repo prints ~100 MB.
        const r = await exec("sh", ["-c", `rg --line-number --no-heading --color never --fixed-strings --smart-case --max-columns 300 --max-count 50 -- "$1" . < /dev/null | head -n ${MAX_LINES + 1}`,
          "shepherd-search", query], { cwd: root, on, timeout: 15000 });
        if (asked !== this.asked) return;
        // The pipe hides rg's exit code: an error is stderr with no matches.
        if (!r.stdout.trim() && r.stderr.trim()) throw new Error(r.stderr.trim());
        const lines = r.stdout.split("\n").filter(Boolean);
        this.limited = lines.length > MAX_LINES;
        const byFile = new Map();
        for (const raw of lines.slice(0, MAX_LINES)) {
          const m = /^(?:\.\/)?(.*?):(\d+):(.*)$/.exec(raw);
          if (!m) continue;
          if (!byFile.has(m[1])) byFile.set(m[1], []);
          byFile.get(m[1]).push({ line: Number(m[2]), text: m[3].trim() });
        }
        this.root = root; this.on = on;
        this.groups = [...byFile].map(([file, matches]) => ({ file, matches }));
      } catch (e) {
        if (asked === this.asked) { this.error = String(e?.message ?? e); this.groups = []; }
      } finally {
        if (asked === this.asked) { this.searching = false; cx.notify(); }
      }
    });
  }

  async close() { this.input.release(); }

  render() {
    const t = theme(), bare = props()?.bare === true;
    const count = this.groups.reduce((n, g) => n + g.matches.length, 0);
    const summary = this.searching ? "Searching…" : count ? `${count}${this.limited ? "+" : ""} matches · ${this.groups.length} files` : "";
    const header = h_flex().h(bare ? 32 : 42).flex_none().px(14).gap(8).items_center()
      .when(!bare, el => el.border_b(1).border_color(t.border))
      .child(div().font_family("IBM Plex Mono").text_size(11).text_color(t.muted).child("SEARCH"))
      .child(div().flex_1().min_w(0).truncate().text_right().font_family("IBM Plex Mono").text_size(11).text_color(t.dim)
        .child(summary));
    const results = v_flex().id("search-results").flex_1().min_h(0).overflow_y_scrollbar().px(6).pb(6)
      .when(Boolean(this.error), el => el.child(div().p(8).text_size(12).text_color(t.blocked).child(this.error)))
      .when(!this.error && !this.searching && this.input.value().trim() && !count,
        el => el.child(div().p(8).text_size(12).text_color(t.dim).child("No matches")))
      .children(this.groups.flatMap(({ file, matches }) => [
        h_flex().id(`sf-${file}`).flex_none().pt(12).pb(4).px(8).gap(8).items_baseline()
          .child(div().font_semibold().text_size(13).child(file.split("/").pop()))
          .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.dim).child(file.split("/").slice(0, -1).join("/")))
          .child(div().text_size(12).text_color(t.dim).child(String(matches.length))),
        ...matches.map(({ line, text }) => h_flex().id(`sm-${file}:${line}`).flex_none().h(28).px(8).gap(8).items_center()
          .rounded(6).cursor_pointer().hover(s => s.bg(t.hover)).on_click(() => openInEditor(`${this.root}/${file}`, line, this.on))
          .font_family(settings().font_family).text_size(12)
          .child(div().w(36).flex_none().text_color(t.dim).child(String(line)))
          .child(div().flex_1().min_w(0).truncate().child(text))),
      ]))
      .when(this.limited, el => el.child(div().p(8).text_size(11).text_color(t.dim).child(`Showing the first ${MAX_LINES} matches`)));
    return v_flex().id("shepherd-search").size_full().min_h(0).overflow_hidden().text_color(t.foreground).text_size(13)
      .when(!bare, el => el.rounded(10).bg(t.background).border_1().border_color(t.border))
      .child(header)
      .child(div().flex_none().px(12).pb(8).child(Input.new(this.input).h(32).px(12).items_center().rounded(8)
          .border(1).border_color(t.input).bg(t.raised).font_family(settings().font_family).text_size(13).text_color(t.foreground)))
      .child(results);
  }
}
