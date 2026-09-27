## 2025-05-20 - Navigation Shell ARIA & Focus States
**Learning:** Icon-only navigation toggle controls in layout shell components (like pin toggles, hamburger menus, and theme switches) frequently lack `aria-label`, `aria-expanded`, and visible keyboard focus rings unless explicitly asserted in unit tests.
**Action:** Whenever touching shell layout controls, verify that all icon-only buttons include `aria-label`, `aria-expanded`, `aria-controls` (when controlling expandable menus), and `focus-visible:ring-2` outline styles.

## 2025-09-07 - Modal Dialog & Item Selector Accessibility
**Learning:** Modal option list containers (such as team workspace lists or item selection dialogs) often use clickable `div` elements without semantic `<button>` tags, `aria-pressed`, or keyboard focus ring indicators (`focus-visible:ring-2`), rendering them unusable for screen reader and keyboard navigation users.
**Action:** Always wrap modal item selectors in semantic `<button type="button">` elements with explicit `aria-pressed` states, `focus-visible:ring-2` outline styles, and modal container ARIA attributes (`role="dialog"`, `aria-modal="true"`, `aria-labelledby`).

## 2026-09-14 - Modal Dialog & Benchmark Tab Accessibility
**Learning:** Comparison and benchmarking modals with view-switching tabs often lack `role="dialog"`, `role="tablist"`, `role="tab"`, `aria-selected`, `Escape` key dismissal, and `focus-visible:ring-2` focus indicators.
**Action:** Always include dialog ARIA attributes, keyboard `Escape` dismissal listener, tab semantics, and `focus-visible:ring-2` focus rings on comparison and benchmark modal controls.

## 2026-09-15 - Team Management Modal Keyboard Navigation & Focus Ring Standards
**Learning:** Secondary management modals (e.g. `TeamMembersModal`) with inputs, select controls, and action buttons frequently lack keyboard `Escape` key listeners and visible focus indicators (`focus-visible:ring-2 focus-visible:ring-indigo-500`), creating accessibility barriers for keyboard-only users.
**Action:** Ensure all team and management modal dialogs bind `Escape` key listeners and enforce `focus-visible:ring-2` on all nested text inputs, select elements, and action buttons.

## 2026-09-17 - Slide-Over Drawer Range Slider & Scenario Selector Accessibility
**Learning:** Interactive range inputs (`<input type="range" />`) and pill scenario tab switchers inside slide-over drawer panels often lack `aria-label`, `aria-valuenow`, `aria-valuetext`, `role="tablist"`, `role="tab"`, `aria-selected`, and keyboard focus ring styles (`focus-visible:ring-2`), hindering screen reader and keyboard navigation users.
**Action:** Always annotate `<input type="range" />` elements with `aria-label`, `aria-valuenow`, `aria-valuetext`, and `focus-visible:ring-2`, and annotate pill switcher containers with `role="tablist"` and tabs with `role="tab"`, `aria-selected`, and `focus-visible:ring-2`.

## 2026-09-18 - Executive Decision Bento Grid & Data Banner Controls
**Learning:** High-impact executive dashboard grids (`ExecutiveDecisionBentoGrid`) and data provenance banners (`DataModeBanner`) often feature scenario switches and drawer launch buttons that lack `role="tablist"`, `role="tab"`, `aria-selected`, explicit `type="button"`, `aria-label`, and `focus-visible:ring-2` focus indicators, impairing screen reader and keyboard accessibility.
**Action:** Annotate scenario toggle containers with `role="tablist"`, toggle options with `role="tab"`, `aria-selected`, and `focus-visible:ring-2`, and ensure all action buttons specify `type="button"`, descriptive `aria-label`, and `focus-visible:ring-2` focus rings.

## 2026-09-19 - Slide-Over SERP Matches Filter Tab & Drawer Close Controls
**Learning:** Filter tab switchers inside inspection slide-over drawers (e.g. `SerpMatchesDrawer`) and reusable drawer wrappers (`SlideOverDrawer`) can lack `role="tablist"`, `role="tab"`, `aria-selected`, explicit `type="button"`, and keyboard focus ring indicators (`focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none`), hindering screen reader navigation and keyboard visibility.
**Action:** Annotate drawer filter switcher containers with `role="tablist"` and `aria-label`, specify `type="button"`, `role="tab"`, and `aria-selected` on filter options, and ensure close buttons use explicit `type="button"` and `focus-visible:ring-2` focus rings.

## 2026-09-20 - Standalone Calculator Range Slider Accessibility & Label Association
**Learning:** Standalone calculator widgets (such as `UnitEconomicsCalculator`) often use range sliders (`<input type="range" />`) that lack explicit `id`/`htmlFor` label pairings, ARIA value attributes (`aria-valuenow`, `aria-valuemin`, `aria-valuemax`, `aria-valuetext`), and visible focus indicators (`focus-visible:ring-2`), rendering them difficult to interpret for assistive technology and keyboard users.
**Action:** Always link slider labels with explicit `id` and `htmlFor`, annotate range inputs with full ARIA value attributes, and apply `focus-visible:ring-2 focus-visible:outline-none` focus ring styling.

## 2026-09-21 - Capital Calculator Input Label Association & Focus Ring Accessibility
**Learning:** Standalone financial calculation components (such as `CapitalRequirementCalculator`) often feature parameter text/number inputs without explicit `id`/`htmlFor` label linkages, descriptive `aria-label`s, or keyboard focus indicators (`focus-visible:ring-2`), hindering screen reader users and keyboard navigation.
**Action:** Pair every parameter label with its input using explicit `htmlFor` and `id` attributes, annotate inputs with descriptive `aria-label`s, and enforce `focus-visible:ring-2 focus-visible:outline-none` focus rings.

## 2026-09-22 - Discovery Filter Bar Dropdown Label Linkage & Focus Ring Standards
**Learning:** Toolbar filter controls (`<select>`) in primary discovery components (such as `NicheFilterBar`) often lack explicit `htmlFor` label pairings, `aria-label` descriptions, `role="group"` container annotations, and `focus-visible:ring-2` outline styling (using standard `focus:ring-2` instead), causing focus ring artifacts on mouse clicks while leaving screen readers without explicit field labels.
**Action:** Always link filter dropdown labels using explicit `htmlFor` and `id` pairs, annotate dropdowns with descriptive `aria-label`s, group filter option clusters with `role="group"`, and enforce `focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none` focus rings.

## 2026-09-24 - Standalone FBA Planner Input Label Linkages & Tab Semantics
**Learning:** Standalone financial calculators (e.g. `FBAStandaloneCalculator`) with multi-section numeric inputs often lack explicit `htmlFor` and `id` label bindings, `role="tablist"`, `role="tab"`, `aria-selected` semantics on scenario tabs, and `focus-visible:ring-2 focus-visible:ring-indigo-500` outline styles on numeric inputs and reset controls.
**Action:** Explicitly pair form labels and inputs using `htmlFor` and `id`, annotate scenario selection tab buttons with full tablist/tab ARIA attributes, and apply `focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none` focus styling.

## 2026-09-25 - Onboarding Guidance Banner Region Landmark & Action Button Accessibility
**Learning:** Guidance and onboarding banner panels (`OnboardingGuidanceBanner`) often lack `role="region"`, `aria-label` container landmarks, explicit `type="button"` attributes, and `focus-visible:ring-2` outline styles on primary call-to-action buttons, hindering screen reader orientation and keyboard navigation.
**Action:** Always annotate onboarding banner containers with `role="region"` and `aria-label`, and ensure all CTA buttons specify `type="button"`, descriptive `aria-label`s, and `focus-visible:ring-2` focus rings.

## 2026-09-26 - Workflow Navigation Progress Step ARIA Semantics & Focus Ring Standards
**Learning:** Multi-step workflow progress headers (such as `OpportunityWorkflowProgress`) often lack `role="region"` container landmarks, explicit `type="button"` attributes, `aria-current="step"` indicators, and `focus-visible:ring-2` focus ring styling on stage selection buttons, leaving keyboard and screen reader users without landmark context or active step awareness.
**Action:** Always annotate progress bar containers with `role="region"` and `aria-label`, set `type="button"`, `aria-current={isCurrent ? 'step' : undefined}`, descriptive `aria-label`s, and `focus-visible:ring-2 focus-visible:outline-none` on step buttons, and hide decorative step icons with `aria-hidden="true"`.

## 2026-09-27 - AI Discovery Modal Dialog ARIA Attributes, Escape Key & Form Label Associations
**Learning:** AI discovery and input modals (e.g. `AIGapScannerModal`) frequently lack `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, keyboard `Escape` dismissal listeners, explicit `htmlFor`/`id` label associations on configuration selects, and visible keyboard focus ring styling (`focus-visible:ring-2`).
**Action:** Annotate AI modals with full dialog ARIA attributes and title IDs, attach an `Escape` key event listener in `useEffect`, pair all form labels with inputs using explicit `htmlFor` and `id` attributes, and apply `focus-visible:ring-2 focus-visible:outline-none` to inputs and select dropdowns.
