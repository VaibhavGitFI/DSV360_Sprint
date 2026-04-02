# DSV360 - Project Management & Time Tracking Platform

**DSV360** is a comprehensive, multi-tenant project management and workforce tracking platform built by **DSV Corporation Pty Ltd**. It provides end-to-end solutions for time tracking, sprint management, attendance monitoring, leave management, expense tracking, and team collaboration — all deployed on the **Zoho Catalyst** serverless platform.

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Architecture](#architecture)
- [Frontend Modules](#frontend-modules)
- [Backend Services (Serverless Functions)](#backend-services-serverless-functions)
- [State Management (Redux)](#state-management-redux)
- [Database Schema](#database-schema)
- [Getting Started](#getting-started)
- [Available Scripts](#available-scripts)
- [Deployment](#deployment)
- [Environment Configuration](#environment-configuration)
- [User Roles & Access Control](#user-roles--access-control)
- [API Endpoints Reference](#api-endpoints-reference)
- [Contributing](#contributing)

---

## Overview

DSV360 serves as a centralized platform for organizations to manage their workforce operations. It supports multiple organizations (multi-tenant) with data isolation via `OrgID`, ensuring each tenant's data remains private and secure.

The platform is designed around four core user roles — **Super Admin**, **Admin**, **Manager/Team Lead**, and **Employee** — each with tailored dashboards and capabilities.

---

## Key Features

### Time & Attendance Management
- **Time Entry Tracking** — Log daily work hours against projects and tasks
- **Live Timer** — Start/stop timer for real-time hour tracking
- **Requested Time Entries** — Submit time entries for past dates with manager approval workflow
- **Check-In / Check-Out** — Daily attendance tracking with geolocation support
- **Leave Management** — Apply, approve, and track leave balances with calendar integration

### Project & Task Management
- **Projects** — Create, assign, and manage projects across teams
- **Tasks** — Full CRUD operations with assignment, status tracking, and priority levels
- **Client Portal** — Dedicated interface for client contacts to view project progress

### Agile Sprint Management
- **Sprints** — Time-boxed iterations with start/complete lifecycle
- **4-Level Hierarchy** — Milestones > Epics > Stories > Tasks > SubTasks
- **Story Points** — Estimation and velocity tracking
- **Sprint Planning** — Dedicated planning interface with drag-and-drop
- **Timeline View** — Visual timeline for sprint progress tracking

### Team & People Operations
- **Employee Profiles** — Employee ID, location, shift times, reporting manager mapping
- **Team Management** — Create teams, assign members, track team performance
- **Manager Dashboard** — Track team leave status, check-in/check-out, and approvals
- **Badges & Recognition** — Employee recognition system

### Analytics & Reporting
- **Dashboard** — Real-time charts and metrics with Chart.js and Recharts
- **Zoho Analytics Integration** — Automated data sync for business intelligence
- **Excel Export** — Export reports and data to Excel format

### Additional Modules
- **Expense Tracker** — Log and manage business expenses
- **AI Chatbot** — Intelligent assistant for quick queries
- **Email Notifications** — Automated reminders and notification system
- **Feedback System** — Collect and manage team feedback
- **Issue Tracking** — Log, assign, and resolve issues

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 19, Redux Toolkit, React Router 7 |
| **UI Libraries** | Material-UI (MUI), Ant Design, PrimeReact, Tailwind CSS |
| **State Management** | Redux with Redux Toolkit |
| **Charts** | Chart.js, Recharts |
| **Backend** | Node.js, Express.js (Serverless Functions) |
| **Platform** | Zoho Catalyst (Serverless) |
| **Database** | Zoho Catalyst DataStore (Cloud Datastore) |
| **Analytics** | Zoho Analytics (BI & Reporting) |
| **Authentication** | Zoho Catalyst Authentication |
| **Bulk Operations** | Java (Catalyst Bulk Function) |
| **Email** | Zoho Catalyst Mail / Transactional Email |

---

## Project Structure

```
DSV360/
│
├── catalyst.json                 # Zoho Catalyst deployment configuration
├── package.json                  # Root dependencies (Catalyst SDK, utilities)
├── .catalystrc                   # Catalyst CLI configuration
├── .gitignore                    # Git ignore rules
├── CHANGELOG.md                  # Version history and release notes
├── SPRINT_DATASTORE_SCHEMA.md    # Database schema for sprint tables
│
├── react-app/                    # Frontend Application (React 19)
│   ├── public/                   # Static assets and index.html
│   ├── src/
│   │   ├── index.js              # React DOM entry point
│   │   ├── App.js                # Main routing and app shell
│   │   ├── Admin/                # Admin dashboard modules
│   │   ├── Employee/             # Employee dashboard modules
│   │   ├── Client/               # Client contact portal
│   │   ├── Org/                  # Organization management
│   │   ├── ChatBot/              # AI chatbot integration
│   │   ├── ExpenseTracker/       # Expense management module
│   │   ├── components/           # Shared reusable components
│   │   │   └── sprints/          # Sprint management UI (14 components)
│   │   ├── redux/                # Redux store and state slices
│   │   ├── context/              # React Context providers
│   │   ├── hooks/                # Custom React hooks
│   │   └── assets/               # Images and static resources
│   ├── tailwind.config.js        # Tailwind CSS configuration
│   └── package.json              # Frontend dependencies
│
├── functions/                    # Backend Serverless Functions
│   ├── authentication/                                    # User signup/login validation
│   ├── time_entry_management_application_function/        # Core API (projects, tasks, time entries, attendance)
│   ├── sprints_management_function/                       # Sprint management API (24 endpoints)
│   ├── zoho_analytics_datastore_sync_record_handler/      # DataStore change trigger → Analytics sync
│   ├── zoho_analytics_datastore_sync_routes_handler/      # Manual data sync HTTP routes
│   ├── ai_service/                                        # AI/LLM integration service
│   ├── sending_email/                                     # Email notification service
│   ├── send_remainder_function/                           # Automated reminder notifications
│   ├── stop_timer_function/                               # Timer cleanup/termination service
│   └── bulk-function/                                     # Bulk data operations (Java)
│
├── public/                       # Static deployment assets
│
└── _dev_scripts/                 # Development & test scripts (git-ignored)
    ├── test_sprint_full_scenario.js       # Sprint API integration tests
    ├── test_timeentry_full_scenario.js    # Time entry API integration tests
    ├── test_sprint_tables.js              # DataStore table tests
    ├── cleanup_duplicates.js              # Duplicate data cleanup utility
    └── CRA_README.md                      # Default Create React App readme
```

---

## Architecture

DSV360 follows a **serverless microservices architecture** on Zoho Catalyst:

```
┌─────────────────────────────────────────────────────────┐
│                      Client Browser                      │
│                  (React 19 SPA + Redux)                   │
└──────────────────────────┬──────────────────────────────┘
                           │ HTTPS
┌──────────────────────────▼──────────────────────────────┐
│                   Zoho Catalyst Platform                  │
│  ┌─────────────────────────────────────────────────────┐ │
│  │              Catalyst Authentication                 │ │
│  │         (Session Management & Role Control)          │ │
│  └─────────────────────────────────────────────────────┘ │
│                                                          │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────────┐  │
│  │   Time Entry  │  │   Sprints    │  │     Auth      │  │
│  │  Management   │  │  Management  │  │   Function    │  │
│  │  (Express)    │  │  (Express)   │  │  (Validator)  │  │
│  └──────┬───────┘  └──────┬───────┘  └───────────────┘  │
│         │                  │                              │
│  ┌──────┴──────────────────┴───────────────────────────┐ │
│  │              Catalyst DataStore (Cloud DB)           │ │
│  │  Tables: Employees, Projects, Tasks, Time_Entries,  │ │
│  │  Sprints, Milestones, Epics, Stories, StoryTask...  │ │
│  └──────────────────────┬──────────────────────────────┘ │
│                         │                                │
│  ┌──────────────────────▼──────────────────────────────┐ │
│  │   DataStore Sync Handlers → Zoho Analytics (BI)     │ │
│  └─────────────────────────────────────────────────────┘ │
│                                                          │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────────┐  │
│  │  AI Service   │  │ Email Service│  │  Stop Timer   │  │
│  │  (Chatbot)    │  │ (Reminders)  │  │  (Cleanup)    │  │
│  └──────────────┘  └──────────────┘  └───────────────┘  │
│                                                          │
│  ┌─────────────────────────────────────────────────────┐ │
│  │           Bulk Function (Java) — Mass Operations    │ │
│  └─────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────┘
```

### Multi-Tenant Data Isolation

All database tables and API endpoints enforce organization-level isolation through `OrgID`. Every query filters by the authenticated user's organization, ensuring complete data separation between tenants.

---

## Frontend Modules

### Admin Dashboard (`react-app/src/Admin/`)
Full administrative control including employee management, project oversight, time entry approvals, team configuration, organization settings, and analytics dashboards.

### Employee Dashboard (`react-app/src/Employee/`)
Employee-facing interface for daily time tracking, task management, leave applications, check-in/check-out, and personal dashboard with work summaries.

### Client Portal (`react-app/src/Client/`)
External-facing portal for client contacts to view project status, track deliverables, and communicate with the internal team.

### Organization Management (`react-app/src/Org/`)
Organization-level settings, billing management, and super admin controls for multi-tenant configuration.

### Sprint Components (`react-app/src/components/sprints/`)
A suite of 14 specialized React components powering the agile sprint management module:
- `SprintsPage.jsx` — Main sprint dashboard with board and list views
- `IssueDetailDrawer.jsx` — Detailed issue/story view with activity log
- `TaskDetailModal.jsx` — Task detail and edit modal
- `IssueConstructionModal.jsx` — Create and edit stories/issues
- `WorkspaceContent.jsx` — Main workspace content area
- `Navigator.jsx` — Sprint and epic navigation sidebar
- `Toolbar.jsx` — Action toolbar with filters and search
- `SprintPlanningModal.jsx` — Sprint planning and scoping interface
- `TaskCreationModal.jsx` — Quick task creation dialog
- `SubTaskCreationModal.jsx` — Subtask creation dialog
- `TimelineModule.jsx` — Visual timeline / Gantt view
- `DateInput.jsx` — Date picker component
- `sprintColors.js` — Color definitions for epics and priorities
- `uiTokens.js` — Design system tokens

### Additional Modules
- **ChatBot** (`react-app/src/ChatBot/`) — AI-powered assistant
- **Expense Tracker** (`react-app/src/ExpenseTracker/`) — Expense logging and management

---

## Backend Services (Serverless Functions)

Each backend function is an independent Express.js microservice deployed as a Zoho Catalyst serverless function.

### 1. Authentication (`functions/authentication/`)
- **Purpose:** Validates user signup requests
- **Endpoint:** Catalyst Auth Hook
- **Features:** Email domain validation, role assignment, organization mapping

### 2. Time Entry Management (`functions/time_entry_management_application_function/`)
- **Purpose:** Core business logic API
- **Endpoint:** `/server/time_entry_management_application_function`
- **Features:**
  - Project & Task CRUD
  - Time Entry CRUD with timer (start/check/stop)
  - Approval workflows
  - Attendance (check-in/check-out)
  - Leave management
  - Team, badge, issue, and feedback endpoints
  - Dashboard and reporting data
  - Employee profile management

### 3. Sprint Management (`functions/sprints_management_function/`)
- **Purpose:** Agile sprint management API
- **Endpoint:** `/server/sprints_management_function`
- **Features:** 24 endpoints covering full sprint lifecycle with hierarchy (Sprint > Milestone > Epic > Story > Task > SubTask)
- **Auth:** `requireUser` middleware for reads, `requireSprintAdmin` for writes

### 4. Analytics Sync — Record Handler (`functions/zoho_analytics_datastore_sync_record_handler/`)
- **Purpose:** Listens to DataStore record changes and syncs to Zoho Analytics
- **Trigger:** Catalyst DataStore Event Trigger

### 5. Analytics Sync — Routes Handler (`functions/zoho_analytics_datastore_sync_routes_handler/`)
- **Purpose:** HTTP endpoints for manual data sync operations
- **Endpoint:** `/server/zoho_analytics_datastore_sync_routes_handler`

### 6. AI Service (`functions/ai_service/`)
- **Purpose:** AI/LLM integration for the chatbot module
- **Endpoint:** `/server/ai_service`

### 7. Email Service (`functions/sending_email/`)
- **Purpose:** Sends transactional email notifications

### 8. Reminder Service (`functions/send_remainder_function/`)
- **Purpose:** Automated reminder notifications for pending actions

### 9. Stop Timer (`functions/stop_timer_function/`)
- **Purpose:** Terminates active running timers (cleanup/timeout handler)

### 10. Bulk Function (`functions/bulk-function/`)
- **Purpose:** Mass data import/export operations
- **Language:** Java (Catalyst Java Function)

---

## State Management (Redux)

The frontend uses **Redux Toolkit** for centralized state management. The store is configured in `react-app/src/redux/rdxStore.js`.

### Redux Slices

| Slice | File Path | Purpose |
|-------|-----------|---------|
| Employee | `redux/Employee/EmployeeSlice.js` | Employee list, profiles, hierarchy |
| Project | `redux/Project/ProjectSlice.js` | Project CRUD and assignments |
| Tasks | `redux/Tasks/TaskSlice.js` | Task management and assignment |
| Time Entry | `redux/TimeEntry/TimeEntrySlice.js` | Time entry records and approvals |
| Timer | `redux/TimeEntryTimer/timerSlice.js` | Active timer state |
| Dashboard | `redux/Dashboard/Dashboard.js` | Dashboard metrics and charts |
| Attendance | `redux/People/attendanceSlice.js` | Check-in/check-out tracking |
| Teams | `redux/Teams/TeamSlice.js` | Team management |
| Feedback | `redux/Feedback/Feedback.js` | User feedback data |
| Super Admin | `redux/SuperAdmin/SuperAdminSlice.js` | Org-level admin state |
| User Data | `redux/userData/userDataSlice.js` | Current user session |
| User Profile | `redux/userData/userProfileSlice.js` | User profile details |
| Contacts | `redux/contacts/contactSlice.js` | Client contact management |
| Contact Projects | `redux/contacts/contactProjectSlice.js` | Client project views |
| Contact Tasks | `redux/contacts/contactTaskSlice.js` | Client task views |
| Contact Issues | `redux/contacts/contactIssueSlice.js` | Client issue tracking |

---

## Database Schema

DSV360 uses **Zoho Catalyst DataStore** as its cloud database. Key tables include:

### Core Tables
| Table | Description |
|-------|-------------|
| `Employees` | Employee profiles, roles, shifts, reporting managers |
| `Projects` | Project definitions and metadata |
| `Tasks` | Task records with assignments and status |
| `Time_Entries` | Logged work hours with project/task linkage |
| `Time_Entry_Logs` | Audit trail for time entry changes |
| `Teams` | Team definitions and memberships |

### Sprint Tables (6 Tables)
| Table | Description |
|-------|-------------|
| `Sprints` | Sprint definitions with start/end dates and status |
| `Milestones` | Project milestones grouping epics |
| `Epics` | Large features/initiatives containing stories |
| `Stories` | User stories with story points and priority |
| `StoryTask` | Tasks within stories |
| `StorySubTask` | Granular sub-tasks under story tasks |

### Sprint-Enhanced Columns
The `Time_Entries` and `Time_Entry_Logs` tables include 5 additional columns for sprint integration:
- `SprintID`, `StoryID`, `StoryTaskID`, `StorySubTaskID`, `TimeEntrySource`

> For the complete schema definition, see [`SPRINT_DATASTORE_SCHEMA.md`](./SPRINT_DATASTORE_SCHEMA.md).

---

## Getting Started

### Prerequisites

- **Node.js** >= 16.x
- **npm** >= 8.x
- **Zoho Catalyst CLI** (`npm install -g zcatalyst-cli`)
- A **Zoho Catalyst** project with configured DataStore tables

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/DSV-Corporation-Pty-Ltd/DSV360.git
   cd DSV360
   ```

2. **Install root dependencies**
   ```bash
   npm install
   ```

3. **Install frontend dependencies**
   ```bash
   cd react-app
   npm install
   cd ..
   ```

4. **Install backend function dependencies**
   ```bash
   cd functions/time_entry_management_application_function
   npm install
   cd ../sprints_management_function
   npm install
   cd ../authentication
   npm install
   # Repeat for other functions as needed
   ```

5. **Configure Catalyst**
   ```bash
   catalyst init    # Initialize Catalyst project
   catalyst login   # Authenticate with Zoho account
   ```

6. **Start the development server**
   ```bash
   catalyst serve
   ```
   This starts both the React dev server (port 3000) and the backend functions locally.

---

## Available Scripts

### Root Level
| Command | Description |
|---------|-------------|
| `catalyst serve` | Start local development server (frontend + backend) |
| `catalyst deploy` | Deploy all functions and client to Zoho Catalyst |

### React App (`react-app/`)
| Command | Description |
|---------|-------------|
| `npm start` | Start React development server on port 3000 |
| `npm run build` | Create optimized production build |
| `npm test` | Run test suite with Jest |

---

## Deployment

DSV360 is deployed on **Zoho Catalyst** serverless infrastructure.

### Deploy to Production

```bash
catalyst deploy
```

This command deploys:
- All serverless functions defined in `catalyst.json`
- The React app build to Catalyst Client hosting
- DataStore schema updates (if any)

### Deployment Configuration

The `catalyst.json` file defines all deployment targets:

```json
{
  "functions": {
    "targets": [
      "authentication",
      "time_entry_management_application_function",
      "zoho_analytics_datastore_sync_record_handler",
      "ai_service",
      "zoho_analytics_datastore_sync_routes_handler",
      "stop_timer_function",
      "sending_email",
      "send_remainder_function",
      "sprints_management_function"
    ]
  },
  "client": {
    "source": "react-app",
    "plugin": "zcatalyst-cli-plugin-react"
  }
}
```

---

## Environment Configuration

Each backend function may require a `.env` file or Catalyst environment variables for:

- **Zoho Analytics** credentials (for data sync functions)
- **AI Service** API keys (for chatbot integration)
- **Email Service** configuration (SMTP / Zoho Mail settings)

> **Note:** Never commit `.env` files to the repository. These are excluded via `.gitignore`.

---

## User Roles & Access Control

| Role | Access Level | Key Capabilities |
|------|-------------|------------------|
| **Super Admin** | Organization-wide | Org settings, billing, multi-tenant config |
| **Admin** | Full system | Employee management, all approvals, project creation, analytics |
| **Manager / Team Lead** | Team-scoped | Team tracking, time entry approvals, leave approvals, sprint admin |
| **Employee** | Self-scoped | Time tracking, task updates, leave requests, check-in/out |
| **Client Contact** | Project-scoped | View project progress, issues, deliverables |

---

## API Endpoints Reference

### Time Entry Management (`/server/time_entry_management_application_function`)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/projects` | List all projects |
| POST | `/projects` | Create a new project |
| PATCH | `/projects/:id` | Update a project |
| DELETE | `/projects/:id` | Delete a project |
| GET | `/tasks` | List tasks |
| POST | `/tasks` | Create a task |
| PATCH | `/tasks/:id` | Update a task |
| DELETE | `/tasks/:id` | Delete a task |
| GET | `/time-entries` | List time entries |
| POST | `/time-entries` | Create a time entry |
| PATCH | `/time-entries/:id` | Update a time entry |
| DELETE | `/time-entries/:id` | Delete a time entry |
| POST | `/timer/start` | Start a time entry timer |
| GET | `/timer/check` | Check active timer status |
| POST | `/timer/stop` | Stop the active timer |
| GET | `/employees` | List all employees |
| POST | `/check-in` | Record check-in |
| POST | `/check-out` | Record check-out |
| GET | `/leaves` | List leave records |
| POST | `/leaves` | Apply for leave |
| PATCH | `/leaves/:id` | Approve/reject leave |

### Sprint Management (`/server/sprints_management_function`)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/sprints` | List sprints for a project |
| POST | `/sprints` | Create a new sprint |
| PATCH | `/sprints/:id` | Update sprint details |
| DELETE | `/sprints/:id` | Delete a sprint |
| POST | `/sprints/:id/start` | Start a sprint |
| POST | `/sprints/:id/complete` | Complete a sprint |
| GET | `/hierarchy` | Get full project hierarchy |
| POST | `/milestones` | Create a milestone |
| PATCH | `/milestones/:id` | Update a milestone |
| DELETE | `/milestones/:id` | Delete a milestone |
| POST | `/epics` | Create an epic |
| PATCH | `/epics/:id` | Update an epic |
| DELETE | `/epics/:id` | Delete an epic |
| POST | `/stories` | Create a story |
| PATCH | `/stories/:id` | Update a story |
| DELETE | `/stories/:id` | Delete a story |
| POST | `/tasks` | Create a sprint task |
| PATCH | `/tasks/:id` | Update a sprint task |
| DELETE | `/tasks/:id` | Delete a sprint task |
| POST | `/subtasks` | Create a subtask |
| PATCH | `/subtasks/:id` | Update a subtask |
| DELETE | `/subtasks/:id` | Delete a subtask |

---

## Contributing

1. Create a feature branch from `main`
   ```bash
   git checkout -b feature/your-feature-name
   ```
2. Make your changes and test locally with `catalyst serve`
3. Commit with clear, descriptive messages
4. Push your branch and open a Pull Request
5. Request review from a team member

### Development Scripts

Test scripts and development utilities are located in `_dev_scripts/` (git-ignored). These scripts are designed to run in the browser DevTools console against an authenticated Catalyst session:

- `test_sprint_full_scenario.js` — Integration tests for all 24 sprint API endpoints
- `test_timeentry_full_scenario.js` — Integration tests for 100+ time entry scenarios
- `test_sprint_tables.js` — DataStore table connectivity tests
- `cleanup_duplicates.js` — Utility to clean up duplicate test data

---

## License

Proprietary - DSV Corporation Pty Ltd. All rights reserved.
