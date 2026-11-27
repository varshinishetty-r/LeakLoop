# 💧 LeakLoop – Campus Water Leak Reporting & Fix Management

## 📌 About the Project

LeakLoop is a web-based campus water leak reporting and management system designed to make water leak reporting, tracking, and repair management easier.

It connects students, plumbers, and campus administrators through a single platform. Students can report leaks without creating an account, plumbers can manage assigned repair tasks, and administrators can monitor maintenance activities and track water conservation.

The system helps reduce water wastage through timely reporting, repair tracking, and regular inspections.

## 🎯 Problem Statement

Water leaks in college campuses often go unnoticed or remain unresolved because of delayed reporting, poor communication, and a lack of proper maintenance tracking.

LeakLoop addresses these challenges by providing a centralized platform for reporting leaks, assigning repair tasks, monitoring progress, and verifying completed repairs.

## ✨ Key Features

### 👤 1. User Module
- Report water leaks without login.
- Scan campus QR codes to identify leak locations.
- Select leak severity: Drip, Steady, or Burst.
- Upload photos while reporting leaks.
- Receive a unique ticket number.
- Track repair progress through a visual timeline.
- Send reminders for previously reported leaks.
- Confirm whether the reported leak has been fixed.

### 🔧 2. Plumber / Staff Module
- View assigned repair tasks.
- Manage tasks according to repair deadlines.
- Update repair status.
- Upload after-repair photos as proof.
- Complete monthly inspection checklists.
- Automatically generate leak tickets when defects are identified.
- Receive assignment and overdue notifications.

### 🛡️ 3. Admin Module
- Monitor all reported leaks and repair activities.
- View open leaks, overdue tasks, and completed repairs.
- Track average repair time and approximate water wastage.
- Assign and reassign plumbers.
- Manage campus blocks and water locations.
- Generate and download QR code stickers.
- Monitor monthly inspections.
- Generate printable monthly maintenance reports.
- Configure repair deadlines and water flow rates.

## ⚙️ Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React 18, Vite |
| Styling | Tailwind CSS |
| Icons | Lucide Icons |
| Backend | Node.js, Express.js |
| Database | SQLite, better-sqlite3 |
| Authentication | JWT, bcryptjs |
| File Uploads | Multer |
| QR Code Generation | qrcode |
| Scheduled Tasks | node-cron |

## 🔄 How It Works

1. **Report:** A campus user scans a QR code and submits a water leak report.
2. **Assign:** The system automatically assigns the ticket to the designated plumber.
3. **Repair:** The plumber starts the repair and uploads an after-repair photograph.
4. **Verify:** The user confirms whether the leak has been fixed.
5. **Close:** The ticket is closed after repair proof and user confirmation.
6. **Monitor:** Administrators monitor repair activities, overdue tickets, and maintenance reports.

## ⏱️ Leak Severity & Repair Deadlines

| Leak Severity | Expected Repair Time |
|---|---|
| Burst | 2 Hours |
| Steady | 24 Hours |
| Drip | 72 Hours |

These deadlines can be configured through the Admin Settings.

## 🛠️ Installation & Setup

### Prerequisites
- Node.js
- npm
- Visual Studio Code
- Git (optional)

### Step 1: Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

### Step 2: Navigate to the Project

```bash
cd LeakLoop
```

### Step 3: Install Dependencies

```bash
npm install
```

Install frontend dependencies:

```bash
npm install --prefix client
```

### Step 4: Configure Environment Variables

Create a `.env` file in the root directory by copying `.env.example`.

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

### Step 5: Initialize Sample Campus Data

For a fresh installation, run:

```bash
npm run seed
```

This creates the initial campus blocks, locations, administrator, and plumber accounts.

### Step 6: Start the Application

```bash
npm run dev
```

### Step 7: Open the Application

- Frontend: http://localhost:5173
- Backend API Health Check: http://localhost:5000/api/health

## 🔐 Demo Login Credentials

| Role | Email | Password |
|---|---|---|
| Admin | admin@leakloop.campus | admin123 |
| Plumber 1 | plumber1@leakloop.campus | plumber123 |
| Plumber 2 | plumber2@leakloop.campus | plumber123 |

These are sample credentials for demonstration purposes. Change default credentials and secrets before any real deployment.

## 🌟 Highlights

- No login required for campus users to report leaks.
- QR-based location identification.
- Automatic plumber assignment.
- Deadline-based repair tracking.
- Photo-based repair verification.
- Duplicate leak reporting prevention.
- Monthly preventive maintenance inspections.
- Approximate water wastage monitoring.
- Separate interfaces for users, plumbers, and administrators.

## 🔮 Future Enhancements

- Integration with IoT-based water leakage sensors.
- Mobile application for easier campus access.
- Advanced analytics for water consumption monitoring.
- Email and SMS notifications.
- Multi-campus support.

## 👩‍💻 Project Information

**Project Name:** LeakLoop

**Category:** Full Stack Web Development

**Domain:** Water Conservation and Campus Maintenance Management

**Purpose:** To simplify campus water leak reporting, improve repair management, and encourage responsible water conservation.

---

**LeakLoop – Report Smart. Fix Fast. Save Water. 💧**
