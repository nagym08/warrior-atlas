# UI Designer Agent Handover — Interactive Warriors Explorer (`warrior-atlas`)

> **Status (Dec 2026):** the initial UI design is done. See [design/ui-design-spec.md](design/ui-design-spec.md) (its §7 is the decisions log) and [design/mockups/index.html](design/mockups/index.html). This brief has been updated where those decisions change it.

## 1. Project Overview & Goal

**Interactive Warriors Explorer** is an educational, static web experience where users freely rotate a 3D historical warrior, inspect individual pieces of equipment up close, and disassemble the kit to understand how layered armor and gear worked together.

* **MVP Focus:** One **12th–13th-century European knight** (mail armor era—*not* late-medieval full plate).
* **Historical Anchor (confirmed):** an **English knight, c. 1217**, bearing the real arms of **William Marshal**, Earl of Pembroke (*per pale Or and Vert, a lion rampant Gules*), as at the Battle of Lincoln (1217). The kit itself is a reconstruction typical of the period. Awaiting historian sign-off.
* **Long-Term Vision:** Expand to warriors across multiple historical periods. The UI must be **data-driven and reusable**, not hardcoded to medieval Europe or a fixed number of equipment pieces.
* **Current Phase:** Concept, UX, and UI design. **Do not implement production application code** unless explicitly instructed.

---

## 2. Core MVP User Experience

A knight stands at the center of the viewport in a fixed pose. The UI must cleanly support **five core interactions** plus **two required supporting controls**:

1. **Rotate & Zoom:** Free 3D examination via mouse (drag to orbit, scroll to zoom) and touch (one-finger drag, pinch to zoom).
2. **Select Equipment:** Clicking a 3D piece highlights it and displays its educational content.
3. **Inspect a Piece:** Moves the selected equipment piece beside the knight and focuses the camera on it so the user can inspect it closely while keeping body/scale context.
4. **Exploded View:** Spreads equipment outward from the body while preserving spatial and layer relationships (no confusing overlap).
5. **Reassemble:** Smoothly restores all equipment to its original worn position.

**Required supporting controls:**
* **Reset View:** Returns the camera to the default full-body framing.
* **Equipment List:** An accessible, keyboard-navigable list of all pieces—essential as an alternative to clicking small or occluded 3D parts. Includes **search** and a **Group by Zone / Layer** switch (both confirmed for MVP).

---

## 3. Equipment & Nested Layer Model

Unlike mechanical CAD models, historical armor is **nested in overlapping layers**. The UI must help users understand *depth and order* (outer → middle → inner), not just a flat parts list.

**Tentative MVP Equipment Groups (subject to historical confirmation):**

| Zone | Outer Layer | Middle Layer | Inner / Underlying Layer |
|---|---|---|---|
| **Head** | Great helm | Mail coif | Padded arming cap / linen coif |
| **Torso** | Surcoat | Mail hauberk | Gambeson / aketon & under-tunic |
| **Legs** | — | Mail chausses | Underlying padding / hose |
| **Held / Worn** | Shield, Sword (and belt/scabbard) | — | — |

> **Key UX edge case:** Underlying padding and clothing are hidden until outer layers are removed. Design a clear interaction for what happens when a user selects an **occluded inner piece** (e.g., Gambeson) from the Equipment List while the knight is fully assembled (for example: automatically peeling/hiding/ghosting outer layers, or sliding the piece out for inspection with clear feedback).

---

## 4. Educational Content Requirements

When an equipment piece is selected, the info panel must present structured, scannable educational content without feeling like a dense wall of text. Design clear hierarchy for:

* **Identity & Context:** Piece name, zone, and layer position (e.g., *Outer Layer · Head*).
* **Purpose:** What problem this piece solved in combat or campaign life.
* **Construction:** Materials, craft methods, and form.
* **Layer Relationships:** How it works with adjacent layers (e.g., great helm worn over mail coif and padding).
* **Practical Tradeoffs:** Protection vs. weight, heat, visibility, mobility, or cost.
* **Historical Evidence vs. Reconstruction:** Must **visually distinguish** what is backed by primary historical evidence (surviving artifacts, manuscripts, effigies) from informed reconstruction, and include compact historical references/citations.

---

## 5. Technical & Architectural Constraints

Design within these boundaries so the handoff to engineering (React + TypeScript + Vite + Three.js / React Three Fiber + Drei) is seamless:

* **Static web app:** No login, accounts, database, or backend services.
* **Canvas-first layout:** The 3D WebGL canvas is the primary viewport. UI overlays must remain unobtrusive and **never obscure the knight or the side-positioned inspected piece**.
* **Camera & viewport framing awareness:** When the info panel opens on desktop (e.g., right or left side) or as a bottom sheet on mobile, the 3D camera framing will offset into the remaining unobstructed viewport area—define explicit safe zones for the 3D subject and the inspected piece.
* **Animation model:** Equipment moves smoothly between defined poses (`assembled`, `exploded`, `inspect`) as complete garment shapes. There is **no** cloth folding, undressing physics, walking, or combat animation.
* **Mobile performance & touch ergonomics:** Must work comfortably on phones and tablets (generous tap targets, no hover-only critical actions, clear separation between touch-orbiting the canvas and scrolling UI panels).
* **Accessibility (hard requirement):**
  * Readable HTML typography and WCAG-compliant contrast against the 3D scene backdrop.
  * Full keyboard operability (selecting pieces, toggling Exploded/Reassemble, Inspecting, Resetting View, dismissing panels).
  * Screen-reader-friendly Equipment List synced bidirectionally with 3D selection and hover/focus states.

---

## 6. Out of Scope (Do Not Design For MVP)

* Walking, combat, or idle character animations
* Realistic cloth/mail physics or collision simulation
* User accounts, bookmarks, quizzes, or social/multiplayer features
* Multi-warrior catalog switcher (MVP shows one warrior; keep layout and copy slots reusable for future warriors)

---

## 7. Key States & Flows to Design

Please cover both **Desktop** and **Mobile** viewports across these states:

1. **Initial / Idle State:** Centered assembled knight, subtle title/context header, clear but minimal onboarding cues showing you can drag to rotate and click equipment.
2. **Hover / Focus Feedback:** Synchronized feedback between hovering/focusing a 3D piece and its item in the Equipment List (e.g., subtle piece label or highlight state).
3. **Equipment Selected & Inspecting:** Piece positioned beside the knight with camera focused on it + educational content panel open (explicitly showing how the panel avoids overlapping the inspected piece).
4. **Exploded View:** All pieces spread cleanly; clear toggle back to **Reassemble**; behavior when selecting/inspecting a piece while already in Exploded View.
5. **Equipment List / Layer Navigation:** Open and collapsed states; clear visual grouping by body zone or layer depth; indication of currently selected or hidden/peeled layers.
6. **Loading & Device Gate:** Initial 3D asset loading state (GLB assets may be ~5–15 MB on mobile) and a load-error retry. **Decision update:** there is no non-WebGL fallback. Devices that can't render the 3D scene see an unsupported-device gate screen instead. The gate is the basic check (hardware-accelerated WebGL 2); see [device-gate-options.md](design/device-gate-options.md). The audience is mainly desktop users.

---

## 8. Open Design Decisions (Recommendations Requested)

The following decisions are intentionally open—please propose a primary recommendation (and brief rationale):

1. **Visual Direction & 3D Studio Backdrop:** What aesthetic best fits an educational historical atlas (e.g., refined dark museum gallery vs. warm archival parchment/stone studio)? Keep in mind that **metallic mail and steel read very differently** depending on backdrop tone and contrast.
2. **Disassembly Controls:** Should the MVP stick strictly to a single **Exploded / Reassemble** toggle, or also expose lightweight **layer visibility / peel controls** (e.g., hiding outer layers to reveal padding)?
3. **Layout Geometry (Desktop & Mobile):** Floating translucent panels vs. docked side drawer on desktop; bottom sheet snap states (peek / half / expanded) vs. drawer on mobile; toolbar placement for Explode, Reassemble, Reset View, and Equipment List.
4. **Evidence vs. Reconstruction Pattern:** How to make the distinction between historical evidence and reconstruction immediately clear and trustworthy without cluttering the reading experience.

---

## 9. Expected Deliverables from the UI Designer Agent

1. **Visual Direction & Design Tokens:** Palette (including recommended 3D canvas backdrop), typography scale, spacing, panel surfaces, and accessible contrast rules.
2. **Layout Blueprints / Wireframes (Desktop & Mobile):** Covering all states in Section 7, including explicit 3D viewport safe zones for the knight and inspected piece.
3. **Interaction & State Transition Spec:** State diagram or matrix covering Assemble ↔ Explode ↔ Inspect, Reset View, keyboard navigation order, and the occluded inner-layer selection rule.
4. **Component Inventory:** Reusable HTML/React overlay components mapped to a generic warrior data schema so future historical warriors slot in without UI redesign.
