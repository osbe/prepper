# Releasing prepper

A release is a git tag. Pushing `v*.*.*` runs [`release.yml`](.github/workflows/release.yml), which tests and publishes everything.

**A release goes to production by itself.** Flux, configured in the `infrastructure` repo, installs new chart versions below 1.0.0 within minutes. Going to 1.0.0 needs the ranges there raised first.

## Cutting a release

From a clean `main` in sync with `origin/main`:

```bash
release patch   # or: minor, major
```

`release` is a personal script at `~/bin/release`, not part of this repo. It checks the preconditions, calls [`release-hooks`](release-hooks), commits as `release v<new>`, tags, and pushes.

| Hook | What it does |
|---|---|
| `get-version` | Reads the current version from the backend chart |
| `update <current> <new>` | Rewrites the version in both charts, the four POMs, `openapi.yaml`, and the npm packages |
| `stage` | `git add`s those files |
| `check <version>` | Fails if any of them disagrees; CI and the release workflow run it |

Without the script, run `update` and `stage` by hand, commit, tag, and push the tag.

## What the tag triggers

1. Checks that every versioned file matches the tag.
2. Runs the full CI for all components.
3. Pushes amd64 and arm64 images to `ghcr.io/osbe/prepper-backend` and `ghcr.io/osbe/prepper-frontend`.
4. Pushes both charts to `oci://ghcr.io/osbe/charts`. This is what Flux reacts to, so it happens after both images exist.
5. Creates a GitHub Release.

The workflow uses its own `GITHUB_TOKEN`. The four GHCR packages (two images, two charts) must grant this repo write access under *Package settings → Manage Actions access*.

## If a release fails

Fix forward with a new patch version. `release` refuses an existing tag, and a published version should never change meaning.
