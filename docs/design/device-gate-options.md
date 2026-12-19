# Device gate — options brief

> **Decided (Dec 2026): option A, the basic check.** The audience is mainly desktop users, so the risk this brief describes (weak phones) is small for the MVP. Options D/E remain the upgrade path if mobile use grows.

> Supports open decision 3 in [ui-design-spec.md §7](ui-design-spec.md). Purpose: give enough information to choose **how strict the "can this device run Warrior Atlas?" check should be**.
> Already decided: there is **no non-3D fallback**. Devices that fail the gate see the gate screen (mockups D11 / M8).

---

## 1. The problem in one paragraph

Passing "has hardware-accelerated WebGL 2" proves a device *can* draw 3D. It doesn't prove it can draw **our** scene smoothly. The cost isn't mainly the 5–15 MB download: it's the **GPU memory** once textures are decoded. An uncompressed 2048×2048 texture takes about 16 MB of GPU memory (about 21 MB with mipmaps), whatever its size as a JPEG/PNG file, and a knight with ~10 pieces × several maps each (colour, normal, roughness/metal) adds up fast. Mail is also hard for the GPU: it needs fine normal detail and gets shimmer or moiré when the camera moves. Low-end phones are where this bites: they pass the WebGL 2 check, then stutter, overheat, or have the browser tab killed (on iOS Safari this shows up as the page reloading).

So the question is: **do we block weak-but-capable devices, or let them in at reduced quality?**

---

## 2. Options

| | Option | How it works | Excludes | Pros | Cons |
|---|---|---|---|---|---|
| **A** | **WebGL 2 + hardware acceleration only** *(current spec)* | WebGL 2 context with `failIfMajorPerformanceCaveat: true`, `MAX_TEXTURE_SIZE ≥ 4096`, required extensions present | Browsers with WebGL off or software-only rendering; very old browsers (Safari < 15, pre-2021) | Simple, standard, almost no false rejections | Lets in weak devices that may run badly or crash |
| **B** | A + **memory floor** | Also require `navigator.deviceMemory ≥ 4` (GB) | Low-RAM Android phones on Chromium browsers | Directly targets the crash risk | **Chromium-only** (Safari and Firefox don't report it, so it can't be applied on iPhones at all); values are coarse buckets; inconsistent rule across browsers |
| **C** | A + **GPU tier floor** | Identify the GPU from its renderer string and look it up in a benchmark table (e.g. the open-source `detect-gpu` library from the React Three Fiber ecosystem), block the lowest tier | Old / entry-level GPUs | Uses real performance data; same library can drive quality settings | Safari reports a generic "Apple GPU", so iPhones/iPads are classified roughly; needs a dependency and its data kept current; false rejections possible |
| **D** | A as the gate + **adaptive quality** *(no extra blocking)* | Everyone who passes A gets in. Start quality is chosen from a quick hint (GPU tier / deviceMemory where available / screen size), then a live frame-rate monitor (e.g. Drei's `PerformanceMonitor` + adaptive DPR) steps quality down if frames drop | Same as A | Nobody capable is turned away; weak devices get a slower but working experience; matches the static-site, no-backend setup | More engineering and **two asset sets** (e.g. 2K and 1K textures); the low tier must still look good enough for close inspection of mail |
| **E** | D + **last-resort gate** | Like D, but if the frame rate stays very low *even at the lowest quality* after a few seconds, show the gate screen with "This device is too slow for the 3D knight" | A + devices that fail at minimum quality | Same welcome as D, plus a clear stop instead of a broken experience | Gate appears *after* a download on those few devices; needs careful thresholds so busy moments (initial load, first explode) don't trigger it |

---

## 3. What each option means for the user

| Situation | A | B | C | D | E |
|---|---|---|---|---|---|
| Recent phone / laptop | ✅ full quality | ✅ | ✅ | ✅ | ✅ |
| 4–5 year-old mid-range Android | ✅ maybe janky | ✅ / ❌ depending on RAM | ✅ / ❌ depending on GPU | ✅ reduced quality | ✅ reduced quality |
| Old iPhone (e.g. 2017–2018) | ✅ maybe reloads | ✅ (rule can't see iOS) | ⚠️ coarse guess | ✅ reduced quality | ✅ or gated if unusable |
| Laptop with hardware acceleration turned off | ❌ gate with fix-it tips | ❌ | ❌ | ❌ | ❌ |
| Weak device that can't cope even at low quality | ⚠️ broken experience | ⚠️ / ❌ | ❌ | ⚠️ very slow | ❌ clear gate |

---

## 4. Recommendation

**E: a light gate (A), adaptive quality (D), and a last-resort stop.**

- It follows the product intent ("gate to devices which can render") without turning away capable-but-modest devices, many of which are students' and schools' devices for an educational app.
- It keeps the gate *honest*: users who are blocked either can't run 3D at all, or really couldn't use it.
- Cost to plan for: two texture tiers authored by the 3D artist, KTX2/Basis texture compression (cuts GPU memory several times over), and a short tuning pass on real devices.

If engineering time is tight for the MVP, **ship A now and add D/E later**. The gate screen design works for all options. Only the "What we found" wording changes ("…too slow for the 3D knight").

---

## 5. What would help you decide

1. **Audience.** Is the MVP mainly for desktop/laptop users (museum-style browsing) or phone-first (social sharing, classrooms)? Phone-first pushes towards D/E.
2. **3D budget.** Can the 3D artist deliver two texture tiers and KTX2 compression? If not, A (or C) is the realistic MVP choice.
3. **Test devices.** I suggest a minimum test matrix before setting thresholds:

| Class | Example | Why |
|---|---|---|
| Low-end Android | an entry-level Samsung Galaxy A-series, 3–4 GB RAM | Most likely to crash on memory |
| Older iPhone | iPhone SE (2nd gen) or iPhone 8 | Small RAM; Safari reloads the tab under pressure |
| Older iPad | 9th-gen iPad | Common in schools |
| Integrated-GPU laptop | 4–5 year-old Intel laptop, Chrome | Typical home/school computer |
| Recent phone + Mac | — | Sets the "full quality" baseline |

4. **Acceptable frame rate.** Proposed bar: steady ≥ 30 fps during orbit and pose animations on the low tier, with no tab reloads over a 5-minute session.

---

## 6. Design impact (already covered)

- Gate screen: D11 (desktop) and M8 (mobile) in the [mockup board](mockups/index.html). The copy names the specific reason it failed.
- If D/E is chosen, add a small **"Reduced quality for this device"** note in Help (not a persistent banner), and an optional "Higher quality" toggle in Help for users who'd accept lower frame rates.
