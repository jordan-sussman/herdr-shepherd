// Based on Herdr's built-in sheet-side mod (Apache License 2.0), changed for the Shepherd layout.
import { View, div, image, svg } from "gpui-kit";
import { h_flex, v_flex, ScrollHandle } from "gpui-base";
import { agents, appHome, checking, keys, layout, nextCommand, notify, openOverlay, playSound, props, readTextFile, run, settings, shared, spaces, theme, updates, window, writeTextFile } from "herdr";
import { AgentList, groupedBySpace } from "./agents.js";
import { SidebarMenu, formatShortcut, icon } from "./menus.js";
import { SpaceList } from "./spaces.js";
import { SIDEBAR, DEFAULT_SIDEBAR_WIDTH, expanded, findNode, sidebarMode, rememberWidth, toggleSidebar } from "./sidebar.js";

const wordmarkOnTop = () => window()?.platform === "macos" && !window()?.fullscreen;

const settingsPath = () => `${appHome()}/settings.json`;

const GLOW_PULSES = 3, GLOW_MS = 2700;
// The sheep swaps between two poses with hard cuts, never tweened.
const SHEEP_STRIDE_MS = 180;
const SHEEP_NIBBLE = [[6000, true], [200, false], [200, true], [200, false]];
const MEADOW_STEP = 8, MEADOW_MAX = 320;
// Herdr turns an agent you watched finish straight to idle. The sheep and meadow count it as done for this long.
const DONE_HOLD_MS = 60 * 1000;
const isLight = c => [1, 3, 5].reduce((sum, i) => sum + parseInt(c.slice(i, i + 2), 16), 0) > 3 * 128;
const mix = (from, to, k) => "#" + [1, 3, 5].map(i => Math.round(parseInt(from.slice(i, i + 2), 16) * (1 - k)
  + parseInt(to.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");

async function setSounds(enabled) {
  const path = settingsPath();
  const text = await readTextFile(path);
  const s = JSON.parse(text ?? "{}");
  s.sounds = { ...s.sounds, enabled };
  await writeTextFile(path, JSON.stringify(s, null, 2) + "\n", text);
}

export default class SheetSide extends View {
  init(_props, cx) {
    const options = props();
    if (options?.menu) { this.menu = new SidebarMenu(options, cx); return; }
    this.part = options?.part ?? "spaces";
    // ctrl-1…9 in layout:shepherd count main spaces only; worktree spaces have no number.
    cx.spawn(async () => {
      for (;;) {
        const n = /^space(\d)$/.exec(await nextCommand())?.[1];
        const id = n && shared("shepherd-side.mains")?.[n - 1];
        if (id) run("space.select", { id });
      }
    });
    const persist = !checking();
    if (this.part === "spaces") {
      this.spaces = new SpaceList(cx, persist);
      this.scroll = ScrollHandle.new();
    } else if (this.part === "agents") {
      this.agents = new AgentList(cx, persist);
    }
  }

  button(t, id, glyph, label, action) {
    return h_flex().id(id).size(26).flex_none().items_center().justify_center().rounded(7)
      .text_color(t.dim).hover(s => s.bg(t.hover).text_color(t.foreground)).cursor_pointer().tooltip(label)
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation()).cursor_pointer().on_click(action).child(icon(glyph, 15));
  }

  search(t, mac, width) {
    const hint = formatShortcut(keys().find(k => k.section === "global" && k.action === "app.palette")?.keys, mac);
    return h_flex().id("sheet-search").h(28).flex_1().min_w(0).items_center().px(9).gap(8).rounded(7)
      .bg(t.hover).text_color(t.dim).hover(s => s.bg(t.selected).text_color(t.foreground)).cursor_pointer()
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation()).cursor_pointer().on_click(() => run("app.palette"))
      .child(image("frame/welcome/herdr.png").size(16).rounded(4).flex_none())
      .child(div().flex_1().min_w(0).truncate().text_size(12.5).child("Search or run"))
      .when(Boolean(hint) && width >= 210, el => el.child(div().flex_none().text_size(11).child(hint)));
  }

  dial(t) {
    const states = new Set(agents().map(a => a.status));
    if (states.has("blocked")) return div().size(10).rounded_full().bg(t.accent_foreground)
      .loop("width", { from: 6, to: 14, period: 800 }).loop("height", { from: 6, to: 14, period: 800 });
    if (states.has("working")) return svg("mods/shepherd-side/orbit.svg").size(22).text_color(t.accent_foreground).spin(1400);
    return div().size(10).rounded_full().bg(states.has("done") ? t.done : t.accent_foreground);
  }

  statusOf(a) {
    return a.status === "idle" && Date.now() - (this.finished?.get(a.address) ?? -Infinity) < DONE_HOLD_MS ? "done" : a.status;
  }

  // Needs you: bleats on each glow pulse. Working: runs. Done: lies down and chews on each pulse. Idle: grazes.
  sheep(t, cx) {
    const states = new Set(agents().map(a => this.statusOf(a)));
    const glow = this.glow;
    const [kind, alt] = states.has("blocked") ? ["bleat", glow?.status === "blocked" && glow.level > 0.5]
      : states.has("working") ? ["run", this.stride % 2 === 1]
      : states.has("done") ? ["lie", glow?.status === "done" && glow.level > 0.5]
      : ["graze", this.nibble];
    this.sheepClock(kind, cx);
    return image(`mods/shepherd-side/sheep/${kind}-${alt ? "b" : "a"}-${isLight(t.chrome) ? "light" : "dark"}.png`)
      .w(64).h(56).flex_none();
  }

  // Only running and grazing move on a clock. It stops while the window is hidden; the next render starts it again.
  sheepClock(kind, cx) {
    if (this.clock?.kind === kind) return;
    const clock = (this.clock = { kind });
    this.stride = 0;
    this.nibble = false;
    const alive = () => {
      if (this.clock !== clock) return false;
      if (window()?.visible !== false) return true;
      this.clock = null;
      return false;
    };
    if (kind === "run") {
      const step = cx => {
        if (!alive()) return;
        this.stride++;
        cx.notify();
        cx.timer.after(SHEEP_STRIDE_MS, step);
      };
      cx.timer.after(SHEEP_STRIDE_MS, step);
    } else if (kind === "graze") {
      const step = i => cx => {
        if (!alive()) return;
        this.nibble = SHEEP_NIBBLE[i][1];
        cx.notify();
        const next = (i + 1) % SHEEP_NIBBLE.length;
        cx.timer.after(SHEEP_NIBBLE[next][0], step(next));
      };
      cx.timer.after(SHEEP_NIBBLE[0][0], step(0));
    }
  }

  // When any agent finishes or needs you, the sheep chews or bleats and the rail's grille glows, three times. This
  // includes the agent you're looking at: Herdr marks that one idle, not done, so working → idle counts as finishing.
  watchAlerts(cx) {
    const now = new Map(agents().map(a => [a.address, a.status]));
    const before = this.statuses;
    this.statuses = now;
    if (!before) return;
    const changed = [...now].filter(([id, s]) => before.get(id) !== s);
    const finished = changed.filter(([id, s]) => before.get(id) === "working" && (s === "done" || s === "idle"));
    if (finished.length) {
      const now = Date.now();
      this.finished = new Map([...(this.finished ?? [])].filter(([, at]) => now - at < DONE_HOLD_MS)
        .concat(finished.map(([id]) => [id, now])));
      cx.timer.after(DONE_HOLD_MS + 50, cx => cx.notify()); // redraw just after the hold ends
    }
    const status = changed.some(([, s]) => s === "blocked") ? "blocked" : finished.length ? "done" : null;
    if (!status) return;
    // Herdr sounds "needs you" and unseen "done" itself; an agent you watched finish turns idle silently, so sound it here.
    if (status === "done" && finished.every(([, s]) => s === "idle") && settings().sounds?.enabled !== false) playSound("done");
    const glow = (this.glow = { status, level: 0 });
    const start = Date.now();
    const step = cx => {
      if (this.glow !== glow) return;
      const p = (Date.now() - start) / GLOW_MS;
      if (p >= 1) this.glow = null;
      else { glow.level = Math.sin(Math.PI * GLOW_PULSES * p) ** 2; cx.timer.after(40, step); }
      cx.notify();
    };
    cx.timer.after(40, step);
  }

  grille(t, rows = 7) {
    const glow = this.glow;
    const hole = glow ? mix(t.border, glow.status === "blocked" ? t.blocked : t.working, glow.level) : t.border;
    const dot = () => div().size(4).flex_none().rounded_full().bg(hole);
    // Only whole holes: each takes 4 pt plus a 3 pt gap.
    const cols = Math.max(0, Math.floor(((this.grilleWidth ?? 0) / settings().zoom + 3) / 7));
    const row = () => h_flex().justify_center().gap(3).children(Array.from({ length: cols }, dot));
    return div().id("logo-grille").flex_1().min_w(0).h_full().overflow_hidden().flex().flex_col().justify_center().gap(3)
      .on_size_change(({ width }, cx) => {
        if (width === this.grilleWidth) return;
        this.grilleWidth = width;
        cx.notify();
      })
      .children(Array.from({ length: rows }, row));
  }

  logo(t, narrow, cx) {
    if (narrow) {
      this.clock = null;
      return v_flex().flex_none().pt(6).pb(4).gap(8).items_center()
        .child(div().size(28).flex_none().rounded_full().bg(t.accent).flex().items_center().justify_center().child(this.dial(t)))
        .child(h_flex().w(46).h(18).child(this.grille(t, 3)));
    }
    return h_flex().flex_none().h(64).px(16).gap(8).items_center()
      .child(this.sheep(t, cx))
      .when(!wordmarkOnTop(), el => el.child(this.wordmark(t, 26)))
      // -12 joins the meadow's ground line to the end of the one in the sheep image.
      .child(this.meadow(t).ml(wordmarkOnTop() ? -12 : 8));
  }

  // Grass grows toward the flowers while agents work, one step per 30 s of the longest run, and clears once
  // every agent is idle. One flower stands for each state that has an agent in it. Redraws ride the sheep's clock.
  meadow(t) {
    const list = agents();
    const count = status => list.filter(a => this.statusOf(a) === status).length;
    const need = count("blocked"), work = count("working"), done = count("done");
    const since = list.filter(a => a.status === "working" && a.since).map(a => a.since);
    if (since.length) this.field = Math.min(MEADOW_MAX, MEADOW_STEP * (1 + Math.floor((Date.now() - Math.min(...since)) / 30000)));
    else if (!need && !done) this.field = 0;
    const light = isLight(t.chrome);
    const art = name => `mods/shepherd-side/sheep/${name}-${light ? "light" : "dark"}.png`;
    const states = [[need, "needs you", t.blocked], [work, "working", t.working], [done, "done", t.done]].filter(([n]) => n);
    const label = states.length ? states : list.length ? [[list.length, "idle", t.muted]] : [];
    const flowers = [[done, "done"], [work, "work"], [need, "need"]].filter(([n]) => n);
    return div().relative().flex_1().min_w(0).h(56).overflow_hidden()
      .child(div().absolute().left(0).right(0).top(53).h(1).bg(light ? "#a7a3c8" : "#3b3478"))
      .child(div().absolute().left(0).top(45).h(9).w(this.field ?? 0).overflow_hidden()
        .child(image(art("grass")).w(MEADOW_MAX).h(9).flex_none()))
      .child(h_flex().absolute().right(0).top(37).gap(4)
        .children(flowers.map(([, kind]) => image(art(`flower-${kind}`)).w(7).h(17).flex_none())))
      .child(h_flex().absolute().right(0).top(6).text_size(9).font_family("IBM Plex Mono").font_medium()
        .children(label.flatMap(([n, word, color], i) => [
          ...(i ? [div().mx(3).text_color(t.muted).child("·")] : []),
          div().text_color(color).child(`${n} ${word}`.toUpperCase()),
        ])));
  }

  wordmark(t, size) {
    return div().flex_none().text_size(size).font_family("Doto").font_bold().text_color(t.foreground).child("HERDR");
  }

  top(t, narrow, mac, width) {
    const hint = formatShortcut(keys().find(k => k.section === "global" && /layout\.toggle.*sidebar/.test(JSON.stringify(k)))?.keys, mac);
    const label = (narrow ? "Expand sidebar" : sidebarMode() === "hide" ? "Hide sidebar" : "Fold sidebar") + (hint ? `  ${hint}` : "");
    const toggle = this.button(t, "sheet-sidebar-toggle", "sidebar", label,
      toggleSidebar);
    const hasLights = mac && !window()?.fullscreen;
    if (narrow) {
      // The bottom expand button stays clear of the native title bar at any zoom.
      const rail = h_flex().size_full().justify_center();
      return hasLights && window()?.titlebar === "none" ? rail : rail.items_center().child(toggle);
    }

    // Centered in the full row, like the tab pills, so the toggle and the pills share one middle line.
    if (hasLights) return h_flex().relative().size_full().pr(8).items_center().justify_end()
      .child(div().absolute().top(0).bottom(0).left(0).right(0).flex().items_center().justify_center().child(this.wordmark(t, 20)))
      .child(toggle);
    return h_flex().size_full().pl(10).pr(8).gap(3).items_center().child(this.search(t, mac, width)).child(toggle);
  }

  // "Agents 12": the window has no status row to count them. Grouped by space, no
  // "Needs you" group says how many need you, so the heading does.
  agentsTitle(t) {
    const list = agents();
    const needs = groupedBySpace() ? list.filter(a => a.status === "blocked").length : 0;
    return h_flex().gap(6).items_center().child("AGENTS")
      .when(list.length > 0, el => el.child(div().text_color(t.dim).opacity(0.8).child(String(list.length))))
      .when(needs > 0, el => el.child(div().text_color(t.blocked).child(`${needs} ${needs === 1 ? "needs" : "need"} you`)));
  }

  heading(t, title) {
    // pr(0): the heading's 26 px button then puts its icon 16 px from the sidebar edge, like every row's.
    return h_flex().h(30).flex_none().pl(8).pr(0).items_center().justify_between()
      .text_size(11).font_family("IBM Plex Mono").font_medium().text_color(t.muted).child(title);
  }

  footer(t, narrow) {
    const machine = spaces().find(s => s.active)?.machine ?? null;
    const label = machine ?? "This computer";
    const openMachines = () => openOverlay({ mod: "shepherd-side", kind: "popup", width: 220, height: 320,
      props: { menu: "machines" } });
    const settingsButton = this.button(t, "sheet-settings", "settings", "Settings", () => run("app.settings"))
      .relative().when(Boolean(updates().app.ready), el => el.child(div().absolute().top(3).right(3).size(5).rounded_full().bg(t.accent)));
    const themeButton = h_flex().id("shepherd-theme").size(26).flex_none().items_center().justify_center().rounded(7)
      .text_color(t.dim).hover(s => s.bg(t.hover).text_color(t.foreground)).cursor_pointer().tooltip("Theme")
      .cursor_pointer().on_click(() => openOverlay({ mod: "shepherd-theme", kind: "popup", width: 280, height: 184 }))
      .child(svg("mods/shepherd-side/contrast.svg").size(15).flex_none());
    const on = settings().sounds?.enabled !== false;
    const soundButton = h_flex().id("shepherd-sound").size(26).flex_none().items_center().justify_center().rounded(7)
      .text_color(on ? t.dim : t.muted).hover(s => s.bg(t.hover).text_color(t.foreground)).cursor_pointer()
      .tooltip(on ? "Mute alert sounds" : "Turn alert sounds on").accessibility_label(on ? "Mute alert sounds" : "Turn alert sounds on")
      .on_click((_e, cx) => cx.spawn(async cx => {
        try { await setSounds(!on); cx.notify(); }
        catch (e) { notify({ title: "Couldn't change alert sounds", body: String(e?.message ?? e), level: "error" }); }
      }))
      .child(svg(`mods/shepherd-side/sound-${on ? "on" : "off"}.svg`).size(15).flex_none());
    if (narrow) return h_flex().size_full().items_center().justify_center()
      .child(soundButton.w(22)).child(themeButton.w(22)).child(settingsButton.w(22));

    // A hairline like the one over Agents: a long list ends here instead of running into the footer.
    return h_flex().size_full().px(8).items_center().justify_between().border_t(1).border_color(t.border)
      .child(h_flex().id("sheet-machines").h(28).min_w(0).px(8).gap(9).items_center().rounded(7)
        .text_size(12.5).text_color(t.muted).hover(s => s.bg(t.hover).text_color(t.foreground)).cursor_pointer().on_click(openMachines)
        .child(icon(machine ? "server" : "monitor", 15))
        .child(div().min_w(0).truncate().child(label)).child(icon("chevron-down", 13)))
      .child(h_flex().gap(2).child(soundButton).child(themeButton).child(settingsButton));
  }

  revealSpace() {
    if (this.spaces.activeAt >= 0) this.scroll.scroll_to_item(this.spaces.activeAt);
  }

  cancelSpaceDrag(cx) {
    if (this.spaces.pressed === null) return;
    this.spaces.pressed = this.spaces.over = null;
    cx.notify();
  }

  spaceList(t, narrow, mac, width, cx) {
    const allSpaces = spaces();
    const spaceRows = this.spaces.rows(t, narrow, allSpaces);
    const active = allSpaces.find(s => s.active)?.id;
    if (active !== this.revealed || this.spaces.activeAt !== this.revealedAt || this.narrow !== narrow) {
      this.revealed = active;
      this.revealedAt = this.spaces.activeAt;
      this.narrow = narrow;
      this.revealSpace();
    }
    return v_flex().size_full().min_h(0).text_size(13)
      .on_window_mouse_move((e, cx) => {
        if (e.pressed_button !== "left") this.cancelSpaceDrag(cx);
      })
      .child(this.logo(t, narrow, cx))
      .child(this.heading(t, narrow ? "" : "SPACES").mt(1).mx(narrow ? 0 : 8)
        .when(narrow, el => el.justify_center().gap(2).px(0)
          .child(this.button(t, "sheet-rail-expand", "sidebar", "Expand sidebar", toggleSidebar)))
        .child(this.button(t, "sheet-new-space", "plus", "New space", () => run("space.new"))))
      .child(v_flex().id("sheet-spaces").flex_1().min_h(0).px(narrow ? 0 : 8)
        .overflow_y_scrollbar().mode("hover").track_scroll(this.scroll)
        .on_size_change((_size, cx) => {
          if (this.spaces.activeAt < 0) return;
          this.revealSpace();
          cx.notify();
        })
        .on_mouse_up("left", (_e, cx) => {
          if (this.spaces.pressed === null) return;
          this.spaces.drop();
          cx.notify();
        })
        .children(spaceRows));
  }

  agentList(t, narrow) {
    const grouped = groupedBySpace();
    const sort = this.button(t, "sheet-agent-sort", grouped ? "layers" : "clock",
      `Sort agents: ${grouped ? "Grouped by space" : "Priority"}`,
      () => openOverlay({ mod: "agents", kind: "popup", width: 200, height: 140, props: { sortMenu: true } }));
    return v_flex().size_full().min_h(0).text_size(13)
      .when(!narrow, el => el.child(this.heading(t, this.agentsTitle(t)).mx(8).mt(6).child(sort)))
      .when(!narrow && agents().length === 0, el => el.child(div().px(16).text_size(12).line_height("18px").text_color(t.dim)
        .tooltip("Older versions and agents inside tmux may not report it.")
        .child("Agents show up here once they report their status.")))
      .child(v_flex().id("sheet-agents").flex_1().min_h(0).px(narrow ? 0 : 8).when(narrow, el => el.pt(8))
        .overflow_y_scrollbar().mode("hover").children(this.agents.rows(t, narrow)));
  }

  render(cx) {
    const t = theme();
    if (this.menu) return this.menu.render(t);
    const root = layout();
    const node = findNode(root, SIDEBAR.id);
    const width = node?.size?.px ?? DEFAULT_SIDEBAR_WIDTH;
    const narrow = !expanded(width);
    if (this.part === "top") rememberWidth(root, node);
    if (this.spaces) this.watchAlerts(cx);
    switch (this.part) {
      case "top": return this.top(t, narrow, window()?.platform === "macos", width);
      case "foot": return this.footer(t, narrow);
      case "agents": return this.agents ? this.agentList(t, narrow) : div().size_full();
      default: return this.spaces ? this.spaceList(t, narrow, window()?.platform === "macos", width, cx) : div().size_full();
    }
  }
}
