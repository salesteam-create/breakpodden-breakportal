# Break Portal design: implementation report

**Branch:** `claude/laughing-gates-v4qyl5`.
**Source:** the supplied `Break_Portal.html` design.
**Previous designs:** the original is on the `design-v1` branch (served at `/v1/` on the live site), "Break Studio" is on `design-v2-studio`, and "Holographic Royalty" is the current `main` (commit 598815b).
**Status:** not deployed. GitHub Pages builds from `main`.

## What was implemented

- **Visual system:** the design's stylesheet, ported as-is. It uses dark graphite panels, gold accents, Unbounded display type, Manrope for the interface and JetBrains Mono for hashes. The light theme is kept, with a theme switch in the top bar.
- **Shell:** the sidebar with the brand, breaks, giveaways, library and stream view; a working search (press `/`) that jumps to any screen or saved proof; the top bar; and the footer.
- **Dashboard:** the photo hero rotating between the two breaks, video feature tiles, the fairness strip, the "ticket" with tonight's numbers, game rooms with hover videos, the schedule scroller, the stream preview, and a side column with sample orders and saved draws.
- **Rooms:** each room has a photo hero (Break #394, Break #403, wheel, duck race, checklists, proofs). There is a new gold marquee wheel, a new duck race pond, 3D dice, flip cards, a team board with Sold / Open / Won via filler filters, and the redesigned proof certificate and stream view.
- **Media:** 26 photos, posters and short loops from the design, in `src/assets/media`. Icons come from the Phosphor set (`@phosphor-icons/react`, the only new dependency).

## Deliberate differences from the supplied file

| In the design | In the build | Why |
|---|---|---|
| "101 watching" (buyers × 7 + 3) | Real buyer count | The number was invented |
| Activity feed with "2m, 5m…" timestamps | Order number or price from the sample data | The times were invented |
| Real club crests as buyer avatars (Bayern, Dortmund, Brazil and others) | Neutral initials | Unlicensed trademarks, and it linked buyers to clubs at random |
| Duck race "Verified" chip after the seed reveal | "Seed revealed" | Nothing is verified on that screen. The proof page runs the real check |
| Notification dot on the live icon, online dot on the avatar, "Hot" badge | Removed | They implied live states that do not exist |
| "Shopify connected" | "Shopify connection simulated" | The integration is simulated in the prototype |
| "Break is live" after reveal | "Results locked" | Accurate for that step |

## Functional preservation

- `src/lib/*`, `tests/` and `vite.config.ts` are unchanged (`git diff 7415500 -- src/lib tests vite.config.ts` is empty). The supplied design contained its own copy of the draw engine. It was not used: every screen runs on the existing engine.
- The wheel lands on the drawn segment with the existing formula, and the race follows the sealed order with the existing pacing model.

## Test results (Playwright, production build)

| Check | Result |
|---|---|
| Unit tests | 6 of 6 pass |
| Functional regression (25 checks) | 25 of 25 pass, also with reduced motion. Two selectors were updated for renamed controls ("List view" is now a Cards / List switch, and filler owners show a trophy icon instead of ★) |
| Horizontal page scroll at 1920 to 320 px | None |
| Build | Single file, 4.9 MB (3.3 MB gzipped), similar to the supplied 5 MB file. Most of that is the embedded video |

## Known limitations

1. **Size:** the page is about 9 times heavier than before because of the videos. Serving them as separate files would cut the first load sharply. That needs a small build change.
2. **Photography:** the hero photos, the host avatar and the room loops come from the supplied file. Their licence and origin should be confirmed before any client-facing use.
3. **Not checked:** behaviour on real phones and in Safari or Firefox.

## Break workflow update (requirements from the client)

- **Today and History:** "Today's breaks" lists every break listed for the day with its status (Fillers x/Y sold, Ready, Done). Breaks can be run in any order. "History" groups finished breaks by date, with results, proof links, CSV export and search by break number or buyer.
- **Fillers on every break type:** X is the number of unsold spots or teams. The host sets Y (filler slots); the filler price is the unsold value divided by Y, rounded up. Y cannot go below X or below the fillers already sold.
- **Sold-out lock:** the filler draw stays locked until all Y filler slots are sold. The host can override with a reason, which is logged and can be undone before sealing.
- **Random team breaks with fillers:** import buyers, then the filler draw (dice, shuffle, top X win), then the winners join the team draw as normal buyers.
- **Giveaways:** the wheel and the duck race take typed or pasted names, plus buyers from any break (today or past), one per spot or one per buyer.
- **Sample data:** two new breaks tonight (#405 fillers sold out, #408 fillers 17/24) and two from yesterday (#388, #390). Yesterday's draws are generated by the real engine from fixed seeds, so their proofs verify.
- **Tests:** 10 unit tests (4 new for the filler maths and status), 26 regression checks (normal and reduced motion), 21 new requirement checks, no page scroll from 1024 to 320 px.
- **Still simulated:** Shopify import, changing Y on the Shopify filler product, and writing results back to Shopify.

## Playful 3D redesign (puffin host)

- **Look:** a new theme layer (`src/play.css`) on top of the existing styles: deep indigo ground, violet primary, neon lime for actions, gold and pink accents. Baloo 2 headings, Nunito text, chunky rounded panels and pressable toy-style buttons. Light theme included.
- **Puffin mascot:** the rigged 3D puffin (compressed from 7.9 MB to 2.3 MB) is posed live in three.js. It breathes, follows the cursor and reacts to the draw: nervous while the dice roll, the wheel spins or the ducks race, then it celebrates when results lock or a winner lands. It is the big host on the dashboard, sits at the bottom of the sidebar on every other page (in a small corner spot on tablets and phones, and it can be hidden), and appears in the stream view.
- **Dice:** real 3D dice thrown onto the table that settle with the sealed values on top, inside the existing 2 s roll window. The CSS dice remain as a fallback when WebGL is not available.
- **Wheel and duck race:** the wheel is tilted like a real prize wheel with violet, lime, night and gold segments; the landing maths is unchanged. The pond is tilted so the ducks race into the distance.
- **Dashboard:** a puffin hero beside tonight's featured break (switch between breaks with the box chips), six game tiles with 3D icons, tonight's line-up with progress meters, the boxes-on-the-table total and the latest draws and sample orders.
- **Room headers:** each page has a coloured stage with a floating 3D icon in place of the photography.
- **Generated art:** six game icons made with Higgsfield (GPT Image 2.6, transparent background, no text in the images), about 4.5 credits.
- **Unchanged:** the draw engine, fairness proofs and every flow. 26 of 26 regression checks, 21 of 21 requirement checks and 10 of 10 unit tests pass; no page scroll from 1024 to 320 px.
- **Size:** 4.7 MB single file. The old photo and video media is no longer bundled.

## Sound, 3D games and shine

Sound effects. Thirteen short effects made with Higgsfield Seed Audio (tap, tick, dice, shuffle, flip, coin, seal, beep, go, splash, quack, win, cheer). They are trimmed, loudness-matched and kept small (about 130 KB in total). Sound starts after the first click, which is a browser rule. A speaker button in the top bar mutes it and the choice is remembered. The stream window stays silent so it never doubles the host's audio.

3D wheel. The wheel is now a real 3D object: a glossy face with the entrant names, a gold rim with 32 chasing bulbs, pegs, a gold hub and a pointer flap that kicks on every segment with a tick sound. It eases to the sealed result, glows on the winning segment and throws gold coins. The old flat wheel is kept as the fallback for devices without WebGL.

3D duck race. Rippling water with lane ropes and buoys, a checkered finish line under a gold arch with bulbs, and ducks with foam wakes. Mid-race only the current top three carry name tags so names never pile up; at the finish the top three are numbered and the winner turns gold. The flat lanes remain the fallback.

Shine. Both games share one stage: a studio panorama made with Higgsfield gives the gold and gloss real reflections, and a soft bloom picks out the bulbs and highlights without washing out the names.

Higgsfield art. Animated icons for the six games, a card back for the reveal cards, and a trophy, coin and treasure chest used in the winner banners and the prize pool card.

Checks. All 26 flow checks and 21 requirement checks pass with normal and reduced motion, 10 unit tests pass, and no page scrolls sideways from 1024 px down to 320 px. The single-file build is 5.9 MB.

## Lobby redesign, real 3D props and win celebrations

Look and feel. The dashboard now follows the casino-lobby reference: a soft slate shell, a sidebar grouped into Breaks, Giveaways and More, a top bar with section tabs, the box pool and a green Go live button, three promo banners, a row of six game tiles, tonight's breaks as art tiles and a live activity table. Type is Rubik throughout, with heavy uppercase titles on tiles and banners.

Real 3D props. The animated GIF icons were choppy (9 frames), so they are gone. Every game icon, plus the trophy, chest and coin, is now a textured 3D model made with Higgsfield image-to-3D (9 models, 30 credits each). Each model was shrunk offline from about 4 MB to about 0.6 MB (quantized geometry, 640 px texture) and loads from `models/` beside the page. One shared WebGL canvas draws every prop on the page, so there is a single GPU context and one render loop; the props sway gently, spin once when hovered and pause off screen. The still image shows until a model is ready and on devices without WebGL.

Puffin. The host is now on every page, including the dashboard (in the first banner and docked in the sidebar). It used to be hidden on the dashboard and on screens shorter than 780 px, which is why it seemed missing. When idle it now waves, looks around, hops or flaps every few seconds, sways, follows the cursor and hops when a game tile is hovered.

Win celebration. Any win (wheel winner, duck race winner, team or filler draw reveal) triggers a full-screen moment: the screen dims, light rays turn, a winner card pops in with a springy bounce and a glowing rarity frame, a 3D trophy spins onto the card, confetti and gold coins burst out, and the puffin jumps in cheering, with sound. It never blocks the page and clears itself after a few seconds.

Dice board. The dice now roll on a full-width felt tray with padded walls, a gold rail and the portal name printed on the felt. The dice are larger, the throw comes in from the side, and the shuffle total pops in as a gold badge when they land.

Smoothness. Fewer WebGL contexts, pixel ratio capped on the 3D canvases, no backdrop blur on the shell, and CSS motion limited to transform and opacity.
