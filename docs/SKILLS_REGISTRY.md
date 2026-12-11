# Agent Skills Registry

> **Last Updated:** 2026-12-11  
> **Antigravity Workspace Skill Directory:** `.agents/skills/<skill-name>/SKILL.md`  
> **Hierarchy Rule:** All third-party skills are subordinate to `AGENTS.md`, approved `docs/*.md`, security policies, and user instructions.

---

## 1. Custom Project Skills (3 Installed)

| Skill Name | Location | Purpose |
|---|---|---|
| `namaz-together-design` | `.agents/skills/namaz-together-design/SKILL.md` | Enforces minimal neutral design system, verified WCAG 2.2 AA light/dark tokens, responsive desktop-sidebar/mobile-drawer shell, and visual verification. |
| `namaz-together-security` | `.agents/skills/namaz-together-security/SKILL.md` | Enforces deny-by-default RLS, private worship protection, granular consent sharing, invite-only access, private avatar storage, and multi-account testing. |
| `namaz-together-quality-assurance` | `.agents/skills/namaz-together-quality-assurance/SKILL.md` | Enforces prayer domain invariants (`PRAYER_LOGIC.md`), sequential task workflow, 8-viewport responsive checks, and honest evidence in `docs/PROGRESS.md`. |

---

## 2. Audited Third-Party Skills (10 Installed)

All 10 third-party skills were inspected locally before installation (8 cloned from official repositories at pinned commit SHAs, 2 inspected from owner-supplied local archives) for license, supporting files, and executable scripts, and copied into `.agents/skills/` with required supporting directories (`rules/`, `references/`, `assets/`). Temporary clones, extracted archives, and unrelated plugin build scripts were deleted or excluded.

| Skill Name | Source Repository | Commit SHA / Source | License | Installed Location | Supporting Files & Audit Result |
|---|---|---|---|---|---|
| `frontend-design` | `https://github.com/anthropics/skills` (`skills/frontend-design`) | `c82f95bc9d46711013adb11f692bcd915f559ce0` | Apache-2.0 | `.agents/skills/frontend-design/` | `SKILL.md`, `LICENSE.txt` (upstream, preserved). Zero scripts. Clean. |
| `vercel-react-best-practices` | `https://github.com/vercel-labs/agent-skills` (`skills/react-best-practices`) | `5a37a6329fbad3666c3207392a6a7c0110e92efb` | MIT | `.agents/skills/vercel-react-best-practices/` | `SKILL.md`, `AGENTS.md`, `README.md`, `metadata.json`, `rules/*.md`, `NOTICE.md` (added). Zero scripts. Clean. |
| `vercel-composition-patterns` | `https://github.com/vercel-labs/agent-skills` (`skills/composition-patterns`) | `5a37a6329fbad3666c3207392a6a7c0110e92efb` | MIT | `.agents/skills/vercel-composition-patterns/` | `SKILL.md`, `AGENTS.md`, `README.md`, `metadata.json`, `rules/*.md`, `NOTICE.md` (added). Zero scripts. Clean. |
| `web-design-guidelines` | `https://github.com/vercel-labs/agent-skills` (`skills/web-design-guidelines`) | `5a37a6329fbad3666c3207392a6a7c0110e92efb` | MIT | `.agents/skills/web-design-guidelines/` | `SKILL.md`, `references/command.md`, `NOTICE.md` (added). Zero scripts. Clean. |
| `supabase-postgres-best-practices` | `https://github.com/supabase/agent-skills` (`skills/supabase-postgres-best-practices`) | `c9be0e931b7930f7d02126d04774d904c381e7d7` | MIT | `.agents/skills/supabase-postgres-best-practices/` | `SKILL.md`, `CHANGELOG.md`, `references/*.md` (33 files), `LICENSE` (upstream repo LICENSE, added). Zero scripts. Clean. |
| `shadcn` | `https://github.com/shadcn-ui/ui` (`skills/shadcn`) | `c666d3cf934de461faf5ebfb24717cf06ab3bbd5` | MIT | `.agents/skills/shadcn/` | `SKILL.md`, `rules/*.md`, `*.md`, `assets/`, `agents/openai.yml`, `evals/evals.json`, `scripts/showcase-coverage.mjs` (53-line read-only local coverage check audited line-by-line; never auto-executed), `LICENSE.md` (upstream, added). Clean. |
| `accessibility` | `https://github.com/addyosmani/web-quality-skills` (`skills/accessibility`) | `afa8da942115f2961fdbfa80807ea0b232ff6c00` | MIT | `.agents/skills/accessibility/` | `SKILL.md`, `references/WCAG.md`, `references/A11Y-PATTERNS.md`, `LICENSE` (upstream, added). Zero scripts. Clean. |
| `performance` | `https://github.com/addyosmani/web-quality-skills` (`skills/performance`) | `afa8da942115f2961fdbfa80807ea0b232ff6c00` | MIT | `.agents/skills/performance/` | `SKILL.md`, `references/MEASUREMENT.md`, `references/RUM.md`, `LICENSE` (upstream, added). Zero scripts. Clean. |
| `anti-ai-slop-writing` | Owner-supplied `anti-ai-slop-writing-main.zip` (`jalaalrd/founder-toolkit`, `skills/anti-ai-slop-writing`) | Local ZIP archive (no Git commit metadata) | MIT declared in README (no standalone LICENSE file bundled; recorded in `NOTICE.md`) | `.agents/skills/anti-ai-slop-writing/` | `SKILL.md`, `references/banned-words.md`, `NOTICE.md` (added). Zero scripts. Clean. |
| `no-ai-slop` | Owner-supplied `no-ai-slop-main.zip` (`https://github.com/petergyang/no-ai-slop`, `skills/no-ai-slop`) | Local ZIP archive (no Git commit metadata) | MIT (Copyright 2026 Peter Yang) | `.agents/skills/no-ai-slop/` | `SKILL.md`, `eval.md`, `agents/openai.yaml`, `LICENSE` (upstream, preserved). Excluded `.codex-plugin/`, `.github/`, and `scripts/build_plugin.py`. Clean. |

### 2026-12-08 license-preservation correction
The initial install (commit `8d65ed6`) copied only skill subdirectories, which left out the repository-level LICENSE files that MIT requires to travel with copies. Fixed by fetching each upstream LICENSE at the **same pinned commit**. `vercel-labs/agent-skills` has no LICENSE file at `5a37a63` (raw URL returns 404), and its README declares MIT, so a `NOTICE.md` records that instead of an invented copyright line. Earlier rows also understated supporting files (e.g. `accessibility`/`performance` include `references/`, and `supabase-postgres-best-practices` has no `AGENTS.md`). The rows above now reflect the actual installed contents.

---

## 3. Evaluated & Excluded Skills

- `vercel-react-native-skills`, `deploy-to-vercel`, `vercel-cli-with-tokens` (out-of-scope native mobile / automated CLI deploy)
- `microsoft/playwright` `playwright-cli` skill (Antigravity provides native browser subagent; E2E uses `@playwright/test`)
- `addyosmani/web-quality-skills` `seo` (private authenticated SPA; no public member indexing)
