# AGENTS.md — Tasks Folder Instructions

## Source of truth & sync rules

- `TODO.md` is the human backlog (epics P0–P4). `STORIES.md` is the human-readable story list. `STORIES.json` is the machine-readable mirror used by the Vikunja importer plugin.
- **Keep all three in sync.** When a task's state changes: update the `TODO.md` checkbox, the story's `**Status:**` line and acceptance checkboxes in `STORIES.md`, and the `status` field (`"open" | "partial" | "done"`) in `STORIES.json`.
- Story numbers mirror across files: `S-034` in STORIES.md is `US-034` in STORIES.json. Never reuse or duplicate a number — always continue the sequence (next new story: **039**).
- `sketchpad.md` (repo root) is gitignored personal scratch space. Never commit it. When the user asks, promote settled ideas from it into `TODO.md` / story acceptance criteria (as was done for the conditional-template work in S-012/S-013).

## Update STORIES.md and STORIES.json from TODO.md

When updating the story files from TODO.md:

1. **Read TODO.md** — Each P0-P4 section is an Epic
2. **Update STORIES.md** — Add missing user stories with acceptance criteria, preserving existing format
3. **Update STORIES.json** — Add missing stories, preserving vikunja_ids if present; DO NOT overwrite completely
4. **Priority mapping**: TODO.md P0-P4 = Epic priority (shown in STORIES.md); stories inside have their own priority (P0-P4). In `STORIES.json`, `priority` is the independent Vikunja task priority — do not overwrite it from the epic priority.
5. **Epic mapping**:
   - P0 (Bugs & Security) → "Security & Trust"
   - P1 (Core Improvements) → "Core Experience"
   - P2 (New Features) → "Feature Expansion"
   - P3 (Content & Tech Expansion) → "Content & Quality"
   - P4 (Premium / AI) → "Premium / AI Features"
6. **Story IDs**: Continue sequential numbering (next: US-039 / S-039)
7. **CRITICAL — Vikunja IDs**: NEVER modify existing `vikunja_id` or `epic_vikunja_id` values. Keep them exactly as they are. New stories get new IDs or `null`.
