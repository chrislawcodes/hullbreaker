# Routine: Finish a Change (Verification & Handoff Checklist)

Run this checklist before declaring any code change complete.

## 1. Hygiene & Cache Busters
- [ ] Any modified or newly added `js/*.js` or `css/*.css` referenced in `index.html` has an updated `?v=` tag (`npm run bump-versions` → `npm run check-versions`).
- [ ] No unintended files modified (`git status` reviewed); no debug logs, giant PNGs, or personal `playtest_logs/` staged.
- [ ] New or edited files respect strict CSP (zero `eval`, `new Function`, inline `onclick=`) and `HB.RNG.sim*` determinism in simulation code.

## 2. Automated Verification (Match Scope)
- [ ] `npm run lint` — **0 errors**.
- [ ] `npm run test:fast` — all suites **PASS** (confirm final summary line, not just exit code).
- [ ] If UI, CSS, `index.html`, renderers, or boot flow changed: run full `npm test` (standalone strict-CSP bundle + real Chromium `BROWSER_SMOKE_OK`).
- [ ] If any `tools/*.py` changed: run `PYTHONDONTWRITEBYTECODE=1 python3 -m py_compile tools/*.py tools/pylib/*.py`.
- [ ] If weapons, ships, physics, or AI changed: run `npm run spec` and `npm run balance:quick` (or `npm run balance` for balance passes).

## 3. Memory & Status Update
- [ ] If a new recurring trap or subtle root cause was uncovered, add a 2-line entry to `docs/TRAPS_AND_LESSONS.md`.
- [ ] If the owner made a new design/UX/rejection ruling, record it in `docs/DECISIONS.md`.
- [ ] Update `docs/STATUS.md` if a milestone or major capability landed.

## 4. Report Format
- Lead with **what changed in the game** in plain language.
- List **exact commands run and their verdicts**.
- Explicitly state **anything you could not check** (e.g., manual live feel or real GPU timing).
- Never `git push` unless the owner explicitly asks.
