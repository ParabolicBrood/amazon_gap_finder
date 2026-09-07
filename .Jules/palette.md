## 2025-05-20 - Navigation Shell ARIA & Focus States
**Learning:** Icon-only navigation toggle controls in layout shell components (like pin toggles, hamburger menus, and theme switches) frequently lack `aria-label`, `aria-expanded`, and visible keyboard focus rings unless explicitly asserted in unit tests.
**Action:** Whenever touching shell layout controls, verify that all icon-only buttons include `aria-label`, `aria-expanded`, `aria-controls` (when controlling expandable menus), and `focus-visible:ring-2` outline styles.

## 2025-09-07 - Modal Dialog & Item Selector Accessibility
**Learning:** Modal option list containers (such as team workspace lists or item selection dialogs) often use clickable `div` elements without semantic `<button>` tags, `aria-pressed`, or keyboard focus ring indicators (`focus-visible:ring-2`), rendering them unusable for screen reader and keyboard navigation users.
**Action:** Always wrap modal item selectors in semantic `<button type="button">` elements with explicit `aria-pressed` states, `focus-visible:ring-2` outline styles, and modal container ARIA attributes (`role="dialog"`, `aria-modal="true"`, `aria-labelledby`).
