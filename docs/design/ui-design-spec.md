# Warrior Atlas — MVP UI Design Spec (v0.1)

> Response to [ui-designer-handover.md](../ui-designer-handover.md).
> Visual companion: [mockups/index.html](mockups/index.html) — open in a browser; every state from §7 of the handover is rendered for desktop (1280×800) and mobile (390×844).
>
> Status: **initial design proposal** — for review before engineering. Knight artwork in the mockups is a schematic stand-in for the 3D model.

---

## 0. Summary of recommendations

| Open decision (handover §8) | Recommendation | One-line rationale |
|---|---|---|
| **Visual direction & backdrop** | **"Warm Stone Studio"** — a dark, warm-umber radial-gradient studio with a soft floor shadow; UI in opaque dark-parchment surfaces with gilt accents. | Mail reads as thousands of tiny highlights: pure black swallows its silhouette, parchment/light backdrops wash it out. A mid-dark *warm* field keeps steel neutral-cool against it, gives rim-light separation, and lets heraldic surcoat colours pop. |
| **Disassembly controls** | **Exploded/Reassemble toggle + a 3-stop "Layer depth" control** (Outer · Middle · Inner). No per-piece visibility toggles in MVP. | Layering is the core lesson; one depth control teaches it in a single gesture and is the *same mechanism* the occluded-piece rule reuses, so it costs little extra. |
| **Layout geometry** | **Desktop:** docked (opaque) right info panel + collapsible left Equipment rail + floating bottom-centre toolbar. **Mobile:** one bottom sheet with *Equipment* / *Details* tabs and snap states **peek / half / full**; toolbar rides on the sheet's top edge. | Docked, opaque panels give deterministic camera safe zones and guaranteed WCAG contrast (translucency over a moving 3D scene can't be guaranteed). One sheet avoids stacked overlays on phones. |
| **Evidence vs reconstruction** | **"Evidence gutter"**: content is written as short claims; each claim carries a margin marker — **solid seal ◆ = Attested** (with citation numbers) vs **dashed hollow ◇ = Reconstructed** (with a one-line "based on…" note). A one-line evidence summary sits under the piece title; full sources are compact cards at the bottom. | Keeps the reading column clean (marks live in the margin), is never colour-only (shape + line style + text label), and lets a skeptical reader trace any claim to a source in one tap. |

---

## 1. Visual direction & design tokens

### 1.1 Mood

A museum study-room after hours: warm stone, low key light, gilt labels. The interface is quiet and typographic; the knight is the only lit object. Avoid fantasy/game tropes (no parchment textures behind text, no blackletter, no glowing outlines in saturated colours).

### 1.2 3D canvas backdrop & lighting (for the 3D artist / engineer)

| Token | Value | Use |
|---|---|---|
| `canvas.bg.center` | `#4A433B` | Radial gradient centre, positioned behind the knight's chest (≈ 45% from top) |
| `canvas.bg.edge` | `#1F1B17` | Gradient edge / vignette |
| `canvas.floor` | `#14110E` @ 55% | Soft elliptical contact shadow under feet (no visible floor plane edge) |
| Key light | warm white `#FFF1DC`, 45° high front-left | Gives mail its sparkle |
| Rim light | cool `#CFE0FF`, back-right, low intensity | Separates grey steel from the warm-dark background |
| Environment | low-contrast neutral HDRI, rotated so no hot spot sits behind the head | Steel reflections without blown highlights |
| Tone mapping | ACES Filmic, exposure ≈ 1.0 | Keeps the surcoat's reds/blues from clipping |

**Rule:** HTML text is **never** placed directly on the canvas. Any overlay that carries text (hover label, toast, onboarding hint) sits on `surface.overlay` (opaque enough to meet contrast against `canvas.bg.center`, the brightest backdrop value).

### 1.3 Colour tokens (UI)

| Token | Hex | Notes / contrast |
|---|---|---|
| `surface.1` | `#1B1815` | Panels, rail, sheet |
| `surface.2` | `#26221E` | Cards, list rows, toolbar |
| `surface.3` | `#312C27` | Hover / pressed rows |
| `surface.overlay` | `#1B1815` @ 92% + 8px backdrop blur | Floating chips on canvas (toast, hover label, hints) |
| `border.subtle` | `#3D3731` | Dividers (decorative) |
| `border.strong` | `#776C5E` | Control outlines (3.4:1 on surface.1 — meets the 3:1 non-text minimum) |
| `text.primary` | `#F1E9DA` | 14.6:1 on surface.1 |
| `text.secondary` | `#C7BBA8` | 9.3:1 on surface.1 |
| `text.muted` | `#A29682` | 6.1:1 on surface.1, 4.75:1 on surface.3 — captions only, never on canvas |
| `accent` (Gilt) | `#E2B65C` | Selection, active toggle, primary action. 9.3:1 on surface.1; text on accent uses `#1B1815` (9.3:1) |
| `focus` | `#F4D58D` | 2px focus ring + 2px `#1B1815` outer halo so it reads on both canvas and panels |
| `highlight.hover` (3D) | `#F6EEDD` | Outline/fresnel on hovered mesh |
| `highlight.select` (3D) | `#E2B65C` | Outline on selected mesh (same as accent → list and 3D share one meaning) |
| `evidence.attested` | `#7CC3A4` (Verdigris) | 8.6:1 on surface.1 |
| `evidence.reconstructed` | `#B9A8E6` (Dusk) | 8.3:1 on surface.1 |
| `status.danger` | `#EE9A84` | Errors |
| Heraldry (sample warrior only) | Or `#D9B04A`, Vert `#2F6B3F`, Gules `#B3322B` | Arms of William Marshal: *Per pale Or and Vert, a lion rampant Gules* (§7). These come from the model's textures, not from UI tokens. |

Colour is never the only carrier of meaning: selection also gets a ✓/filled marker and `aria-selected`; evidence gets shape + line style + text; layer depth gets the depth glyph (§1.6).

### 1.4 Typography

| Role | Family | Size / line-height (desktop → mobile) | Weight |
|---|---|---|---|
| `type.display` (warrior title) | Source Serif 4 | 28/34 → 20/26 | 600 |
| `type.title` (piece name) | Source Serif 4 | 28/34 → 24/30 | 600 |
| `type.eyebrow` (zone · layer, section headers) | Inter | 12/16, +0.08em, uppercase | 600 |
| `type.body` (educational prose) | Source Serif 4 | 17/27 → 16/25 | 400 |
| `type.ui` (controls, list rows) | Inter | 15/20 → 16/22 | 500 |
| `type.small` (meta, legends) | Inter | 13/18 | 400 |
| `type.cite` (citations) | Inter | 12/16, tabular nums | 400 |

Fallback stacks: `"Source Serif 4", Georgia, serif` / `Inter, system-ui, sans-serif`. Reading column max 62ch. Never below 12px; body text never below 16px on mobile (also prevents iOS input zoom).

### 1.5 Spacing, shape, elevation, motion

- **Spacing scale (4px base):** `4 · 8 · 12 · 16 · 24 · 32 · 48 · 64`. Panel padding 24 (desktop) / 16 (mobile).
- **Radii:** controls 8, cards 10, panels & sheet top corners 16, pills 999.
- **Hit targets:** desktop list rows ≥ 38px tall and icon buttons 40×40 (WCAG 2.5.8 minimum is 24px); touch targets ≥ 48×48; 8px minimum between adjacent targets.
- **Elevation:** panels are flat and docked (border-left `border.subtle`); floating items use `0 8px 24px rgb(0 0 0 / .45)`.
- **Motion tokens:**
  - `motion.fast` 150ms ease-out — hover, focus, chips
  - `motion.base` 250ms `cubic-bezier(.2,.8,.2,1)` — panels, sheet snaps, layer fades
  - `motion.pose` 700ms `cubic-bezier(.22,1,.36,1)` — equipment pose changes, with 40ms stagger per layer (outer first when exploding, inner first when reassembling)
  - `motion.camera` 900ms same curve — camera framing changes
  - `prefers-reduced-motion`: poses and camera **cut** with a 150ms crossfade; no stagger; no auto-rotate hints.

### 1.6 Iconography & the layer-depth glyph

A single custom glyph shows layer depth everywhere (list, info panel, toolbar): three concentric rings, the piece's ring filled.

```
Outer  ◉○○   (outer ring filled)
Middle ○◉○
Inner  ○○◉   (centre filled)
```

It is always paired with a text label ("Outer layer") or an `aria-label`. Zone icons (head, torso, legs, held) are simple line glyphs at 20px, 1.5px stroke. Use one icon set (e.g. Lucide) for generic actions: rotate-3d, maximize/explode, undo/reassemble, crosshair/reset view, list, x, info.

---

## 2. Layout blueprints & safe zones

### 2.1 Desktop (≥ 1024px) — regions

```
┌──────────┬──────────────────────────────────────────────┬────────────────┐
│ Brand +  │                               [Sources] [?]  │  Info panel    │
│ warrior  │                                              │  (docked)      │
│ title    │            UNOBSTRUCTED VIEWPORT  U          │  400px         │
├──────────┤                                              │  opens on      │
│Equipment │      ┌── knight safe zone ──┐ ┌─ inspect ─┐  │  selection     │
│ rail     │      │                      │ │   zone    │  │                │
│ 280px    │      └──────────────────────┘ └───────────┘  │                │
│ (64px    │                                              │                │
│collapsed)│        [ Toolbar pill — bottom centre ]      │                │
└──────────┴──────────────────────────────────────────────┴────────────────┘
```

- The warrior title block sits at the top of the rail and collapses to a monogram with it, so no header bar takes canvas height. Sources and Help float top-right inside `U`.
- When the panel narrows `U`, the toolbar switches to its **compact** variant (no shortcut hints, icon-only Reset with tooltip).
- Rail and panel **push** the unobstructed viewport (the canvas stays full-bleed behind them, but camera framing is computed for the remaining rectangle). Engineering: `camera.setViewOffset()` (or Drei `<View>`/`PerspectiveCamera` with offset) using the unobstructed rect `U`.
- The toolbar is centred within `U`, not the window.

### 2.2 Safe zones (all values relative to unobstructed rect `U`)

| State | Knight safe zone | Inspected-piece safe zone | Reserved |
|---|---|---|---|
| Idle / assembled | centred, height = 78% of `U.h`, top margin 10% | — | bottom 96px (toolbar + 24px gap); top 64px (header) |
| Exploded | full-body + exploded pieces fit in 88% × 80% of `U`, centred | — | same |
| Inspect (desktop) | **left 38% of `U`**, knight scaled to ~62% height, still full body | **right 58% of `U`**, piece fills ≤ 70% of that box; piece is placed on the side *away from the panel* (i.e. between knight and panel), never under it | 4% gutter between zones; bottom 96px |
| Inspect (mobile, sheet at half) | **left 36%** of the visible canvas (top 50% of screen) | **right 60%** | sheet covers bottom 50%; toolbar strip 56px above sheet |
| Mobile, sheet at full | canvas hidden behind sheet except a 64px "peek strip" showing the piece thumbnail — tapping it snaps sheet back to half | — | — |

The inspected piece always moves to a world-space anchor computed from the knight's position + camera right vector, so the knight remains in frame as scale reference.

### 2.3 Mobile (< 768px) — regions

```
┌──────────────────────────┐
│ Warrior Atlas      [?]   │ 52px header (overlay chip)
│                          │
│        CANVAS            │  one-finger drag = orbit, pinch = zoom
│                          │
│ [⤢ Explode][◎ Depth][⌖]  │ toolbar strip, anchored to sheet top edge
├──────────────────────────┤
│ ▬  (grab handle)         │
│ [Equipment] [Details]    │ bottom sheet: peek 120px / half 50% / full 92%
│ …                        │
└──────────────────────────┘
```

- **Touch separation:** gestures on the canvas never scroll the page (`touch-action: none` on canvas); the sheet scrolls internally only at *full*; at peek/half, vertical drags on the sheet move the sheet. The grab handle is a 48px-tall target.
- **Tablet (768–1023px):** desktop layout with the rail collapsed by default and the info panel at 360px; in portrait, use the mobile sheet.

---

## 3. States & flows (handover §7)

Every state below is drawn in the mockup board.

### 3.1 Device gate, loading & load errors
- **Progressive loading:** header, Equipment list and *all text content* load first (small JSON) and are fully usable while the GLB streams. Canvas shows a lightweight **poster silhouette** (SVG/WebP, < 30 KB) with a progress bar: "Loading knight · 6.2 of 11.4 MB". On metered/slow connections (`navigator.connection.saveData` or > 8 s estimate), show "Load 3D model (11 MB)" button instead of auto-loading.
- **Device gate (decided Dec 2026): no non-3D fallback in the MVP.** A capability check runs before anything heavy loads. If it fails, a gate screen replaces the whole app. There are no illustrated plates and no text-only mode.
  - Pass criteria: a WebGL 2 context is created with `failIfMajorPerformanceCaveat: true` (this rejects software rendering), `MAX_TEXTURE_SIZE ≥ 4096`, and the extensions the GLB pipeline needs (for example compressed-texture support for the chosen loader) are present.
  - Gate screen: brand, poster silhouette (a plain image, no WebGL), the heading "This device can't display the 3D knight", the specific failing reason in plain words, what to try (turn on hardware acceleration, update the browser, open on another device) and a **Copy link** button. There is no "try anyway".
  - The check is cheap and runs before the JSON and GLB are fetched, so gated users download nothing large.
- **Load error (the device passed but the download or parsing failed):** the progress card becomes an error card in the same place: "Couldn't load the 3D knight" with **Try again**. Text content that has already loaded is kept. This is error recovery, not a fallback mode.

### 3.2 Idle
- Assembled knight, default framing, rail **expanded** on first visit (collapsed after the user dismisses it — remembered in `localStorage`, no account).
- Onboarding: a single dismissible hint chip near the bottom of the knight: "Drag to rotate · Scroll to zoom · Click any piece" (touch: "Drag to rotate · Pinch to zoom · Tap any piece"). Optional 15° auto-turn on first load to signal 3D (disabled for reduced motion; stops on first input). Hint fades after first successful orbit + selection.

### 3.3 Hover / focus feedback (bidirectional sync)
| Source | 3D response | List response |
|---|---|---|
| Pointer hovers mesh | `highlight.hover` outline on mesh; label chip near cursor ("Mail hauberk · Middle") after 120ms | Row gets hover background; rail scrolls row into view only if the rail is open and the row is off-screen (no jump otherwise) |
| Row hovered / keyboard-focused | Same outline on mesh + label chip anchored to mesh's screen-space centroid. If the piece is occluded, outline renders **through** occluders (x-ray outline, dashed) | Row focus ring |
| Touch | No hover; first tap selects | — |

### 3.4 Selected
- Click mesh / activate row → mesh gets `highlight.select` outline; info panel opens (desktop) or sheet goes to **peek** showing name, layer chip and **Inspect** button (mobile).
- Camera does **not** move on plain selection (respects the user's orbit); it only re-frames if the panel opening would cover the knight (then pans by the panel width using `motion.camera`).

### 3.5 Inspecting
- "Inspect" (button in panel / toolbar, `I`, or double-click mesh) → piece animates from its current pose to the **inspect anchor** beside the knight; camera frames both using the inspect safe zones (§2.2). The rest of the kit stays on the knight, dimmed 25% so the piece reads as the subject.
- While inspecting, orbit targets the **piece**; a "Back to knight" control (and `Esc`) returns the piece to its previous pose (assembled or exploded) and restores the previous camera.
- Mobile: sheet snaps to **half** with Details tab active.

### 3.6 Exploded
- Toggle → pieces move to authored `exploded` poses with outer-first stagger. Layout rule for authors: each zone explodes along its own axis (head ↑, torso → forward-outward, legs ↓-outward, held items lateral), and **within a zone, distance from body increases with layer depth order** (inner nearest, outer furthest), so nesting order is readable as a line. Faint leader lines (1px, `border.strong` @ 60%) connect each piece to its worn position.
- The toggle button changes to **Reassemble** (label + icon change, `aria-pressed="true"`).
- Select in exploded: piece highlights, others dim to 60%. Inspect from exploded: piece goes to inspect anchor; "Back" returns it to its exploded slot.
- Reassemble while inspecting → piece returns directly to assembled pose; inspect ends.

### 3.7 Equipment list / layer navigation
- **Grouped by zone** (Head, Torso, Legs, Held & worn), rows ordered **outer → inner** within the zone, each with the depth glyph. A segmented **Group by: Zone | Layer** switch ships in the MVP (same data, regrouped). In *Layer* mode the groups are Outer / Middle / Inner (from `layers[]`), each row shows its zone as a muted tag, and rows follow zone order.
- Row states: default · hover · focused · **selected** (gilt left bar + filled glyph ring + `aria-selected`) · **peeled/hidden** (row text muted, eye-off icon, "Hidden" label) · **auto-peeled** (eye-off + "Temporarily hidden").
- Collapsed rail (64px): monogram + zone icons; badges count hidden pieces per zone; `L` toggles.
- Mobile: same list in the sheet's Equipment tab.

#### Equipment search (ships in MVP)
- A search field sits at the top of the list (desktop rail, under the Equipment header; mobile, at the top of the Equipment tab). Placeholder: "Search equipment". `/` focuses it from anywhere.
- **Matches** the piece name, its alternative names and optional `searchTerms` (e.g. "aketon" finds Gambeson, "chainmail" finds all mail pieces). Matching ignores case and accents and also matches the start of any word.
- **Results** filter the list as you type and keep the current grouping (Zone or Layer); empty groups are hidden. Matched text is highlighted (`<mark>`, gilt underline, not colour alone). When the match came from an alternative name, the row says so: "Gambeson · matches *aketon*".
- **3D:** while a query is active, matching pieces get the hover outline (hidden ones as x-ray outlines); nothing is dimmed or moved.
- **Keyboard:** ↓ moves from the field into the results; Enter in the field selects the first result; Esc clears the query (a second Esc leaves the field).
- **Empty state:** "No equipment matches ‘plate’. Plate armour came after this knight’s time (c. 1217)." When the term is in a small *known-later* list (plate, visor, breastplate, gauntlet), the message also teaches; otherwise it says "Try another name" and links to the full list.
- **Screen readers:** the field is `role="searchbox"`; a polite live region announces "3 results".
- Collapsed rail: a search icon button opens the rail with the field focused.

### 3.8 Occluded inner-layer selection rule
When the user selects a piece that is covered by currently visible pieces (from the list, keyboard, or search):

1. Resolve its **occluders** = visible pieces in the same zone(s) with a lower layer depth (overridable in data via `coveredBy`).
2. **Auto-peel:** occluders fade to a 12% "ghost" (non-interactive, depth-write off) over `motion.base`. The selected piece is shown in place, outlined.
3. Show a toast on `surface.overlay`: "Surcoat and mail hauberk hidden to show the gambeson. **Restore**".
4. List rows of occluders show "Temporarily hidden".
5. On **Inspect**, the piece slides out to the inspect anchor; occluders return to full opacity once it has cleared the body (the knight looks dressed again, the piece is beside it).
6. When selection changes or is cleared, auto-peeled layers restore **unless** the user changed Layer depth manually in the meantime (manual depth always wins).

In **exploded** view no peel is needed (pieces are already separated); selection simply highlights.

---

## 4. Interaction & state model

### 4.1 State variables
```
viewMode:   'assembled' | 'exploded'
focus:      { kind: 'none' } | { kind: 'selected', id } | { kind: 'inspecting', id, returnPose }
depth:      0 (Outer) | 1 (Middle) | 2 (Inner)          // manual layer depth
autoPeel:   Set<pieceId>                                // temporary, from §3.8
camera:     'default' | 'user' | 'framed'
panel:      'closed' | 'open'      (mobile: 'hidden' | 'peek' | 'half' | 'full', tab)
```
Piece visibility = `!(layerDepth(piece) < depth) && !autoPeel.has(piece)`; hidden pieces stay listed and selectable.

### 4.2 Transitions

```mermaid
stateDiagram-v2
    [*] --> Assembled
    Assembled --> Exploded: Explode (E)
    Exploded --> Assembled: Reassemble (E)

    state Assembled {
        [*] --> A_None
        A_None --> A_Selected: select piece
        A_Selected --> A_Selected: select other piece
        A_Selected --> A_Inspect: Inspect (I)
        A_Inspect --> A_Selected: Back / Esc
        A_Selected --> A_None: Esc / close panel / click empty space
    }
    state Exploded {
        [*] --> E_None
        E_None --> E_Selected: select piece
        E_Selected --> E_Inspect: Inspect (I)
        E_Inspect --> E_Selected: Back / Esc
        E_Selected --> E_None: Esc / close panel
    }
```

| Action | From | Result |
|---|---|---|
| Explode | assembled (any focus) | pieces → exploded; selection kept; inspecting piece → exploded slot, inspect ends |
| Reassemble | exploded (any focus) | pieces → assembled; selection kept (auto-peel recomputed); inspect ends |
| Select piece | any | focus=selected; panel opens; auto-peel if occluded (assembled only) |
| Inspect | selected | piece → inspect anchor; camera framed; others dimmed |
| Back (Esc) | inspecting | piece → returnPose; camera restored; focus=selected |
| Esc | selected | focus=none; panel closes; auto-peel restored |
| Set depth n | any | manual peel; clears autoPeel; if selected piece becomes hidden it stays selected and is shown ghosted+outlined |
| Reset view | any | camera → default framing for current state (inspect framing if inspecting); never changes pose or selection |
| Click empty canvas | selected | same as Esc (desktop only; on touch requires tap without drag < 8px movement) |

### 4.3 Keyboard
**Tab order:** Skip link ("Skip to equipment list") → Header (Sources, Help) → Equipment rail (one tab stop; arrows inside) → 3D canvas (one tab stop) → Toolbar (one tab stop, roving arrows) → Info panel (headings/links/close).

| Key | Context | Action |
|---|---|---|
| ↑ / ↓ | list | move focus (hover-syncs 3D) |
| ← / → | list | collapse/expand zone group |
| Enter / Space | list row | select |
| ← → ↑ ↓ | canvas focused | orbit 15° steps |
| + / − | canvas focused | zoom |
| Tab inside canvas focus | — | moves on (no keyboard trap) |
| `E` | global | Explode / Reassemble |
| `I` | piece selected | Inspect / Back |
| `R` | global | Reset view |
| `L` | global | Toggle equipment list |
| `/` | global | Focus equipment search (Esc clears) |
| `1` `2` `3` | global | Layer depth Outer / Middle / Inner |
| `Esc` | global | step back: Inspect → Selected → None → close help |
| `?` | global | Shortcut help dialog |

Single-key shortcuts are disabled while focus is in a text field and can be turned off in Help (WCAG 2.1.4).

### 4.4 Screen reader
- Equipment list = `role="tree"` (zones as groups) or a listbox per zone; `aria-selected`, and state text in the accessible name: "Gambeson, inner layer, torso, temporarily hidden".
- Canvas wrapper: `role="application"` is **not** used; instead a focusable `div` with `aria-label="3D view of knight. Use arrow keys to rotate, plus and minus to zoom."` and `aria-describedby` → live summary.
- One polite `aria-live` region announces state changes: "Exploded view", "Inspecting great helm", "Surcoat hidden to show gambeson".
- Selecting in 3D moves *selection* (and updates the list) but does not steal keyboard focus.

---

## 5. Info panel content structure

Order is fixed so every warrior/piece reads the same way:

1. **Eyebrow:** `HEAD · OUTER LAYER` + depth glyph.
2. **Title:** Great helm (+ alt names in `type.small`: "heaume").
3. **Evidence summary line:** `◆ 4 attested · ◇ 2 reconstructed · 5 sources` (tapping it scrolls to Sources).
4. **Actions row:** [Inspect] [Show in list] — Inspect is the primary (gilt) button.
5. **Summary** — one to two sentences, the "why it matters" hook.
6. **Purpose** — claims list.
7. **Construction** — claims list; optional materials chips ("Iron sheet · Rivets · Linen lining").
8. **Layer relationships** — a mini stack diagram: rows for each layer in the zone with this piece highlighted: `Great helm ← you are here / Mail coif / Arming cap`, each row a link that selects that piece.
9. **Practical trade-offs** — 5 labelled meters (Protection, Weight, Heat, Visibility, Mobility, Cost — data decides which appear), each 1–5 segments **plus a text value** ("High", "Poor"). Ratings are always marked ◇ Reconstructed unless sourced.
10. **Sources** — compact cards: type icon (Artifact / Manuscript / Effigy / Scholarship), short title, date, holding institution, link out.

**About this knight** (in the Sources dialog and Help, one card): "The kit is reconstructed as typical for an English knight of about 1217, the year William Marshal led the royal army at the Battle of Lincoln. The arms are his, as recorded by Matthew Paris." The arms line carries its own ◆ Attested marker and citation; the rest is ◇ Reconstructed. This makes it clear that we show *a knight bearing real arms*, not a portrait of that individual's actual equipment.

Sections are collapsible on mobile (Summary, Purpose open by default); always expanded on desktop. Panel width 400px desktop → ~60ch reading measure at 17px.

### 5.1 Evidence gutter pattern
```
 ◆  The flat-topped great helm appears in Matthew Paris's      [1][3]
    drawing of the Battle of Lincoln (1217) and on seals.
 ◇  Interior padding was likely a separate arming cap rather      ⓘ
    than a riveted liner.  — Based on later surviving helms.
```
- ◆ **Attested** — solid filled diamond, `evidence.attested`, solid 2px left rule; superscript citation chips link to Sources.
- ◇ **Reconstructed** — hollow diamond, `evidence.reconstructed`, **dashed** 2px left rule; "Based on …" note in `type.small`.
- Legend sits in the panel footer and in Help: "◆ Attested — supported by surviving objects, art or texts · ◇ Reconstructed — an informed interpretation".
- Screen readers: each claim starts with visually hidden "Attested:" / "Reconstructed:".

---

## 6. Component inventory

All components read from the warrior data file — no piece names, counts, zones or layers are hard-coded.

| Component | Responsibility | Key props (from schema) |
|---|---|---|
| `AppShell` | Responsive regions, computes unobstructed rect `U`, publishes it to the 3D layer | `layout: 'desktop'\|'tablet'\|'mobile'` |
| `WarriorHeader` | Title + context line (+ "Bearing the arms of …") + Sources/Help | `warrior.name, era.label, region, armsOf` |
| `AboutWarriorCard` | Explains reconstruction vs. the real person's arms | `armsOf, summary` |
| `SceneViewport` | R3F canvas, camera offset from `U`, pose animation, outlines | `warrior.model, pieces[].poses, state` |
| `PieceHoverLabel` | Floating label anchored to cursor/mesh centroid | `piece.name, layer.label` |
| `OnboardingHint` | Dismissible gesture hint | `inputMode: 'pointer'\|'touch'` |
| `LoadingOverlay` | Poster + progress / manual-load button / load-error retry | `model.posterUrl, model.sizeBytes, progress` |
| `DeviceGate` | Capability check + unsupported-device screen (whole app) | `requirements`, `model.posterUrl` |
| `EquipmentRail` / `EquipmentList` | Grouped, keyboard tree; collapsed rail mode | `zones[], layers[], pieces[], groupBy, query, state` |
| `EquipmentSearch` | Search field, match highlighting, empty state, result count announcement | `pieces[].name/altNames/searchTerms`, `warrior.laterTerms` |
| `EquipmentRow` | Name, depth glyph, state (selected/hidden/auto-hidden) | `piece, visibility, selected` |
| `LayerDepthGlyph` | Concentric-ring depth icon | `depth, maxDepth` (works for any number of layers) |
| `ViewToolbar` | Explode/Reassemble toggle, Layer depth, Inspect (contextual), Reset | `layers[], state` |
| `LayerDepthControl` | Segmented control, N stops generated from `layers[]` | `layers[], value` |
| `InfoPanel` (desktop) / `InfoSheet` (mobile) | Container, close, focus management | `panel state` |
| `PieceHeader` | Eyebrow, title, alt names, evidence summary, actions | `piece, zone, layer, claims` |
| `ClaimList` + `ClaimItem` | Evidence-gutter claims | `claims[]: {text, status, sourceIds, basis}` |
| `LayerStack` | Mini diagram of the zone's layers, links | `pieces in zone sorted by depth` |
| `TradeoffMeters` | Labelled N-segment meters with text values | `tradeoffs[]` |
| `SourceCard` | Citation | `source` |
| `Toast` / `LiveRegion` | Auto-peel notice with Restore; SR announcements | message, action |
| `HelpDialog` | Shortcuts, gestures, evidence legend, shortcut toggle | — |

### 6.1 Generic warrior data schema (proposal)

```ts
interface Warrior {
  id: string;                      // "knight-england-1217"
  name: string;                    // "Knight"
  subtitle: string;                // "England · c. 1217"
  era: { label: string; start: number; end: number };
  region: string;
  armsOf?: {                       // real person whose arms the warrior bears
    person: string;                // "William Marshal, Earl of Pembroke"
    lived: string;                 // "c. 1147–1219"
    blazon: string;                // "Per pale Or and Vert, a lion rampant Gules"
    sourceIds: string[];
  };
  laterTerms?: { term: string; note: string }[];   // teaching empty-state for search
  summary: string;
  model: { url: string; sizeBytes: number; posterUrl: string };
  zones: { id: string; label: string; icon: string; order: number }[];
  layers: { id: string; label: string; depth: number }[];   // 0 = outermost; any count
  pieces: Piece[];
  sources: Source[];
}

interface Piece {
  id: string;
  name: string;
  altNames?: string[];
  searchTerms?: string[];          // extra search synonyms, e.g. "chainmail"
  zoneIds: string[];               // gambeson spans torso + arms, etc.
  layerId: string;
  meshNames: string[];             // GLB node names
  coveredBy?: string[];            // override for occlusion rule
  poses: { exploded: Transform; inspect?: Transform };   // assembled = authored rest
  summary: string;
  sections: { purpose: Claim[]; construction: Claim[]; relationships: Claim[] };
  materials?: string[];
  tradeoffs: { axis: 'protection'|'weight'|'heat'|'visibility'|'mobility'|'cost'|string;
               value: 1|2|3|4|5; label: string; claim: Claim }[];
}

interface Claim {
  text: string;
  status: 'attested' | 'reconstructed';
  sourceIds?: string[];
  basis?: string;                  // "Based on later surviving helms"
}

interface Source {
  id: string;
  kind: 'artifact' | 'manuscript' | 'effigy' | 'seal' | 'text' | 'scholarship';
  title: string; date?: string; holder?: string; url?: string; citation: string;
}
```

Reusability checks: number of layers drives the depth control stops and glyph rings; zones drive list groups and rail icons; nothing assumes "knight", "mail" or three layers.

---

## 7. Decisions log & open questions

**Decided (Dec 2026)**

| # | Topic | Decision | Effect on design |
|---|---|---|---|
| 1 | Historical anchor | **English knight, c. 1217** (moved from c. 1250 to match decision 6) | Subtitle reads "England · c. 1217". Sources lean on English evidence: Matthew Paris (including his drawing of the Battle of Lincoln, 1217), the Temple Church effigies, *L'Histoire de Guillaume le Maréchal* (c. 1226) and the Assize of Arms. Still the mail era, so the equipment list and layers don't change. |
| 2 | Group by Layer | **Ships in the MVP** | Zone / Layer switch in the Equipment rail and the mobile list (§3.7). |
| 3 | Portrait exploded pose | **Deferred** | Mobile uses the standard exploded pose plus pinch-zoom. `poses.explodedPortrait` remains a possible later addition to the schema. |
| 4 | Non-WebGL fallback | **None: the app is gated to devices that can render it** | Fallback plate removed and `DeviceGate` added (§3.1). This overrides handover §7.6 ("graceful non-WebGL fallback"). |
| 5 | Equipment search | **Ships in the MVP** | Search field in the rail and mobile list, with filtering, highlighting, 3D match outlines and a teaching empty state (§3.7). |
| 6 | Heraldry | **Real, documented arms: William Marshal** | William Marshal, Earl of Pembroke (c. 1147–1219), *per pale Or and Vert, a lion rampant Gules*. He is shown as at the **Battle of Lincoln (1217)**, where he led the royal army at about 70. Evidence: the verse biography *L'Histoire de Guillaume le Maréchal*, the effigy attributed to him in Temple Church, London (damaged in 1941), and his arms as recorded by Matthew Paris. The kit stays a *typical* reconstruction, explained in an "About this knight" card (§5). **Needs historian confirmation.** |
| 7 | Audience | **Mainly desktop users** | Desktop is the primary design target and the baseline for QA. Mobile layouts stay supported but are second priority. |
| 8 | Device gate strictness | **Basic check only (option A)** | Gate passes if hardware-accelerated WebGL 2 is available (`failIfMajorPerformanceCaveat`), `MAX_TEXTURE_SIZE ≥ 4096` and the required extensions exist (§3.1). No memory or GPU-tier floor and no adaptive quality in the MVP. Background: [device-gate-options.md](device-gate-options.md). |
| 9 | Frontend & 3D stack | **React + TypeScript + Vite + Three.js + React Three Fiber + Drei** | Static Vite SPA (no SSR/Next.js). React owns UI overlays, accessibility, and discrete app state; R3F + Drei own the `<Canvas>`, studio lighting, camera offset (`setViewOffset`), raycasting, and `useFrame` pose transitions. |

**Still open**

1. **Historian sign-off** on the Marshal arms and the c. 1217 kit, especially the great helm's form at that date and the attribution of the Temple Church effigy.
