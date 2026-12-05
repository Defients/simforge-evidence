# SimForge Evidence

**v0.1.0 · Early-stage research tooling · MIT**

[![CI](https://github.com/Defients/simforge-evidence/actions/workflows/test.yml/badge.svg)](https://github.com/Defients/simforge-evidence/actions/workflows/test.yml)

An offline, engine-independent evidence checker for two-seat game simulation experiments. It answers a narrower question than a game engine: can a set of declared match receipts support a seat-balanced comparison without silently counting reruns as new evidence?

## Why use it?

- Compare two game policies using both seat assignments, rather than confounding policy quality with seat advantage.
- Detect repeated, conflicting, incomplete and provenance-insufficient match evidence before computing an estimate.
- Produce deterministic, inspectable reports with explicit exclusions and uncertainty.
- Integrate by emitting JSON receipts from your own simulator; no engine or runtime dependencies are required by the checker.

## Quick start (Node.js 22 or 24)

Clone this repository, then run:

```sh
npm test
npm run demo
node bin/simforge-evidence.mjs verify path/to/receipts.ndjson
```

The deterministic demo emits 300 receipts (150 paired blocks) and recovers the known stronger toy policy. No installation or network access is needed for core tests. For local package use, run `npm pack` and install the resulting tarball into your own project; the npm registry is not a distribution channel for this version.

The CLI accepts a JSON array or newline-delimited JSON. Reports are deterministic JSON; diagnostics go to standard error. Exit 0 means usable verification (or conditional directional result for compare), 2 means invalid input/evidence, and 3 means partial or inconclusive. A nonzero exit is intentional, not a crash.

## Receipt example

```json
{"schemaVersion":1,"studyId":"study-1","executionId":"match-1","blockId":"pair-1","engineBuild":"game-v1","rulesBuild":"rules-v1","design":"matched-input","seat1":"alpha","seat2":"beta","inputId":"scenario-1","outcome":"seat1"}
```

See the JSON Schema in schema/receipt-v1.json. A study describes exactly two distinct subjects under one build, rules identity and design. Every block must contain both seat assignments. Matched-input requires the same input ID in both legs; independent-inputs requires distinct IDs. IDs must identify the **entire exogenous input and RNG configuration** relevant to reruns; the producer must supply truthful stable identities. Null input ID means provenance absent and is never admitted. The schema validates shape; the API checks cross-row semantics.

## API

```js
import { validateStudy, analyzeStudy } from "simforge-evidence";
const report = analyzeStudy(receipts);
```

The validator retains explicit accounting for invalid, incomplete, missing-provenance, aborted, repeated, conflicting and overlapping blocks. Exact duplicate execution IDs are counted once; conflicting reuse is invalid. Repeated legs and blocks cannot inflate sample size. A study with eligible units plus incomplete, unresolved, overlapping or provenance-insufficient blocks is marked partial, not fully verified. Distinct candidate blocks sharing an input ID are conservatively excluded together. Invalid or conflicting evidence prevents all inference. Excluded incomplete/unresolved blocks may bias the retained sample.

The analysis estimates the mean score of the lexicographically first subject, averaging both seats within each admissible paired block. Win=1, draw=0.5, loss=0. A 95% Hoeffding bound is conditional on independent identically distributed units. A bound crossing 0.5 is inconclusive, not proof of equality. The checker cannot authenticate engine execution, guarantee honest input IDs, prove independence or justify causal claims. Seat sweep counts are descriptive, not a seat-equivalence test.

The example generator is an original toy contest with a known first-seat bonus. It provides a runnable integration contract, **not evidence of external adoption or production statistical certification**.

## Explicitly outside v0.1

Engine, AI training, networking, rankings, real player data, raw replay ingestion, desktop workstation, hosted service, Python SDK, and multi-subject pooled comparisons.

## Project scope and maturity

SimForge Evidence is an independent, small-scope project maintained under Defients. It is not a game engine, a certification authority or an affiliated product of another similarly named project. The chess demonstration is a maintainer-authored integration, not a claim of independent adoption. See [qualification evidence](QUALIFICATION.md) and the [roadmap](ROADMAP.md).

Contributions are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md) for the receipt contract and reproducibility requirements. See [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md) for licensing and external fixture provenance.

## Reproducible external-engine example

The optional `examples/chess-study.mjs` adapter was exercised against the actual chess.js v0.13.4 release source. This deliberately pinned older release is an integration fixture, not a recommendation for new chess applications. Fetch the exact source independently (the engine is not included):

Source: https://github.com/jhlywa/chess.js/blob/v0.13.4/chess.js
Git blob: 97e2183c3ea78dd900a374a57769c53a760ec328
SHA-256: 7df75c2c9cf234f7e0afdae7c30f472573dd0abab6a6c8c86f107ff166f9cade
Upstream license: BSD-2-Clause (see the pinned source and upstream package manifest).

Save the raw source as chess.mjs in a separate trusted directory, then run:

```sh
node examples/chess-study.mjs --engine /path/to/chess.mjs --blocks 24 --max-plies 80 --seed 42 > chess.ndjson
node bin/simforge-evidence.mjs compare chess.ndjson
```

Set SIMFORGE_CHESS_ENGINE to that exact file and explicitly run `node --test examples/chess-integration-check.mjs`. This suite fails if the engine is unavailable or its digest differs. The default core tests need no external dependencies. The included example evidence can also be checked without the engine:

```sh
node bin/simforge-evidence.mjs compare examples/evidence/chess-receipts.ndjson
python examples/chess-reference-check.py examples/evidence/chess-receipts.ndjson examples/evidence/chess-report.json
```

The receipt comparison exits 3 because two matched blocks were capped before terminal resolution. A ply cap is an abort, never a draw. The 22 retained blocks give mean score 65/88 for mate-aware-v1, a conditional 95% Hoeffding interval of [0.449088, 1.0], and an inconclusive direction. This fixed, seeded endgame demonstration is not a representative chess-strength benchmark; independence/exclusion assumptions remain explicitly conditional. The input digest includes actual per-policy PRNG states, FEN, ply cap, engine source identity, and normalized adapter source identity.
