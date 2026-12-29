# Changelog

All notable changes to this project will be documented in this file.

## [4.1.1] - 2026-12-29

### Fixed

- Projects on older Node.js versions can install the package again without a warning or, with strict engine checks, an error. The Node.js 26 requirement from 4.1.0 is gone; only developing the package itself needs that version.

## [4.1.0] - 2026-12-29

### Breaking

- Requires Node.js 26 for installation and builds, as declared in `engines`. Browser support is unchanged.

### Fixed

- Inserting or removing items while a sort is active no longer changes the default order. Switching back to it keeps the original positions, including after queued appends.
- Totals are correct straight after a removal, in the returned state, `onMixEnd` and `getState()`.
- A dataset update that fails, for example because of a duplicate ID or a renderer error, leaves the grid and its data unchanged, so a corrected update can be retried.
- `render.target` now reports a clear error when it returns markup without an element. Renderers that take elements from a detached pool no longer give two records the same element.

## [4.0.2] - 2026-11-19

### Fixed

- Mixer types now accept nested configuration options, optional animation flags and callbacks, and documented multimix commands. The distributed declarations are checked from a strict consumer project.
- Configuration updates cannot merge into object prototypes; setting an option to `null` clears it. Dataset records preserve application values such as dates, and ordinary string IDs no longer conflict with inherited object properties.
- Interrupted transitions and failing callbacks no longer stall the operation queue. Disabling animation takes precedence over a per-call animation request. Queued control clicks identify the button that triggered each mix, and destroying a mixer settles pending operations.
- Containers are identified by element, not ID. Refreshing targets resynchronizes state and listeners, and iframe operations use the container's document and window.
- The installation guide, examples and demos target this fork’s tagged ESM distribution rather than the upstream npm package.

## [4.0.1] - 2026-10-27

### Changed

- Faster filtering, sorting and dataset operations on large grids: container visibility is checked once per mix instead of once per target (no more forced reflow between targets), end styles for all moved targets are applied in a single animation frame, and sort attributes are read once per target instead of on every comparison.
- Replaced linear lookups inside loops with `Set`/`Map` lookups in filter, insert, remove, dataset diffing and state building.

### Fixed

- Sorting by an element collection reuses existing targets instead of creating new ones, fixing a `transitionend` listener leak on every sort.
- Sorting by an attribute that is missing on some targets while others have non-numeric values no longer throws a `TypeError`.
- Inserting or diffing very large datasets no longer hits the engine's function argument limit.
- Calling `mixitup()` on a new container that reuses the ID of a container removed from the page (e.g. after a page transition) now creates a fresh instance instead of returning the stale one bound to the removed element.

## [4.0.0](https://github.com/jorisnoo/mixitup/releases/tag/4.0.0) (2026-03-06)

### Features

- US-012 - Cleanup & Documentation ([37bc38f](https://github.com/jorisnoo/mixitup/commit/37bc38fb47ccef63148d9a7089e1a00ac653fab5))
- US-011 - Test Migration ([22996b1](https://github.com/jorisnoo/mixitup/commit/22996b1a14400af2b0233cad9f04a94db4298bc4))
- US-010 - Factory Function & Entry Point ([10881f3](https://github.com/jorisnoo/mixitup/commit/10881f340d7c768ac02589d76175b0791986eb21))
- US-009 - Mixer Class Conversion ([f1e7c74](https://github.com/jorisnoo/mixitup/commit/f1e7c7431d28a95cebe3405c7f97479de0157f8a))
- US-008 - Control Class Conversion ([91fb095](https://github.com/jorisnoo/mixitup/commit/91fb09511922d134cdaba1e94b67d7626c9e5160))
- US-007 - Target Class Conversion ([3f35696](https://github.com/jorisnoo/mixitup/commit/3f35696b43a2afd45d416ca4245a30e357806f30))
- US-006 - Internal Data Classes ([7b25160](https://github.com/jorisnoo/mixitup/commit/7b251603829873d37eb0f7486295c7463471d3e3))
- US-005 - Features Module Simplification ([f085c99](https://github.com/jorisnoo/mixitup/commit/f085c992f2d00f210ad707d70fcc9180e9a3446a))
- US-004 - Helpers Module Modernization ([db16ec1](https://github.com/jorisnoo/mixitup/commit/db16ec168864d79ccdcb28807a18989262dfd4df))
- US-003 - Config Default Factories ([913c8a5](https://github.com/jorisnoo/mixitup/commit/913c8a5b8e609e6a1739425db5907292502ff901))
- US-002 - TypeScript Type Definitions ([64e532f](https://github.com/jorisnoo/mixitup/commit/64e532faf77b8e262d5e4e396fc3719e526d2aef))
- US-001 - Project Infrastructure Setup ([ad7ad0e](https://github.com/jorisnoo/mixitup/commit/ad7ad0e791a9033f4b31ef23c6fdce71d79fd660))

### Documentation

- remove version numbers and rebrand references in README ([5baa442](https://github.com/jorisnoo/mixitup/commit/5baa442e44f71fa2b733ce3f8b066a60d32bbd93))
- update README with fork description and TypeScript import example ([6183eb1](https://github.com/jorisnoo/mixitup/commit/6183eb1c2e1d5a50e66fa6e07b156cb62fa71bdc))
- update progress for US-009 ([4150ed4](https://github.com/jorisnoo/mixitup/commit/4150ed4a36390458061c209acc14cd2ad806fc9d))
- update progress for US-008 ([cdbe13a](https://github.com/jorisnoo/mixitup/commit/cdbe13a1e821f4b1390c4bb8388778b794722026))
- update progress for US-007 ([fec7c56](https://github.com/jorisnoo/mixitup/commit/fec7c56a99e7e5da2e483d83a280af1b04fa9192))

### Continuous Integration

- improve release workflow with stricter tag pattern, changelog-based notes, and timeout ([b0d9f3e](https://github.com/jorisnoo/mixitup/commit/b0d9f3e6d210380e5e046b659c006ab1ca1abd23))

### Chores

- add shipmarkrc config, fix test selectors, update repo url and build output ([b6a3e1c](https://github.com/jorisnoo/mixitup/commit/b6a3e1cc341f549069c1bd6e2ccb85da441ecbc6))
