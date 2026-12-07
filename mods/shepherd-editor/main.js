// A file editor pane. Files and Search open it with `shepherd-editor.open:<id>` in shared state
// (see openInEditor in those mods), so each tab keeps one editor.
import { View, div } from "gpui-kit";
import { v_flex, h_flex, EditorState, Editor } from "gpui-base";
import { notify, props, readTextFile, settings, setShared, shared, theme, writeTextFile } from "herdr";

const LANG = { js: "javascript", mjs: "javascript", cjs: "javascript", jsx: "javascript", ts: "typescript", tsx: "typescript",
  rb: "ruby", ex: "elixir", exs: "elixir", py: "python", rs: "rust", md: "markdown", yml: "yaml", sh: "bash" };

const lineStart = (text, line) => text.split("\n").slice(0, line - 1).reduce((n, l) => n + l.length + 1, 0);

export default class TeEditor extends View {
  init(_props, cx) {
    const p = props() ?? {};
    this.focus = cx.focus_handle();
    this.handled = shared(`shepherd-editor.open:${p.id}`)?.n ?? 0;
    this.load(p.file, p.line, p.on ?? null, cx);
  }

  load(file, line, on, cx) {
    this.state?.release(); this.state = null;
    Object.assign(this, { file, on, saved: null, error: null, dirty: false });
    if (!file) return;
    // shortcut: one shared "last opened" file, not per editor; enough while each tab has one editor.
    setShared("shepherd-editor.file", { file, on });
    cx.spawn(async cx => {
      try {
        const text = await readTextFile(file, { on });
        if (this.file !== file) return;
        if (text === null) throw new Error("This file no longer exists");
        if (text.includes("\0")) throw new Error("Binary file: no text editing");
        this.saved = text;
        this.state = this.makeState(text);
        if (line) {
          const start = lineStart(text, line);
          this.state.set_selected_range({ start, end: start });
        }
        this.state.focus();
      } catch (e) {
        if (this.file === file) this.error = String(e?.message ?? e);
      } finally { cx.notify(); }
    });
  }

  // Syntax colors are fixed when the state is made, so a theme switch rebuilds it (undo history resets).
  makeState(text) {
    const t = theme(), ext = this.file.split(".").pop();
    this.themeKey = t.background + t.ansi2;
    // writeTextFile only writes on this computer, so files on other machines open read-only.
    const state = EditorState.new({ language: LANG[ext] ?? ext, value: text, readonly: Boolean(this.on),
      syntax: { keyword: t.ansi5, string: t.ansi2, comment: t.dim, function: t.ansi4, type: t.ansi3, number: t.ansi1, constant: t.ansi6, boolean: t.ansi3, variable: t.foreground, operator: t.muted, punctuation: t.muted, "string.escape": t.ansi6 } });
    state.on("change", (_e, cx) => {
      const dirty = state.value() !== this.saved;
      if (dirty !== this.dirty) { this.dirty = dirty; cx.notify(); }
    });
    return state;
  }

  save(cx) {
    if (!this.state || !this.dirty || this.on) return;
    const text = this.state.value(), file = this.file;
    cx.spawn(async cx => {
      try {
        await writeTextFile(file, text, this.saved);
        setShared("shepherd-editor.saved", Date.now());
        if (this.file !== file) return;
        this.saved = text;
        this.dirty = this.state.value() !== text;
      } catch (e) {
        // A rejected write means the file changed on disk since it was opened.
        notify({ title: `Couldn't save ${file.split("/").pop()}`, body: `${e?.message ?? e}. Revert to load the file as it is now.`, level: "error" });
      } finally { cx.notify(); }
    });
  }

  revert(cx) { this.load(this.file, null, this.on, cx); cx.notify(); }

  takeRequest(cx) {
    const request = shared(`shepherd-editor.open:${props()?.id}`);
    if (!request || request.n <= this.handled) return;
    this.handled = request.n;
    if (request.file === this.file) {
      if (request.line && this.state) {
        const start = lineStart(this.state.value(), request.line);
        this.state.set_selected_range({ start, end: start });
        this.state.focus();
      }
      return;
    }
    if (this.dirty) {
      notify({ title: `${this.file.split("/").pop()} has unsaved edits`, body: "Save or revert it before opening another file here.", level: "warning" });
      return;
    }
    this.load(request.file, request.line, request.on ?? null, cx);
  }

  async close() { this.state?.release(); }

  button(t, id, label, action, primary = false, disabled = false) {
    return h_flex().id(id).h(24).px(10).flex_none().items_center().rounded_full().border(1).text_size(12)
      .border_color(primary && !disabled ? t.accent : t.border).bg(primary && !disabled ? t.accent : "#00000000")
      .text_color(primary && !disabled ? t.accent_foreground : disabled ? t.dim : t.foreground)
      .when(!disabled, el => el.cursor_pointer().on_click((_e, cx) => action(cx)))
      .child(label);
  }

  render(cx) {
    const now = theme();
    if (this.state && !this.rebuilding && this.themeKey !== now.background + now.ansi2) {
      // EditorState.new can't run during render, so the rebuild runs just after.
      this.rebuilding = true;
      cx.spawn(async cx => {
        try {
          await cx.sleep(16); // A spawn runs synchronously until its first await, which is still inside render.
          const old = this.state;
          if (!old) return;
          const value = old.value(), range = old.selected_range();
          this.state = this.makeState(value);
          this.state.set_selected_range(range);
          old.release();
        } finally { this.rebuilding = false; cx.notify(); }
      });
    }
    this.takeRequest(cx);
    const t = theme(), s = settings(), name = this.file?.split("/").pop() ?? "No file";
    return v_flex().id("shepherd-editor").track_focus(this.focus).size_full().min_h(0).bg(t.surface).text_color(t.foreground)
      .on_key_down((e, cx) => { if (e.keystroke === "cmd-s") { cx.stop_propagation(); this.save(cx); } })
      .child(h_flex().h(40).flex_none().px(14).gap(8).items_center().border_b(1).border_color(t.border)
        .child(div().font_family(s.font_family).text_size(13).child(name))
        .when(this.dirty, el => el.child(div().size(8).rounded_full().bg(t.accent)).child(div().text_size(12).text_color(t.muted).child("unsaved edits")))
        .when(Boolean(this.on), el => el.child(div().text_size(12).text_color(t.dim).child("read-only: on another machine")))
        .child(div().flex_1())
        .child(this.button(t, "shepherd-revert", "Revert", cx => this.revert(cx), false, !this.dirty))
        .child(this.button(t, "shepherd-save", "Save ⌘S", cx => this.save(cx), true, !this.dirty || Boolean(this.on))))
      .child(this.state
        ? div().flex_1().min_h(0).pl(6).flex().flex_col().child(Editor.new(this.state).font_family(s.font_family).text_size(s.font_size).flex_1().min_h(0))
        : div().p(14).text_color(this.error ? t.blocked : t.dim).child(this.error ?? (this.file ? "Loading…" : "No file")))
      .child(h_flex().h(28).flex_none().px(14).gap(8).items_center().border_t(1).border_color(t.border)
        .font_family("IBM Plex Mono").text_size(11).text_color(this.dirty ? t.accent : t.dim)
        .child(div().flex_1().min_w(0).truncate().text_color(t.dim).child(this.file ?? ""))
        .child(this.dirty ? "edited · ⌘S saves" : "saved"));
  }
}
