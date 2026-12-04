# AGENTS.md — MIT (Quản Lý Nhà Trọ & Nhà Cho Thuê)

## Startup Workflow
1. Read `progress.md`, `session-handoff.md`, and `feature_list.json` to identify the single active feature and current state.
2. Inspect only files relevant to that active feature before editing.
3. Because the workspace lives on Google Drive (`G:\My Drive\...`), never install `node_modules` directly on `G:`. Stage source files to a local NTFS folder (e.g. `%TEMP%\tropro-build`) for `npm install`, `npm test`, `npm run build`, `git push`, and `cf deploy`.

## Scope & Working Rules
- **One feature at a time**: Only one item in `feature_list.json` may be `in_progress` at a time. Respect `dependsOn` ordering before starting dependent features.
- **Scope boundary**: Keep the app a zero-server-cost React/TypeScript SPA backed by LocalStorage + Google Apps Script (`google-apps-script/Code.gs`). Do not introduce paid backend servers or rename LocalStorage persistence keys (`tropro_app_data_v1`, `tropro_sync_config_v1`).
- **Core State Invariants** (`src/utils/stateSync.ts` is the single source of truth):
  - Saving a Room (`applySaveRoom`) syncs `baseRent` → active contract `monthlyRent` and ends active contracts if room becomes `vacant`.
  - Saving a Contract (`applySaveContract`) syncs `monthlyRent` + `occupied`/`vacant` status to `Rooms`, moves linked tenants' `roomId`, prevents duplicate active contracts on one room, and upserts the Party B representative tenant (`isRepresentative: true`).
  - Deleting a Contract (`applyDeleteContract`) reverts the room to `vacant` if no other active contract remains.

## Verification Commands & Definition of Done
Never mark a feature `done` or claim completion until all checks pass with recorded evidence:
- Run `./init.sh` (runs `npm test` and `npm run build` fail-fast).
- Direct commands:
  - Unit & sync checks: `npm test` (`node scripts/verify.mjs`)
  - Typecheck & production bundle: `npm run build` (`tsc -b && vite build`)
- **Release gate**: Always test locally first (`npm test`, `npm run build`, and local HTTP preview check). NEVER run `git push` or `cf deploy` until the user explicitly approves deploying after local verification.
- After deploying, verify HTTP 200 on both live endpoints (`mit-network.github.io/quan-ly-nha-cho-thue/` and `quan-ly-nha-cho-thue.minhvh187.workers.dev`).

## End of Session
1. Run verification (`./init.sh` or `npm test && npm run build`) and record exact output in `progress.md`.
2. Update `feature_list.json` status and evidence for the completed feature.
3. Update `session-handoff.md` with changed files, open blockers, and the exact next step for a clean restartable handoff.
