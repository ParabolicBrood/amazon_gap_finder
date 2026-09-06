## 2025-05-20 - Navigation Shell ARIA & Focus States
**Learning:** Icon-only navigation toggle controls in layout shell components (like pin toggles, hamburger menus, and theme switches) frequently lack `aria-label`, `aria-expanded`, and visible keyboard focus rings unless explicitly asserted in unit tests.
**Action:** Whenever touching shell layout controls, verify that all icon-only buttons include `aria-label`, `aria-expanded`, `aria-controls` (when controlling expandable menus), and `focus-visible:ring-2` outline styles.
