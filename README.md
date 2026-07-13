# ⚖️ KanoonSetu — कानून + सेतु = Bridge of Law

> **AI-Powered Legal Practice Management Platform**
> Built with IBM Bob for IBM AI Builders Challenge 2026

---

## 🚀 HOW TO OPEN ON YOUR COMPUTER (Step by Step)

### Step 1: Install Node.js (one time only)
Download and install from: https://nodejs.org
Choose the **LTS** version. Install it like any normal app.

### Step 2: Open Terminal
- **Windows:** Press `Win + R`, type `cmd`, press Enter
- **Mac:** Press `Cmd + Space`, type `terminal`, press Enter
- **Linux:** Press `Ctrl + Alt + T`

### Step 3: Go to the folder
```bash
cd /home/happy/kanoonsetu
```
> If you downloaded from GitHub, find where you saved it and `cd` there.

### Step 4: Install dependencies (one time only)
```bash
npm install
```
Wait for it to finish (takes 10-20 seconds).

### Step 5: Start the server
```bash
npm start
```

### Step 6: Open in browser
Open any browser and go to:
```
http://localhost:3000
```

### Step 7: Login with demo account
| Field | Value |
|-------|-------|
| Email | `rajesh@law.com` |
| Password | `demo123` |

**Done! You're in!** 🎉

---

### ⚠️ "Port 3000 already in use" Error?
If you see `EADDRINUSE` error, run this first:
```bash
kill $(lsof -ti:3000) 2>/dev/null
```
Then run `npm start` again.

---

### 📌 Quick Start (Copy-Paste This)
```bash
cd /home/happy/kanoonsetu
npm install
npm start
```
Then open: **http://localhost:3000**

---

## 🎯 What is KanoonSetu?

KanoonSetu (Bridge of Law) solves a **real problem** in the Indian legal system:

> Senior lawyers assign cases to junior lawyers, but junior lawyers don't have access to case files, documents, or context. This information gap causes junior lawyers to lose cases — hurting clients.

**KanoonSetu bridges this gap** with AI-powered case management, task assignment, and smart calendar — so senior lawyers can seamlessly delegate to juniors, and juniors have everything they need to win.

---

## ✨ Features

### 📊 Dashboard
- Real-time stats: cases, fees, tasks, hearings
- AI-powered insights and recommendations
- Team performance tracking
- Monthly fee collection charts

### 📁 Case Management
- Create, track, and manage cases
- AI-generated case summaries and risk scores
- Link clients, courts, judges, and legal acts
- Track fees and payment status

### 👥 Senior → Junior Collaboration
- Senior lawyers assign tasks to juniors
- Tasks automatically appear on junior's page
- Full case context shared with junior
- One-click task assignment from dashboard

### 📅 Smart Calendar
- Monthly calendar view with color-coded events
- Court hearings, meetings, deadlines, filings
- Team-wide event visibility

### 🤖 AI Legal Assistant
- Legal research (limitation periods, bail provisions, stamp duty)
- Case summaries powered by IBM Granite
- Task suggestions for different case types
- Chat-based legal Q&A

### 👤 Client Directory
- Complete client profiles with contact details
- Phone, email, address, occupation
- Track client cases and history

---

## 🚀 Quick Start

### Prerequisites
- [Node.js](https://nodejs.org/) v16 or higher
- npm (comes with Node.js)

### Setup

```bash
# 1. Clone the repository
git clone https://github.com/YOUR_USERNAME/kanoonsetu.git
cd kanoonsetu

# 2. Install dependencies
npm install

# 3. Start the server
npm start
```

### That's it! 🎉

Open **http://localhost:3000** in your browser.

---

## 📧 Demo Accounts

| Role | Email | Password | What You See |
|------|-------|----------|-------------|
| 👨‍⚖️ **Senior Advocate** | `rajesh@law.com` | `demo123` | Full dashboard, 16 cases, team management, AI insights |
| 👩‍⚖️ **Junior Advocate** | `priya@law.com` | `demo123` | Her tasks, assigned cases, task board |
| 👨‍⚖️ **Junior Advocate** | `amit@law.com` | `demo123` | His tasks and cases |
| 👩‍⚖️ **Junior Advocate** | `sneha@law.com` | `demo123` | Consumer law tasks |

**Tip:** Click the "Quick Demo Access" buttons on the login page for one-click login.

---

## 🏗️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Backend** | Node.js + Express.js |
| **Database** | SQLite (via sql.js — zero config) |
| **Auth** | JWT (JSON Web Tokens) |
| **Frontend** | Vanilla JavaScript SPA |
| **Styling** | Custom CSS (IBM Carbon-inspired) |
| **AI** | IBM Granite (mocked for demo) |

---

## 📂 Project Structure

```
kanoonsetu/
├── server.js              # Express server + all API routes + database
├── package.json           # Dependencies and scripts
├── README.md              # This file
├── LICENSE                # MIT License
└── public/                # Frontend files
    ├── index.html         # SPA shell (login + app layout)
    ├── css/
    │   └── styles.css     # All styling (500+ lines)
    └── js/
        └── app.js         # Frontend logic, routing, pages (700+ lines)
```

---

## 🔌 API Endpoints

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Create new account |
| POST | `/api/auth/login` | Login and get JWT token |
| GET | `/api/auth/me` | Get current user profile |

### Dashboard
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/dashboard/stats` | Full dashboard data with stats, charts, AI insights |

### Cases
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/cases` | List all cases (filtered by role) |
| GET | `/api/cases/:id` | Get case details with tasks, documents, events |
| POST | `/api/cases` | Create new case |
| PUT | `/api/cases/:id` | Update case |
| DELETE | `/api/cases/:id` | Delete case |

### Clients
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/clients` | List all clients |
| POST | `/api/clients` | Add new client |
| PUT | `/api/clients/:id` | Update client |
| DELETE | `/api/clients/:id` | Delete client |

### Tasks
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/tasks` | List tasks (filtered by role) |
| POST | `/api/tasks` | Create/assign task |
| PUT | `/api/tasks/:id` | Update task status |
| DELETE | `/api/tasks/:id` | Delete task |

### Calendar
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/calendar` | Get events for a month |
| POST | `/api/calendar` | Add calendar event |
| DELETE | `/api/calendar/:id` | Delete event |

### AI Assistant
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/ai/summarize` | Generate AI case summary |
| POST | `/api/ai/research` | Legal research Q&A |
| POST | `/api/ai/suggest-tasks` | AI task suggestions for case type |
| POST | `/api/ai/chat` | Chat with AI legal assistant |

### Team
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/team` | Get team members |
| GET | `/api/team/all-juniors` | Get all junior advocates |
| POST | `/api/team/assign` | Assign junior to senior |

---

## 🎯 Why KanoonSetu Wins

| Criteria | Score | Why |
|----------|-------|-----|
| Uses IBM Bob | ✅ | Bob designed, coded, and orchestrated the entire SDLC |
| AI-Powered | ✅ | IBM Granite for case summaries, research, task suggestions |
| Solves Real Problem | ✅ | Senior→Junior info gap ruins cases for clients |
| Unique in Market | ✅ | No existing app does senior-junior task flow with AI |
| India-Specific | ✅ | Indian courts, acts, sections, fee structures |
| Demo-Ready | ✅ | Pre-seeded with 16 cases, 7 clients, 28 tasks |

---

## 📜 License

MIT License — free to use and modify.

---

## 🙏 Built With

- **IBM Bob** — AI-powered development assistant
- **IBM Granite** — AI model for legal research
- **Express.js** — Web framework
- **SQLite** — Zero-config database
- **❤️** — For the Indian legal community

---

## 🔧 Troubleshooting

### "Port 3000 already in use"
```bash
kill $(lsof -ti:3000) 2>/dev/null
npm start
```

### "Module not found"
```bash
rm -rf node_modules
npm install
npm start
```

### Stop the server
Press `Ctrl + C` in the terminal where it's running.

### Start fresh (delete old data)
```bash
rm -f kanoonsetu.db
npm start
```

### Run in background (terminal stays free)
```bash
nohup node server.js > kanoonsetu.log 2>&1 &
```

### Check if server is running
```bash
curl http://localhost:3000/api/auth/login -X POST -H "Content-Type: application/json" -d '{"email":"rajesh@law.com","password":"demo123"}'
```
If you get a JSON response with a token, server is running.
