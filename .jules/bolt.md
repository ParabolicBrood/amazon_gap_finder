## 2025-08-29 - Precompute Keyword Token Stemming in Bulk SERP Processing

**Learning:** `calculateRelevancyGap` processes dozens of competitor listings per SERP snapshot, repeatedly executing string lowercasing, regex sanitization, and natural language stemming (`tokenizeAndStem`) on the exact same `keyword` string inside `classifyTitleMatchTier`. Pre-computing `PrecomputedKeywordData` (`cleanKw` and `kwStems`) once before iterating over organic/sponsored listings eliminates redundant memory allocations and CPU cycles.

**Action:** When performing bulk evaluation loops over scraped SERP items, always pre-calculate shared query metadata outside the loop and pass it as optional precomputed parameter options.

## 2026-08-30 - Precompile Brand RegExp Descriptors in Trademark Identification

**Learning:** `isRecognizedBigBrand` repeatedly re-normalized brand strings, re-built boundary string concatenations, and instantiated new `RegExp` instances (`bRegex`, `bStrippedRegex`) on every invocation for every brand entry inside loops. In high-frequency autocomplete purging and search loops, this generated severe CPU overhead (~4.7s per 10k iterations). Pre-building `PRECOMPILED_BIG_BRANDS` at module initialization reduced execution latency by ~87% down to ~0.63s for 10k checks.

**Action:** Whenever matching input queries against a static list of string/regex patterns in hot paths, precompile and cache all normalized forms and `RegExp` instances at module load time.
