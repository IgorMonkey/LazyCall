# Development workflow

[Русский](DEVELOPMENT_WORKFLOW.ru.md)

LazyCall uses GitHub Flow: `main` is the shared integration branch and work happens in short-lived branches. There is no `develop` branch and no release branch at this stage.

## Branches and pull requests

Create a branch from current `main`, use a focused pull request, and delete the branch after it is merged.

- Use `feat/...`, `fix/...`, or `docs/...` for normal work. `refactor/...`, `test/...`, `build/...`, `ci/...`, and `chore/...` are also appropriate when they describe the change.
- Human and agent work use the same change-type prefixes above and a short topic in lower-kebab-case, such as `feat/meeting-search` or `chore/prepare-release`. Tool names, dates, and session/worktree labels do not belong in branch names. Required Linux CI checks the change-type prefix and lower-kebab-case format.
- Each PR update runs once on a disposable Linux x64 runner labelled `lazycall-pr`. A later update cancels the previous check for the same PR. There is no separate push build. Run checks locally before opening a PR.
- A pull request must pass **Build and test on Linux** before merge. It is squash-merged into `main`; do not merge a branch that has unrelated changes or an unresolved review concern.
- Dependabot pull requests are exempt from the human branch-name and Conventional Commit title conventions. Their CI is still required, and they are never auto-merged by this policy. A maintainer decides whether to merge every pull request.

Use a fresh isolated machine for public PRs, without secrets, internal network access, a host Docker socket or other projects’ workspaces. Review fork changes before approving a run. Provide Electron and Chromium system libraries, Xvfb, xauth, Git and Corepack in the image. Synthetic devices do not validate Windows capture.

Use a Conventional Commit-style PR title: `feat:`, `fix:`, `docs:`, `refactor:`, `perf:`, `test:`, `build:`, `ci:`, or `chore:`. Mark a breaking change with `!` after the type, for example `feat!: replace meeting export schema`, or include a `BREAKING CHANGE:` section in the PR body. Automation leaves PR descriptions empty by default and changes them only at the maintainer's explicit request.

This is a project convention layered on the GitHub Flow model; see the [GitHub Flow guide](https://docs.github.com/en/get-started/using-github/github-flow).

## Versions and release train

`package.json` is the single source of truth for the application version. A release tag is exactly `v<package.json version>` and points at the exact commit whose assets are released.

The first public release is `0.3.5`. The older `0.3.4` builds were local previews, which is why the public line does not start at `0.1`. A compatible fix after `0.3.5` is `0.3.6`; a compatible feature is `0.4.0`. While the major version is zero, a breaking change advances the minor version as well and must carry explicit migration notes, for example `0.4.0` after `0.3.x`. A prerelease suffix is reserved for a future deliberate prerelease decision. From `1.0.0` onward, use SemVer majors for breaking changes, minors for backward-compatible features, and patches for backward-compatible fixes.

Compatibility covers user projects, saved settings, transcripts, exports, and the provider contract—not only source-code APIs. A change that makes one of those unreadable, changes its meaning, or silently changes provider behavior is breaking unless a documented compatible migration exists.

The package version, PR title, release-tag check, and Linux CI make these conventions reviewable. They do not publish anything automatically: the manual release workflow produces review artifacts only. A maintainer manually publishes the GitHub Release from the exact tagged commit after review, with the matching assets and `SHA256SUMS.txt`. Published tags and assets are immutable: do not retag, replace, or overwrite them; publish a corrective version instead.

Version interpretation follows the [Semantic Versioning 2.0.0 specification](https://semver.org/spec/v2.0.0.html).
