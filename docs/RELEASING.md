# Releasing CityCore

Only the keeper releases. Nothing bumps the version on its own: merging pull requests never does,
and neither do the scheduled snapshot refreshes.

## Make a release

Pick the part of the version to raise ([semantic versioning](https://semver.org)):

| Run | When | Example |
|---|---|---|
| **patch** | fixes only | 0.1.0 → 0.1.1 |
| **minor** | new features (while below 1.0, also changes that break saved links or the API) | 0.1.1 → 0.2.0 |
| **major** | a deliberate break for users or the API, or "this is 1.0" | 0.9.0 → 1.0.0 |

Then either:

- **On GitHub:** Actions › **Release** › Run workflow › choose the bump › Run, or
- **From a terminal** with the [GitHub CLI](https://cli.github.com):
  `npm run release:patch` (or `release:minor`, `release:major`).

**Preview first** (changes nothing): tick *Preview only* on GitHub, or add the flag in a terminal:
`npm run release:minor -- -f dry_run=true`. The run's summary page shows the version and the notes.

The first release, v0.1.0, uses the bump **current** (GitHub only, or
`gh workflow run release.yml --ref main -f bump=current`): `package.json` already says 0.1.0.

## What a release does

1. Runs the whole CI on `main`. For a release, the browser smoke test must pass too.
   If anything fails, nothing is changed.
2. Works out the new version and refuses a version that is already tagged or not newer than the last one.
3. Writes the notes from the pull requests merged since the last release.
4. Sets the version in `package.json`, puts the notes on top of `CHANGELOG.md`, and commits
   "Release vX.Y.Z" to `main`.
5. Tags that commit `vX.Y.Z` and publishes the GitHub release with the same notes.

The live site keeps deploying from `main` as before; a release marks a version, it does not deploy.

## Fix a release

- **Wrong notes:** edit the release on GitHub (Releases › the release › Edit) and `CHANGELOG.md`.
- **Released by mistake:** delete the GitHub release and its tag (Releases › Delete, then
  `git push origin --delete vX.Y.Z`), and revert the "Release vX.Y.Z" commit with a pull request.
  Then release again.

The logic is in `scripts/release.mjs` and `lib/release.js` (tested in `test/release.test.js`); the workflow
is `.github/workflows/release.yml`.
