# Zoho Catalyst Datastore Schema — Sprint Management Tables

**Application:** DSV360
**Date:** 2026-03-23
**Purpose:** Requesting rollback/restoration of accidentally deleted Sprint Management datastore tables
**Requested by:** DSV Corporation Pty Ltd

---

## Summary of Deleted Tables

The following **6 custom datastore tables** were accidentally deleted during a production backup operation. Additionally, **5 new columns** were added to 2 existing Time Entry tables as part of the Sprint Management feature. All tables and fields need to be restored with their data.

### Tables to Restore:
1. `Sprints`
2. `Milestones`
3. `Epics`
4. `Stories`
5. `StoryTask`
6. `StorySubTask`

### Existing Tables with New Columns Added:
7. `Time_Entries` — 5 new columns added
8. `Time_Entry_Logs` — 5 new columns added

---

## TABLE 1: `Sprints`

Stores sprint definitions with time-boxed iterations for agile project management.

| # | Column Name   | Data Type  | Required | Default   | Constraints / Notes                          |
|---|---------------|------------|----------|-----------|----------------------------------------------|
| 1 | ROWID         | bigint     | Auto     | Auto      | Primary Key (system-generated)               |
| 2 | OrgID         | text       | Yes      | —         | Organization ID (multi-tenant isolation key)  |
| 3 | ProjectID     | text       | No       | ""        | Foreign key reference to Projects table       |
| 4 | SprintName    | text       | Yes      | —         | Max 500 characters                            |
| 5 | Goal          | text       | No       | ""        | Max 5000 characters                           |
| 6 | StartDate     | text       | No       | ""        | Format: YYYY-MM-DD                            |
| 7 | EndDate       | text       | No       | ""        | Format: YYYY-MM-DD, must be >= StartDate      |
| 8 | Status        | text       | No       | "ACTIVE"  | Values: PLANNED, ACTIVE, COMPLETED            |
| 9 | IsDeleted     | int        | No       | 0         | Soft delete flag: 0 = active, 1 = deleted     |
| 10| CREATEDTIME   | datetime   | Auto     | Auto      | System-managed timestamp                      |
| 11| MODIFIEDTIME  | datetime   | Auto     | Auto      | System-managed timestamp                      |

---

## TABLE 2: `Milestones`

Stores project milestones that group related epics together.

| # | Column Name   | Data Type  | Required | Default   | Constraints / Notes                          |
|---|---------------|------------|----------|-----------|----------------------------------------------|
| 1 | ROWID         | bigint     | Auto     | Auto      | Primary Key (system-generated)               |
| 2 | OrgID         | text       | Yes      | —         | Organization ID (multi-tenant isolation key)  |
| 3 | ProjectID     | text       | No       | ""        | Foreign key reference to Projects table       |
| 4 | Title         | text       | Yes      | —         | Max 500 characters                            |
| 5 | Description   | text       | No       | ""        | Max 5000 characters                           |
| 6 | DueDate       | text       | No       | ""        | Format: YYYY-MM-DD                            |
| 7 | IsDeleted     | int        | No       | 0         | Soft delete flag: 0 = active, 1 = deleted     |
| 8 | CREATEDTIME   | datetime   | Auto     | Auto      | System-managed timestamp                      |
| 9 | MODIFIEDTIME  | datetime   | Auto     | Auto      | System-managed timestamp                      |

---

## TABLE 3: `Epics`

Stores epics that belong to a milestone and contain stories.

| # | Column Name   | Data Type  | Required | Default    | Constraints / Notes                          |
|---|---------------|------------|----------|------------|----------------------------------------------|
| 1 | ROWID         | bigint     | Auto     | Auto       | Primary Key (system-generated)               |
| 2 | OrgID         | text       | Yes      | —          | Organization ID (multi-tenant isolation key)  |
| 3 | ProjectID     | text       | No       | ""         | Foreign key reference to Projects table       |
| 4 | MilestoneID   | text       | Yes      | —          | Foreign key to `Milestones.ROWID`             |
| 5 | Title         | text       | Yes      | —          | Max 500 characters                            |
| 6 | Description   | text       | No       | ""         | Max 5000 characters                           |
| 7 | Color         | text       | No       | "#2563eb"  | Hex color code (e.g., #2563eb, #ff0000)       |
| 8 | IsDeleted     | int        | No       | 0          | Soft delete flag: 0 = active, 1 = deleted     |
| 9 | CREATEDTIME   | datetime   | Auto     | Auto       | System-managed timestamp                      |
| 10| MODIFIEDTIME  | datetime   | Auto     | Auto       | System-managed timestamp                      |

---

## TABLE 4: `Stories`

Stores user stories/work items within epics, optionally assigned to a sprint.

| #  | Column Name        | Data Type  | Required | Default       | Constraints / Notes                                    |
|----|--------------------|------------|----------|---------------|--------------------------------------------------------|
| 1  | ROWID              | bigint     | Auto     | Auto          | Primary Key (system-generated)                         |
| 2  | OrgID              | text       | Yes      | —             | Organization ID (multi-tenant isolation key)            |
| 3  | ProjectID          | text       | No       | ""            | Foreign key reference to Projects table                 |
| 4  | EpicID             | text       | Yes      | —             | Foreign key to `Epics.ROWID`                            |
| 5  | SprintID           | text       | No       | ""            | Foreign key to `Sprints.ROWID` (empty = backlog)        |
| 6  | Title              | text       | Yes      | —             | Max 500 characters                                      |
| 7  | Description        | text       | No       | ""            | Max 5000 characters                                     |
| 8  | Points             | int        | No       | 0             | Story points, range: 0–999                              |
| 9  | **Priorityy**      | text       | No       | "MEDIUM"      | **NOTE: Column name has double 'y' (Priorityy)**. Values: CRITICAL, HIGH, MEDIUM, LOW |
| 10 | Status             | text       | No       | "NOT_STARTED" | See Status Values section below                         |
| 11 | AssigneeID         | text       | No       | ""            | User ID of assigned team member                         |
| 12 | GroupName          | text       | No       | ""            | Max 255 characters                                      |
| 13 | RequirementType    | text       | No       | ""            | Max 255 characters                                      |
| 14 | BillingType        | text       | No       | ""            | Max 255 characters                                      |
| 15 | PrimaryOwnership   | text       | No       | ""            | Primary owner identifier                                |
| 16 | SecondaryOwnership | text       | No       | ""            | Secondary owner identifier                              |
| 17 | FIRemarks          | text       | No       | ""            | Internal remarks, max 2000 characters                   |
| 18 | ClientRemarks      | text       | No       | ""            | Client-facing remarks, max 2000 characters              |
| 19 | ZohoProductName    | text       | No       | ""            | Max 255 characters                                      |
| 20 | ModuleName         | text       | No       | ""            | Max 255 characters                                      |
| 21 | IsDeleted          | int        | No       | 0             | Soft delete flag: 0 = active, 1 = deleted               |
| 22 | CREATEDTIME        | datetime   | Auto     | Auto          | System-managed timestamp                                |
| 23 | MODIFIEDTIME       | datetime   | Auto     | Auto          | System-managed timestamp                                |

---

## TABLE 5: `StoryTask`

Stores tasks that belong to a story (child of Stories).

| #  | Column Name    | Data Type  | Required | Default       | Constraints / Notes                          |
|----|----------------|------------|----------|---------------|----------------------------------------------|
| 1  | ROWID          | bigint     | Auto     | Auto          | Primary Key (system-generated)               |
| 2  | OrgID          | text       | Yes      | —             | Organization ID (multi-tenant isolation key)  |
| 3  | ProjectID      | text       | No       | ""            | Foreign key reference to Projects table       |
| 4  | StoryID        | text       | Yes      | —             | Foreign key to `Stories.ROWID`                |
| 5  | Title          | text       | Yes      | —             | Max 500 characters                            |
| 6  | Description    | text       | No       | ""            | Max 5000 characters                           |
| 7  | Status         | text       | No       | "NOT_STARTED" | See Status Values section below               |
| 8  | EstimatedHours | float      | No       | 0             | Range: 0–9999 (decimal hours)                 |
| 9  | AssigneeID     | text       | No       | ""            | User ID of assigned team member               |
| 10 | DueDate        | text       | No       | ""            | Format: YYYY-MM-DD                            |
| 11 | IsDeleted      | int        | No       | 0             | Soft delete flag: 0 = active, 1 = deleted     |
| 12 | CREATEDTIME    | datetime   | Auto     | Auto          | System-managed timestamp                      |
| 13 | MODIFIEDTIME   | datetime   | Auto     | Auto          | System-managed timestamp                      |

---

## TABLE 6: `StorySubTask`

Stores sub-tasks that belong to a task (child of StoryTask).

| #  | Column Name    | Data Type  | Required | Default       | Constraints / Notes                          |
|----|----------------|------------|----------|---------------|----------------------------------------------|
| 1  | ROWID          | bigint     | Auto     | Auto          | Primary Key (system-generated)               |
| 2  | OrgID          | text       | Yes      | —             | Organization ID (multi-tenant isolation key)  |
| 3  | ProjectID      | text       | No       | ""            | Foreign key reference to Projects table       |
| 4  | TaskID         | text       | Yes      | —             | Foreign key to `StoryTask.ROWID`              |
| 5  | StoryID        | text       | Yes      | —             | Foreign key to `Stories.ROWID` (for hierarchy traversal) |
| 6  | Title          | text       | Yes      | —             | Max 500 characters                            |
| 7  | Description    | text       | No       | ""            | Max 5000 characters                           |
| 8  | Status         | text       | No       | "NOT_STARTED" | See Status Values section below               |
| 9  | EstimatedHours | float      | No       | 0             | Range: 0–9999 (decimal hours)                 |
| 10 | AssigneeID     | text       | No       | ""            | User ID of assigned team member               |
| 11 | DueDate        | text       | No       | ""            | Format: YYYY-MM-DD                            |
| 12 | IsDeleted      | int        | No       | 0             | Soft delete flag: 0 = active, 1 = deleted     |
| 13 | CREATEDTIME    | datetime   | Auto     | Auto          | System-managed timestamp                      |
| 14 | MODIFIEDTIME   | datetime   | Auto     | Auto          | System-managed timestamp                      |

---

## NEW COLUMNS ADDED TO EXISTING TABLES

### TABLE 7: `Time_Entries` (existing table — 5 new columns added)

The following 5 columns were **added** to the pre-existing `Time_Entries` table to integrate sprint tracking with time logging:

| # | New Column Name   | Data Type | Required | Default | Constraints / Notes                                        |
|---|-------------------|-----------|----------|---------|------------------------------------------------------------|
| 1 | Source_Type        | text      | No       | ""      | Indicates source: "SPRINT" when linked to sprint work item |
| 2 | Sprint_ID          | text      | No       | ""      | Foreign key to `Sprints.ROWID`                             |
| 3 | Story_ID           | text      | No       | ""      | Foreign key to `Stories.ROWID`                             |
| 4 | Sprint_Task_ID     | text      | No       | ""      | Foreign key to `StoryTask.ROWID`                           |
| 5 | Sprint_SubTask_ID  | text      | No       | ""      | Foreign key to `StorySubTask.ROWID`                        |

**Behavior:** When `Source_Type` starts with `"SPRINT"`, the legacy `Task_ID` field is not used (cleared/ignored).

### TABLE 8: `Time_Entry_Logs` (existing table — 5 new columns added)

The following 5 columns were **added** to the pre-existing `Time_Entry_Logs` table (timer staging table):

| # | New Column Name   | Data Type | Required | Default | Constraints / Notes                                        |
|---|-------------------|-----------|----------|---------|------------------------------------------------------------|
| 1 | Source_Type        | text      | No       | ""      | Indicates source: "SPRINT" when linked to sprint work item |
| 2 | Sprint_ID          | text      | No       | ""      | Foreign key to `Sprints.ROWID`                             |
| 3 | Story_ID           | text      | No       | ""      | Foreign key to `Stories.ROWID`                             |
| 4 | Sprint_Task_ID     | text      | No       | ""      | Foreign key to `StoryTask.ROWID`                           |
| 5 | Sprint_SubTask_ID  | text      | No       | ""      | Foreign key to `StorySubTask.ROWID`                        |

---

## Table Relationships (Entity-Relationship)

```
Milestones
  └── 1:N ── Epics              (via Epics.MilestoneID → Milestones.ROWID)
                └── 1:N ── Stories          (via Stories.EpicID → Epics.ROWID)
                              ├── N:1 ── Sprints       (via Stories.SprintID → Sprints.ROWID)
                              └── 1:N ── StoryTask     (via StoryTask.StoryID → Stories.ROWID)
                                            └── 1:N ── StorySubTask  (via StorySubTask.TaskID → StoryTask.ROWID)

Time_Entries / Time_Entry_Logs (existing)
  ├── Sprint_ID       → Sprints.ROWID
  ├── Story_ID        → Stories.ROWID
  ├── Sprint_Task_ID  → StoryTask.ROWID
  └── Sprint_SubTask_ID → StorySubTask.ROWID
```

**Full Hierarchy:** `Milestone → Epic → Story → Task → SubTask`

---

## Allowed Status Values

Used across `Stories`, `StoryTask`, and `StorySubTask` tables:

| Status Value             | Category |
|--------------------------|----------|
| NOT_STARTED              | New      |
| WIP                      | New      |
| UNDER_INTERNAL_TESTING   | New      |
| PENDING_FROM_ZOHO        | New      |
| PENDING_FROM_CLIENT      | New      |
| RELEASED_FOR_UAT         | New      |
| UAT_APPROVED_BY_CLIENT   | New      |
| CLOSED                   | New      |
| BACKLOG                  | Legacy   |
| TODO                     | Legacy   |
| IN_PROGRESS              | Legacy   |
| CODE_REVIEW              | Legacy   |
| QA                       | Legacy   |
| BLOCKED                  | Legacy   |
| DONE                     | Legacy   |

---

## Allowed Priority Values (Stories table only)

| Priority Value |
|----------------|
| CRITICAL       |
| HIGH           |
| MEDIUM         |
| LOW            |

---

## Soft Delete Convention (All 6 Sprint Tables)

All sprint management tables use soft deletion via the `IsDeleted` column:
- `IsDeleted = 0` or `NULL` → Record is **active**
- `IsDeleted = 1` → Record is **soft-deleted**

**Cascade Soft-Delete Rules:**
- Deleting a **Milestone** → cascades to its Epics → Stories → Tasks → SubTasks
- Deleting an **Epic** → cascades to its Stories → Tasks → SubTasks
- Deleting a **Story** → cascades to its Tasks and SubTasks
- Deleting a **Task** → cascades to its SubTasks
- Deleting a **Sprint** → only clears `SprintID` on associated Stories (moves them to backlog), does NOT delete Stories

---

## Multi-Tenant Isolation

All 6 tables enforce organization-level data isolation via the `OrgID` column. Every read query filters by `OrgID` to ensure no cross-tenant data leakage.

---

## Important Notes for Restoration

1. **Column name typo:** The `Stories` table has a column named `Priorityy` (with double 'y') — this is intentional in the database and must be restored exactly as `Priorityy`, not `Priority`.

2. **All dates** are stored as text in `YYYY-MM-DD` format, not as native date types.

3. **EstimatedHours** in `StoryTask` and `StorySubTask` is stored as a float/decimal, not integer.

4. **Points** in `Stories` is stored as an integer (0–999).

5. **IsDeleted** is stored as an integer (0 or 1), not boolean.

6. **Sprint-related columns in Time_Entries and Time_Entry_Logs** are all optional text fields — existing rows that pre-date the sprint feature will have these columns empty/null.

7. **Data volume estimate:** These tables contain active production data for sprint planning, story tracking, task management, and time logging across all organization tenants.

---

**We kindly request a complete rollback/restoration of all 6 deleted tables with their full data, and verification that the 5 new columns in Time_Entries and Time_Entry_Logs are intact.**

Please contact us if any clarification is needed regarding the schema or data.
