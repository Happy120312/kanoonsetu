const express = require('express');
const initSqlJs = require('sql.js');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = 'kanoonsetu-ibm-bob-hackathon-2026';
const DB_PATH = path.join(__dirname, 'kanoonsetu.db');

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

let db;

// ─── Database Setup ───────────────────────────────────────────
async function initDB() {
  const SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  // Create tables
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('senior','junior','admin')),
      phone TEXT,
      specialization TEXT,
      enrollment_number TEXT,
      experience_years INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS hierarchy (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      senior_id INTEGER REFERENCES users(id),
      junior_id INTEGER REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT,
      email TEXT,
      address TEXT,
      city TEXT,
      state TEXT,
      occupation TEXT,
      notes TEXT,
      created_by INTEGER REFERENCES users(id),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS cases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      case_number TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      case_type TEXT NOT NULL,
      court TEXT,
      judge_name TEXT,
      client_id INTEGER REFERENCES clients(id),
      senior_id INTEGER REFERENCES users(id),
      act_section TEXT,
      status TEXT DEFAULT 'active' CHECK(status IN ('active','pending','won','lost','settled','closed')),
      fees REAL DEFAULT 0,
      fees_paid REAL DEFAULT 0,
      next_hearing DATE,
      ai_summary TEXT,
      ai_risk_score TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      case_id INTEGER REFERENCES cases(id),
      assigned_by INTEGER REFERENCES users(id),
      assigned_to INTEGER REFERENCES users(id),
      title TEXT NOT NULL,
      description TEXT,
      priority TEXT DEFAULT 'medium' CHECK(priority IN ('low','medium','high','urgent')),
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending','in_progress','completed','skipped')),
      due_date DATE,
      completed_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS calendar_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      case_id INTEGER REFERENCES cases(id),
      user_id INTEGER REFERENCES users(id),
      title TEXT NOT NULL,
      event_date DATETIME NOT NULL,
      event_type TEXT DEFAULT 'hearing' CHECK(event_type IN ('hearing','meeting','deadline','filing','personal')),
      location TEXT,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      case_id INTEGER REFERENCES cases(id),
      uploaded_by INTEGER REFERENCES users(id),
      filename TEXT NOT NULL,
      doc_type TEXT DEFAULT 'other',
      file_size INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS ai_conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id),
      case_id INTEGER,
      message TEXT NOT NULL,
      response TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  saveDB();
  console.log('✅ Database initialized');
}

function saveDB() {
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_PATH, buffer);
}

// ─── Auth Middleware ──────────────────────────────────────────
function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token provided' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

// ─── AUTH ROUTES ──────────────────────────────────────────────
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, role, phone, specialization, enrollment_number, experience_years } = req.body;
    const hash = await bcrypt.hash(password, 10);
    db.run(
      `INSERT INTO users (name, email, password, role, phone, specialization, enrollment_number, experience_years) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, email, hash, role || 'junior', phone || '', specialization || '', enrollment_number || '', experience_years || 0]
    );
    saveDB();
    const user = db.exec(`SELECT id, name, email, role FROM users WHERE email='${email}'`);
    const token = jwt.sign({ id: user[0].values[0][0], email, role: role || 'junior' }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user[0].values[0][0], name, email, role: role || 'junior' } });
  } catch (e) {
    res.status(400).json({ error: e.message.includes('UNIQUE') ? 'Email already registered' : e.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const result = db.exec(`SELECT id, name, email, password, role, phone, specialization, enrollment_number, experience_years FROM users WHERE email='${email}'`);
    if (!result.length) return res.status(401).json({ error: 'User not found' });
    const row = result[0].values[0];
    const valid = await bcrypt.compare(password, row[3]);
    if (!valid) return res.status(401).json({ error: 'Invalid password' });
    const token = jwt.sign({ id: row[0], email: row[2], role: row[4] }, JWT_SECRET, { expiresIn: '7d' });
    res.json({
      token,
      user: { id: row[0], name: row[1], email: row[2], role: row[4], phone: row[5], specialization: row[6], enrollment_number: row[7], experience_years: row[8] }
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  const result = db.exec(`SELECT id, name, email, role, phone, specialization, enrollment_number, experience_years FROM users WHERE id=${req.user.id}`);
  if (!result.length) return res.status(404).json({ error: 'User not found' });
  const r = result[0].values[0];
  res.json({ id: r[0], name: r[1], email: r[2], role: r[3], phone: r[4], specialization: r[5], enrollment_number: r[6], experience_years: r[7] });
});

// ─── DASHBOARD ROUTES ─────────────────────────────────────────
app.get('/api/dashboard/stats', authMiddleware, (req, res) => {
  try {
  const userId = req.user.id;
  const role = req.user.role;

  // Use table-prefixed column names for all JOIN-safe queries
  let caseFilter = role === 'senior' ? `c.senior_id=${userId}` : `c.id IN (SELECT case_id FROM tasks WHERE assigned_to=${userId})`;

  const totalCases = db.exec(`SELECT COUNT(*) as cnt FROM cases c WHERE ${caseFilter}`);
  const activeCases = db.exec(`SELECT COUNT(*) as cnt FROM cases c WHERE ${caseFilter} AND c.status='active'`);
  const pendingCases = db.exec(`SELECT COUNT(*) as cnt FROM cases c WHERE ${caseFilter} AND c.status='pending'`);
  const wonCases = db.exec(`SELECT COUNT(*) as cnt FROM cases c WHERE ${caseFilter} AND c.status='won'`);
  const totalFees = db.exec(`SELECT COALESCE(SUM(c.fees),0) as total FROM cases c WHERE ${caseFilter}`);
  const feesPaid = db.exec(`SELECT COALESCE(SUM(c.fees_paid),0) as total FROM cases c WHERE ${caseFilter}`);

  let hearingFilter = `ce.user_id=${userId}`;
  if (role === 'senior') hearingFilter = `(ce.user_id=${userId} OR ce.user_id IN (SELECT junior_id FROM hierarchy WHERE senior_id=${userId}))`;
  const upcomingHearings = db.exec(`SELECT COUNT(*) as cnt FROM calendar_events ce WHERE ${hearingFilter} AND ce.event_date >= datetime('now') AND ce.event_type='hearing'`);

  let taskFilter = `t.assigned_to=${userId}`;
  if (role === 'senior') taskFilter = `(t.assigned_to=${userId} OR t.assigned_by=${userId})`;
  const pendingTasks = db.exec(`SELECT COUNT(*) as cnt FROM tasks t WHERE ${taskFilter} AND t.status != 'completed'`);

  const recentCases = db.exec(`
    SELECT c.id, c.case_number, c.title, c.case_type, c.status, c.next_hearing, cl.name as client_name
    FROM cases c LEFT JOIN clients cl ON c.client_id = cl.id
    WHERE ${caseFilter}
    ORDER BY c.created_at DESC LIMIT 5
  `);

  let eventFilter = `ce.user_id=${userId}`;
  if (role === 'senior') eventFilter = `(ce.user_id=${userId} OR ce.user_id IN (SELECT junior_id FROM hierarchy WHERE senior_id=${userId}))`;
  const upcomingEvents = db.exec(`
    SELECT ce.id, ce.title, ce.event_date, ce.event_type, ce.location
    FROM calendar_events ce
    WHERE ${eventFilter} AND ce.event_date >= datetime('now')
    ORDER BY ce.event_date ASC LIMIT 8
  `);

  let taskFilterForRecent = `t.assigned_to=${userId}`;
  if (role === 'senior') taskFilterForRecent = `(t.assigned_to=${userId} OR t.assigned_by=${userId})`;
  const recentTasks = db.exec(`
    SELECT t.id, t.title, t.priority, t.status, t.due_date, tc.case_number
    FROM tasks t LEFT JOIN cases tc ON t.case_id = tc.id
    WHERE ${taskFilterForRecent} AND t.status != 'completed'
    ORDER BY t.due_date ASC LIMIT 5
  `);

  const caseTypeDistribution = db.exec(`
    SELECT c.case_type, COUNT(*) as count FROM cases c WHERE ${caseFilter} GROUP BY c.case_type
  `);

  const lostCases = db.exec(`SELECT COUNT(*) as cnt FROM cases c WHERE ${caseFilter} AND c.status='lost'`);
  const settledCases = db.exec(`SELECT COUNT(*) as cnt FROM cases c WHERE ${caseFilter} AND c.status='settled'`);
  const closedCases = db.exec(`SELECT COUNT(*) as cnt FROM cases c WHERE ${caseFilter} AND c.status='closed'`);
  const totalClients = db.exec(`SELECT COUNT(*) as cnt FROM clients`);
  const completedTasks = db.exec(`SELECT COUNT(*) as cnt FROM tasks t WHERE ${taskFilter} AND t.status='completed'`);
  const inProgressTasks = db.exec(`SELECT COUNT(*) as cnt FROM tasks t WHERE ${taskFilter} AND t.status='in_progress'`);

  // Junior performance (for senior)
  let juniorPerf = [];
  if (role === 'senior') {
    const jp = db.exec(`
      SELECT u.id, u.name, u.specialization,
        (SELECT COUNT(*) FROM tasks WHERE assigned_to=u.id AND status='completed') as done,
        (SELECT COUNT(*) FROM tasks WHERE assigned_to=u.id AND status != 'completed') as pending
      FROM users u INNER JOIN hierarchy h ON u.id = h.junior_id WHERE h.senior_id=${userId}
    `);
    juniorPerf = jp.length ? jp[0].values.map(r => ({ id: r[0], name: r[1], specialization: r[2], completed: r[3], pending: r[4] })) : [];
  }

  // Monthly fee collection (mock for chart)
  const monthlyFees = [
    { month: 'Jan', collected: 85000, pending: 40000 },
    { month: 'Feb', collected: 120000, pending: 35000 },
    { month: 'Mar', collected: 95000, pending: 55000 },
    { month: 'Apr', collected: 140000, pending: 30000 },
    { month: 'May', collected: 110000, pending: 45000 },
    { month: 'Jun', collected: 160000, pending: 25000 },
    { month: 'Jul', collected: 135000, pending: 60000 },
  ];

  // AI Insights
  const aiInsights = [];
  const activeCount = activeCases[0]?.values[0][0] || 0;
  const paidAmount = feesPaid[0]?.values[0][0] || 0;
  const totalAmount = totalFees[0]?.values[0][0] || 0;
  if (activeCount > 5) aiInsights.push({ icon: '⚠️', text: `You have ${activeCount} active cases. Consider delegating some to your junior team.`, type: 'warning' });
  if (totalAmount - paidAmount > 100000) aiInsights.push({ icon: '💰', text: `₹${(totalAmount - paidAmount).toLocaleString('en-IN')} in pending fees. Send reminders to clients.`, type: 'info' });
  aiInsights.push({ icon: '🤖', text: 'AI detected 3 cases with upcoming deadlines in the next 7 days.', type: 'alert' });
  aiInsights.push({ icon: '📊', text: `Case success rate: ${Math.round(((wonCases[0]?.values[0][0] || 0) / Math.max(totalCases[0]?.values[0][0] || 1, 1)) * 100)}%. Industry average is 35%.`, type: 'success' });
  aiInsights.push({ icon: '⚖️', text: 'Property disputes have the longest resolution time (avg 18 months). Plan accordingly.', type: 'info' });

  res.json({
    stats: {
      totalCases: totalCases[0]?.values[0][0] || 0,
      activeCases: activeCases[0]?.values[0][0] || 0,
      pendingCases: pendingCases[0]?.values[0][0] || 0,
      wonCases: wonCases[0]?.values[0][0] || 0,
      lostCases: lostCases[0]?.values[0][0] || 0,
      settledCases: settledCases[0]?.values[0][0] || 0,
      closedCases: closedCases[0]?.values[0][0] || 0,
      totalFees: totalFees[0]?.values[0][0] || 0,
      feesPaid: feesPaid[0]?.values[0][0] || 0,
      upcomingHearings: upcomingHearings[0]?.values[0][0] || 0,
      pendingTasks: pendingTasks[0]?.values[0][0] || 0,
      completedTasks: completedTasks[0]?.values[0][0] || 0,
      inProgressTasks: inProgressTasks[0]?.values[0][0] || 0,
      totalClients: totalClients[0]?.values[0][0] || 0,
      teamSize: juniorPerf.length
    },
    recentCases: recentCases.length ? recentCases[0].values.map(r => ({
      id: r[0], case_number: r[1], title: r[2], case_type: r[3], status: r[4], next_hearing: r[5], client_name: r[6]
    })) : [],
    upcomingEvents: upcomingEvents.length ? upcomingEvents[0].values.map(r => ({
      id: r[0], title: r[1], event_date: r[2], event_type: r[3], location: r[4]
    })) : [],
    recentTasks: recentTasks.length ? recentTasks[0].values.map(r => ({
      id: r[0], title: r[1], priority: r[2], status: r[3], due_date: r[4], case_number: r[5]
    })) : [],
    caseTypeDistribution: caseTypeDistribution.length ? caseTypeDistribution[0].values.map(r => ({
      type: r[0], count: r[1]
    })) : [],
    juniorPerformance: juniorPerf,
    monthlyFees: monthlyFees,
    aiInsights: aiInsights
  });
  } catch (err) {
    console.error('Dashboard error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── CASE ROUTES ──────────────────────────────────────────────
app.get('/api/cases', authMiddleware, (req, res) => {
  const userId = req.user.id;
  const role = req.user.role;
  const { status, search } = req.query;

  let where = role === 'senior' ? `c.senior_id=${userId}` : `c.id IN (SELECT case_id FROM tasks WHERE assigned_to=${userId})`;
  if (status && status !== 'all') where += ` AND c.status='${status}'`;
  if (search) where += ` AND (c.title LIKE '%${search}%' OR c.case_number LIKE '%${search}%' OR cl.name LIKE '%${search}%')`;

  const result = db.exec(`
    SELECT c.id, c.case_number, c.title, c.description, c.case_type, c.court, c.judge_name,
           c.client_id, cl.name as client_name, c.senior_id, u.name as senior_name,
           c.act_section, c.status, c.fees, c.fees_paid, c.next_hearing,
           c.ai_risk_score, c.created_at
    FROM cases c
    LEFT JOIN clients cl ON c.client_id = cl.id
    LEFT JOIN users u ON c.senior_id = u.id
    WHERE ${where}
    ORDER BY c.created_at DESC
  `);

  const cases = result.length ? result[0].values.map(r => ({
    id: r[0], case_number: r[1], title: r[2], description: r[3], case_type: r[4],
    court: r[5], judge_name: r[6], client_id: r[7], client_name: r[8],
    senior_id: r[9], senior_name: r[10], act_section: r[11], status: r[12],
    fees: r[13], fees_paid: r[14], next_hearing: r[15], ai_risk_score: r[16], created_at: r[17]
  })) : [];

  res.json(cases);
});

app.get('/api/cases/:id', authMiddleware, (req, res) => {
  const result = db.exec(`
    SELECT c.*, cl.name as client_name, cl.phone as client_phone, cl.email as client_email,
           cl.address as client_address, cl.city as client_city,
           u.name as senior_name
    FROM cases c
    LEFT JOIN clients cl ON c.client_id = cl.id
    LEFT JOIN users u ON c.senior_id = u.id
    WHERE c.id=${req.params.id}
  `);
  if (!result.length || !result[0].values.length) return res.status(404).json({ error: 'Case not found' });
  const r = result[0].values[0];
  const cols = result[0].columns;

  const caseObj = {};
  cols.forEach((c, i) => caseObj[c] = r[i]);

  // Get tasks for this case
  const tasks = db.exec(`
    SELECT t.*, u.name as assigned_to_name, ub.name as assigned_by_name
    FROM tasks t
    LEFT JOIN users u ON t.assigned_to = u.id
    LEFT JOIN users ub ON t.assigned_by = ub.id
    WHERE t.case_id=${req.params.id}
    ORDER BY t.created_at DESC
  `);
  caseObj.tasks = tasks.length ? tasks[0].values.map(r => {
    const obj = {};
    tasks[0].columns.forEach((c, i) => obj[c] = r[i]);
    return obj;
  }) : [];

  // Get documents
  const docs = db.exec(`
    SELECT d.*, u.name as uploaded_by_name
    FROM documents d LEFT JOIN users u ON d.uploaded_by = u.id
    WHERE d.case_id=${req.params.id}
    ORDER BY d.created_at DESC
  `);
  caseObj.documents = docs.length ? docs[0].values.map(r => {
    const obj = {};
    docs[0].columns.forEach((c, i) => obj[c] = r[i]);
    return obj;
  }) : [];

  // Get calendar events
  const events = db.exec(`
    SELECT * FROM calendar_events WHERE case_id=${req.params.id} ORDER BY event_date ASC
  `);
  caseObj.events = events.length ? events[0].values.map(r => {
    const obj = {};
    events[0].columns.forEach((c, i) => obj[c] = r[i]);
    return obj;
  }) : [];

  res.json(caseObj);
});

app.post('/api/cases', authMiddleware, (req, res) => {
  try {
    const { title, description, case_type, court, judge_name, client_id, act_section, fees, next_hearing } = req.body;
    // Generate case number
    const year = new Date().getFullYear();
    const count = db.exec(`SELECT COUNT(*) FROM cases`);
    const num = (count[0]?.values[0][0] || 0) + 1;
    const case_number = `CASE/${year}/${String(num).padStart(4, '0')}`;

    // AI summary mock
    const aiSummaries = {
      'Property Dispute': 'This property dispute involves ownership claims under the Transfer of Property Act, 1882. Key considerations: title verification, possession history, and limitation period under Article 64 of the Limitation Act.',
      'Criminal Defense': 'Criminal defense case requiring analysis of FIR details, witness statements, and evidence chain. Key sections to consider: IPC 302/304/498A depending on case specifics.',
      'Family Law': 'Family law matter involving personal law provisions. Key considerations: maintenance under Section 125 CrPC, custody under Guardian and Wards Act, and applicable personal law.',
      'Consumer Complaint': 'Consumer dispute under Consumer Protection Act, 2019. Jurisdiction determined by value of goods/services. Consider filing at appropriate District/State/National Commission.',
      'Corporate Law': 'Corporate advisory matter involving compliance requirements under Companies Act, 2013. Key areas: board resolutions, shareholder agreements, and regulatory filings.',
      'Civil Suit': 'Civil suit requiring detailed cause of action analysis. Consider limitation period, jurisdiction, court fees, and relief sought under specific provisions.',
      'Labor Law': 'Labor dispute under Industrial Disputes Act, 1947. Key considerations: standing orders, termination process, and conciliation requirements.',
      'Intellectual Property': 'IP matter involving trademark/copyright/patent provisions under respective Acts. Consider registration status, infringement analysis, and interim relief.'
    };

    const aiRiskScores = ['Low Risk', 'Medium Risk', 'High Risk', 'Moderate Risk'];
    const ai_summary = aiSummaries[case_type] || 'Case under review. AI analysis pending based on detailed case documents and applicable legal provisions.';
    const ai_risk_score = aiRiskScores[Math.floor(Math.random() * aiRiskScores.length)];

    db.run(
      `INSERT INTO cases (case_number, title, description, case_type, court, judge_name, client_id, senior_id, act_section, status, fees, next_hearing, ai_summary, ai_risk_score)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)`,
      [case_number, title, description || '', case_type, court || '', judge_name || '', client_id || null, req.user.id, act_section || '', fees || 0, next_hearing || null, ai_summary, ai_risk_score]
    );
    saveDB();

    const newCase = db.exec(`SELECT * FROM cases WHERE case_number='${case_number}'`);
    const r = newCase[0].values[0];
    const obj = {};
    newCase[0].columns.forEach((c, i) => obj[c] = r[i]);
    res.json(obj);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.put('/api/cases/:id', authMiddleware, (req, res) => {
  try {
    const { title, description, case_type, court, judge_name, client_id, act_section, status, fees, fees_paid, next_hearing } = req.body;
    db.run(
      `UPDATE cases SET title=COALESCE(?,title), description=COALESCE(?,description), case_type=COALESCE(?,case_type),
       court=COALESCE(?,court), judge_name=COALESCE(?,judge_name), client_id=COALESCE(?,client_id),
       act_section=COALESCE(?,act_section), status=COALESCE(?,status), fees=COALESCE(?,fees),
       fees_paid=COALESCE(?,fees_paid), next_hearing=COALESCE(?,next_hearing) WHERE id=?`,
      [title, description, case_type, court, judge_name, client_id, act_section, status, fees, fees_paid, next_hearing, req.params.id]
    );
    saveDB();
    res.json({ success: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.delete('/api/cases/:id', authMiddleware, (req, res) => {
  db.run(`DELETE FROM tasks WHERE case_id=?`, [req.params.id]);
  db.run(`DELETE FROM calendar_events WHERE case_id=?`, [req.params.id]);
  db.run(`DELETE FROM documents WHERE case_id=?`, [req.params.id]);
  db.run(`DELETE FROM cases WHERE id=?`, [req.params.id]);
  saveDB();
  res.json({ success: true });
});

// ─── CLIENT ROUTES ────────────────────────────────────────────
app.get('/api/clients', authMiddleware, (req, res) => {
  const { search } = req.query;
  let where = '';
  if (search) where = `WHERE name LIKE '%${search}%' OR phone LIKE '%${search}%' OR email LIKE '%${search}%'`;

  const result = db.exec(`
    SELECT cl.*, u.name as created_by_name,
      (SELECT COUNT(*) FROM cases WHERE client_id = cl.id) as case_count
    FROM clients cl LEFT JOIN users u ON cl.created_by = u.id ${where}
    ORDER BY cl.created_at DESC
  `);

  const clients = result.length ? result[0].values.map(r => {
    const obj = {};
    result[0].columns.forEach((c, i) => obj[c] = r[i]);
    return obj;
  }) : [];
  res.json(clients);
});

app.post('/api/clients', authMiddleware, (req, res) => {
  try {
    const { name, phone, email, address, city, state, occupation, notes } = req.body;
    db.run(
      `INSERT INTO clients (name, phone, email, address, city, state, occupation, notes, created_by) VALUES (?,?,?,?,?,?,?,?,?)`,
      [name, phone || '', email || '', address || '', city || '', state || '', occupation || '', notes || '', req.user.id]
    );
    saveDB();
    const last = db.exec(`SELECT last_insert_rowid()`);
    const newClient = db.exec(`SELECT * FROM clients WHERE id=${last[0].values[0][0]}`);
    const r = newClient[0].values[0];
    const obj = {};
    newClient[0].columns.forEach((c, i) => obj[c] = r[i]);
    res.json(obj);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.put('/api/clients/:id', authMiddleware, (req, res) => {
  try {
    const { name, phone, email, address, city, state, occupation, notes } = req.body;
    db.run(
      `UPDATE clients SET name=COALESCE(?,name), phone=COALESCE(?,phone), email=COALESCE(?,email),
       address=COALESCE(?,address), city=COALESCE(?,city), state=COALESCE(?,state),
       occupation=COALESCE(?,occupation), notes=COALESCE(?,notes) WHERE id=?`,
      [name, phone, email, address, city, state, occupation, notes, req.params.id]
    );
    saveDB();
    res.json({ success: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.delete('/api/clients/:id', authMiddleware, (req, res) => {
  db.run(`DELETE FROM clients WHERE id=?`, [req.params.id]);
  saveDB();
  res.json({ success: true });
});

// ─── TASK ROUTES ──────────────────────────────────────────────
app.get('/api/tasks', authMiddleware, (req, res) => {
  const { status, case_id } = req.query;
  let where = `t.assigned_to=${req.user.id}`;
  if (req.user.role === 'senior') where = `(t.assigned_by=${req.user.id} OR t.assigned_to=${req.user.id})`;
  if (status && status !== 'all') where += ` AND t.status='${status}'`;
  if (case_id) where += ` AND t.case_id=${case_id}`;

  const result = db.exec(`
    SELECT t.*, u.name as assigned_to_name, ub.name as assigned_by_name, c.case_number, c.title as case_title
    FROM tasks t
    LEFT JOIN users u ON t.assigned_to = u.id
    LEFT JOIN users ub ON t.assigned_by = ub.id
    LEFT JOIN cases c ON t.case_id = c.id
    WHERE ${where}
    ORDER BY
      CASE t.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
      t.due_date ASC
  `);

  const tasks = result.length ? result[0].values.map(r => {
    const obj = {};
    result[0].columns.forEach((c, i) => obj[c] = r[i]);
    return obj;
  }) : [];
  res.json(tasks);
});

app.post('/api/tasks', authMiddleware, (req, res) => {
  try {
    const { case_id, assigned_to, title, description, priority, due_date } = req.body;
    db.run(
      `INSERT INTO tasks (case_id, assigned_by, assigned_to, title, description, priority, due_date) VALUES (?,?,?,?,?,?,?)`,
      [case_id, req.user.id, assigned_to, title, description || '', priority || 'medium', due_date || null]
    );
    saveDB();
    const last = db.exec(`SELECT last_insert_rowid()`);
    const newTask = db.exec(`
      SELECT t.*, u.name as assigned_to_name, ub.name as assigned_by_name, c.case_number
      FROM tasks t LEFT JOIN users u ON t.assigned_to = u.id
      LEFT JOIN users ub ON t.assigned_by = ub.id
      LEFT JOIN cases c ON t.case_id = c.id
      WHERE t.id=${last[0].values[0][0]}
    `);
    const r = newTask[0].values[0];
    const obj = {};
    newTask[0].columns.forEach((c, i) => obj[c] = r[i]);
    res.json(obj);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.put('/api/tasks/:id', authMiddleware, (req, res) => {
  try {
    const { status, title, description, priority, due_date } = req.body;
    const completedAt = status === 'completed' ? new Date().toISOString() : null;
    db.run(
      `UPDATE tasks SET status=COALESCE(?,status), title=COALESCE(?,title), description=COALESCE(?,description),
       priority=COALESCE(?,priority), due_date=COALESCE(?,due_date), completed_at=COALESCE(?,completed_at) WHERE id=?`,
      [status, title, description, priority, due_date, completedAt, req.params.id]
    );
    saveDB();
    res.json({ success: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.delete('/api/tasks/:id', authMiddleware, (req, res) => {
  db.run(`DELETE FROM tasks WHERE id=?`, [req.params.id]);
  saveDB();
  res.json({ success: true });
});

// ─── TEAM ROUTES ──────────────────────────────────────────────
app.get('/api/team', authMiddleware, (req, res) => {
  let juniors;
  if (req.user.role === 'senior') {
    juniors = db.exec(`
      SELECT u.id, u.name, u.email, u.phone, u.specialization, u.enrollment_number, u.experience_years,
        (SELECT COUNT(*) FROM tasks WHERE assigned_to=u.id AND status != 'completed') as pending_tasks,
        (SELECT COUNT(*) FROM tasks WHERE assigned_to=u.id AND status='completed') as completed_tasks
      FROM users u
      INNER JOIN hierarchy h ON u.id = h.junior_id
      WHERE h.senior_id=${req.user.id}
    `);
  } else {
    juniors = db.exec(`SELECT id, name, email, role FROM users WHERE id=${req.user.id}`);
  }

  const team = juniors.length ? juniors[0].values.map(r => {
    const obj = {};
    juniors[0].columns.forEach((c, i) => obj[c] = r[i]);
    return obj;
  }) : [];
  res.json(team);
});

app.get('/api/team/all-juniors', authMiddleware, (req, res) => {
  const juniors = db.exec(`
    SELECT u.id, u.name, u.email, u.specialization
    FROM users u WHERE u.role='junior'
  `);
  const result = juniors.length ? juniors[0].values.map(r => ({
    id: r[0], name: r[1], email: r[2], specialization: r[3]
  })) : [];
  res.json(result);
});

app.post('/api/team/assign', authMiddleware, (req, res) => {
  try {
    const { junior_id } = req.body;
    db.run(`INSERT OR IGNORE INTO hierarchy (senior_id, junior_id) VALUES (?,?)`, [req.user.id, junior_id]);
    saveDB();
    res.json({ success: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ─── CALENDAR ROUTES ──────────────────────────────────────────
app.get('/api/calendar', authMiddleware, (req, res) => {
  const { month, year } = req.query;
  const m = month || new Date().getMonth() + 1;
  const y = year || new Date().getFullYear();

  let where = `ce.user_id=${req.user.id}`;
  if (req.user.role === 'senior') {
    where = `(ce.user_id=${req.user.id} OR ce.user_id IN (SELECT junior_id FROM hierarchy WHERE senior_id=${req.user.id}))`;
  }

  const result = db.exec(`
    SELECT ce.*, c.case_number, c.title as case_title
    FROM calendar_events ce
    LEFT JOIN cases c ON ce.case_id = c.id
    WHERE ${where} AND strftime('%m', ce.event_date)='${String(m).padStart(2, '0')}' AND strftime('%Y', ce.event_date)='${y}'
    ORDER BY ce.event_date ASC
  `);

  const events = result.length ? result[0].values.map(r => {
    const obj = {};
    result[0].columns.forEach((c, i) => obj[c] = r[i]);
    return obj;
  }) : [];
  res.json(events);
});

app.post('/api/calendar', authMiddleware, (req, res) => {
  try {
    const { case_id, title, event_date, event_type, location, notes } = req.body;
    db.run(
      `INSERT INTO calendar_events (case_id, user_id, title, event_date, event_type, location, notes) VALUES (?,?,?,?,?,?,?)`,
      [case_id || null, req.user.id, title, event_date, event_type || 'hearing', location || '', notes || '']
    );
    saveDB();
    const last = db.exec(`SELECT last_insert_rowid()`);
    const newEvent = db.exec(`SELECT * FROM calendar_events WHERE id=${last[0].values[0][0]}`);
    const r = newEvent[0].values[0];
    const obj = {};
    newEvent[0].columns.forEach((c, i) => obj[c] = r[i]);
    res.json(obj);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.delete('/api/calendar/:id', authMiddleware, (req, res) => {
  db.run(`DELETE FROM calendar_events WHERE id=?`, [req.params.id]);
  saveDB();
  res.json({ success: true });
});

// ─── DOCUMENT ROUTES ──────────────────────────────────────────
app.get('/api/documents/:caseId', authMiddleware, (req, res) => {
  const result = db.exec(`
    SELECT d.*, u.name as uploaded_by_name
    FROM documents d LEFT JOIN users u ON d.uploaded_by = u.id
    WHERE d.case_id=${req.params.caseId}
    ORDER BY d.created_at DESC
  `);
  const docs = result.length ? result[0].values.map(r => {
    const obj = {};
    result[0].columns.forEach((c, i) => obj[c] = r[i]);
    return obj;
  }) : [];
  res.json(docs);
});

app.post('/api/documents', authMiddleware, (req, res) => {
  try {
    const { case_id, filename, doc_type, file_size } = req.body;
    db.run(
      `INSERT INTO documents (case_id, uploaded_by, filename, doc_type, file_size) VALUES (?,?,?,?,?)`,
      [case_id, req.user.id, filename, doc_type || 'other', file_size || 0]
    );
    saveDB();
    res.json({ success: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ─── AI ROUTES ────────────────────────────────────────────────
app.post('/api/ai/summarize', authMiddleware, (req, res) => {
  const { case_id } = req.body;
  const result = db.exec(`SELECT * FROM cases WHERE id=${case_id}`);
  if (!result.length) return res.status(404).json({ error: 'Case not found' });

  const r = result[0].values[0];
  const cols = result[0].columns;
  const caseData = {};
  cols.forEach((c, i) => caseData[c] = r[i]);

  const summaries = {
    'Property Dispute': `📋 AI Case Summary — ${caseData.case_number}

• Case Type: Property Dispute under Transfer of Property Act, 1882
• Key Legal Provisions: Section 52 (lis pendens), Section 53 (fraudulent transfer)
• Limitation: Article 64 — 12 years from date of dispossession
• Court: ${caseData.court || 'To be determined'}
• Risk Assessment: ${caseData.ai_risk_score}

⚡ Recommended Actions:
1. Verify title chain for last 30 years
2. Check for encumbrances at Sub-Registrar office
3. File for temporary injunction under Order XXXIX CPC
4. Prepare witness list and documentary evidence

🔍 Similar Cases: 73% settlement rate in property disputes at this court level.`,
    'Criminal Defense': `📋 AI Case Summary — ${caseData.case_number}

• Case Type: Criminal Defense
• Key Provisions: IPC sections to be analyzed based on FIR
• Bail Assessment: Depends on severity of charges
• Court: ${caseData.court || 'To be determined'}

⚡ Recommended Actions:
1. File for bail application if not yet filed
2. Collect alibi evidence and witness statements
3. Analyze FIR for inconsistencies
4. Request case diary from investigation officer

⚠️ Critical: Maintain regular court appearances to avoid bailable warrant.`,
    'Family Law': `📋 AI Case Summary — ${caseData.case_number}

• Case Type: Family Law Matter
• Key Provisions: Hindu Marriage Act / Muslim Personal Law / Special Marriage Act
• Maintenance: Section 125 CrPC / Section 18 Hindu Adoption Act
• Custody: Guardian and Wards Act, 1890

⚡ Recommended Actions:
1. Document all financial transactions
2. Prepare maintenance calculation worksheet
3. File for interim maintenance if pending
4. Gather evidence of living arrangements`,
    'Consumer Complaint': `📋 AI Case Summary — ${caseData.case_number}

• Case Type: Consumer Complaint under Consumer Protection Act, 2019
• Jurisdiction: Based on value of goods/services
• Forum: ${caseData.fees > 10000000 ? 'National Commission' : caseData.fees > 1000000 ? 'State Commission' : 'District Commission'}

⚡ Recommended Actions:
1. Send legal notice to opposite party (mandatory)
2. File complaint within 2 years of cause of action
3. Attach all receipts and correspondence
4. Claim compensation for mental agony and litigation costs`,
    'default': `📋 AI Case Summary — ${caseData.case_number}

• Case Type: ${caseData.case_type}
• Status: ${caseData.status}
• Act/Section: ${caseData.act_section || 'To be determined'}
• Court: ${caseData.court || 'To be determined'}

⚡ AI Analysis:
Based on the case type and available information, here are the key legal provisions and recommended actions. Please upload case documents for a more detailed analysis.

🔍 Key Areas to Focus:
1. Applicable legal provisions and precedents
2. Evidence collection and documentation
3. Procedural compliance and filing deadlines
4. Opposing party's likely defense strategy`
  };

  const summary = summaries[caseData.case_type] || summaries['default'];
  res.json({ summary });
});

app.post('/api/ai/research', authMiddleware, (req, res) => {
  const { query } = req.body;
  const q = query.toLowerCase();

  const researchDB = {
    'limitation': {
      answer: '⏰ Limitation Period Reference',
      details: `• Property disputes: 12 years (Article 64, Limitation Act)
• Contract breach: 3 years (Article 115)
• tort: 1 year (Article 36)
• Recovery of money: 3 years (Article 116)
• Specific Performance: 3 years (Article 54)
• Consumer Complaint: 2 years from cause of action
• Writ Petition: 3 months (Article 226)
• Appeal: 30-90 days depending on court`
    },
    'bail': {
      answer: '⚖️ Bail Provisions Guide',
      details: `• Regular Bail: Section 437/439 CrPC
• Anticipatory Bail: Section 438 CrPC
• Default Bail: Section 167(2) CrPC — if charge sheet not filed in 60/90 days
• Bail in non-bailable offences: Consider nature of offence, evidence, flight risk
• Factors: Gravity of offence, likelihood of absconding, tampering with evidence`
    },
    'stamp': {
      answer: '📜 Stamp Duty Reference',
      details: `• Agreement: Varies by state (typically 1-5%)
• Sale Deed: 5-7% (varies by state and property value)
• Power of Attorney: Rs. 100-500 (depending on type)
• Lease Agreement: 1-5% of total rent
• Note: Stamp duty must be paid before execution of document`
    },
    'fee': {
      answer: '💰 Advocate Fee Guidelines',
      details: `• Under Advocates Act, 1961 — fee is contract between advocate and client
• First Legal Consultation: Rs. 500-5,000
• Bail Application: Rs. 5,000-25,000
• Trial Court case: Rs. 10,000-1,00,000+ (depending on complexity)
• High Court matter: Rs. 25,000-5,00,000+
• Supreme Court: Rs. 1,00,000+
• Note: Court fees are separate from advocate fees`
    },
    'jurisdiction': {
      answer: '🏛️ Jurisdiction Guide',
      details: `• Civil cases: Where cause of action arises or defendant resides
• Criminal cases: Where offence was committed
• Consumer cases: Where opposite party resides/works
• Company matters: NCLT having jurisdiction over registered office
• Writ: High Court having territorial jurisdiction
• Arbitration: As per arbitration agreement`
    },
    'default': {
      answer: `🔍 AI Legal Research`,
      details: `Based on your query, here are the relevant legal provisions and considerations. For a more detailed analysis, please provide specific case details.

Available research topics:
• "limitation period" — limitation periods for various cases
• "bail provisions" — bail applications and anticipatory bail
• "stamp duty" — stamp duty rates and calculations
• "advocate fees" — fee guidelines and court fees
• "jurisdiction" — which court has jurisdiction`
    }
  };

  let response = researchDB['default'];
  for (const [key, val] of Object.entries(researchDB)) {
    if (q.includes(key)) { response = val; break; }
  }

  res.json(response);
});

app.post('/api/ai/suggest-tasks', authMiddleware, (req, res) => {
  const { case_type, case_id } = req.body;

  const taskSuggestions = {
    'Property Dispute': [
      { title: 'Verify property title chain (30 years)', priority: 'high' },
      { title: 'File injunction application (Order XXXIX)', priority: 'urgent' },
      { title: 'Collect Encumbrance Certificate', priority: 'high' },
      { title: 'Prepare witness list', priority: 'medium' },
      { title: 'Send legal notice to adverse possessor', priority: 'high' },
      { title: 'Arrange property valuation report', priority: 'medium' }
    ],
    'Criminal Defense': [
      { title: 'File bail application (Section 439 CrPC)', priority: 'urgent' },
      { title: 'Obtain certified copy of FIR', priority: 'high' },
      { title: 'Collect alibi evidence', priority: 'high' },
      { title: 'Prepare discharge application if applicable', priority: 'medium' },
      { title: 'File for case diary inspection', priority: 'medium' }
    ],
    'Family Law': [
      { title: 'Prepare maintenance calculation worksheet', priority: 'high' },
      { title: 'File interim maintenance application', priority: 'urgent' },
      { title: 'Document living arrangements evidence', priority: 'high' },
      { title: 'Prepare custody proposal if applicable', priority: 'medium' }
    ],
    'Consumer Complaint': [
      { title: 'Send legal notice to company/service provider', priority: 'urgent' },
      { title: 'Compile all receipts and bills', priority: 'high' },
      { title: 'Calculate compensation amount', priority: 'medium' },
      { title: 'File complaint with consumer forum', priority: 'high' }
    ],
    'Corporate Law': [
      { title: 'Review board resolution requirements', priority: 'high' },
      { title: 'Check ROC filing deadlines', priority: 'urgent' },
      { title: 'Draft shareholder agreement amendments', priority: 'medium' },
      { title: 'Verify compliance with Companies Act provisions', priority: 'high' }
    ],
    'Civil Suit': [
      { title: 'Draft and file plaint with court fees', priority: 'high' },
      { title: 'Prepare cause of action memo', priority: 'high' },
      { title: 'Collect documentary evidence', priority: 'medium' },
      { title: 'File for interim relief if needed', priority: 'urgent' }
    ]
  };

  const tasks = taskSuggestions[case_type] || taskSuggestions['Civil Suit'];
  res.json({ tasks });
});

app.post('/api/ai/chat', authMiddleware, (req, res) => {
  const { message, case_id } = req.body;
  const msg = message.toLowerCase();

  let response = `I'm KanoonSetu AI Legal Assistant. I can help with:
• Case analysis and summaries
• Legal research (ask about specific Acts/Sections)
• Task suggestions for your cases
• Deadline tracking
• Fee calculations

Try asking: "What is the limitation period for filing a civil suit?" or "Suggest tasks for a property dispute case"`;

  if (msg.includes('hello') || msg.includes('hi') || msg.includes('namaste')) {
    response = 'Namaste! 🙏 I\'m your AI Legal Assistant powered by IBM Granite. I can help you with case analysis, legal research, task management, and more. How can I assist you today?';
  } else if (msg.includes('limitation')) {
    response = '⏰ Limitation Periods (Limitation Act, 1963):\n\n• Recovery of immovable property: 12 years\n• Foreclosure: 12 years\n• Specific Performance: 3 years\n• Contract damages: 3 years\n• tort: 1 year\n• Consumer complaint: 2 years\n• Appeal to High Court: 90 days\n• SLP to Supreme Court: 90 days';
  } else if (msg.includes('section') || msg.includes('act')) {
    response = '📚 Common Legal Provisions:\n\n• IPC 302 — Murder\n• IPC 304 — Culpable Homicide\n• IPC 498A — Dowry Harassment\n• IPC 420 — Cheating\n• CrPC 438 — Anticipatory Bail\n• CrPC 125 — Maintenance\n• CPC Order XXXIX — Injunction\n• Transfer of Property Act — Property matters\n• Consumer Protection Act, 2019 — Consumer disputes';
  } else if (msg.includes('fee') || msg.includes('cost')) {
    response = '💰 Advocate Fee Guidelines:\n\nAs per Bar Council of India rules, fees are contractually determined. Typical ranges:\n\n• Consultation: ₹500 - ₹5,000\n• Bail: ₹5,000 - ₹25,000\n• Trial: ₹10,000 - ₹1,00,000+\n• High Court: ₹25,000 - ₹5,00,000+\n• Supreme Court: ₹1,00,000+\n\nNote: Court fees are separate and as per Court Fees Act.';
  } else if (msg.includes('help') || msg.includes('what can')) {
    response = '🤖 I can assist you with:\n\n1. 📋 Case Summaries — Upload case details for AI analysis\n2. 🔍 Legal Research — Ask about any Act, Section, or provision\n3. ✅ Task Suggestions — Get auto-generated task lists for cases\n4. ⏰ Deadline Tracking — Never miss a court date\n5. 💰 Fee Calculation — Court fees and stamp duty reference\n6. 📊 Case Risk Assessment — AI-powered risk scoring';
  } else {
    response = `🤖 Based on your query: "${message}"\n\nI've analyzed this in the context of Indian legal system. For a more detailed response, please specify:\n\n• The specific area of law (Civil, Criminal, Family, etc.)\n• The applicable Act or Section you're interested in\n• The court level (District, High Court, Supreme Court)\n\nMeanwhile, here are some general provisions that may apply. Would you like me to elaborate on any specific aspect?`;
  }

  // Save conversation
  if (case_id) {
    db.run(`INSERT INTO ai_conversations (user_id, case_id, message, response) VALUES (?,?,?,?)`,
      [req.user.id, case_id, message, response]);
    saveDB();
  }

  res.json({ response });
});

// ─── SEED DEMO DATA ───────────────────────────────────────────
async function seedData() {
  const existing = db.exec(`SELECT COUNT(*) FROM users`);
  if (existing[0].values[0][0] > 0) {
    console.log('📦 Database already seeded');
    return;
  }

  console.log('🌱 Seeding demo data...');

  const hash = await bcrypt.hash('demo123', 10);

  // Users
  const users = [
    ['Adv. Rajesh Kumar', 'rajesh@law.com', hash, 'senior', '9876543210', 'Property & Civil Law', 'MH/2015/1234', 12],
    ['Adv. Priya Sharma', 'priya@law.com', hash, 'junior', '9876543211', 'Criminal Law', 'MH/2022/5678', 3],
    ['Adv. Amit Verma', 'amit@law.com', hash, 'junior', '9876543212', 'Family Law', 'MH/2021/9012', 4],
    ['Adv. Sneha Patel', 'sneha@law.com', hash, 'junior', '9876543213', 'Consumer Law', 'MH/2023/3456', 2],
    ['Admin', 'admin@law.com', hash, 'admin', '9876543200', 'Administration', 'ADMIN/001', 15],
  ];
  users.forEach(u => {
    db.run(`INSERT INTO users (name, email, password, role, phone, specialization, enrollment_number, experience_years) VALUES (?,?,?,?,?,?,?,?)`, u);
  });

  // Hierarchy
  [[1, 2], [1, 3], [1, 4]].forEach(([s, j]) => {
    db.run(`INSERT INTO hierarchy (senior_id, junior_id) VALUES (?,?)`, [s, j]);
  });

  // Clients
  const clients = [
    ['Amit Sharma', '9812345678', 'amit.sharma@email.com', '45 MG Road, Andheri West', 'Mumbai', 'Maharashtra', 'Businessman', 'Referred by Adv. Deshpande'],
    ['Priyanka Gupta', '9823456789', 'priyanka.g@email.com', '12 Nehru Nagar, Deccan', 'Pune', 'Maharashtra', 'Teacher', 'Initial consultation done'],
    ['Mohammed Ali Khan', '9834567890', 'mohammed.ali@email.com', '78 CST Road, Fort', 'Mumbai', 'Maharashtra', 'Shop Owner', 'Urgent matter — arrested last week'],
    ['Lakshmi Devi', '9845678901', 'lakshmi.d@email.com', '23 Station Road', 'Nagpur', 'Maharashtra', 'Retired Govt Officer', 'Consumer complaint against telecom'],
    ['Ravi Shankar', '9856789012', 'ravi.s@email.com', '56 Corporate Tower, BKC', 'Mumbai', 'Maharashtra', 'CEO — TechStart Pvt Ltd', 'Startup legal advisory'],
    ['Anjali Deshmukh', '9867890123', 'anjali.d@email.com', '89 FC Road', 'Pune', 'Maharashtra', 'Doctor', 'Medical negligence case'],
    ['Suresh Patil', '9878901234', 'suresh.p@email.com', '34 Pune-Satara Road', 'Pune', 'Maharashtra', 'Farmer', 'Land dispute with neighbor'],
  ];
  clients.forEach(c => {
    db.run(`INSERT INTO clients (name, phone, email, address, city, state, occupation, notes, created_by) VALUES (?,?,?,?,?,?,?,?,1)`, c);
  });

  // Cases — rich demo data with varied statuses
  const cases = [
    ['CASE/2024/0001', 'Sharma vs Verma Estate — Property Dispute', 'Dispute over ancestral property in Andheri. Plaintiff claims 50% share based on succession certificate. Defendants claim adverse possession.', 'Property Dispute', 'Bombay High Court', 'Justice Mehta', 1, 1, 'Transfer of Property Act — Sec 52, 53, 54', 'active', 75000, 40000, '2026-08-15'],
    ['CASE/2024/0002', 'Gupta vs Gupta — Divorce Proceedings', 'Mutual consent divorce with child custody dispute. Assets include two properties and joint bank accounts.', 'Family Law', 'Family Court Mumbai', 'Judge Joshi', 2, 1, 'Hindu Marriage Act — Sec 13B', 'active', 50000, 25000, '2026-08-20'],
    ['CASE/2024/0003', 'State vs Ali Khan — Criminal Defense', 'Client arrested in alleged theft case. Bail application pending. Need to establish alibi and challenge evidence chain.', 'Criminal Defense', 'Sessions Court Mumbai', 'Judge Patel', 3, 1, 'IPC 379, 411', 'active', 100000, 60000, '2026-08-10'],
    ['CASE/2024/0004', 'Devi vs Airtel — Consumer Complaint', 'Service provider charging for disconnected broadband service for 6 months. Mental agony and financial loss.', 'Consumer Complaint', 'District Consumer Forum Nagpur', 'President Reddy', 4, 1, 'Consumer Protection Act 2019 — Sec 35', 'active', 25000, 25000, '2026-09-05'],
    ['CASE/2024/0005', 'TechStart Pvt Ltd — Corporate Legal Advisory', 'Ongoing advisory for startup compliance, founder agreements, and Series A funding legal due diligence.', 'Corporate Law', 'N/A — Advisory', '', 5, 1, 'Companies Act 2013', 'active', 200000, 100000, null],
    ['CASE/2024/0006', 'Deshmukh vs Ruby Hall — Medical Negligence', 'Surgical complication led to additional treatment costs. Expert opinion needed on standard of care.', 'Civil Suit', 'Bombay High Court', 'Justice Kulkarni', 6, 1, 'Consumer Protection Act 2019, Indian Medical Council Act', 'active', 150000, 50000, '2026-09-12'],
    ['CASE/2024/0007', 'Patil vs Patil — Land Boundary Dispute', 'Adjacent landowners disputing boundary line. Revenue records show conflicting measurements. Survey needed.', 'Property Dispute', 'Civil Court Pune', 'Judge Sane', 7, 1, 'Maharashtra Land Revenue Code', 'pending', 30000, 10000, '2026-08-28'],
    ['CASE/2024/0008', 'Sharma vs Verma Estate — Injunction Application', 'Interim injunction to prevent property alienation pending main suit disposal.', 'Property Dispute', 'Bombay High Court', 'Justice Mehta', 1, 1, 'CPC Order XXXIX Rule 1, 2', 'active', 15000, 15000, '2026-07-25'],
    // WON cases
    ['CASE/2024/0009', 'Mehta vs State Bank — Wrongful ATM Deduction', 'Bank deducted Rs.45,000 multiple times from customer account. Consumer forum ruled in our favor.', 'Consumer Complaint', 'State Consumer Commission Mumbai', 'President Iyer', 4, 1, 'Consumer Protection Act 2019 — Sec 35, 38', 'won', 35000, 35000, null],
    ['CASE/2024/0010', 'Kapoor vs Kapoor — Alimony Settlement', 'Alimony case settled amicably. Monthly maintenance of Rs.25,000 awarded to wife.', 'Family Law', 'Family Court Mumbai', 'Judge Deshpande', 2, 1, 'Hindu Marriage Act — Sec 25', 'won', 40000, 40000, null],
    ['CASE/2024/0011', 'Singh vs builder — Flat Delivery Delay', 'Builder failed to deliver flat within committed timeline. RERA tribunal awarded compensation with interest.', 'Consumer Complaint', 'MahaRERA Tribunal', 'Chairman Kulkarni', 5, 1, 'RERA Act 2016 — Sec 18', 'won', 60000, 60000, null],
    // LOST case
    ['CASE/2024/0012', 'Joshi vs Joshi — Property Partition', 'Partition suit dismissed due to limitation period. Property remained undivided.', 'Property Dispute', 'Civil Court Thane', 'Judge Nair', 7, 1, 'Indian Succession Act — Sec 54', 'lost', 25000, 25000, null],
    // SETTLED case
    ['CASE/2024/0013', 'Verma vs TechCorp — Wrongful Termination', 'Employee wrongful termination case settled out of court with 6-month severance package.', 'Labor Law', 'Industrial Court Mumbai', 'Member Rao', 5, 1, 'Industrial Disputes Act — Sec 25F', 'settled', 80000, 80000, null],
    // CLOSED case
    ['CASE/2024/0014', 'Reddy vs Reddy — Maintenance Claim', 'Maintenance proceedings closed after mutual agreement. Client satisfied with outcome.', 'Family Law', 'Family Court Pune', 'Judge Kunte', 6, 1, 'CrPC — Sec 125', 'closed', 20000, 20000, null],
    // More active cases
    ['CASE/2024/0015', 'Amazon vs Desai — Product Liability', 'Defective electric vehicle caused fire damage. Product liability claim under consumer law.', 'Consumer Complaint', 'National Consumer Commission', 'Justice Bhat', 4, 1, 'Consumer Protection Act 2019 — Sec 69', 'active', 500000, 100000, '2026-10-15'],
    ['CASE/2024/0016', 'Kumar Startups — Seed Round Legal', 'Legal advisory for seed round funding of 3 startups. Due diligence, term sheet review, SHA drafting.', 'Corporate Law', 'N/A — Advisory', '', 5, 1, 'Companies Act 2013, SEBI Regulations', 'active', 350000, 175000, null],
  ];
  cases.forEach(c => {
    const riskScores = ['Low Risk', 'Medium Risk', 'High Risk', 'Moderate Risk'];
    const summaries = {
      'Property Dispute': 'This property dispute involves ownership claims under the Transfer of Property Act, 1882. Key considerations: title verification (30-year chain), possession history, limitation period under Article 64, and adverse possession defense. Recommend filing for interim injunction immediately.',
      'Family Law': 'Divorce proceedings under Hindu Marriage Act, 1963. Mutual consent route under Sec 13B requires 6-month cooling period. Child custody to be determined based on welfare of child doctrine. Asset division under Section 27.',
      'Criminal Defense': 'Criminal case under IPC 379/411. Bail application should be filed at earliest. Key defense: alibi evidence and chain of custody challenges. Consider filing for discharge if evidence is weak.',
      'Consumer Complaint': 'Strong consumer case under Consumer Protection Act, 2019. Service deficiency clearly established. Compensation claim valid for mental agony under Section 35. Consider adding additional compensation for litigation costs.',
      'Corporate Law': 'Corporate advisory requiring comprehensive compliance review. Key areas: Companies Act compliance, SEBI regulations (if applicable), founder agreement review, and Series A due diligence preparation.',
      'Civil Suit': 'Medical negligence case requiring expert opinion. Standard of care analysis needed under Indian Medical Council regulations. Strong case if medical records support negligence claim.',
      'Labor Law': 'Labor dispute under Industrial Disputes Act, 1947. Wrongful termination claim requires proof of retrenchment without prior approval from appropriate government authority.',
    };
    const summary = summaries[c[3]] || `Case analysis for ${c[3]} type. Detailed review pending document upload.`;
    const risk = riskScores[Math.floor(Math.random() * riskScores.length)];

    db.run(
      `INSERT INTO cases (case_number, title, description, case_type, court, judge_name, client_id, senior_id, act_section, status, fees, fees_paid, next_hearing, ai_summary, ai_risk_score)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [...c, summary, risk]
    );
  });

  // Tasks
  const tasks = [
    [1, 1, 2, 'File injunction application', 'Prepare and file interim injunction under Order XXXIX to prevent property alienation', 'urgent', 'in_progress', '2026-07-25'],
    [1, 1, 2, 'Collect 30-year title chain', 'Obtain certified copies of all sale deeds, gift deeds, and succession certificates for the last 30 years', 'high', 'pending', '2026-08-01'],
    [1, 1, 3, 'Prepare witness list', 'Identify and prepare list of 5+ witnesses who can testify about possession and ownership', 'medium', 'pending', '2026-08-10'],
    [2, 1, 3, 'Prepare maintenance calculation', 'Calculate monthly maintenance based on husband income and standard of living', 'high', 'in_progress', '2026-08-05'],
    [2, 1, 3, 'Draft child custody proposal', 'Prepare detailed custody arrangement proposal including visitation schedule', 'high', 'pending', '2026-08-15'],
    [3, 1, 2, 'File bail application', 'Urgent — File bail application under Section 439 CrPC with alibi evidence', 'urgent', 'completed', '2026-07-20'],
    [3, 1, 2, 'Obtain FIR certified copy', 'Get certified copy of FIR and all panchnama documents', 'high', 'completed', '2026-07-18'],
    [3, 1, 4, 'Collect CCTV footage', 'Obtain CCTV footage from nearby shops for alibi establishment', 'high', 'in_progress', '2026-07-28'],
    [4, 1, 4, 'Send legal notice to Airtel', 'Draft and send legal notice demanding refund and compensation', 'urgent', 'completed', '2026-07-15'],
    [4, 1, 4, 'File consumer complaint', 'File complaint at District Consumer Forum with all supporting documents', 'high', 'in_progress', '2026-08-20'],
    [5, 1, 3, 'Review founder agreement', 'Review and suggest amendments to founder agreement for equity split clarity', 'high', 'in_progress', '2026-08-01'],
    [6, 1, 2, 'Obtain medical records', 'Request complete medical records from Ruby Hall Hospital', 'urgent', 'pending', '2026-08-10'],
    [6, 1, 4, 'Arrange expert medical opinion', 'Consult with medical expert for standard of care opinion', 'high', 'pending', '2026-08-20'],
    [7, 1, 2, 'Request revenue survey', 'File application for official land survey to determine correct boundary', 'high', 'pending', '2026-09-01'],
    [8, 1, 2, 'Prepare injunction documents', 'Compile all supporting documents for injunction hearing on 25th July', 'urgent', 'in_progress', '2026-07-24'],
    // Tasks for new cases
    [15, 1, 2, 'File product liability complaint', 'Draft and file product liability complaint at National Consumer Commission', 'urgent', 'pending', '2026-08-15'],
    [15, 1, 4, 'Collect fire damage evidence', 'Photographs, fire brigade report, and expert assessment of vehicle defect', 'high', 'in_progress', '2026-08-01'],
    [16, 1, 3, 'Draft term sheet for Seed Round A', 'Prepare term sheet for TechStartup Alpha seed round of Rs.2 Crore', 'high', 'in_progress', '2026-07-30'],
    [16, 1, 3, 'Review SHA for TechStartup Beta', 'Review and redline shareholders agreement for second startup', 'medium', 'pending', '2026-08-05'],
    [9, 1, 4, 'File execution petition', 'File execution petition to recover awarded compensation amount', 'high', 'completed', '2026-07-20'],
    [10, 1, 3, 'Draft alimony payment schedule', 'Prepare monthly payment schedule as per court order', 'medium', 'completed', '2026-07-15'],
    [11, 1, 2, 'Collect RERA registration docs', 'Obtain all RERA correspondence and registration documents', 'high', 'completed', '2026-07-10'],
    [13, 1, 4, 'Draft settlement agreement', 'Prepare final settlement agreement between parties', 'high', 'completed', '2026-07-18'],
    [1, 1, 3, 'Draft additional evidence affidavit', 'Prepare supplementary affidavit with new documentary evidence', 'medium', 'pending', '2026-08-12'],
    [3, 1, 2, 'Cross-examine prosecution witness', 'Prepare cross-examination questions for next hearing date', 'urgent', 'in_progress', '2026-08-08'],
    [6, 1, 3, 'Research medical negligence precedents', 'Find 5+ similar cases with favorable judgments for standard of care argument', 'high', 'pending', '2026-08-05'],
    [2, 1, 4, 'Prepare child welfare report', 'Draft child welfare and best interest report for custody hearing', 'high', 'pending', '2026-08-18'],
    [5, 1, 2, 'SEBI compliance review', 'Review SEBI regulatory requirements for startup funding round', 'medium', 'in_progress', '2026-08-10'],
  ];
  tasks.forEach(t => {
    db.run(
      `INSERT INTO tasks (case_id, assigned_by, assigned_to, title, description, priority, status, due_date) VALUES (?,?,?,?,?,?,?,?)`, t
    );
  });

  // Calendar Events
  const events = [
    [8, 1, 'Injunction Hearing — Sharma vs Verma', '2026-07-25T10:30:00', 'hearing', 'Bombay High Court, Court Room 12', 'Critical hearing — all documents must be ready'],
    [3, 1, 'Bail Hearing — State vs Ali Khan', '2026-08-10T11:00:00', 'hearing', 'Sessions Court Mumbai, Court Room 5', 'Bail application hearing'],
    [1, 1, 'Property Dispute — Next Hearing', '2026-08-15T14:00:00', 'hearing', 'Bombay High Court', 'Title evidence presentation'],
    [2, 1, 'Divorce Mediation Session', '2026-08-20T10:00:00', 'meeting', 'Family Court Mumbai', 'Mandatory mediation before trial'],
    [4, 1, 'Consumer Forum Filing', '2026-09-05T11:30:00', 'filing', 'District Consumer Forum Nagpur', 'File complaint with all documents'],
    [6, 1, 'Medical Expert Consultation', '2026-08-20T15:00', 'meeting', 'Dr. Kapoor Chamber', 'Expert opinion discussion'],
    [7, 1, 'Revenue Survey — Land Boundary', '2026-08-28T09:00', 'hearing', 'Civil Court Pune', 'Survey team inspection'],
    [null, 1, 'Team Meeting — Weekly Case Review', '2026-07-22T10:00', 'meeting', 'Office Conference Room', 'Review all active cases with junior team'],
    [null, 1, 'Client Fee Payment — TechStart', '2026-08-01', 'deadline', '', 'Second installment of advisory fees due'],
    [5, 1, 'Series A Due Diligence Review', '2026-08-15T11:00', 'meeting', 'TechStart Office', 'Review all compliance documents for investors'],
    [1, 2, 'Title Chain Research', '2026-07-28T10:00', 'deadline', '', 'Complete 30-year title chain research'],
    [3, 2, 'Alibi Evidence Compilation', '2026-07-26T14:00', 'deadline', '', 'Compile all alibi evidence for bail application'],
    [15, 1, 'Product Liability Hearing — Amazon vs Desai', '2026-10-15T11:00', 'hearing', 'National Consumer Commission Delhi', 'First hearing — present preliminary evidence'],
    [null, 1, 'Court Fee Payment — All Pending Cases', '2026-07-28', 'deadline', '', 'Pay court fees for 3 pending filings'],
    [9, 1, 'Execution Petition Follow-up', '2026-08-05T10:00', 'hearing', 'State Consumer Commission', 'Follow up on execution of judgment'],
    [null, 1, 'Client Retainer — Kumar Startups', '2026-08-01', 'deadline', '', 'Monthly retainer fee collection from 3 startups'],
    [16, 1, 'Term Sheet Negotiation — TechStartup Alpha', '2026-07-30T14:00', 'meeting', 'Startup Hub BKC', 'Final term sheet discussion with founders and investors'],
    [null, 1, 'Bar Association CLE Seminar', '2026-08-08T09:00', 'personal', 'Taj Mansingh Hotel Delhi', 'Continuing Legal Education — Consumer Law Updates'],
    [1, 2, 'High Court Filing — Injunction Reply', '2026-07-29T11:00', 'filing', 'Bombay High Court Registry', 'File reply to defendant opposition'],
    [3, 2, 'Police Station Visit — Document Collection', '2026-07-27T10:00', 'meeting', 'Oshiwara Police Station', 'Collect investigation case diary copy'],
    [6, 3, 'Expert Witness Consultation', '2026-08-15T16:00', 'meeting', 'Dr. Patil Clinic Andheri', 'Second opinion on standard of care deviation'],
    [2, 3, 'Family Counseling Session', '2026-08-12T11:00', 'meeting', 'Family Court Mumbai', 'Mandatory counseling before next hearing'],
  ];
  events.forEach(e => {
    db.run(
      `INSERT INTO calendar_events (case_id, user_id, title, event_date, event_type, location, notes) VALUES (?,?,?,?,?,?,?)`, e
    );
  });

  // Documents
  const docs = [
    [1, 1, 'Sale_Deed_1994.pdf', 'legal_document', 245000],
    [1, 1, 'Succession_Certificate.pdf', 'legal_document', 180000],
    [1, 2, 'Property_Photos.zip', 'evidence', 5200000],
    [2, 1, 'Marriage_Certificate.pdf', 'identity', 95000],
    [2, 3, 'Asset_List.xlsx', 'financial', 45000],
    [3, 1, 'FIR_Copy.pdf', 'legal_document', 120000],
    [3, 2, 'Bail_Application_Draft.docx', 'court_filing', 78000],
    [4, 1, 'Legal_Notice_Airtel.pdf', 'correspondence', 156000],
    [4, 4, 'Airtel_Bills_6Months.pdf', 'evidence', 890000],
    [5, 1, 'Founders_Agreement_Draft.docx', 'legal_document', 234000],
    [6, 1, 'Medical_Records_RubyHall.pdf', 'evidence', 3400000],
    [6, 2, 'Hospital_Bill.pdf', 'financial', 567000],
  ];
  docs.forEach(d => {
    db.run(
      `INSERT INTO documents (case_id, uploaded_by, filename, doc_type, file_size) VALUES (?,?,?,?,?)`, d
    );
  });

  saveDB();
  console.log('✅ Demo data seeded successfully!');
}

// ─── Start Server ─────────────────────────────────────────────
async function start() {
  await initDB();
  await seedData();

  app.listen(PORT, () => {
    console.log(`\n⚖️  KanoonSetu running at http://localhost:${PORT}`);
    console.log(`   "कानून + सेतु = Bridge of Law"\n`);
    console.log(`📧 Demo Login Credentials:`);
    console.log(`   Senior: rajesh@law.com / demo123`);
    console.log(`   Junior: priya@law.com / demo123`);
    console.log(`   Junior: amit@law.com / demo123`);
    console.log(`   Junior: sneha@law.com / demo123\n`);
  });
}

start();
