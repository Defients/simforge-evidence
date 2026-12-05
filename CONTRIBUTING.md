# Contributing

Report reproducible defects via GitHub Issues. Include the Node version, OS, a minimal synthetic receipt fixture, the command and expected versus actual behavior. Never attach private player data, credentials or proprietary engine code.

## Development

1. Fork or clone the repository.
2. Run `npm test` with Node 22 or 24; no installation is required.
3. Add focused regression tests for semantic changes. If touching the optional chess adapter, regenerate and independently verify the golden evidence, explaining any digest changes.
4. Run `npm run demo` and `npm pack --dry-run`.
5. Submit a focused pull request, explaining data provenance, limitations and tests. Contribute only material you have the right to submit under MIT.

## Evidence contract

- Match receipts describe one homogeneous two-subject study with both seat assignments per block.
- Stable input identities must encode all exogenous conditions and RNG configuration needed to identify reruns.
- Never convert an abort into a draw, count repeated legs as new independent evidence, or hide rejected observations.
- Do not infer causal superiority, seat equivalence or certified engine execution from the checker alone.
- Prefer a minimal reproducible fixture over a large undocumented dataset.

Keep the core engine-independent and dependency-free. Changes affecting schema, statistical interpretation, output or CLI exit codes must document compatibility consequences.
