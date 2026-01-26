# Design North Star: Boxy Eyes

Reference image (vibe guide, not a literal copy): `docs/assets/eyes.png`.
Keep this visible when adjusting eyes/frame styling until the app matches the
bold, boxy, playful feel (orange field, sharp edges, chunky shapes).

## Task list (small steps)
- [ ] Add explicit design tokens for orange background, deep purple frame, and clean white stage in `src/index.css`.
- [ ] Replace the global background with a saturated orange base that reads as a single field.
- [ ] Add a subtle, low-contrast dot pattern over the orange background to keep it playful.
- [ ] Reduce overall frame corner rounding to feel more boxy and less soft.
- [ ] Increase frame border thickness so the frame feels chunky and graphic.
- [ ] Replace glossy frame gradients with flatter fills or tighter two-tone steps.
- [ ] Simplify frame highlights to one crisp edge highlight rather than multiple soft glows.
- [ ] Rework the frame top edge to include a small "tab" for the eyes to sit on.
- [ ] Pin the eyes container to the frame tab center so it reads as a single unit.
- [ ] Switch the eyes container to a hard-edged rectangle with minimal rounding.
- [ ] Remove soft blur shadows from the eyes container in favor of a crisp drop shadow.
- [ ] Make the eye whites blocky: reduce radius and avoid full ovals.
- [ ] Use flat, high-contrast eye whites (no radial gradients).
- [ ] Simplify pupils to a single bold shape (small circle or square) with strong contrast.
- [ ] Add a tiny cut or corner notch in each eye white to echo the reference vibe.
- [ ] Add slight asymmetry: offset the right eye by a few pixels to feel playful.
- [ ] Tighten the spacing between eyes so the pair reads as a compact unit.
- [ ] Update eye lids to feel geometric (flat band) rather than organic.
- [ ] Make blink motion snappier with a sharper easing curve.
- [ ] Cap pupil travel so the eyes feel controlled and chunky.
- [ ] Increase outline stroke weight on eyes to match the frame thickness.
- [ ] Align eye outline color with the frame color for a unified graphic look.
- [ ] Update the frame inner stage border to a clean, sharp rectangle.
- [ ] Reduce stage inner glow to keep the focus on bold edges.
- [ ] Make the stage padding more even so the frame reads as a consistent border.
- [ ] Ensure the eyes always sit visibly above the content stage on all breakpoints.
- [ ] Adjust mobile sizes so the eyes remain chunky and legible on small screens.
- [ ] Add a lightweight "vibe check" debug overlay that can show the reference image for comparison.
- [ ] Wire a quick toggle (query param) to show/hide the reference overlay for design passes.
- [ ] Add a design note in `docs/CONTRACTS.md` pointing to this reference for future contributors.
- [ ] Update `src/App.css` to group frame/eyes tokens at the top for maintainability.
- [ ] Remove unused gradients and shadows that fight the boxy graphic style.
- [ ] Normalize all border radii to a small set of tokens (e.g. 4/8/12px).
- [ ] Audit animations to avoid floaty motion; prefer short, punchy transitions.
- [ ] Align eyes mood variants to preserve the boxy shape even when colors shift.
- [ ] Run a quick visual regression by comparing the app with the reference image side-by-side.
- [ ] Add a short checklist in `docs/DESIGN.md` for "looks like the reference" sign-off.

## Sign-off checklist
- [ ] Orange background reads as a bold, playful field with a subtle dot texture.
- [ ] Frame feels chunky and boxy with crisp edges and a deep purple tone.
- [ ] Eyes sit in a small tab, with circular whites and square irises.
- [ ] Pupils stay compact and high-contrast, with controlled movement.
- [ ] Overall vibe matches `docs/assets/eyes.png` without literal copying.
- [ ] Expressions read as emoticons (e.g. `:O`, `:)`, `:(`, `:D`, `>:(`, `^^`, `O_O`).

## Overlay helper
Use `?eyes-ref` to show the reference image overlay for side-by-side checks.
