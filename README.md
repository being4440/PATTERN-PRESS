# PatternPress

**A 100% client-side, millimetre-exact pattern sheet studio for origami paper, wrapping paper, and scrapbook sheets.**

Upload any **SVG, PNG, JPEG, or WebP** artwork, tune its repeat geometry, recolour vector palettes on the fly, divide sheets into cut-ready copy grids, and export **true-scale SVG**, **vector print-ready PDF**, or **high-DPI PNG** — all powered by a single pure layout engine in your browser with zero backend and zero artwork stretching.

---

## Core Design Invariants

PatternPress is built around five strict engineering guarantees:

1. **Zero Stretching — Uniform Scale Only**  
   Tiles are never distorted to fit a sheet or section. Artwork always scales uniformly by aspect ratio (`widthMm / heightMm`), whether tiled in Repeat mode or placed with `Fit` / `Fill` in Single mode.
2. **One Source of Truth (`buildLayout` → `buildLayoutSVG`)**  
   A single pure pipeline (`buildLayout(config, source)` → `LayoutModel` and `buildLayoutSVG(layoutModel, source, colourMap)`) drives the **live preview**, **SVG export**, **vector PDF export**, and **raster PNG export**. What you see on the sheet is byte-for-byte geometrically identical to what hits the printer.
3. **Millimetres Everywhere**  
   All page sizes, margins, tile dimensions, spacing, origins, and cut-grid sections are computed internally in exact **millimetres (`mm`)** and converted to `pt` or `px` only at export/display edges.
4. **Immutable Original Source**  
   Your uploaded file is never mutated. Cropping, Motif Guard seam repairs, and SVG colour replacements are non-destructive configuration layers stacked on top—**Reset** and **Undo** always return cleanly to prior states or the untouched original.
5. **Untrusted Upload Sanitization**  
   Every upload is validated by magic bytes / XML signature (up to 10 MB), and SVGs are stripped of `<script>`, `<foreignObject>`, inline `on*` handlers, `javascript:` URLs, and external `href`s via DOMPurify + structural checks while preserving safe internal `#refs` and `data:` URIs.

---

## Feature Breakdown

### 1. Upload & Smart Sanitisation (`SVG`, `PNG`, `JPEG`, `WebP`)
- Drag-and-drop or browse uploads (max **10 MB**), verified by binary header/content signature rather than filename extension alone.
- Normalises every upload into a unified immutable `TileSource` with `viewBox`, pixel/vector dimensions, and aspect ratio.
- Raster uploads display live effective **print DPI** warnings if scaled too large for crisp output (< 150 DPI).

### 2. Pattern Source & Tile Extractor
- Switch between **Single motif / tile** or **Extract from a pattern sheet**.
- Interactive **crop modal** with drag selection, resize handles, **Lock square** toggle, snap/nudge controls, numeric `x / y / w / h` inputs, and a live mini preview.
- Non-destructive cropping via original SVG `viewBox` slicing (or nested `<svg viewBox>` around raster images).

### 3. Motif Guard & Seamlessness Check
- Automatically detects boundary-clipped or cut-off motifs across tile edges (`clipped`, `wrapped`, or `complete` status).
- One-click **Fix seamless margins** (non-destructive re-anchoring or symmetric clearance padding) plus a **3×3 Seamless Check** modal and validation report.

### 4. Exact-mm Repeat Geometry
- **Tile Size Presets**: `Tiny 20`, `Small 25`, `Medium 35`, `Large 50`, `150`, `200`, `250`, `300`, `350` mm, plus **Custom** width/height inputs (uniformly locked).
- **Repeat Modes**: `Grid`, `Half-drop`, `Brick`, and `Mirror` (alternating X/Y flips), with **Stagger %**, **X/Y Spacing (mm)**, **Tile Rotation (°)**, and **Tile Origin** (`Top-Left`, `Centre`, or manual X/Y offset).
- **Full-Sheet Coverage**: Computes rotated bounding ranges around the origin so tiles cover 100% of every clipped section edge-to-edge (up to the 20,000-placement safety cap, which uniformly scales up cleanly instead of dropping edges).
- **Whole Tiles Only**: Optional whole-tile snapping mode with automatic tile-size adjustment feedback.

### 5. Paper & Copies Per Sheet
- **Paper Sizes**: `A4` (`210 × 297 mm`), `A5` (`148 × 210 mm`), `US Letter` (`215.9 × 279.4 mm`), or `Custom` (`20–1500 mm`), with Portrait/Landscape toggle, Margin control, **Full-bleed** mode, and paper background swatch/hex picker.
- **Copies Per Sheet**: Visual cut-grid cards (`1` full sheet, `1/2`, `1/4`, `1/6`, `1/8`, `1/9`, `1/10`, `1/12`, `1/16`, or any positive integer `Custom` count) with automatic optimal grid factoring, manual `rows × cols` steppers, prime-count warnings, and optional cutting guides.

### 6. SVG Colour Studio & Custom Palettes
- Automatically extracts unique HEX colours from SVG `fill`, `stroke`, inline `style`, `<style>` CSS rules, and gradient `<stop>` elements.
- Replace any colour live via picker or HEX input, swap sheet background colour, or reset to originals in one click.
- **7 Expandable Preset Palettes** (*Lavender Dreams*, *Baby Pink*, *Powder Blue*, *Sage Green*, *Butter Yellow*, *Vintage Christmas*, *Pastel Rainbow*) with one-click luminance-ranked mapping (`darkest → darkest`, `lightest → lightest`), per-swatch HEX copy (`Clipboard API` + `execCommand` fallback), and comma-separated **Copy all**.
- **My Palettes** builder: create/edit 2–8 swatch palettes with strict HEX normalisation (`d85f78` / `#D85` → `#D85F78` / `#DD8855`), live preview strip, **Import from current design**, **Use a preset as base**, duplicate/delete, `localStorage` persistence (`patternpress.palettes`), and **JSON Export / Import** with name deduplication.

### 7. Print-Ready Exports (`SVG`, `PDF`, `PNG`)
- **SVG**: Exact physical `mm` dimensions and `viewBox`, with optional cutting guides toggle.
- **PDF**: True vector PDF rendered via `jsPDF` + `svg2pdf.js` at exact matching page size (`595.28 × 841.89 pt` for A4) with pre-flight checks for unvectorisable `<filter>` / `<mask>` / blend-mode constructs.
- **PNG**: Client-side rasterisation at **150**, **300**, or **600 DPI** with canvas memory guards.

### 8. Built-In Self-Test Suite
- Open the **Self-Test** drawer from the top bar anytime to run **36 unit/integration tests** + **10 end-to-end acceptance tests** across all phases (`Phase 1`–`Phase 6`, `Motif Guard`, `Coverage`, and `Palettes`).

---

## Tech Stack

| Layer | Libraries |
| :--- | :--- |
| **UI & Styling** | React 19, TypeScript, Tailwind CSS v4, Lucide Icons |
| **State Management** | Zustand (with immutable source + Undo history stack) |
| **Security** | DOMPurify (`SVG` profile + structural URL/attribute filtering) |
| **Print Export** | `jsPDF`, `svg2pdf.js`, HTML5 Canvas |
| **Tooling** | Vite 8, `tsx` |

---

## Architecture Map

```text
src/
├── App.tsx                       # Main studio layout, top bar, modals & drawers
├── index.css                     # Soft cream / lavender / rose Tailwind v4 theme tokens
├── main.tsx                      # React entry point
├── store/
│   └── usePatternStore.ts        # Zustand store (immutable TileSource, config, Undo stack)
├── core/
│   ├── types.ts                  # Shared mm-first domain types (PaperConfig, TileConfig, LayoutModel…)
│   ├── upload.ts                 # Content-based file validation (magic bytes + SVG sniffing)
│   ├── parser.ts                 # SVG DOMParser + DOMPurify sanitization & raster wrapper
│   ├── tileExtractor.ts          # Non-destructive viewBox crop extraction & uniform scaling
│   ├── motifGuard.ts             # Boundary/clearance analysis, auto-fix & 3×3 seamless check
│   ├── paper.ts                  # Paper presets, mm↔pt↔px conversions & margin clamping
│   ├── layoutEngine.ts           # Single source of truth: buildLayout() & buildLayoutSVG()
│   ├── colourEditor.ts           # Colour extraction, luminance mapping & custom palette storage
│   ├── preview.tsx               # Scaled, interactive zoom/pan SVG sheet canvas
│   ├── exporter.ts               # Vector SVG, jsPDF+svg2pdf PDF & 150/300/600 DPI PNG export
│   └── selfTest.ts               # 36 Self-Tests + 10 Acceptance Tests runnable in-app or CLI
└── components/
    ├── TopBar.tsx                # Undo, Reset, SVG/PDF/PNG export actions & Self-Test trigger
    ├── Sidebar.tsx               # Collapsible studio controls (Upload → Export options)
    ├── CollapsibleSection.tsx    # Accordion section wrapper
    ├── PaletteSection.tsx        # Expandable presets, clipboard copy & custom palette editor
    ├── TileExtractorModal.tsx    # Interactive pattern-sheet crop selector
    ├── SeamlessCheckModal.tsx    # 3×3 repeat preview & motif clearance report modal
    ├── SelfTestDrawer.tsx        # In-app diagnostic test runner drawer
    └── ErrorBoundary.tsx         # Top-level safety boundary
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

---

## Architecture Flow

```text
  Upload (SVG/PNG/JPEG/WebP)
         │
         ▼
  Content Validation + Sanitisation ──▶ Immutable TileSource
                                               │
                 ┌─────────────────────────────┴─────────────────────────┐
                 ▼                                                       ▼
        Tile Extractor / Motif Guard                            PatternConfig + ColourMap
                 │                                                       │
                 └─────────────────────────┬─────────────────────────────┘
                                           ▼
                              buildLayout(config, source)
                                           │
                                           ▼
                        buildLayoutSVG(layout, source, colourMap)
                          ├──▶ Live Centre Preview Canvas
                          ├──▶ Download SVG (mm)
                          ├──▶ Download PDF (jsPDF + svg2pdf.js)
                          └──▶ Download PNG (150 / 300 / 600 DPI)
```
