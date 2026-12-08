# PatternPress

Deployed link : https://patternpressshruti.vercel.app/

**A 100% client-side, millimetre-exact printable paper studio for origami paper, craft paper, wrapping paper, and stationery.**

PatternPress brings two focused paper-design workspaces into one browser application — **Pattern Repeater** (upload and tile your own artwork) and **Custom Colour Paper** (design solid-colour or vector-patterned A4 sheets from scratch) — powered by pure, deterministic SVG pipelines that run locally with zero backend, zero accounts, and zero artwork stretching.

---

## Why I Built PatternPress

> *"I couldn't find affordable printed origami paper — so I decided to build my own."*

Nice printed origami and craft paper is surprisingly expensive and surprisingly rigid. When you buy pre-printed packs, you usually end up with:
- A handful of designs you actually love alongside sheets you'll never fold.
- Fixed colours that don't match the project you have in mind.
- Patterns scaled too large for small cranes or scaled too tiny for crisp boxes.
- Expensive specialty packs when all you really needed were five sheets of soft lavender moons, gingham checks, cute bunnies, or an exact pastel solid sheet.

Printing at home solves the cost and availability problem, **if** your prints match true physical dimensions and repeat cleanly without chopped-off motifs along the edges. Most general-purpose graphic tools either stretch tiles, clip figures at arbitrary margins, or output raster screenshots instead of crisp vectors.

So **PatternPress** was built as a dedicated printable-paper maker:
1. Want to turn your own SVG/image into a perfectly tiled sheet or 4-up origami cut grid? Use **Pattern Repeater**.
2. Want to pick an exact HEX background colour and generate crisp plain paper or seamless A4 sheets of moons, strawberries, bears, bows, or checks in 30 seconds? Use **Custom Colour Paper**.

---

## Two Workspaces in One App

Switching between **Pattern Repeater** and **Custom Colour Paper** in the top bar preserves each workspace's state completely.

```text
PatternPress
├── Tab 1: Pattern Repeater    ──▶ Upload SVG / PNG / JPEG / WebP, extract tiles,
│                                  recolour SVG palettes, split copy grids, export
└── Tab 2: Custom Colour Paper ──▶ Pick background HEX + solid colour or 36 vector styles
                                   (including 30 new motifs), validate 3×3 repeat, export
```

---

## Workspace 1 — Pattern Repeater

Upload your own artwork and turn it into full-bleed or cut-ready multi-copy sheets with exact physical sizing.

### 1. Upload & Smart Sanitisation (`SVG`, `PNG`, `JPEG`, `WebP`)
- Drag-and-drop or browse uploads (up to **10 MB**), validated by binary magic bytes / XML signatures rather than file extension alone.
- Normalises every upload into an immutable `TileSource` with `viewBox`, natural dimensions, and locked aspect ratio.
- Untrusted SVGs are stripped of `<script>`, `<foreignObject>`, inline `on*` handlers, `javascript:` URLs, and external URLs via `DOMPurify` + structural checks while preserving safe internal `#refs` and `data:` URIs.
- Raster uploads show live effective **print DPI** warnings if scaled too large for sharp printing (`< 150 DPI`).

### 2. Pattern Source & Interactive Tile Extractor
- Use the upload as a **Single motif / tile**, or **Extract from a pattern sheet** to isolate one repeating tile from an existing seamless sheet.
- Interactive crop modal with drag-selection, corner/edge resize handles, **Lock square** toggle, snap/nudge controls, numeric `x / y / w / h` inputs, and a live preview.
- Cropping is non-destructive (`viewBox` slicing for SVGs; nested `<svg viewBox>` for rasters).

### 3. Motif Guard & Seamlessness Check
- Analyses tile boundaries to detect whether motifs are `complete`, `wrapped`, or `clipped` across edges.
- Offers one-click **Fix seamless margins** (non-destructive re-anchoring or symmetric clearance padding) and a **3×3 Seamless Check** modal.

### 4. Exact-mm Repeat Geometry
- **Tile Size Presets**: `Tiny 20`, `Small 25`, `Medium 35`, `Large 50`, `75`, `100`, `125`, `150`, `200`, `250`, `300`, `350` mm, plus **Custom** width/height inputs (uniformly locked).
- **Repeat Modes**: `Grid`, `Half-drop`, `Brick`, and `Mirror` (alternating X/Y flips), with **Stagger %**, **X/Y Spacing (mm)**, **Tile Rotation (°)**, and **Tile Origin** (`Top-Left`, `Centre`, or manual X/Y offset).
- **Full-Sheet Coverage**: Computes rotated bounding ranges around the origin so tiles cover 100% of every clipped section edge-to-edge (up to the 20,000-placement safety cap, scaling cleanly if exceeded).
- **Whole Tiles Only**: Optional whole-tile snapping mode with automatic tile-size feedback.

### 5. Paper & Copies Per Sheet
- **Paper Sizes**: `A4` (`210 × 297 mm`), `A5` (`148 × 210 mm`), `US Letter` (`215.9 × 279.4 mm`), or `Custom` (`20–1500 mm`), with Portrait/Landscape toggle, Margin control, **Full-bleed** mode, and paper background colour controls.
- **Copies Per Sheet**: Visual cut-grid cards (`1` full sheet, `1/2`, `1/4`, `1/6`, `1/8`, `1/9`, `1/10`, `1/12`, `1/16`, or any positive integer `Custom` count) with automatic optimal grid factoring, manual `rows × cols` steppers, prime-count warnings, and optional cutting guides.

### 6. SVG Colour Studio & Custom Palettes
- Extracts unique HEX colours from SVG `fill`, `stroke`, inline `style`, `<style>` rules, and gradient `<stop>` elements.
- Replace any colour live via picker or HEX input without mutating the source SVG.
- **7 Expandable Preset Palettes** (*Lavender Dreams*, *Baby Pink*, *Powder Blue*, *Sage Green*, *Butter Yellow*, *Vintage Christmas*, *Pastel Rainbow*) with luminance-ranked mapping (`darkest → darkest`), per-swatch copy (`Clipboard API` + fallback), and comma-separated **Copy all**.
- **My Palettes** builder: create/edit 2–8 colour palettes with strict HEX normalisation, **Import from current design**, **Use a preset as base**, `localStorage` persistence (`patternpress.palettes`), and JSON Export/Import.

---

## Workspace 2 — Custom Colour Paper

Design printable **A4 Portrait (`210 × 297 mm`)** craft and origami paper completely from scratch with built-in vector art — no file upload required.

### 1. Background Colour Studio
- Interactive `react-colorful` colour picker (`HexColorPicker`).
- Synchronised **Hue**, **Saturation**, and **Brightness** (`HSB/HSV`) sliders.
- Forgiving **local-string HEX input** (handles partial edits, `d85f78` / `#D85` → `#D85F78` / `#DD8855`, inline validation hint, reverts on blur if invalid).
- **8 Quick Presets** (*Pink*, *Lavender*, *Blue*, *Green*, *Yellow*, *Orange*, *Peach*, *Neutral*) + **Copy HEX** button.

### 2. None — Solid Colour Paper
- Placed first at the top of the Pattern Gallery (`None — Solid Colour`).
- Lets you generate **plain, solid-colour A4 printable paper** in any exact HEX colour with zero motifs.
- Automatically hides all motif-specific controls (`colour`, `size`, `spacing`, `rotation`, `layout`) when active, keeping the workspace uncluttered while keeping **Background colour** and **SVG / PDF / PNG** export ready.

### 3. Pattern Gallery — 5 New Motif Categories (30 Vector Motifs) + Classic Patterns
Every motif is an original, clean SVG vector illustration built from native `<path>`, `<circle>`, `<ellipse>`, `<rect>`, and `<polygon>` geometry — zero raster images, zero emojis, zero SVG filters, and responsive multi-tone tint/shade accents (`tintHex` / `shadeHex`) that adapt to light, medium, and dark backgrounds.

| Category | Motifs (6 per category) | Rotation Control |
| :--- | :--- | :--- |
| **Celestial** | Crescent Moon, Sun, Four-Point Star, Sparkles, Clouds, Planets | Crescent Moon, Four-Point Star, Sparkles, Planets *(hidden on Sun, Clouds)* |
| **Fruits & Food** | Cherries, Strawberries, Lemons, Peaches, Watermelons, Cupcakes | Lemons, Watermelons *(hidden on Cherries, Strawberries, Peaches, Cupcakes)* |
| **Cute Animals** | Bunny, Cat, Bear, Duck, Bee, Butterfly | Bee, Butterfly *(hidden on Bunny, Cat, Bear, Duck)* |
| **Stationery & Love** | Envelope, Letter, Heart, Paper Plane, Pencil, Gift Box | Heart, Paper Plane, Pencil *(hidden on Envelope, Letter, Gift Box)* |
| **Geometric & Decorative** | Diamond, Scallop, Arch, Dots, Wavy Shapes, Abstract Squiggles | Diamond, Wavy Shapes, Abstract Squiggles *(hidden on Scallop, Arch, Dots)* |
| **Classic Patterns** | Lines *(Vertical, Horizontal, Diagonal, Custom angle)*, Checks & Gingham, Bows, Butterflies, Geometric Shapes *(Triangle, Circle)*, Flowers *(Five-petal, Daisy, Simple floral)* | Context-appropriate per pattern |

### 4. Shared Motif Placement Engine & 3×3 Check Repeat
All motif categories share a single pure millimetre placement engine (`placeMotifs()`):
- **Complete Motifs Only**: Guarantees zero clipped or partial figures at page margins or repeat boundaries across **Grid**, **Half-drop**, and **Brick** layouts.
- **Balanced Symmetric Margins**: Automatically centres the repeating block so `Left == Right` and `Top == Bottom` (`±0.01 mm`), with user-adjustable **Edge safe margin (`3–20 mm`)**.
- **Uniform Scaling Only**: If a motif exceeds the usable sheet area, it downscales uniformly without ever distorting width/height aspect ratio.
- **Fill the Page Evenly**: Spreads extra margin space cleanly into horizontal/vertical gaps without resizing motifs.
- **Context-Sensitive Controls & Contrast Hint**: Only displays controls relevant to the active motif, and warns cleanly if motif contrast against the paper background is too low.
- **Check Repeat (3 × 3) Modal**: Tiles 9 A4 sheets (`630 × 891 mm`) with dashed sheet boundary guides and runs 5 live automated placement checks before export.

---

## Core Engineering Invariants

1. **Zero Stretching — Uniform Scale Only**: Every uploaded tile and built-in vector motif preserves its true aspect ratio.
2. **One Source of Truth**:
   - Pattern Repeater: `buildLayout(config, source)` → `buildLayoutSVG(layout, source, colourMap)`
   - Custom Colour Paper: `buildPaperSVG(config, page)`
   In both studios, the **live preview**, **SVG export**, **vector PDF export**, and **PNG export** all consume the exact same generated SVG output.
3. **Millimetres Internally**: Dimensions, spacing, margins, and cut lines are computed in `mm` and converted to `pt` (`1 in = 72 pt = 25.4 mm`) or `px` only at display/export boundaries.
4. **Vector-First Exports**:
   - **SVG**: Exact physical `mm` attributes (`width="210mm" height="297mm"` for A4) and sanitised markup.
   - **PDF**: Crisp print-ready vector PDF via `jsPDF` + `svg2pdf.js` (`595.28 × 841.89 pt` for A4), including exporter-only `<symbol>`/`<use>` flattening (`flattenSymbolsForPdf`) so every motif emits true vector PDF path/shape operators rather than raster snapshots.
   - **PNG**: High-resolution raster export at **150**, **300** (`2480 × 3508 px` for A4), or **600 DPI** with canvas memory caps.

---

## Tech Stack

| Layer | Libraries |
| :--- | :--- |
| **UI & Styling** | React 19, TypeScript, Tailwind CSS v4, Lucide Icons, `react-colorful` |
| **State Management** | Zustand (Pattern Repeater undo/immutable source store + isolated Custom Colour Paper store) |
| **Security** | DOMPurify (`SVG` profile + structural attribute/script/URL checks) |
| **Print Export** | `jsPDF`, `svg2pdf.js`, HTML5 Canvas |
| **Tooling** | Vite 8, `tsx` |

---

## Architecture Map

```text
src/
├── App.tsx                                   # Two-tab studio shell ("Pattern Repeater" | "Custom Colour Paper")
├── index.css                                 # Soft cream / lavender / rose Tailwind v4 theme tokens
├── main.tsx                                  # React entry point
├── store/
│   └── usePatternStore.ts                    # Pattern Repeater Zustand store (immutable TileSource + Undo stack)
├── core/                                     # Pattern Repeater pure engine & exporters
│   ├── types.ts                              # Shared mm-first Pattern Repeater types
│   ├── upload.ts                             # Binary magic-byte & XML validation (SVG/PNG/JPEG/WebP)
│   ├── parser.ts                             # SVG DOMParser + DOMPurify sanitisation & raster wrapper
│   ├── tileExtractor.ts                      # Non-destructive viewBox crop extraction
│   ├── motifGuard.ts                         # Boundary clearance analysis, auto-fix & 3×3 seamless check
│   ├── paper.ts                              # Paper presets, mm↔pt↔px conversions & margin clamping
│   ├── layoutEngine.ts                       # Single source of truth: buildLayout() & buildLayoutSVG()
│   ├── colourEditor.ts                       # Colour extraction, luminance mapping & custom palette storage
│   ├── preview.tsx                           # Interactive zoom/pan sheet preview canvas
│   ├── exporter.ts                           # Pattern Repeater SVG, PDF & PNG exporters
│   └── selfTest.ts                           # 36 Self-Tests + 10 Acceptance Tests
├── components/                               # Pattern Repeater UI components
│   ├── TopBar.tsx
│   ├── Sidebar.tsx
│   ├── CollapsibleSection.tsx
│   ├── PaletteSection.tsx
│   ├── TileExtractorModal.tsx
│   ├── SeamlessCheckModal.tsx
│   ├── SelfTestDrawer.tsx
│   └── ErrorBoundary.tsx
└── modules/customPaper/                      # Isolated Custom Colour Paper studio
    ├── types.ts                              # PaperConfig, CategorySettingsMap & ControlSchema types
    ├── store.ts                              # Isolated Zustand store (background, category, motif, settings)
    ├── colourUtils.ts                        # Strict HEX normalisation, HSB/HSV conversions, tint/shade & contrast
    ├── paperSvg.ts                           # Single source of truth: buildPaperSVG(config, page)
    ├── placementEngine.ts                    # Shared mm motif grid/half-drop/brick placement & validator
    ├── exporter.ts                           # SVG, flattened vector PDF & 150/300/600 DPI PNG exporters
    ├── selfTest.ts                           # 43 Self-Tests (Phases C1–C8, 30 motifs & None mode)
    ├── CustomColourPaperWorkspace.tsx        # Studio workspace layout, export handlers & modals
    ├── generators/
    │   ├── index.ts                          # Registry, category lists & placement dispatcher
    │   ├── none.ts                           # None — Solid Colour generator
    │   ├── motifEngine.ts                    # Shared symbol placement & context-sensitive schema builder
    │   ├── celestial.ts                      # 6 Celestial motifs
    │   ├── fruitsFood.ts                     # 6 Fruits & Food motifs
    │   ├── cuteAnimals.ts                    # 6 Cute Animals motifs
    │   ├── stationeryLove.ts                 # 6 Stationery & Love motifs
    │   ├── geometricDecorative.ts            # 6 Geometric & Decorative motifs
    │   ├── lines.ts                          # Vertical, Horizontal, Diagonal & Custom angle lines
    │   ├── checks.ts                         # Checkerboard & Gingham checks
    │   ├── bows.ts                           # Mirror-symmetric Bows
    │   ├── butterflies.ts                    # Mirror-symmetric Butterflies
    │   ├── geometric.ts                      # Equilateral Triangle & Circle
    │   └── flowers.ts                        # Five-petal, Daisy & Simple floral
    └── components/
        ├── PatternGallery.tsx                # None + 5 collapsible 6-motif grids + Classic Patterns
        ├── CustomPaperControls.tsx           # Background colour, Pattern gallery, Customise & Export panel
        ├── CustomPaperPreview.tsx            # Zoom (- / + / Fit / Ctrl+scroll), pan & rAF-throttled A4 canvas
        ├── CheckRepeatModal.tsx              # 3×3 tiled A4 mosaic preview & 5 automated placement checks
        ├── CustomPaperSelfTestDrawer.tsx     # 43-test runner + visual Motif Debug Gallery (30+ motifs)
        └── controls/
            ├── BackgroundColourSection.tsx   # HexColorPicker, HSB sliders, local HEX input & 8 quick presets
            ├── AngleField.tsx
            ├── ColourField.tsx
            ├── NumberField.tsx
            ├── SegmentedField.tsx
            ├── SliderField.tsx
            └── ToggleField.tsx
```

---

## Getting Started

### Prerequisites
- **Node.js** 20+ and **npm** (or **bun**)

### Install & Run Locally

```bash
# Install dependencies
npm install

# Start the development server on http://localhost:3000
npm run dev
```

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite dev server on port `3000` |
| `npm run build` | Build production bundle into `dist/` |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run TypeScript typechecking (`tsc --noEmit`) |
| `npm run clean` | Remove build artifacts |

### Built-In Self-Tests
Both workspaces include interactive **Self-Test** drawers right in the header:
- **Pattern Repeater → Self-Test**: Runs **36 unit/integration checks** + **10 end-to-end acceptance tests**.
- **Custom Colour Paper → Self-Test**: Runs **43 checks** across Phases **C1–C8** (covering exact `210 × 297 mm` SVG dimensions, HEX normalisation, Line/Check symmetry, 200 seeded placement configurations, all 30 new motifs across Grid/Half-drop/Brick, `None` solid-colour paper, context-sensitive controls, and PDF/PNG/SVG export checks) plus a **Motif Gallery** tab showing every motif's declared bounding box.

You can also run the Custom Colour Paper self-tests directly in Node via `tsx`:

```bash
npx tsx -e "import { runCustomPaperSelfTests } from './src/modules/customPaper/selfTest'; (async () => { const res = await runCustomPaperSelfTests(); console.log(res.filter(r => r.passed).length + ' / ' + res.length + ' passed'); })()"
```
