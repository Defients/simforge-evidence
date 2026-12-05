# Candidate qualification (December 4, 2026 ET)

Status: PRIVATE FEASIBILITY PASS, NOT RELEASE QUALIFIED.

- Windows Node 24.21.0: 16 tests passed, zero failed/skipped.
- End-to-end toy experiment: 300 receipts, 150 distinct matched blocks, zero exclusions. Subject balanced mean score 0.0566667; conditional 95% interval [0, 0.1675552]. The known stronger subject is recovered.
- npm pack dry run: approved seven package files only; no dependencies.
- Intrilex protected surfaces and existing worktree left unchanged by this work.
- No public GitHub repository, npm release, license grant, or OSS program application created.

Remaining before release: validate an actual external engine adapter, independently review the statistic and input identity assumptions, run Node 22 and Linux CI, review rights/branding/third-party obligations, confirm npm name availability and approve publication. Do not treat synthetic test success as adoption evidence.

## Phase II qualification

Status: EXTERNAL INTEGRATION PASS on Windows; still PRIVATE, NOT RELEASE QUALIFIED.

- Node 22.23.3 and Node 24.21.0: all 16 core + 7 explicitly invoked chess integration tests passed, zero failed/skipped on each runtime.
- Pinned chess.js v0.13.4 source obtained directly from upstream GitHub, independently matched Git blob SHA and SHA-256. Not bundled.
- 48 actual chess matches: 24 paired blocks, 22 eligible, 2 aborted. Exact retained score 65/88, interval [0.4490881475968232, 1], partial/inconclusive.
- Independent Python reference verified sample count, abort count, exact score and interval.
- Generated fixture files identical byte-for-byte on Node 22/24 on Windows. Receipt and execution digests are in the example manifest.
- No fabricated draw for a ply cap; checkmate, stalemate, wrong digest, rerun identity, orientation and dedup behavior covered.
- npm DNS unavailable locally. GitHub source retrieval provided the engine for this integration. Linux CI not executed. No real third-party adoption, licensing approval or public release yet.

## Phase III review · December 4, 2026 ET

Local release-candidate checks passed on Windows. Public distribution awaits the owner's license decision and Linux CI evidence.

- A missing return leg or unknown input could hide contradictory known input identities. The corrected validator rejects that study and suppresses the estimate. The API now also requires enumerable own receipt fields, matching its JSON input contract.
- A golden test regenerates all 48 chess receipts, the manifest and the full analysis from the pinned engine. Each of 26 tests passed on Node 22.23.3 and 24.21.0. The separate Python reference recovered 65/88 across 22 completed blocks. The two capped blocks limit interpretation to the retained sample. The two mirrored positions and deterministic seeds support a reproducibility demonstration. The interval calculation assumes independent sampled blocks.
- An offline install of the actual tarball passed ESM import, strict TypeScript NodeNext consumer compilation, and a CLI comparison with the full reference report and exit code 3. The tarball includes the first-party generator used by the demo script.
- Reviewed npm payload: package.json, README.md, NOTICE.md, bin/simforge-evidence.mjs, src/index.mjs, src/index.d.ts, schema/receipt-v1.json and examples/generate.mjs. The external engine stays an independently fetched test input. Private game and workstation source, credentials and binaries fall outside this inventory.
- The package remains private and UNLICENSED. MIT is the proposed public license. Ownership and permission to license the listed first-party files require owner confirmation. The public Windows installer is a separate artifact with its own notices.
- Ubuntu CI is configured. This host has no Linux distribution installed. The next release decision can use the workflow results on a private repository before changing visibility.

## Phase IV release preparation (December 4, 2026 ET)

The initial private GitHub workflow [run 1](https://github.com/Defients/simforge-evidence/actions/runs/47457146128) passed all four Windows/Ubuntu and Node 22/24 combinations, including the actual external chess engine integration. The tree at commit `4ca0dc4e233ef50066d5e66d3633c2fe297c9988` matched the locally reviewed candidate byte-for-byte. This is historical evidence for that commit, not certification for later changes.

This release-preparation revision updates licensing, documentation and the CI workflow. Its own CI run must pass before publication. npm registry publication remains disabled. There is no claim of independent downstream adoption or program eligibility.
