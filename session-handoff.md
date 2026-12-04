# Session Handoff — MIT Rental Management

## Current State
- **Last Updated**: 2026-12-04T14:05:00+07:00
- **Current Objective**: All baseline features (F-01 through F-05) completed, verified, and deployed.
- **Branch**: `main` (`mit-network/quan-ly-nha-cho-thue`)
- **Workspace Constraint**: Source lives on Google Drive (`G:\My Drive\IT\AI\Antigravity\Projects\Quan ly nha cho thue`). Mirror source (excluding `node_modules`, `dist`, `Info`, `*.gsheet`) to a local NTFS folder such as `%TEMP%\tropro-build` before running `npm` / `git` / `cf` commands.

## Files Changed in Last Session
- `src/utils/stateSync.ts` — Pure 2-way state synchronization between `Properties`, `Rooms`, `Contracts`, and `Tenants`.
- `src/context/AppContext.tsx` — Wired `saveProperty`, `saveRoom`, `saveContract`, `deleteContract` through `stateSync.ts`.
- `src/components/ContractsView.tsx` — Added full Party B (Bên B) form inside `ContractFormModal`, live synced room utility summary on contract cards/form, reactive `ContractPrintModal`.
- `src/components/RoomsView.tsx` — Synced `RoomModal` with active contract rent/status + warning banner, added apply-defaults-to-rooms option in `PropertyModal`, expanded `CheckInModal` with full Party B fields.
- `scripts/verify.mjs` & `init.sh` — Fail-fast verification entrypoint (`npm test && npm run build`).
- `AGENTS.md`, `feature_list.json`, `progress.md`, `session-handoff.md` — Project harness artifacts.

## Blockers / Known Constraints
- Google Drive virtual filesystem (`G:\`) throws `EBADF` during `npm install`; never run `npm install` directly on `G:\`.
- LocalStorage keys (`tropro_app_data_v1`, `tropro_sync_config_v1`) must stay unchanged to preserve existing landlord data.

## Next Session (Recommended Next Step)
- **Recommended Next Step**:
  1. Read `AGENTS.md` and `progress.md`.
  2. Run `./init.sh` (inside local NTFS mirror) to confirm green baseline (`npm test && npm run build`).
  3. Add the next requested feature to `feature_list.json` as `in_progress` and implement it.
