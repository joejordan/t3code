---
name: fork-workflow
description: Make, verify and ship a change in Joe's T3 Code fork (joejordan/t3code, checked out at E:\dev\ignitesoftware\t3code-fork) without it reaching upstream pingdotgg/t3code. Use when asked to add a feature or setting to the fork, set up or install dependencies in this checkout on Joe's Windows PC (pnpm and Vite+ fail over IPv6 here), run checks, browser tests or the dev app, add web translation keys without reformatting the catalogs, take before/after screenshots, open a PR in the fork, comment on the matching upstream Ideas discussion, sync the fork with upstream, or prepare an upstream bug-fix PR from this clone.
---

# Working in Joe's T3 Code fork

This skill is fork-only. It lives on `main` of joejordan/t3code and must never reach pingdotgg/t3code. Read the root `AGENTS.md` first; this skill adds what is specific to Joe's fork and PC.

## Where things are

- Checkout: `E:\dev\ignitesoftware\t3code-fork`. `origin` is the public fork github.com/joejordan/t3code. `upstream` is pingdotgg/t3code, with pushing disabled in this clone (`git remote set-url --push upstream DISABLED-fork-only`).
- Joe's real T3 Code data is `~/.t3/userdata`. Never run a dev server against it.
- The repo's `.claude/skills` is a git symlink to `.agents/skills`. Git here cannot create symlinks (no admin rights or Developer Mode), so this clone uses a directory junction instead, hidden from git with skip-worktree. To recreate it after a fresh clone, in PowerShell from the repo root:

  ```powershell
  Remove-Item .claude\skills
  New-Item -ItemType Junction -Path .claude\skills -Target (Resolve-Path .agents\skills)
  git update-index --skip-worktree .claude/skills
  ```

## Where a change goes

Upstream's `CONTRIBUTING.md` closes feature PRs from anyone not listed in `.github/VOUCHED.td`, and bans people who keep pushing against its rules. Joe is not vouched. Read the file again before each PR, because the rules change.

- Features go to the fork. Branch from `origin/main`, open the PR against `joejordan/t3code` `main`, then comment on the matching upstream Ideas discussion with a link to the PR. Search first and use an existing thread; open a new Ideas discussion only when none exists. Open an upstream PR only if a maintainer asks for one.
- Bug fixes may go upstream under `CONTRIBUTING.md`. Branch them from `upstream/main`, never from `origin/main`, which carries fork-only commits such as this skill.
- Before any upstream PR, `git log --oneline upstream/main..HEAD` must list only the fix's own commits, and `git log upstream/main..HEAD -- .agents/skills/fork-workflow` must print nothing.

## Set up on this PC

npm's registry resolves to IPv6 first, but IPv6 has no route on this PC (`os error 10051`, "socket operation was attempted to an unreachable network"). Node falls back to IPv4. pnpm 12 and the Vite+ installer don't: they fail or hang with no network traffic. The global Vite+ install never finished, so use the repo's own `vp` from `node_modules/.bin`.

1. Start the IPv4 proxy as a background task and keep it running while you install: `node .agents/skills/fork-workflow/scripts/ipv4-proxy.mjs 18911`. The harness stops background tasks after two hours.
2. Install: `HTTPS_PROXY=http://127.0.0.1:18911 npm_config_https_proxy=http://127.0.0.1:18911 pnpm install --reporter=append-only < /dev/null`. It takes about four minutes. Failed `react-native-enriched-markdown` postinstall downloads only affect iOS math rendering and don't matter for web work.
3. Put the repo's tools first on PATH in every shell: `export PATH="/e/dev/ignitesoftware/t3code-fork/node_modules/.bin:$PATH"`.
4. For web browser tests, install Chromium once from `apps/web` with the proxy set: `npx playwright install chromium-headless-shell`.
5. Run `git config core.longpaths true` in a fresh clone.

## Add a client setting

The commit "feat(web): add a setting to turn off the reply selection toolbar" (joejordan/t3code#1) and upstream commit `259b0c0f7` show the full pattern:

- `packages/contracts/src/settings.ts`: add the field to `ClientSettingsSchema` with `Schema.withDecodingDefault`.
- `apps/web/src/components/settings/SettingsPanels.tsx`: add a `SettingsRow` with a `Switch` and a `SettingResetButton`, an entry in the changed-settings label list in `useSettingsRestore`, and the field in its reset-to-defaults object.
- `apps/web/src/components/settings/settingsSearch.ts`: add an item with `title`, `to` and `searchTerms`. Put the section heading in `searchTerms` so searching for it finds the row.
- Read the value where it's used with `useClientSettings((settings) => settings.yourSetting)`.
- Update `docs/user/` wherever the change makes existing guidance wrong.
- Fill in the PR's Surfaces section for both mobile apps. If mobile doesn't have the feature, say which feature and entry point it lacks, as `docs/internals/18_client-parity.md` requires.

## Add translation keys without churn

`gt generate` rewrites all 11 web catalogs here and expands arrays across about a thousand lines; `vp fmt` doesn't undo that. Take the keys it reports, throw its output away, and insert only the new lines:

1. Wrap the strings with `` gt`…` ``, `<T>` or `msg()` as `docs/internals/14_i18n.md` describes.
2. In `apps/web`, run `npx gt generate`. For each new string, `grep -n -B1 "the English text" src/i18n/translations/en.json` gives its key and the key on the line before it, which is the anchor.
3. Run `git checkout -- src/i18n/translations`.
4. Write a spec file outside the repo with each key, its anchor, and values for `de en es fr ja ko pl pt-BR ru sv zh`. Translate by hand. To match existing terms, look up how each locale already renders related strings by grepping their keys in every catalog.

   ```json
   {
     "entries": [
       {
         "key": "b231976d64fb098a",
         "after": "025dcc42eb22e58a",
         "values": { "en": "Selection toolbar", "de": "Auswahl-Werkzeugleiste" }
       }
     ]
   }
   ```

   `after` is optional. Without it, or when the anchor is missing or spans several lines in a locale, the key goes at the end of that file. A key that already exists on one line gets its value replaced. Every locale file needs a value, or the script stops with an error.

5. From the repo root: `node .agents/skills/fork-workflow/scripts/insert-i18n-keys.mjs apps/web/src/i18n/translations <spec.json>`.
6. In `apps/web`, `npx gt generate --check` must report "Translation files are up to date". Editing an English string changes its key, so repeat from step 2 after any copy change.

## Verify

- Static checks on the files you changed: `npx effect-tsgo vp check <paths>`. Before pushing: `vp run check:changed`, with the proxy variables set and `NO_PROXY=localhost,127.0.0.1`.
- Prove behavior with a temporary test in `apps/web`, run with `vp test run <file>`, and delete it before committing unless it meets the keep bar in `docs/internals/15_testing.md`. Patterns that worked for a chat component:
  - `import "~/index.css"` so Tailwind rules apply; without it, `hidden` and display classes do nothing.
  - `__setClientSettingsForTests` from `~/hooks/useSettings` to set a setting.
  - `vi.mock(import("../../state/server"), …)` that replaces `primaryServerKeybindingsAtom` with `Atom.make(compileResolvedKeybindingsConfig([...]))` to bind a shortcut.
  - Portaled UI lives outside the render container, so query `document`, not the screen.
- Real app, per `.agents/skills/test-t3-app`:
  1. Start the dev app as a background task from the repo root, with the proxy and `NO_PROXY` set: `vp run dev --home-dir "E:/dev/ignitesoftware/t3code-fork/.t3/dev-home" --no-seed`. It serves on port 5733; the first start builds the Rust resource monitor, which takes about two minutes.
  2. Open the `pairingUrl` it prints in T3's Browser panel (`preview_open` with an `environment-port` target).
  3. On the welcome screen, untick the usage-stats option so the dev app doesn't read Joe's agent sign-ins, then click Start.
  4. Run a free turn with `preview_evaluate`: `window.t3dev.replay("showcase")`. Decline its file-change approval: it would edit `apps/server/src/math.ts` in this checkout.
  5. To select reply text, read the element's box with `getBoundingClientRect` and triple-click those coordinates with `preview_act`. Layout shifts after the approval, so measure again.
  6. To bind a shortcut, append a rule to `.t3/dev-home/userdata/keybindings.json` and reload.
  7. Snapshots saved with `save=true` land in `~/.t3/userdata/browser-artifacts`. Copy the ones you need for the PR out of there.

## Before committing

Joe's global instructions apply: run `/simplify`, then `/code-review --fix`, and apply what they find. Run the commit message body, PR body and any upstream comment through the `humanizer` skill. The repo's pre-commit hook formats and lints staged files.

## Open the PR in the fork

1. `git push -u origin <branch>`.
2. Put screenshots on the fork's `pr-assets` branch, never in the PR's commits: `bash .agents/skills/fork-workflow/scripts/push-pr-assets.sh <folder> <png>...` from the repo root. It leaves the working tree alone, keeps the other folders on that branch, and prints a URL to embed for each file. Add `--dry-run` first to see the resulting tree without pushing.
3. Create the PR with `gh pr create --repo joejordan/t3code --base main --head <branch> --title "<conventional title>" --body-file <file>`. Don't use T3's `pull_request_create` tool here: for a fork it can pick the upstream repository. Then call `link_pull_request` with the URL.
4. Follow `.github/pull_request_template.md`. In Scope, say it's a feature opened in the fork and link the upstream discussion. End with the model and harness that did the work, plus the Claude Code attribution line.
5. Find the upstream request with `gh search issues --repo pingdotgg/t3code "<terms>"` and a GraphQL `search(type: DISCUSSION, query: "repo:pingdotgg/t3code <terms>")`. Comment with the `addDiscussionComment` mutation, or create an Ideas discussion (category slug `ideas`) only when nothing matches.

## Sync the fork with upstream

`main` holds fork-only commits on top of upstream. Keep them on top:

```sh
git fetch upstream
git switch main
git rebase upstream/main
git push --force-with-lease origin main
```

`git log --oneline upstream/main..main` lists the fork-only commits. Rebase open feature branches onto `main` afterwards.

## Tested with

Windows 11 Enterprise 10.0.26100, Git for Windows, Node 26.10.0 (the repo asks for 26.14.0; 26.10.0 worked), pnpm 12.26.0 through Corepack, the repo's vite-plus 1.9.0, Playwright chromium-headless-shell build 1248, and gh with the `repo` scope. The fork was at upstream commit `80cc6c82a` (2026-12-21).
