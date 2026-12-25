# A little Christmas mystery

A silent, static Christmas gift reveal with three sequential mini-games: a nine-word intersecting crossword, a forgiving side-scrolling snowy platformer with eleven ledges and six required stars, and a riddle. Includes touch controls, keyboard play, saved progress, hints, chapter celebrations, and a confetti gift reveal. No build step or dependencies.

## Preview

From this directory:

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. Progress is saved in this browser. Use **Start over** to reset it.

## Publish to GitHub Pages

1. Create a GitHub repository and push these files to its `main` branch.
2. In the repository, open **Settings → Pages → Build and deployment** and select **GitHub Actions**.
3. Run **Deploy Christmas quest** from the Actions tab, or push a commit to `main`.
4. The deployment publishes the site URL in the Actions environment. It supports repository subpaths without configuration.

Alternatively, publish directly from the repository's root using Pages' **Deploy from a branch** option; no build is required.

## Customize

- `index.html`: headings, clues, riddle, and gift names.
- `christmas-scene.svg`: the illustrated Christmas Eve cabin, tree, and presents.
- `style.css`: palette, layout, and celebrations. Google Fonts are optional; local serif/sans-serif fallbacks work without network access.
- `app.js`: crossword answers, accepted riddle answers, platform physics, and progress storage.

The surprise is hidden by the UI, not encrypted: someone inspecting source can see the answers and gift names. No analytics, accounts, audio, or external game assets are used.

## Tests

```sh
node --check app.js
node --test tests/quest.test.cjs
```

Tests cover the nine-word grid’s connectivity, matching intersections and absence of unclued runs, chapter gating, crossword completion, forward and backward reachability of every platform, collecting all six stars, blocking the cabin when any star is missing, fall recovery, riddle validation, reveal, saved completion, and reset using a lightweight DOM harness. Desktop and mobile Chromium smoke tests have also covered the full playthrough, touch controls, saved completion, and layout. Preview screenshots are in `previews/`.

<details>
<summary>Organizer’s answer key (spoilers)</summary>

- Across: 5 RIBBON, 7 RULE, 8 WREATH, 9 CHIME.
- Down: 1 EMBER, 2 LANTERN, 3 FROST, 4 CROWN, 6 SLEIGH.
- Riddle: ECHO (also accepts an echo, the echo, echoes). Three progressively stronger hints are available.
- Platformer: collect all six golden Christmas stars along the scrolling trail, then reach the final flag beside the cabin. The cabin will not unlock if even one star is missing; backtrack left to recover any you skipped. Missed jumps animate the camera back to the trailhead and respawn the character at the start without losing collected stars. Movement pauses during the 1.2-second return; reduced-motion users respawn immediately.

</details>
