# santa.txt

A one-session ASCII Secret Santa draw. Design: [docs/superpowers/specs/2026-12-04-secret-santa-design.md](docs/superpowers/specs/2026-12-04-secret-santa-design.md).

## Running a draw

1. Type 3–60 names and press **Start the draw**. The star chooses who goes first.
2. The picker taps a gift (or presses Space). One of three unwrapping shows plays, never the same one twice running:
   - **Letter slam:** the lid pops and the name crashes down letter by letter.
   - **Rocket gift:** the box takes off and writes the name in fireworks.
   - **Box in a box:** the last box bursts into a blizzard that buries the name, until the wind sweeps it clear.
3. When the next person is ready, tap, press Space, or use **Next**. **Skip** cuts a show short.
4. The last gift closes the circle: a ribbon of light runs through everyone. **Copy results** copies the full list.

**Undo last pick** puts a mis-tapped gift back; drawing again picks a fresh random name. **Sound** in the top corner mutes everything. With reduced motion switched on in the system, shows are skipped and names appear at once.

The draw is saved in the browser, so a refresh keeps it. Anyone using that browser can see the results.

## Development

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # draw rules, names, saved session, shows, scene
npm run check   # types
npm run build   # static files in dist/
npm run preview # serve dist/ locally
```

## Publishing

The site is static: no server, no environment variables. Upload the contents of `dist/` to any static host. Asset paths are relative, so a sub-folder works too.

- **Cloudflare Pages:** `npm run build`, then `npx wrangler pages deploy dist` (asks you to sign in).
- **Netlify:** drag the `dist/` folder onto the Netlify Drop page.

Names are typed in the browser and never sent anywhere.

## Credits

The renderer is adapted from [bloom.txt](https://github.com/JEANSZJEANSZ/bloom-txt). The theme tune is original and played by the browser's own synths (`src/lib/sound/score.ts`).
