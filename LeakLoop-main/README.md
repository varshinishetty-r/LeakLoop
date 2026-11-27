# 💧 LeakLoop — Campus Water Leak Reporting & Fix Management

**LeakLoop** is a clean, mobile-first web app designed for reporting, tracking, and repairing water leaks across a college campus. Built with plain English, large touch targets, and clear visual workflows. 

> **Zero Prediction • Zero ML • Zero Sensors**  
> Every report comes from real campus community submissions, and every status change comes from active plumbers and estate administrators.

---

## 🚀 Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS, Lucide Icons
- **Backend**: Node.js & Express
- **Database**: SQLite via `better-sqlite3` (WAL mode enabled for maximum concurrency)
- **File Uploads**: `multer` (stores initial leak photos and plumber repair proofs)
- **QR Codes**: `qrcode` (generates high-res printable QR stickers linking to report forms)
- **Watchdog & Scheduler**: `node-cron` (runs minute watchdogs for overdue leaks and monthly inspections)
- **Authentication**: JWT (`jsonwebtoken`) and `bcryptjs` password hashing
- **Development Tooling**: `concurrently` (boots backend + frontend with 1 single command)

---

## 🔑 Demo Logins

| Role | Name | Email | Password | Assigned Campus Areas |
| :--- | :--- | :--- | :--- | :--- |
| **Estate Admin** | Anita Sharma | `admin@leakloop.campus` | `admin123` | Full Campus Oversight |
| **Plumber 1** | Ramesh Kumar | `plumber1@leakloop.campus` | `plumber123` | Engineering Block, Science Block Washrooms & Pantry |
| **Plumber 2** | Suresh Patel | `plumber2@leakloop.campus` | `plumber123` | Hostel Block A, Central Pump Room, Overhead Tanks |

> 💡 **Quick 1-Click Login**: The Sign-In screen includes 1-click quick fill buttons for Admin, Plumber 1, and Plumber 2 so you never need to manually retype credentials.

---

## ⚡ Quick Start

### 1. Install & Setup Environment
```bash
# Clone or navigate to the directory
cd LeakLoop

# Install dependencies (already installed)
npm install
npm install --prefix client

# Copy environment configuration
cp .env.example .env
```

### 2. Seed Clean Campus Foundation
```bash
npm run seed
```
- **Campus Data**: 4 Blocks (*Engineering Block*, *Science Block*, *Hostel Block A*, *Admin & Utility Block*), 12 Locations (*washrooms, drinking taps, overhead tanks, pump room*), 2 Plumbers, and 1 Admin.
- **Strict Clean Start**: Creates **0 tickets, 0 reports, 0 inspections, 0 notifications, and 0 history**.

### 3. Start Everything (One Command)
```bash
npm run dev
```
- **Web App**: [http://localhost:5173](http://localhost:5173)
- **Backend API**: [http://localhost:5000/api/health](http://localhost:5000/api/health)

---

## 📱 Three Dedicated Interfaces (Navbar 1-Click Toggle)

LeakLoop features a prominent 3-way toggle button in the navbar:  
`[ 👤 User  |  🔧 Staff  |  🛡️ Admin ]`

Toggling switches interfaces instantly and ensures **strictly only features applicable to that role are shown**:

### 1. USER INTERFACE (No Login Required)
- **Visible Items**:
  - `Home`: Clean mobile hero with big touch buttons.
  - `Report a Leak`: Auto-detects location from QR codes; duplicate detection with **"Still leaking"** button; severity selector; photo upload; expected fix time.
  - `Check Report Status`: 5-step visual timeline (`Reported > Assigned > In Progress > Fixed > Closed`), overdue indicator, repeat leak tag, and **"Is it fixed? Yes / No"** verification prompt.
  - `Campus QR Codes`: Explore water points and printable sticker cards.
- **Strictly Hidden**: No plumber task cards, no admin settings, no staff clutter.

---

### 2. STAFF / PLUMBER INTERFACE
- **Visible Items**:
  - `My Tasks`: Assigned leaks sorted by earliest deadline (`deadline_at ASC`), overdue in red.
  - **Strict 3-Step Action Order**: `1. Start Work` ➔ `2. Upload After-Photo` ➔ `3. Mark Fixed` (blocked without photo!).
  - `Monthly Check`: Short Yes/No checklist per location with optional photo; **auto-creates a leak ticket** if a defect is found.
  - `Alerts`: Real-time notifications for assignments, user reminders, and overdue warnings.
  - Quick Plumber Switcher: Toggle between **Ramesh Kumar (P1)** and **Suresh Patel (P2)**.
- **Strictly Hidden**: No user reporting forms, no admin dashboard metrics or settings.

---

### 3. ADMIN INTERFACE
- **Visible Items**:
  - `All Leaks & Tasks`: Live KPI metrics (*Open Leaks, Overdue, Fixed this month, Average Fix Time, Water Wasted*), searchable table with filters, details inspector with side-by-side photos, and 1-click plumber reassignment.
  - `Monthly Checks`: Oversight of *Pending*, *Done*, and *Overdue* monthly inspections across all 12 locations with checklist inspector.
  - `Monthly Reports`: Monthly water conservation summary with clean printable layout.
  - `Campus QR Codes`: Add/edit locations, reassign default plumbers, download PNG stickers, and print all QR cards.
  - `Settings & SLAs`: Adjust deadlines (2h/24h/72h), water flow rates (500/60/5 L/h), and **"Skip ahead 24 hours"** demo clock.
- **Strictly Hidden**: No public user submit form or plumber task queue.

---

## 📜 Business Rules Reference Table

| Rule | Implementation Details |
| :--- | :--- |
| **Deadlines (SLAs)** | Burst: **2 hrs** • Steady: **24 hrs** • Drip: **72 hrs** (Configurable in Admin Settings) |
| **Water Wasted Formula** | $\text{Hours Open} \times \text{Rate}$ (Drip: 5 L/h, Steady: 60 L/h, Burst: 500 L/h), labelled **"approximate"** |
| **Auto-Assignment** | New tickets auto-assign to the location's designated plumber and trigger an alert |
| **Overdue Escalation** | `node-cron` checks every minute. Overdue tickets turn red and alert estate admins |
| **Ticket Closing Requirement**| **Both** the plumber's after-repair photo **and** the user's "Yes" confirmation are required |
| **Repeat Leak Tag** | Locations with $\ge 3$ tickets in the past 60 days receive the `🔁 Repeat leak` warning |
| **Duplicate Prevention** | Selecting a location with an active leak shows status and a **"Still leaking"** button |
| **Monthly Checks** | Auto-created on the 1st of each month; reminders 3 days before and on the due date; defects auto-create tickets |
| **Central `getNow()`** | All system calculations (deadlines, water loss, monthly checks, cron) route through `getNow()` |
| **Empty States** | Every screen contains a friendly empty state when there is no data |

---

## 🧪 Step-by-Step Testing Walkthrough

1. **Verify Clean Database Start**:
   - Run `npm run seed`.
   - Open [http://localhost:5173](http://localhost:5173).
   - Log in as Admin (`admin@leakloop.campus` / `admin123`).
   - Notice the dashboard shows: **0 Open Leaks, 0 Overdue, 0 Fixed, and "No leaks reported yet"**.
2. **Submit a Leak as Campus User**:
   - Sign out, click **"Report a Leak"**.
   - Select **Engineering Block > Ground Floor Men's Washroom**.
   - Choose **Steady leak**, optionally attach a photo, and click **Submit**.
   - Note your Ticket Number (e.g. `LL-202611-0001`).
3. **Verify Duplicate Prevention**:
   - Go back to **"Report a Leak"** and select the same washroom.
   - Notice the card: *"Active Leak Already Reported!"*. Click **"Still Leaking! Remind Team"**.
4. **Repair Leak as Plumber**:
   - Sign in as **Ramesh Kumar** (`plumber1@leakloop.campus`).
   - Go to **"My Tasks"**; see ticket `LL-202611-0001`.
   - Click **"1. Start Work"** ➔ Status moves to *In Progress*.
   - Click **"2. Upload After-Photo"** ➔ upload repair proof.
   - Click **"3. Mark Fixed"** ➔ Status moves to *Fixed (waiting for user verification)*.
5. **Verify Fix as User**:
   - Go to **"Check Status"** and track ticket `LL-202611-0001`.
   - Under *"Is it fixed?"*, click **"Yes, It's Fixed!"** ➔ Ticket status moves to **Closed**.
6. **Test Overdue Watchdog**:
   - Report a **Burst pipe** leak (2-hour deadline).
   - In the top black bar, click **"Skip +24h"**.
   - The ticket turns red, marked as **OVERDUE**, and alerts the admin.
7. **Perform a Monthly Inspection**:
   - Log in as Plumber, go to **"Monthly Check"**, click **"Start Inspection Checklist"**.
   - Answer the Yes/No questions. Mark Question 5 as "Yes" (leak found), select severity, and submit.
   - Check **"My Tasks"**: verify that a new leak ticket was automatically created!
