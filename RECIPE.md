# Shepherd

A complete redesign of Herdr, with a shepherd for your agents. New layout, themes, type, animations and sounds, in light or dark. A small animated sheep grazes while your agents are idle, runs while they work, bleats when one needs you and lies down when one is done. A meadow grows beside it as the work goes on, and a chime plays when an agent finishes, so a long session feels like progress rather than a wall of panes. Files, search, Git and a code editor are built in.

![Shepherd](preview.png)

## What you see

Left to right: a 268 px sidebar, then the work area (a 46 px tab row over the sheet), with 8 px of chrome around the sheet.

**Sidebar** (surface `#eeece7`, rounded 12 px on the right):

- **Top row, 46 px.** On macOS, the window buttons sit at the left, **HERDR** sits centered in Doto Bold at 20 px, and the fold button is at the right (16 px from the edge). In full screen or on other systems, a search field takes the row, and HERDR moves down next to the icon at 26 px.
- **Icon row, 64 px.** A 64 px pixel sheep stands at the left. Next to it is the meadow: a ground line, grass that grows to the right, and a small flower for each status that has an agent in it. Above the flowers, a count in 9 px Plex Mono capitals reads `1 NEEDS YOU · 2 WORKING · 1 DONE`, or `3 IDLE` when nothing is going on. The art is PNG frames in `mods/shepherd-side/sheep/`, in a light and a dark set.
- **SPACES**, an 11 px IBM Plex Mono label with a + button. Each space is a row with a 9 px rounded-square color mark (orange, yellow `#f2b300`, green, blue `#2c5cff`, grey or ink), the name, the git branch, and a keycap with its shortcut (⌃1, ⌃2…). The keycap is a 20 px two-layer cap: the border color behind, a white face on top, in Plex Mono 10.5 px.
- **AGENTS**, with a count and a sort button. When sorted by status, the agents group under "Needs you", "Working", "Done" and "Idle" (idle folds away). Each row has the agent's icon, its space and tab, its age in Plex Mono, and its status mark at the right edge.
- **Foot, 32 px**, behind a hairline: the machine picker ("This computer") on the left. On the right are sound, theme and settings buttons.

**Tab row, 46 px:** pill tabs, 22 px high. The active tab is orange with dark text, and the others are outlined. A + button follows the tabs, and Files / Search / Git sit at the right in one pill group. With no tabs, the + lines up with the sheet's left edge.

**Sheet** (background `#eeece7`, 11 px corners): the panes. Each pane has a 32 px header with a bold two-digit channel number (`01`, `02`… per tab), the program and the folder in Plex Mono capitals. The focused pane gets a 1 px deep-orange (`#c43a00`) line. A 368 px panel on the right (280 px to 900 px) shows Files, Search or Git.

**Type:** IBM Plex Sans for the UI, IBM Plex Mono for terminals, labels and the editor, and Doto for HERDR.

**Themes:** `shepherd-light` (chrome `#d9d7d1`, ink `#141414`, dim `#615e54`) and `shepherd-dark` (chrome `#0f0f0e`, surface `#1a1917`, ink `#f0eee8`). Status colors: working green `#1c9a51` (dark `#26c066`), needs you `#c43a00` (dark `#ff5a14`), done blue `#2c5cff`, idle `#8e8775`. `shepherd-light-ink` is the light theme with dark terminals.

## How it behaves

- **Working:** a green dot blinks on and off every 0.6 s. This shows in the agent row, the tab pill and the pane header.
- **Needs you:** a steady 8 px deep-orange lamp, with "Needs you" in 11 px medium beside it in full rows.
- **Done:** a steady 8 px blue lamp. When you watch an agent finish, it still shows as done for 1 min.
- **Idle:** an 8 px ring in the idle color.
- **The sheep** follows the most urgent state. It bleats when an agent needs you, runs while one works, lies down when one is done, and grazes when all are idle. Each move is two poses that swap, with nothing in between.
- **The meadow** grows a little every 30 s while an agent works, until it fills the row. It stays while agents are done or need you, and clears when all are idle.
- **The pulse:** when any agent in any space finishes (working → done, or working → idle when you were watching it) or needs you, the sheep chews or bleats 3 times in 2.7 s. Needs you wins.
- **Sounds:** Herdr plays `sounds/shepherd-done.mp3` (rising square blips) and `sounds/shepherd-blocked.mp3` (falling blips). When you watched an agent finish, Herdr stays silent, so the sidebar plays the done sound itself, and the sound always matches the sheep. The sound button mutes both sounds (it writes `sounds.enabled` in `settings.json`). The sheep keeps moving.
- **The fold button** (or ⌘B) folds the sidebar to a 76 px rail. The rail shows the dial, a 7 × 3 vent, the expand and + buttons side by side, 52 px space and agent cells (color mark left, status mark right) and sound / theme / settings in the foot.
- **On the rail,** the dial follows the most urgent state: it pulses for needs you, shows a spinning orbit while working, and turns into a blue dot for done. The vent glows softly with the pulse, green or red.
- **Theme button** opens a small popup: light, dark, or match the system, and dark or matching terminals for the light theme.
- **⌘/** opens the keyboard shortcuts in a dialog with 12 px corners.
- **Space colors:** right-click a space for its menu. The color row is ordered orange, yellow, green, blue, grey, ink.
- **Files and Search** open a file in an editor pane next to the terminal. **Git** follows the focused pane's folder. When the editor has focus, it follows the folder of the editor's file. Git refreshes as soon as you save.
- Every clickable item shows the pointing-hand cursor.

## Built from

- `layouts/shepherd.json`: a root row of `sidebar` (column: `sidebar-top` 46 px → `shepherd-side {part: "top"}`; `sidebar-lists` with `spaces` and `agents` blocks, weight 1, min 90, → `shepherd-side {part: "spaces" | "agents"}`; `sidebar-footer` 32 px → `shepherd-side {part: "foot"}`) and `work` (column: `tabs` 46 px → `shepherd-tabs`; `work-body` row with `sheet-left-margin` 8 px, `sheet`, `sheet-right-margin` 8 px; `work-bottom` 8 px). `sheet` is a row of `main-stack` and `panel`. `main-stack` is a stack of the `main` tab block (`shepherd-pane` headers 32 px high) and `empty` (a column with `background: "background"` holding `shepherd-empty`). `panel` is a stack of `shepherd-files`, `shepherd-search` and `shepherd-changes`, all `bare`. Option `pane_gaps` (off / 4 / 8 / 12) gives rounded, gapped panes, and 11 px corners on `empty`. `shepherd-tabs` selects `empty` when no space is open and `main` otherwise.
- Mods: `shepherd-side` (sidebar: `main.js`, `spaces.js`, `agents.js`, `menus.js`, `sidebar.js`, the `sheep/` PNGs, plus SVGs `orbit`, `sound-on`, `sound-off`, `contrast`), `shepherd-tabs`, `shepherd-pane`, `shepherd-files`, `shepherd-search`, `shepherd-changes`, `shepherd-editor`, `shepherd-empty` (the "No space open" sheet, with rolling hills and a drifting cloud), `shepherd-help` (dialog 640 × 520) and `shepherd-theme` (popup 280 × 184). Most are clones of the shipped `sheet-*`, `files`, `changes` and `help` mods, version 0.1.19.
- Shipped art it borrows: `mods/workspace-chrome/*.svg` (chevrons, plus, pin, sidebar), `mods/tabs/win-*.svg`, `mods/pane/*`.
- `herdr` calls: `agents`, `spaces`, `panes`, `layout`, `theme`, `settings`, `shared` / `setShared`, `playSound`, `openOverlay`, `run` (`layout.resize`, `layout.show`, `layout.hide`, `layout.select`, `pane.focus`, `pane.split`, `space.select`, `space.new`, `app.settings`), `readTextFile` / `writeTextFile` (the editor, and `settings.json` for the sound switch), `exec` (`git`, `rg`, `sh`) and `hc` (machines and pins).
- `themes/shepherd-light.json`, `shepherd-dark.json` and `shepherd-light-ink.json`. `sounds/shepherd-done.mp3` and `shepherd-blocked.mp3`. `keys.json`: a `layout:shepherd` section mapping `cmd-/` and `cmd-shift-/` to `mod.open:shepherd-help`.
- Fonts (not included, all free): IBM Plex Sans and IBM Plex Mono from github.com/IBM/plex (use the **static** TTFs, because the variable ones give no weights), and Doto from Google Fonts. Put them in `fonts/` and set `"font": "IBM Plex Mono"` and `"ui_font": "IBM Plex Sans"` in `settings.json`.
- `settings.json` for the sounds: `"sounds": { "enabled": true, "done": "sounds/shepherd-done.mp3", "blocked": "sounds/shepherd-blocked.mp3" }`.

## Watch out

- Fonts load only when Herdr starts: restart after adding them.
- A block can't have corners, and a rounded parent turns off the pane corners. So the empty sheet is a sibling of `main` in a stack, not a parent: the `empty` column carries the corners, and it needs its own `background` or the corners don't draw.
- The editor can't build its `EditorState` during `render`. It rebuilds in `cx.spawn`, after a short `await cx.sleep(16)`, when the theme changes, so the syntax colors follow light and dark. A theme switch clears undo history.
- The bundled editor grammars cover only bash, html, json, markdown and yaml. Other files open without colors.
- `fs/promises` has no `appendFile`, so log with `exec` while debugging, or saves break.
- The rail's vent counts whole holes from its measured width, `on_size_change` ÷ zoom. Without that, the left column clips.
- Image paths are relative to `~/.config/herdr-app`, not to the mod. Draw the pixel art at 2× so it stays sharp on Retina screens.
- Repos with more than 4096 folders get no folder watch: Files and Git fall back to a 10 s poll.
- Editing `keys.json` stops Herdr from adding new default shortcuts on upgrade. Merge only the `layout:shepherd` section.
- With several editors open, Git follows the file opened last.

## Done when

- `herdr-app check` passes for every `shepherd-*` mod, and `layout.switch {"name": "shepherd"}` shows the layout with no errors in `herdr-app status`.
- HERDR is centered in the top row on macOS, and the sheep and the meadow fill the icon row.
- A working agent shows a blinking green light in its row, its tab and its pane header. The tab text stays still while it blinks. A blocked one shows a deep-orange lamp and "Needs you".
- When an agent finishes, the sheep lies down, a blue flower appears and the done sound plays, whether or not you're watching that agent. Needs you makes the sheep bleat.
- The sound button mutes the sounds, and the sheep keeps moving.
- With all three statuses at once, the count fits beside the sheep without clipping.
- Folding the sidebar gives the 76 px rail with the dial, a small vent, expand and + side by side, and sound / theme / settings in the foot.
- With no space open, the sheet has 11 px corners, rolling hills, and the + lines up with its left edge.
- Switching to dark recolors the editor's syntax colors without reopening the file.
