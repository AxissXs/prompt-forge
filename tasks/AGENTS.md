# AGENTS.md — Tasks Folder Instructions

## Update STORIES.md and STORIES.json from TODO.md

When updating the story files from TODO.md:

1. **Read TODO.md** — Each P0-P4 section is an Epic
2. **Update STORIES.md** — Add missing user stories with acceptance criteria, preserving existing format
3. **Update STORIES.json** — Add missing stories, preserving vikunja_ids if present; DO NOT overwrite completely
4. **Priority mapping**: TODO.md P0-P4 = Epic priority; stories inside have their own priority (P0-P4)
5. **Epic mapping**:
   - P0 (Bugs & Security) → "Security & Trust"
   - P1 (Core Improvements) → "Core Experience"
   - P2 (New Features) → "Feature Expansion"
   - P3 (Content & Tech Expansion) → "Content & Quality"
   - P4 (Premium / AI) → "Premium / AI Features"
6. **Story IDs**: Continue sequential numbering (US-034, US-035, etc.)
7. **CRITICAL — Vikunja IDs**: NEVER modify existing `vikunja_id` or `epic_vikunja_id` values. Keep them exactly as they are. New stories get new IDs or `null`.