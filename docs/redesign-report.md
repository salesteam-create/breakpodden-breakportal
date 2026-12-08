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
