## 2025-08-29 - Precompute Keyword Token Stemming in Bulk SERP Processing

**Learning:** `calculateRelevancyGap` processes dozens of competitor listings per SERP snapshot, repeatedly executing string lowercasing, regex sanitization, and natural language stemming (`tokenizeAndStem`) on the exact same `keyword` string inside `classifyTitleMatchTier`. Pre-computing `PrecomputedKeywordData` (`cleanKw` and `kwStems`) once before iterating over organic/sponsored listings eliminates redundant memory allocations and CPU cycles.

**Action:** When performing bulk evaluation loops over scraped SERP items, always pre-calculate shared query metadata outside the loop and pass it as optional precomputed parameter options.
