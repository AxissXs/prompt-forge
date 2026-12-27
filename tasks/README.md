## Project backlog

This folder is the project's planning source of truth:

1. **`TODO.md`** — the human backlog, grouped into P0–P4 epics. Start here.
2. **`STORIES.md`** — the same work as agile user stories with acceptance criteria (`S-001`…`S-038`).
3. **`STORIES.json`** — the machine-readable mirror of the stories, used by my Vikunja importer plugin to manage the tasks in Vikunja (story numbers mirror STORIES.md: `US-034` = `S-034`).

Workflow: I write tasks in `TODO.md`, an agent expands them into `STORIES.md`, and `STORIES.json` is generated from that for the importer. Vikunja IDs in the JSON (`vikunja_id`, `epic_vikunja_id`) must never be changed — see `AGENTS.md` in this folder for the sync rules agents must follow.

Priorities intentionally differ between layers: in `STORIES.md` the shown priority is the epic/TODO category, while in Vikunja (and `STORIES.json`) each task is prioritized independently.

Each story carries a **Status**: `Open`, `Partial` (started — the note says what remains), or `Done`, mirrored in the `TODO.md` checkboxes and the JSON `status` field. As of the 2026-12-27 audit: 4 done, 10 partial, 24 open.

Notes:

- `sketchpad.md` in the repo root is gitignored scratch space for rough ideas. Ideas only become plan once promoted into `TODO.md`/`STORIES.md` (e.g. the conditional-section design input now in S-012/S-013).
- I might publish my Vikunja importer plugin later so everyone can use it.
