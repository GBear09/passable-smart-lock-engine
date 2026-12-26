# Changelog

All notable changes to **Passable Smart Lock Engine** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.6.1] - 2026-12-25

### Fixed
- **Top-Layer Slot Edit, Detail Sheet & Confirm Dialogs**: Moved modal dialogs outside `<ha-card>` and upgraded them to native top-layer `<dialog>` (`showModal()`) elements so slot editing popups render centered in the full viewport without being cropped when the card is hosted inside another popup (such as `browser_mod.popup` or `passable-home-3d-card`) with inactive/empty slots hidden.
- **M3E Popup Rounded Corners & Layout Parity**: Switched popup and confirmation dialog corner radii to explicit `--m3-radius-dialog` (`var(--md-sys-shape-corner-extra-large, 28px)`) with individual top-corner radii on mobile bottom sheets so corners remain rounded under theme/popup overrides, switched `.modal-scroll-area` to `flex: 1 1 auto; min-height: 0;`, and cleared CSS animations during mobile swipe-down drags.

## [1.6.0] - 2026-12-11

### Added
- **Who-Unlocked-It Attribution (Code Slot & Biometric)**:
  - Persisted rolling access history (up to 100 events with `lock_entity_id`, `door`, `actor`, `slot`, `method`, `timestamp`) in `.storage` and exposed `activity_history` via `passable_smart_lock_engine/get_data`.
  - Correlated lock logbook entries with both persisted engine history and `event.passable_smart_lock_engine_lock_access_event` recorder history (deduplicating HA restart replays) to display who unlocked the door and which keypad code slot or fingerprint slot was used (e.g. `Kelly (Cleaner) · Slot #7`, `Margaret · Fingerprint #4`).
- **Timeline Bar Hover Tooltip Attribution**: Enriched timeline hover/tap tooltips to show who triggered the lock/unlock event (and which door when viewing `All Doors`).
- **Per-Door Activity Log Filtering**: Selecting a door pill (`All Doors` / individual door) now filters both the timeline bar and the Recent Activity dropdown / detail sheet.

## [1.3.0] - 2026-12-01

### ✨ Material 3 Expressive (M3E) Design Overhaul
- **Modal Slot Editor & M3 Basic Confirmation Dialog**:
  - Converted `_renderEdit()` Slot Editor from an inline card swap into a responsive **M3 Modal Dialog (desktop) / Bottom Sheet (mobile)** with a leading left `40×40px` close button (`X`), trailing `Save` action, `Escape` key & scrim dismissal, background scroll lock, and mobile swipe-down support — keeping the main card view stable behind it.
  - Replaced `window.confirm()` in `_handleClear()` with an in-Shadow-DOM **M3 Basic Confirmation Dialog** (`28px` radius, `--m3-surface-high`, pill Cancel text button + filled error Delete button, `Escape` key & scrim dismissal).
- **Cache-Busted Lovelace Resource Registration**: Added `?v={VERSION}` cache-busting in `__init__.py` (`_async_register_lovelace_resource`) so existing Lovelace resources update automatically on integration upgrades.
- **M3E Token & Surface Hierarchy**: Added full Material 3 Expressive `--m3-*` design tokens and harmonized light/dark theme surfaces across the card and Visual Editor (eliminating `rgba(255,255,255,0.02/0.05)`, `#fafafa`, `#eee`, `#f5f5f5`, and `--secondary-background-color` contrast issues), added `getGridOptions()`, upgraded touch targets (`34–40px`), `:active` corner-radius morphing, `:focus-visible` focus rings, and `@media (prefers-reduced-motion: reduce)`.

## [1.2.1] - 2026-10-02

### Changed
- **Frontend Card Design Unification (`passable-lock-manager-card.js` v2.3.1)**:
  - Replaced external unpkg CDN imports with local Home Assistant prototype extraction (`hui-entities-card`), removing all external network dependencies.
  - Converted root element to `<ha-card class="container">` for proper Lovelace theme inheritance and elevation.
  - Added `<ha-icon icon="mdi:lock-smart">` to the title and standardized header layout with `.header-left`.
  - Standardized title typography to 24px font size and 500 weight (`var(--ha-card-header-font-size, 24px)`).
  - Standardized `window.customCards` configuration with `documentationURL`.

## [1.2.0] - 2026-09-26

### Added
- Auto-discovery improvements, PIN slot synchronization, and multi-lock timeline optimizations.
