# ASCII Secret Santa: design

## Intent
A one-session Secret Santa draw for about 20 people watching one big screen. The draw itself is the fun part: a 3D ASCII Christmas night where each picker unwraps a gift to reveal who they give to.

## Flow
1. Enter names (at least 3, no duplicates), press Start.
2. A random first picker is revealed.
3. The picker draws. The person revealed is who they give to.
4. The receiver becomes the next picker.
5. The last gift closes the loop: the last person gives to the first picker.

One gift per participant. N − 1 are random draws, the last is the closing gift. The result is always one circle, so nobody draws themselves and nobody is left out.

## Look
3D coloured ASCII in the style of bloom.txt: black night sky, tiered Christmas tree with ornaments and a star, wrapped gifts on snow, falling snow. A pick lifts the box to the camera and plays one of the shows below.

## Shows
- **Opening:** the star rolls through the names, goes quiet, then flares on the first picker.
- **Lid pop and letter slam:** letters crash into empty slots; the first letter is held back for last.
- **Rocket gift:** launch, a beat of silence, a burst, and the sparks gather into the name.
- **Box in a box:** three boxes, a blizzard that buries the name, and the wind sweeping it clear. (Wiping the snow by hand was tried and dropped: it broke the flow.)
- **Circle complete:** only for the closing gift; a ribbon of light runs through everyone back to the first picker.

The first three rotate at random, never twice running. Results are saved at the tap, so shows are only presentation and can be skipped. Sound effects and an original upbeat festive theme (pads, bass, sleigh bells, synth lead) are synthesised in the browser; the music steps back while a show plays.

## Approaches
- **Port bloom.txt's point-cloud renderer (chosen):** matches the wanted look, no new libraries, proven.
- Three.js with an ASCII filter: more room for big scenes, new dependency, different look.
- Pre-drawn ASCII frames: cheap, but no real 3D.

## Stack and constraints
Svelte 5, Vite, TypeScript. Static files, no server, no accounts. The session is saved in the browser so a refresh keeps the draw.

## Not included
Private per-person links, exclusion rules.

## Milestones
1. Draw logic and setup screen (plain draw screen as a stand-in for the scene).
2. Renderer port and the still scene.
3. Pick and unwrap animation, banners, undo.
4. Three unwrapping shows and the closing moment.
5. End screen (ring of names, copy results), sound, reduced motion, static build ready to publish.
