# Issue Tracker: Local Markdown & Absence of External Tracker

> [!IMPORTANT]
> **No External Issue Tracker**: This repository does NOT use GitHub Issues, GitLab Issues, Jira, Linear, or any external ticketing service.
> Agents MUST NOT invent ticket identifiers (such as `#123`, `GH-45`, or `FMN-89`).

---

## 1. Local Task & Issue Tracking

When an agent skill refers to "publishing to the issue tracker" or "fetching a ticket":
- Work items, feature specs, and task tracking live locally as Markdown files in `.scratch/` or in [`HANDOFF.md`](file:///c:/Antigravity/familymovienight/HANDOFF.md).
- Temporary task notes and specs should be organized by feature slug:
  - Feature spec: `.scratch/<feature-slug>/spec.md`
  - Implementation tasks: `.scratch/<feature-slug>/issues/<NN>-<slug>.md` (numbered from `01`)
- For quick tasks and pair programming notes, use [`HANDOFF.md`](file:///c:/Antigravity/familymovienight/HANDOFF.md) or conversation context directly.

---

## 2. Status & Triage Vocabulary

For local markdown tickets in `.scratch/`, use standard header metadata:
- `Title`: Short descriptive task name
- `Status`: `needs-triage` | `ready-for-agent` | `ready-for-human` | `claimed` | `resolved` | `wontfix`
- `Blocked by`: Comma-separated list of prerequisite task numbers (e.g., `01, 02`)

---

## 3. Tool & Skill Compatibility

- **`to-tickets` / `triage` / `wayfinder`**: Must target `.scratch/` local files; never attempt to call `gh issue` or external APIs.
- **`code-review` / `pr`**: Report review findings in conversation context or markdown artifacts; do not attempt to post PR comments to GitHub.
