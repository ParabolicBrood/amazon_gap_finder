## 2025-02-18 - Accessibility Semantics for Quota Progress Bars and Action Buttons
**Learning:** Custom UI progress bar components and header action buttons need explicit ARIA progressbar roles (`role="progressbar"`, `aria-valuenow`, `aria-valuemin`, `aria-valuemax`, `aria-valuetext`) and keyboard focus rings (`focus-visible:ring-2`) to be discoverable and usable by screen reader and keyboard-only users.
**Action:** Always add semantic ARIA attributes and `focus-visible:ring-2` styling when building custom progress or interactive quota indicators.

## 2025-02-18 - Modal Close Button ARIA Labels and Focus Rings
**Learning:** Icon-only modal close buttons (e.g., Lucide `X` icon) require explicit `aria-label="Close modal"` attributes and distinct focus ring utility classes (`focus-visible:ring-2 focus-visible:outline-none`) to ensure keyboard accessibility and screen reader clarity.
**Action:** Always audit top-right modal close buttons for `aria-label` and `focus-visible:ring-2` classes when creating or modifying dialog components.

## 2025-02-18 - Toggle Button ARIA Pressed State and Keyboard Focus Rings
**Learning:** Custom toggle buttons and pill category filters require explicit `aria-pressed` attributes so screen reader users receive real-time state feedback on filter activations, alongside `focus-visible:ring-2 focus-visible:outline-none` focus rings for keyboard accessibility.
**Action:** Always ensure filter toggles and category selection pills include dynamic `aria-pressed` attributes and distinct `focus-visible:ring-2` styling.
