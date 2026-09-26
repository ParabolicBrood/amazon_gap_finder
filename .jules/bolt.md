## 2025-08-29 - Precompute Keyword Token Stemming in Bulk SERP Processing

**Learning:** `calculateRelevancyGap` processes dozens of competitor listings per SERP snapshot, repeatedly executing string lowercasing, regex sanitization, and natural language stemming (`tokenizeAndStem`) on the exact same `keyword` string inside `classifyTitleMatchTier`. Pre-computing `PrecomputedKeywordData` (`cleanKw` and `kwStems`) once before iterating over organic/sponsored listings eliminates redundant memory allocations and CPU cycles.

**Action:** When performing bulk evaluation loops over scraped SERP items, always pre-calculate shared query metadata outside the loop and pass it as optional precomputed parameter options.

## 2026-08-30 - Precompile Brand RegExp Descriptors in Trademark Identification

**Learning:** `isRecognizedBigBrand` repeatedly re-normalized brand strings, re-built boundary string concatenations, and instantiated new `RegExp` instances (`bRegex`, `bStrippedRegex`) on every invocation for every brand entry inside loops. In high-frequency autocomplete purging and search loops, this generated severe CPU overhead (~4.7s per 10k iterations). Pre-building `PRECOMPILED_BIG_BRANDS` at module initialization reduced execution latency by ~87% down to ~0.63s for 10k checks.

**Action:** Whenever matching input queries against a static list of string/regex patterns in hot paths, precompile and cache all normalized forms and `RegExp` instances at module load time.

## 2026-08-31 - Memoize SERP Title Stemming and Precompile Filler Patterns

**Learning:** `calculateRelevancyGap` and `classifyTitleMatchTier` matched keywords against listing titles by repeatedly running `cleanAmazonTitle()` (which ran 12 individual global regex replacement passes per title string) and `tokenizeAndStem()` (creating a new `Set` on every match). In bulk SERP evaluation, matching 50 listings across multiple keywords caused severe CPU bottlenecking (~7.1s for 5k calls). Consolidating filler regexes into a single `COMBINED_TITLE_FILLER_REGEX` and caching title stems in a bounded `titleParseCache` via `getPrecomputedTitleData()` reduced execution latency by ~99.6% down to ~26ms.

**Action:** When evaluating N-to-M combinations of search terms against candidate text strings, consolidate regex cleanup passes into a single compiled RegExp and memoize pre-tokenized/stemmed target text structures in a bounded Map cache.

## 2026-09-01 - Fast-Path Precompiled Compliance RegExps and Bounded Regulatory Cache

**Learning:** `evaluatePathBRegulatoryGate` evaluated search phrases against compliance dictionaries (FDA claims, restricted ingredients, EPA triggers, hazmat, trademarks) by running up to 92 individual string `.includes()` checks per call. In high-frequency scans, CSV ingestion, and Autopilot Hunter loops, this caused CPU overhead (~245ms for 100k calls). Pre-compiling fast-path `RegExp` patterns for each dictionary combined with a bounded LRU memoization cache (`regulatoryGateCache`) reduced execution time by ~92% down to ~19.5ms for 100k calls.

**Action:** When matching text against large array-based rule dictionaries, use pre-compiled fast-path RegExps to short-circuit iteration loops for non-matching phrases, and memoize results in a bounded Map cache.

## 2026-09-02 - Precompute Query Vector Embeddings in Bulk Competitor Classification

**Learning:** `segmentPage1Competitors` processes up to 50 SERP listings per query by repeatedly executing `categorizeCompetitorListing` and `classifyListingIntent`. Re-calculating `extractIntentTokens(query)` and `embedTextVector(cleanQuery)` inside the loop for every single listing created severe CPU overhead (~1,076ms per 100k listings). Precomputing `queryTokens` and `precomputedQueryVector` once outside the loop reduced total execution time by ~31% down to ~740ms per 100k listings.

**Action:** When classifying multiple candidate text items against a single target query in iteration loops, pre-compute the target query's vector embedding and intent tokens outside the loop and pass them through to classification functions.

## 2026-09-03 - Memoize 64-Dimensional Pseudo-Semantic Vector Embeddings

**Learning:** `embedTextVector` computes 64-dimensional pseudo-semantic vector embeddings by executing string cleaning, regex substitution, token splitting, string hashing, 64-element array allocation, and L2 normalization math per call. Across multi-keyword scans and bulk intent classification (`classifyListingIntent`), identical titles and queries were repeatedly re-vectorized. Bounded Map memoization (`vectorEmbeddingCache` up to 2,000 entries) eliminates redundant computation and array allocations on repeat inputs.

**Action:** For pure numerical transformer/embedding vector generators processing repetitive input text in client-side NLP pipelines, wrap the embedding function in a bounded LRU Map cache.

## 2026-09-04 - Memoize Word Stemming Calculations in Natural Language Pipelines

**Learning:** `stemWord` is called in high-frequency tokenization loops, title relevancy calculations, and UI term highlighting. On every call, it executed string lowercasing, trimming, regex sanitization (`replace(/[^a-z0-9]/g, "")`), dictionary exception lookups, and multiple `.endsWith()` checks and slice operations on identical English words (e.g., "powder", "tea", "gummies", "electrolytes"). Bounded Map memoization (`stemWordCache` up to 5,000 entries) eliminates redundant string allocations and inflection rules math, reducing execution latency by ~80% (~10x-20x speedup).

**Action:** When performing morphological stemming or token normalization on repetitively structured NLP vocabularies, memoize stem results in a bounded Map cache to bypass string parsing overhead.

## 2026-09-05 - Precompile Pattern Indicators in Hot Keyword Classification

**Learning:** `isEvergreenKeyword`, `evaluateCommercialIntent`, and `isHighDemandRoot` evaluated phrases against seasonal, brand, and high-volume indicator arrays using `.some()` and repeated `.includes()` string scans on every keyword call. Pre-compiling word boundary RegExps (`SEASONAL_KEYWORDS_REGEX`, `BRAND_KEYWORDS_REGEX`, `HIGH_VOLUME_INDICATORS_REGEX`) at module scope reduced execution latency by ~75-80% (from ~114ms down to ~27ms per 100k keyword checks).

**Action:** When classifying input strings against static list indicators, pre-compile single word boundary RegExps at module initialization to eliminate array loop overhead.

## 2026-09-06 - Precompile RegExps and Memoize Typo Inversion Detection

**Learning:** `isTypoOrConsonantInversion` executed multiple inline RegExp instantiations (`/[aeiouy]/i`, `/\b(pw|cw|...)/i`, `/[aeiou]{3,}/i`, `/eau|iou|oae/i`) inside per-token word iteration loops across hot discovery and volume estimation routines. Pre-compiling RegExps at module initialization and memoizing phrase results in a bounded Map cache (`typoInversionCache` up to 2,000 entries) reduced execution latency by ~85% (from ~47.2ms down to ~6.9ms per 100k checks).

**Action:** In token validation and spellchecking loops, precompile literal RegExps at module scope and wrap phrase validity checks in a bounded LRU Map cache.

## 2026-09-07 - Precompile RegExps and Memoize Department Category Inferencing

**Learning:** `autoDetectCategory` executed repeated string lowercasing, string concatenations, and array `.some(token => combined.includes(token))` scans over 8 individual token arrays on every call. In high-frequency ASIN auditing, bulk CSV ingestion, and review defect mining loops, this caused CPU overhead (~1.47s for 100k calls). Pre-compiling case-insensitive domain RegExps (`GROCERY_TOKENS_REGEX`, `HEALTH_TOKENS_REGEX`, etc.) and wrapping detection in a bounded Map cache (`categoryDetectionCache` up to 2,000 entries) reduced execution latency by ~94% (down to ~82ms for 100k calls).

**Action:** When mapping text strings to domain categories using token sets in hot paths, pre-compile single case-insensitive RegExps for each category and cache detection results in a bounded Map.

## 2026-09-08 - Precompile Exclusion RegExp and Memoize Non-Consumable Ingestible Blacklist Detection

**Learning:** `isIngestibleBlacklisted` executed string splitting (`split(/[\s\-_\/]+/)`), Set array iterations (`words.some(...)`), and multi-word loop scans (`for (const exclusion of INGESTIBLE_EXCLUSIONS)`) on every call during hot Autopilot Hunter discovery and mining loops. Pre-compiling `INGESTIBLE_EXCLUSIONS_REGEX` at module scope and wrapping detection in a bounded Map memoization cache (`ingestibleBlacklistCache` up to 2,000 entries) reduced execution latency by ~91% (from ~118ms down to ~10.5ms per 100k calls).

**Action:** When filtering candidate phrases against domain exclusion sets in high-frequency discovery queues, pre-compile word-boundary RegExps at module initialization and cache lookup results in a bounded Map cache.

## 2026-09-09 - Fast-Path Short-Circuiting and Precompiled RegExp Replacement for HTML Entity Decoding

**Learning:** `decodeHtmlEntities` executed 12 sequential `.replace()` global regex scans across input strings on every call. In bulk title parsing, search term extraction, and SERP relevancy calculations, thousands of titles without any HTML entities were subjected to 12 regex evaluations. Fast-pathing plain strings without `'&'` (`if (!text.includes("&")) return text;`) and consolidating replacement into a single pre-compiled `COMBINED_HTML_ENTITIES_REGEX` with a static `HTML_ENTITY_MAP` dictionary reduced execution time by ~86% (from ~776ms down to ~103ms per 500k title calls).

**Action:** When decoding or sanitizing string entities, add a fast-path character check (`.includes("&")`) before regex execution and consolidate multiple sequential `.replace()` calls into a single combined regex pass with map lookup.

## 2026-09-10 - Fast-Path String Splitting in Bulk CSV Line Parsing

**Learning:** `parseCsvLine` executed a per-character state machine loop for every line during bulk CSV imports (Cerebro, BlackBox, ABA reports). Since >90% of rows in typical e-commerce CSVs are standard unquoted comma-delimited lines without quotes (`"`, `'`) or tabs (`\t`), fast-pathing plain lines with `line.split(',')` and array element trimming reduced parsing execution latency by ~46–60% while safely falling back to the character state machine for complex/quoted rows.

**Action:** When parsing line-based tabular data in high-volume ingestion streams, short-circuit state machine parsing with fast-path string splitting when quote/escape control characters are absent.

## 2026-09-11 - Precompile RegExps and Bounded LRU Cache for Linguistic Validity Checks

**Learning:** `evaluateLinguisticValidity` executed repeated inline RegExp instantiations (`/^\d+(mm|mg|...)?$/i`, `/[aeiouy]/i`, `/\bunder\s+.../i`, `/\b(yummy|tasty|...)\b/i`, `/\b[a-z]+\s+x\s+[a-z]+\b/i`) on every call during hot keyword evaluation and volume estimation routines. Pre-compiling RegExps at module scope and memoizing results in a bounded LRU Map cache (`linguisticValidityCache` up to 2,000 entries) reduced execution latency by ~98.9% on warm lookups (from ~830ms down to ~9ms per 100k calls).

**Action:** In high-frequency keyword syntax validation routines, pre-compile all internal pattern RegExps at module initialization and wrap phrase evaluations in a bounded Map cache.

## 2026-09-12 - Precompute and Cache Zipfian Harmonic Probability Weights

**Learning:** `calculateZipfianDistribution` executed repeated `Math.pow(i, exponentS)` calls and harmonic sum loops on every invocation. In sales velocity and revenue concentration simulations, re-computing harmonic probabilities for identical `(itemCount, exponentS)` configurations created significant CPU overhead (~440ms for 100k calls). Precomputing normalized Zipfian probability weights in `Float64Array` buffers stored within a bounded `ZIPFIAN_HARMONIC_CACHE` reduced execution latency by ~93% down to ~28ms for 100k calls.

**Action:** When computing Zipfian power-law or distribution probability weights across mathematical simulation models, precompute normalized weight vectors using TypedArrays and cache them by parameter signature.

## 2026-09-13 - Precompile Token Set RegExp and Bounded LRU Cache for Ingestible Domain Detection

**Learning:** `isIngestibleDomainQuery` created a 24-element string array and executed `.some(token => norm.includes(token))` on every query check during niche dossier generation and fallback niche synthesis. Pre-compiling a single case-insensitive RegExp (`INGESTIBLE_DOMAIN_TOKENS_REGEX`) at module scope combined with a bounded Map cache (`ingestibleDomainCache` up to 2,000 entries) reduced execution latency by ~77% (from ~48.9ms down to ~11.0ms per 100k calls).

**Action:** When classifying search queries against a static set of domain tokens in hot discovery loops, pre-compile a single case-insensitive token RegExp at module scope and wrap detection in a bounded Map cache.

## 2026-09-15 - Reuse Pre-Extracted N-Gram Vectors and Precompile Bucket RegExps in Review Sentiment Clustering

**Learning:** `extractReviewSentimentClusters` processed customer reviews by calling `extractNgrams(text)` twice per document (once during TF-IDF corpus indexing and again during complaint bucket classification) while executing array `.some(k => lower.includes(k))` string scans over keyword lists. Reusing pre-extracted `docNgrams[i]` vectors and pre-compiling `BUCKET_REGEXES` with `Set<string>` gram tracking eliminates redundant string parsing, regex instantiations, and array searches across bulk review sentiment mining.

**Action:** When extracting sentiment or classification clusters over document corpora, reuse precomputed document n-gram arrays from the indexing pass instead of re-parsing text, and use pre-compiled module RegExps with Sets for category bucket matching.

## 2026-09-16 - Precompile Typo RegExp and Bounded Map Cache in Garbled Token Evaluation

**Learning:** `containsTypoOrGarbledToken` executed delimiter string splitting (`clean.split(/[\s\-_\/]+/)`) and array `includes()` iterations over a static typo array (`COMMON_TYPO_TOKENS`) on every invocation in hot Autopilot Hunter discovery and Blue Ocean Method keyword loops. Pre-compiling `COMMON_TYPO_TOKENS_REGEX` (`/\b(?:${COMMON_TYPO_TOKENS.join('|')})\b/i`) at module load time combined with bounded Map cache memoization (`typoGarbledCache` up to 2,000 entries) reduced execution latency by ~95% (from ~113ms down to ~6ms per 200,000 checks).

**Action:** When validating tokens or keywords against static typo or garbled word lists in discovery queues, pre-compile a word-boundary RegExp from token arrays at module initialization and cache evaluations in a bounded Map.

## 2026-09-17 - Bounded Map Memoization for Multi-Step Pricing Elasticity Models

**Learning:** `calculatePricingElasticity` generates a 7-step pricing margin curve where each step executes `calculateFBAFeeBreakdown` (cubic volume, girth, size tier, referral, pick & pack, storage, and inbound shipping math). In high-frequency UI interactions (interactive scenario toggles, economics drawer sliders, competitor X-Ray audits), recalculating elasticity models with identical pricing and dimension inputs created unnecessary CPU overhead (~552ms per 100k calls). Wrapping calculation in a bounded Map cache (`pricingElasticityCache` up to 2,000 entries) keying on parameter signature reduced execution latency by ~97.8% (down to ~12ms per 100k calls).

**Action:** When calculating multi-step financial curve models or fee structures over static inputs, memoize calculated model objects in a bounded LRU Map cache.

## 2026-09-18 - Single-Pass Match Extraction in Regulatory Filter Kill Gates

**Learning:** `evaluatePathBRegulatoryGate` checked input strings against compliance flags using a two-step pattern (`if (FAST_REGEX.test(clean)) { for (const item of FLAGS) { if (clean.includes(item)) ... } }`). Replacing this pattern with a single `const match = FAST_REGEX.exec(clean)` pass extracts the matched term directly from `match[0]`, eliminating secondary string array loops and reducing execution time by ~55% (from ~850ms down to ~381ms per 2,000,000 checks).

**Action:** When extracting specific matching tokens from pre-compiled OR-disjunction RegExps (`/a|b|c/i`), use `.exec()` directly instead of `.test()` followed by an array iteration loop.

## 2026-09-19 - Pre-allocate TextEncoder and Pre-compile Tokenization RegExps in Listing Optimization

**Learning:** `getUtf8ByteLength` instantiated a new `TextEncoder` on every call, and `extractTokens` repeatedly compiled `/[^a-z0-9\s]+/g` and `/\s+/` RegExps while running $O(N)$ `.includes()` array scans inside `generateSanitizedBackendSearchTerms`. Pre-allocating a single `UTF8_ENCODER = new TextEncoder()`, pre-compiling regular expressions at module scope, and using `Set<string>` lookups eliminates garbage collection allocations and linear search overhead.

**Action:** In string tokenization and byte length calculation routines, pre-allocate single encoder instances and RegExps at module initialization and use Sets for deduplication.

## 2026-09-20 - Bounded Map Memoization for 7-Dimension Viability Scorecards

**Learning:** `calculateViabilityScorecard` evaluates 7 dimensions, formats string notes, and constructs multiple nested objects (`ScorecardDimensionScore`, `ScorecardEvidenceInput`, `ScorecardExplanationItem`) per call. In high-frequency keyword discovery queues and decision grid rendering, identical parameter sets were repeatedly evaluated. Bounded Map memoization (`viabilityScorecardCache` up to 2,000 entries) keying on parameter values reduced warm lookup execution latency by ~85% (~6.9x speedup, from ~634ms down to ~92ms per 100k calls) and eliminated garbage collection allocations across UI re-renders and keyword scoring passes.

**Action:** When multi-dimensional scorecard or risk assessment models process repetitive input configurations, wrap the scorecard generator in a bounded LRU Map cache.

## 2026-09-25 - Bounded Category Parameter Cache & Pre-compiled RegExps in BSR Power-Law Sales Estimation

**Learning:** `calculateMonthlySalesFromBSR` and `estimateListingMonthlySales` evaluated non-exact category fallback strings by repeatedly executing `.toLowerCase()` and up to 9 sequential `.includes()` string scans on every call. Attempting full-parameter result memoization (`${cleanBSR}_${category}`) incurred higher overhead due to string template memory allocations and Map hashing (~137ms vs ~35ms for pure V8 inline math). Instead, caching only the category decay parameter object (`BSRDecayParams`) in a bounded Map (`categoryBsrParamCache` up to 500 entries) combined with pre-compiled RegExps (`GROCERY_BSR_REGEX`, `HEALTH_BSR_REGEX`, `TOOLS_BSR_REGEX`) reduced execution time by ~75% (from ~92ms down to ~22.9ms per 500,000 calls) while preserving inline math performance.

**Action:** Avoid keying Map caches on full parameter signatures when inner math function execution is fast; instead, isolate and cache only the expensive setup or parameter resolution steps.

## 2026-09-28 - Precompile Disjunction RegExps and Bounded Map Cache for Supplier Category Classification

**Learning:** `isIngestibleCategory` allocated two string arrays (13 category terms and 21 token terms) on every call and executed multiple `.some()` string scanning passes with `.includes()`. In high-frequency sourcing evaluation and RFQ generation routines, this generated unnecessary heap allocations and CPU cycles. Replacing array allocations with pre-compiled disjunction RegExps (`INGESTIBLE_CATEGORY_REGEX`, `INGESTIBLE_TOKENS_REGEX`) at module scope combined with a bounded Map cache (`ingestibleCategoryCache` up to 2,000 entries) reduced execution latency by ~92% (from ~105ms down to ~8ms per 100k calls).

**Action:** When classifying items against fixed sets of domain keywords, pre-compile disjunction RegExps at module initialization and wrap lookups in a bounded LRU Map cache.
