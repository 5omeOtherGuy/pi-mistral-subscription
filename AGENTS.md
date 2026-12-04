<profile>

- Purpose: Mistral subscription sign-in for Pi's built-in `mistral` provider.
- Stage: released (repository standard)
- Gate: `npm run check` (CI job `gate`). Focused test: `node --test --import tsx tests/<file>.test.ts`.
- Landing: PR, squash-merged on a green gate; agents land: yes.
- Release: hand-cut `v0.x.y` tag and GitHub Release by the agent that merged a behaviour change, per `docs/releasing.md`; agents release: yes.
- Outside issues and PRs: agents triage; outside PRs merge: owner approves.
- Sensitive paths: `src/mistral-oauth.ts`, `src/mistral-overlay.ts`, `src/models.ts`, `extensions/mistral-subscription/index.ts`, `package.json`, `.npmrc`, `.agents/`, `.githooks/`, `.github/workflows/`, `.github/dependabot.yml`, `.github/CODEOWNERS`, `.secretlintrc.json`, `.gitignore`, `AGENTS.md`, `docs/releasing.md`.

</profile>

<rules>

- Before you merge a change to a sensitive path, provider or model ID, login, auth, install, CI or agent policy, record an independent review of its head commit on the PR.
- Use Pi's native `mistral-conversations` API path; add no proxy server or custom streaming adapter.
- Leave to Pi's built-in `mistral` provider what it already does: the overlay holds only what a subscription key changes, and API-key use of `mistral` stays as Pi ships it.
- Take model IDs, limits and capabilities only from Mistral's documentation, the Mistral Vibe source or a live check the owner requested. Cite them in the PR and update the README and tests together.
- Keep tests hermetic: OAuth tests inject a fake `fetch`, streaming tests use a loopback server. Build credential-shaped strings from parts.
- Never commit API keys, OAuth credentials, Pi auth files or captured requests.
- Run live Mistral tests only when the owner asks: they spend subscription quota.
- Keep `peerDependencies` at the oldest Pi that works, the Pi dev dependencies at the newest Pi release and `@types/node` on the `engines.node` line.
- Author commits with `268151429+5omeOtherGuy@users.noreply.github.com` and add no personal email trailers.
- Publish to npm only when the owner asks.

</rules>
