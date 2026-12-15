# Shepherd

<b>Give your agents a shepherd.</b><br>Shepherd is a redesign of [Herdr](https://herdr.dev) with an animated sheep that shows what your agents are doing.

![Shepherd](preview.png)

## Highlights

- A redesign of Herdr: layout, themes, fonts, animations and sounds
- An animated sheep up top that shows what your agents are doing
- A small meadow that grows while agents work, with a flower and a count for each status
- A light that blinks while an agent works, and status lights for everything else
- A chime when an agent finishes or needs you, with a mute button
- Light and dark themes, plus a light theme with dark terminals, switched from the sidebar
- Rolling hills on the "No space open" sheet
- Built-in file explorer, search, git and a code editor
- Space keycaps with `⌃1`–`⌃9` shortcuts
- A sidebar that folds to a narrow rail with `⌘B`

## The sheep

The sheep animates to follow the most urgent thing your agents are doing.

<table><tr>
<td align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/sheep-graze-dark.gif"><img src="docs/sheep-graze-light.gif" width="128" alt="Grazing"></picture><br><b>Grazing</b><br>All agents are idle</td>
<td align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/sheep-run-dark.gif"><img src="docs/sheep-run-light.gif" width="128" alt="Running"></picture><br><b>Running</b><br>An agent is working</td>
<td align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/sheep-bleat-dark.gif"><img src="docs/sheep-bleat-light.gif" width="128" alt="Bleating"></picture><br><b>Bleating</b><br>An agent needs you</td>
<td align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/sheep-lie-dark.gif"><img src="docs/sheep-lie-light.gif" width="128" alt="Lying down"></picture><br><b>Lying down</b><br>An agent is done</td>
</tr></table>

## Install

The easy way: ask your agent to add `herdr.dev/layouts/jordan-sussman/herdr-shepherd`.

By hand:

1. Copy `layouts/`, `mods/`, `themes/` and `sounds/` into `~/.config/herdr-app/`.
2. Merge the `layout:shepherd` section of `keys.json` into your own `keys.json`.
3. Add the fonts to `~/.config/herdr-app/fonts/`: IBM Plex Sans and IBM Plex Mono (the static TTFs from github.com/IBM/plex) and Doto (Google Fonts). Then set `"font": "IBM Plex Mono"` and `"ui_font": "IBM Plex Sans"` in `settings.json`.
4. To get the sounds, add `"sounds": { "enabled": true, "done": "sounds/shepherd-done.mp3", "blocked": "sounds/shepherd-blocked.mp3" }` to `settings.json`.
5. Restart Herdr and switch layouts with `ctrl-shift-l`.

To build it from scratch, give your agent [RECIPE.md](RECIPE.md).

The look borrows from Teenage Engineering hardware. Shepherd is an unofficial project and is not affiliated with or endorsed by Teenage Engineering.

## License

Apache License 2.0, the same as Herdr. Some mods are changed copies of Herdr's built-in mods: see [NOTICE](NOTICE).
