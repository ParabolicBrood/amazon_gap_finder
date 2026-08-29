## 2025-02-18 - Accessibility Semantics for Quota Progress Bars and Action Buttons
**Learning:** Custom UI progress bar components and header action buttons need explicit ARIA progressbar roles (`role="progressbar"`, `aria-valuenow`, `aria-valuemin`, `aria-valuemax`, `aria-valuetext`) and keyboard focus rings (`focus-visible:ring-2`) to be discoverable and usable by screen reader and keyboard-only users.
**Action:** Always add semantic ARIA attributes and `focus-visible:ring-2` styling when building custom progress or interactive quota indicators.
