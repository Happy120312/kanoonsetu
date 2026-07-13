// ═══════════════════════════════════════════════════════════════
// LawAssist Pro — Frontend Application
// IBM Bob Hackathon — AI-Powered Legal Practice Management
// ═══════════════════════════════════════════════════════════════

const API = '';
let currentUser = null;
let currentPage = 'dashboard';
let calendarMonth = new Date().getMonth() + 1;
let calendarYear = new Date().getFullYear();

// ─── Auth ─────────────────────────────────────────────────────
function getToken() { return localStorage.getItem('kanoonsetu_token'); }
function setToken(t) { localStorage.setItem('kanoonsetu_token', t); }
function clearToken() { localStorage.removeItem('kanoonsetu_token'); localStorage.removeItem('kanoonsetu_user'); }

function getHeaders() {
  return { 'Content-Type': 'application/json', 'Authorization': `Bearer ${getToken()}` };
}

async function apiFetch(url, opts = {}) {
  const res = await fetch(API + url, { headers: getHeaders(), ...opts });
  if (res.status === 401) { logout(); throw new Error('Session expired'); }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// ─── Login ────────────────────────────────────────────────────
document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;
  try {
    const data = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    setToken(data.token);
    localStorage.setItem('kanoonsetu_user', JSON.stringify(data.user));
    currentUser = data.user;
    showApp();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

document.getElementById('register-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const data = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: document.getElementById('reg-name').value,
        email: document.getElementById('reg-email').value,
        password: document.getElementById('reg-password').value,
        role: document.getElementById('reg-role').value,
        phone: document.getElementById('reg-phone').value,
        specialization: document.getElementById('reg-spec').value,
        enrollment_number: document.getElementById('reg-enroll').value,
      })
    });
    setToken(data.token);
    localStorage.setItem('kanoonsetu_user', JSON.stringify(data.user));
    currentUser = data.user;
    showApp();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

// Login tabs
document.querySelectorAll('.login-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.login-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById('login-form').style.display = tab.dataset.tab === 'login' ? 'block' : 'none';
    document.getElementById('register-form').style.display = tab.dataset.tab === 'register' ? 'block' : 'none';
  });
});

function fillDemo(email) {
  document.getElementById('login-email').value = email;
  document.getElementById('login-password').value = 'demo123';
}

function logout() {
  clearToken();
  currentUser = null;
  document.getElementById('login-screen').style.display = 'flex';
  document.getElementById('main-app').style.display = 'none';
}

function showApp() {
  document.getElementById('login-screen').style.display = 'none';
  document.getElementById('main-app').style.display = 'flex';
  updateUserUI();
  navigateTo(window.location.hash.slice(1) || 'dashboard');
}

function updateUserUI() {
  if (!currentUser) return;
  const initials = currentUser.name.replace('Adv. ', '').split(' ').map(n => n[0]).join('').slice(0, 2);
  document.getElementById('sidebar-avatar').textContent = initials;
  document.getElementById('sidebar-name').textContent = currentUser.name;
  document.getElementById('sidebar-role').textContent =
    currentUser.role === 'senior' ? 'Senior Advocate' :
    currentUser.role === 'junior' ? 'Junior Advocate' : 'Administrator';
}

// ─── Router ───────────────────────────────────────────────────
function navigateTo(page) {
  currentPage = page || 'dashboard';
  window.location.hash = currentPage;

  document.querySelectorAll('.nav-item').forEach(n => {
    n.classList.toggle('active', n.dataset.page === currentPage);
  });

  const titles = {
    'dashboard': '📊 Dashboard',
    'cases': '📁 Case Management',
    'clients': '👤 Client Directory',
    'calendar': '📅 Calendar',
    'tasks': '✅ Task Board',
    'team': '👥 Team',
    'ai-assistant': '🤖 KanoonSetu AI',
  };
  document.getElementById('page-title').textContent = titles[currentPage] || 'Dashboard';

  const renderers = {
    'dashboard': renderDashboard,
    'cases': renderCases,
    'clients': renderClients,
    'calendar': renderCalendar,
    'tasks': renderTasks,
    'team': renderTeam,
    'ai-assistant': renderAI,
  };

  const render = renderers[currentPage] || renderDashboard;
  render();
}

document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', (e) => {
    e.preventDefault();
    navigateTo(item.dataset.page);
  });
});

window.addEventListener('hashchange', () => {
  const page = window.location.hash.slice(1);
  if (page) navigateTo(page);
});

// ─── Dashboard ────────────────────────────────────────────────
async function renderDashboard() {
  const content = document.getElementById('content-area');
  content.innerHTML = '<div class="spinner"></div>';

  try {
    const data = await apiFetch('/api/dashboard/stats');
    const s = data.stats;

    const feeCollectionPct = s.totalFees ? Math.round((s.feesPaid / s.totalFees) * 100) : 0;
    const taskCompletionPct = (s.completedTasks + s.pendingTasks + s.inProgressTasks) ? Math.round((s.completedTasks / (s.completedTasks + s.pendingTasks + s.inProgressTasks)) * 100) : 0;
    const maxTypeCount = Math.max(...(data.caseTypeDistribution.map(t => t.count)), 1);

    const typeColors = {
      'Property Dispute': '#1a56db', 'Criminal Defense': '#ef4444', 'Family Law': '#8b5cf6',
      'Consumer Complaint': '#f59e0b', 'Corporate Law': '#10b981', 'Civil Suit': '#06b6d4', 'Labor Law': '#ec4899'
    };

    content.innerHTML = `
      <!-- ROW 1: Hero Stats -->
      <div class="stats-grid">
        <div class="stat-card" style="border-left:4px solid var(--primary)">
          <div class="stat-header">
            <div class="stat-icon blue">📁</div>
          </div>
          <div class="stat-value">${s.totalCases}</div>
          <div class="stat-label">Total Cases</div>
          <div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap">
            <span class="badge badge-active" style="font-size:10px">${s.activeCases} Active</span>
            <span class="badge badge-pending" style="font-size:10px">${s.pendingCases} Pending</span>
            ${s.wonCases ? `<span class="badge badge-won" style="font-size:10px">${s.wonCases} Won</span>` : ''}
            ${s.settledCases ? `<span class="badge badge-settled" style="font-size:10px">${s.settledCases} Settled</span>` : ''}
          </div>
        </div>
        <div class="stat-card" style="border-left:4px solid var(--accent-green)">
          <div class="stat-header">
            <div class="stat-icon green">💰</div>
          </div>
          <div class="stat-value" style="color:var(--accent-green)">₹${formatMoney(s.totalFees)}</div>
          <div class="stat-label">Total Fees</div>
          <div style="margin-top:8px">
            <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:4px">
              <span style="color:var(--text-secondary)">Collected: ₹${formatMoney(s.feesPaid)}</span>
              <span style="font-weight:700;color:var(--accent-green)">${feeCollectionPct}%</span>
            </div>
            <div class="progress-bar"><div class="progress-fill green" style="width:${feeCollectionPct}%"></div></div>
          </div>
        </div>
        <div class="stat-card" style="border-left:4px solid var(--accent-amber)">
          <div class="stat-header">
            <div class="stat-icon amber">📅</div>
          </div>
          <div class="stat-value">${s.upcomingHearings}</div>
          <div class="stat-label">Upcoming Hearings</div>
          <div style="margin-top:8px;font-size:12px;color:var(--text-secondary)">
            Next 30 days • ${data.upcomingEvents.filter(e => e.event_type === 'hearing').length} court hearings
          </div>
        </div>
        <div class="stat-card" style="border-left:4px solid var(--accent-purple)">
          <div class="stat-header">
            <div class="stat-icon purple">✅</div>
          </div>
          <div class="stat-value">${s.pendingTasks + s.inProgressTasks}</div>
          <div class="stat-label">Pending Tasks</div>
          <div style="margin-top:8px">
            <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:4px">
              <span style="color:var(--text-secondary)">${s.completedTasks} completed</span>
              <span style="font-weight:700;color:var(--accent-purple)">${taskCompletionPct}%</span>
            </div>
            <div class="progress-bar"><div class="progress-fill blue" style="width:${taskCompletionPct}%"></div></div>
          </div>
        </div>
      </div>

      <!-- ROW 2: Secondary Stats -->
      <div class="stats-grid" style="margin-bottom:24px">
        <div class="stat-card" style="text-align:center;padding:16px">
          <div style="font-size:24px;margin-bottom:4px">🏆</div>
          <div class="stat-value" style="font-size:22px;color:var(--accent-green)">${s.wonCases}</div>
          <div class="stat-label">Cases Won</div>
        </div>
        <div class="stat-card" style="text-align:center;padding:16px">
          <div style="font-size:24px;margin-bottom:4px">👤</div>
          <div class="stat-value" style="font-size:22px;color:var(--primary)">${s.totalClients}</div>
          <div class="stat-label">Total Clients</div>
        </div>
        <div class="stat-card" style="text-align:center;padding:16px">
          <div style="font-size:24px;margin-bottom:4px">👥</div>
          <div class="stat-value" style="font-size:22px;color:var(--accent-purple)">${s.teamSize}</div>
          <div class="stat-label">Team Members</div>
        </div>
        <div class="stat-card" style="text-align:center;padding:16px">
          <div style="font-size:24px;margin-bottom:4px">🤖</div>
          <div class="stat-value" style="font-size:22px;color:var(--accent)">${s.inProgressTasks}</div>
          <div class="stat-label">In Progress</div>
        </div>
      </div>

      <!-- ROW 3: Charts + AI Insights -->
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:20px;margin-bottom:24px">

        <!-- Case Type Distribution Chart -->
        <div class="card">
          <div class="card-header"><span class="card-title">📊 Cases by Type</span></div>
          <div class="card-body">
            ${data.caseTypeDistribution.map(ct => `
              <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">
                <span style="font-size:12px;width:120px;text-align:right;color:var(--text-secondary)">${truncate(ct.type, 16)}</span>
                <div style="flex:1;background:var(--bg);border-radius:4px;height:20px;overflow:hidden">
                  <div style="width:${(ct.count / maxTypeCount) * 100}%;height:100%;background:${typeColors[ct.type] || '#94a3b8'};border-radius:4px;display:flex;align-items:center;padding-left:8px">
                    <span style="font-size:11px;color:white;font-weight:700">${ct.count}</span>
                  </div>
                </div>
              </div>
            `).join('') || '<p style="color:var(--text-muted);text-align:center">No data</p>'}
          </div>
        </div>

        <!-- Case Status Breakdown -->
        <div class="card">
          <div class="card-header"><span class="card-title">📈 Case Status</span></div>
          <div class="card-body" style="display:flex;flex-direction:column;gap:12px">
            ${[
              { label: 'Active', count: s.activeCases, color: '#10b981', icon: '⚡' },
              { label: 'Pending', count: s.pendingCases, color: '#f59e0b', icon: '⏳' },
              { label: 'Won', count: s.wonCases, color: '#1a56db', icon: '🏆' },
              { label: 'Lost', count: s.lostCases, color: '#ef4444', icon: '❌' },
              { label: 'Settled', count: s.settledCases, color: '#8b5cf6', icon: '🤝' },
              { label: 'Closed', count: s.closedCases, color: '#94a3b8', icon: '📁' },
            ].filter(x => x.count > 0).map(item => `
              <div style="display:flex;align-items:center;gap:10px">
                <span style="font-size:16px">${item.icon}</span>
                <div style="flex:1">
                  <div style="display:flex;justify-content:space-between;margin-bottom:3px">
                    <span style="font-size:12px;font-weight:600">${item.label}</span>
                    <span style="font-size:12px;font-weight:700;color:${item.color}">${item.count}</span>
                  </div>
                  <div class="progress-bar" style="height:8px">
                    <div style="width:${s.totalCases ? (item.count / s.totalCases * 100) : 0}%;height:100%;background:${item.color};border-radius:4px"></div>
                  </div>
                </div>
              </div>
            `).join('')}
            <div style="margin-top:8px;padding-top:10px;border-top:1px solid var(--border);text-align:center">
              <span style="font-size:24px;font-weight:800;color:var(--accent-green)">${s.totalCases ? Math.round(s.wonCases / s.totalCases * 100) : 0}%</span>
              <span style="font-size:12px;color:var(--text-secondary);display:block">Win Rate</span>
            </div>
          </div>
        </div>

        <!-- AI Insights -->
        <div class="card">
          <div class="card-header"><span class="card-title">🤖 AI Insights</span></div>
          <div class="card-body" style="display:flex;flex-direction:column;gap:10px">
            ${(data.aiInsights || []).map(insight => `
              <div style="display:flex;gap:10px;padding:10px;background:${insight.type === 'warning' ? '#fef3c7' : insight.type === 'alert' ? '#fee2e2' : insight.type === 'success' ? '#d1fae5' : '#eff6ff'};border-radius:8px">
                <span style="font-size:18px;flex-shrink:0">${insight.icon}</span>
                <span style="font-size:12px;line-height:1.5;color:var(--text)">${insight.text}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- ROW 4: Junior Team Performance (for senior) -->
      ${data.juniorPerformance && data.juniorPerformance.length ? `
      <div class="card" style="margin-bottom:24px">
        <div class="card-header">
          <span class="card-title">👥 Team Performance</span>
          <button class="btn btn-sm btn-ghost" onclick="navigateTo('team')">View Full Team →</button>
        </div>
        <div class="card-body" style="padding:0">
          <table class="data-table">
            <thead><tr><th>Team Member</th><th>Specialization</th><th>Completed Tasks</th><th>Pending Tasks</th><th>Performance</th><th>Action</th></tr></thead>
            <tbody>
              ${data.juniorPerformance.map(j => {
                const total = j.completed + j.pending;
                const perf = total ? Math.round(j.completed / total * 100) : 0;
                return `<tr>
                  <td><strong>${j.name}</strong></td>
                  <td>${j.specialization || 'General'}</td>
                  <td><span style="color:var(--accent-green);font-weight:700">${j.completed}</span></td>
                  <td><span style="color:var(--accent-amber);font-weight:700">${j.pending}</span></td>
                  <td>
                    <div style="display:flex;align-items:center;gap:8px">
                      <div class="progress-bar" style="flex:1;height:8px"><div class="progress-fill ${perf >= 70 ? 'green' : perf >= 40 ? 'blue' : 'amber'}" style="width:${perf}%"></div></div>
                      <span style="font-size:12px;font-weight:700;width:35px">${perf}%</span>
                    </div>
                  </td>
                  <td><button class="btn btn-sm btn-primary" onclick="showAssignTaskModal(${j.id}, '${j.name}')">Assign Task</button></td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>` : ''}

      <!-- ROW 5: Fee Collection Chart + Activity -->
      <div style="display:grid;grid-template-columns:2fr 1fr;gap:20px;margin-bottom:24px">

        <!-- Monthly Fee Collection Chart -->
        <div class="card">
          <div class="card-header"><span class="card-title">💰 Monthly Fee Collection (2026)</span></div>
          <div class="card-body">
            <div style="display:flex;align-items:flex-end;gap:12px;height:180px;padding-top:10px">
              ${data.monthlyFees.map(m => {
                const maxFee = 160000;
                const barH = (m.collected / maxFee) * 140;
                const pendingH = (m.pending / maxFee) * 140;
                return `
                <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px">
                  <div style="display:flex;flex-direction:column;align-items:center;width:100%">
                    <span style="font-size:10px;font-weight:700;color:var(--accent-green)">₹${(m.collected/1000).toFixed(0)}K</span>
                    <div style="width:70%;display:flex;flex-direction:column;border-radius:4px 4px 0 0;overflow:hidden">
                      <div style="height:${barH}px;background:var(--accent-green);border-radius:4px 4px 0 0"></div>
                      <div style="height:${pendingH}px;background:var(--accent-amber);opacity:0.6"></div>
                    </div>
                  </div>
                  <span style="font-size:11px;color:var(--text-secondary);font-weight:600">${m.month}</span>
                </div>`;
              }).join('')}
            </div>
            <div style="display:flex;gap:20px;justify-content:center;margin-top:14px;padding-top:10px;border-top:1px solid var(--border)">
              <span style="display:flex;align-items:center;gap:6px;font-size:12px"><span style="width:12px;height:12px;background:var(--accent-green);border-radius:2px;display:inline-block"></span> Collected</span>
              <span style="display:flex;align-items:center;gap:6px;font-size:12px"><span style="width:12px;height:12px;background:var(--accent-amber);opacity:0.6;border-radius:2px;display:inline-block"></span> Pending</span>
            </div>
          </div>
        </div>

        <!-- Recent Activity Feed -->
        <div class="card">
          <div class="card-header"><span class="card-title">🕐 Recent Activity</span></div>
          <div class="card-body" style="max-height:260px;overflow-y:auto">
            <div style="display:flex;flex-direction:column;gap:14px">
              ${[
                { icon: '📋', text: 'Case CASE/2024/0015 created', time: '2 hours ago', color: 'var(--primary)' },
                { icon: '✅', text: 'Task "Send legal notice" completed by Sneha', time: '3 hours ago', color: 'var(--accent-green)' },
                { icon: '👨‍⚖️', text: 'Priya started "File injunction application"', time: '5 hours ago', color: 'var(--accent-amber)' },
                { icon: '💰', text: '₹25,000 received from Devi (Case 0004)', time: 'Yesterday', color: 'var(--accent-green)' },
                { icon: '📅', text: 'New hearing scheduled: 25 Jul, Court Room 12', time: 'Yesterday', color: 'var(--accent-red)' },
                { icon: '📄', text: '3 documents uploaded to Case 0001', time: '2 days ago', color: 'var(--text-secondary)' },
                { icon: '🏆', text: 'Case 0009 WON — Mehta vs SBI', time: '3 days ago', color: 'var(--accent-green)' },
                { icon: '🤖', text: 'AI Summary generated for Case 0015', time: '3 days ago', color: 'var(--accent)' },
                { icon: '👥', text: 'Amit Verma joined as Junior Advocate', time: '1 week ago', color: 'var(--accent-purple)' },
              ].map(a => `
                <div style="display:flex;gap:10px;align-items:flex-start">
                  <span style="font-size:16px;flex-shrink:0;margin-top:1px">${a.icon}</span>
                  <div style="flex:1">
                    <div style="font-size:12px;font-weight:600">${a.text}</div>
                    <div style="font-size:11px;color:var(--text-muted)">${a.time}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      </div>

      <!-- ROW 6: Recent Cases + Events + Tasks -->
      <div class="dashboard-grid">
        <div>
          <div class="card" style="margin-bottom:20px">
            <div class="card-header">
              <span class="card-title">📁 Recent Cases</span>
              <button class="btn btn-sm btn-ghost" onclick="navigateTo('cases')">View All →</button>
            </div>
            <div class="card-body" style="padding:0">
              <table class="data-table">
                <thead><tr>
                  <th>Case No.</th><th>Title</th><th>Client</th><th>Type</th><th>Status</th><th>Next Hearing</th>
                </tr></thead>
                <tbody>
                  ${data.recentCases.map(c => `
                    <tr style="cursor:pointer" onclick="viewCase(${c.id})">
                      <td><strong>${c.case_number}</strong></td>
                      <td>${truncate(c.title, 35)}</td>
                      <td>${c.client_name || '—'}</td>
                      <td><span style="font-size:11px">${c.case_type}</span></td>
                      <td><span class="badge badge-${c.status}">${c.status}</span></td>
                      <td>${c.next_hearing ? formatDate(c.next_hearing) : '—'}</td>
                    </tr>
                  `).join('') || '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:30px">No cases yet</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <div>
          <div class="card" style="margin-bottom:20px">
            <div class="card-header">
              <span class="card-title">📅 Upcoming Events</span>
            </div>
            <div class="card-body" style="max-height:300px;overflow-y:auto">
              ${data.upcomingEvents.length ? data.upcomingEvents.map(e => {
                const eventDate = new Date(e.event_date);
                const day = eventDate.getDate();
                const month = eventDate.toLocaleDateString('en-IN', { month: 'short' });
                return `
                <div style="display:flex;gap:12px;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--border)">
                  <div style="width:44px;height:44px;background:var(--bg);border-radius:8px;display:flex;flex-direction:column;align-items:center;justify-content:center;flex-shrink:0">
                    <span style="font-size:14px;font-weight:800;line-height:1">${day}</span>
                    <span style="font-size:9px;color:var(--text-muted);text-transform:uppercase">${month}</span>
                  </div>
                  <div style="flex:1;min-width:0">
                    <div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${e.title}</div>
                    <div style="font-size:11px;color:var(--text-secondary)">${e.event_type} ${e.location ? '• ' + truncate(e.location, 25) : ''}</div>
                  </div>
                </div>`;
              }).join('') : '<div class="empty-state" style="padding:20px"><p>No upcoming events</p></div>'}
            </div>
          </div>
          <div class="card">
            <div class="card-header">
              <span class="card-title">✅ Pending Tasks</span>
              <button class="btn btn-sm btn-ghost" onclick="navigateTo('tasks')">View All →</button>
            </div>
            <div class="card-body" style="max-height:260px;overflow-y:auto">
              ${data.recentTasks.length ? data.recentTasks.map(t => `
                <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border)">
                  <div style="flex:1;min-width:0">
                    <div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${t.title}</div>
                    <div style="font-size:11px;color:var(--text-muted)">${t.case_number || ''} ${t.due_date ? '• Due: ' + formatDate(t.due_date) : ''}</div>
                  </div>
                  <span class="badge badge-${t.priority}" style="margin-left:8px;flex-shrink:0">${t.priority}</span>
                </div>
              `).join('') : '<div class="empty-state" style="padding:20px"><p>No pending tasks</p></div>'}
            </div>
          </div>
        </div>
      </div>
    `;
  } catch (err) {
    content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><h3>Error loading dashboard</h3><p>${err.message}</p></div>`;
  }
}

// ─── Cases ────────────────────────────────────────────────────
let casesFilter = 'all';
let casesSearch = '';

async function renderCases() {
  const content = document.getElementById('content-area');
  content.innerHTML = '<div class="spinner"></div>';

  try {
    const cases = await apiFetch(`/api/cases?status=${casesFilter}&search=${casesSearch}`);

    content.innerHTML = `
      <div class="page-header">
        <h2>Case Management</h2>
        <div class="page-header-actions">
          <button class="btn btn-primary" onclick="showNewCaseModal()">+ New Case</button>
        </div>
      </div>
      <div class="filter-bar">
        ${['all', 'active', 'pending', 'won', 'lost', 'settled', 'closed'].map(f => `
          <button class="filter-btn ${casesFilter === f ? 'active' : ''}" onclick="filterCases('${f}')">${f.charAt(0).toUpperCase() + f.slice(1)}</button>
        `).join('')}
        <input type="text" placeholder="Search cases..." value="${casesSearch}" onkeyup="searchCases(event)" style="margin-left:auto;padding:6px 14px;border:1px solid var(--border);border-radius:20px;font-size:13px;width:220px;font-family:inherit">
      </div>
      <div class="cases-grid">
        ${cases.length ? cases.map(c => `
          <div class="case-card" onclick="viewCase(${c.id})">
            <div class="case-card-header">
              <span class="case-card-number">${c.case_number}</span>
              <span class="badge badge-${c.status}">${c.status}</span>
            </div>
            <div class="case-card-title">${c.title}</div>
            <div class="case-card-meta">
              <span>👤 ${c.client_name || 'No client'}</span>
              <span>⚖️ ${c.court || 'Court TBD'}</span>
              <span>📜 ${c.act_section || 'Act TBD'}</span>
              ${c.next_hearing ? `<span>📅 Next: ${formatDate(c.next_hearing)}</span>` : ''}
            </div>
            <div class="case-card-footer">
              <span class="case-fees">₹${formatMoney(c.fees)}</span>
              ${c.ai_risk_score ? `<span class="risk-${c.ai_risk_score.split(' ')[0].toLowerCase()}">🤖 ${c.ai_risk_score}</span>` : ''}
            </div>
          </div>
        `).join('') : `
          <div class="empty-state" style="grid-column:1/-1">
            <div class="empty-state-icon">📁</div>
            <h3>No cases found</h3>
            <p>Start by creating your first case</p>
            <button class="btn btn-primary" onclick="showNewCaseModal()">+ Create Case</button>
          </div>
        `}
      </div>
    `;
  } catch (err) {
    content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><h3>Error</h3><p>${err.message}</p></div>`;
  }
}

function filterCases(f) { casesFilter = f; renderCases(); }
function searchCases(e) { casesSearch = e.target.value; renderCases(); }

async function viewCase(id) {
  const content = document.getElementById('content-area');
  content.innerHTML = '<div class="spinner"></div>';

  try {
    const c = await apiFetch(`/api/cases/${id}`);

    content.innerHTML = `
      <div class="page-header">
        <div>
          <button class="btn btn-sm btn-secondary" onclick="navigateTo('cases')" style="margin-bottom:8px">← Back to Cases</button>
          <h2>${c.title}</h2>
          <p style="font-size:13px;color:var(--text-secondary)">${c.case_number} • ${c.case_type}</p>
        </div>
        <div class="page-header-actions">
          <button class="btn btn-secondary btn-sm" onclick="editCaseModal(${c.id})">✏️ Edit</button>
          <button class="btn btn-danger btn-sm" onclick="deleteCase(${c.id})">🗑️ Delete</button>
        </div>
      </div>

      <div class="stats-grid" style="grid-template-columns:repeat(4,1fr);margin-bottom:20px">
        <div class="stat-card"><div class="stat-value" style="font-size:18px">${c.status.toUpperCase()}</div><div class="stat-label">Status</div></div>
        <div class="stat-card"><div class="stat-value" style="font-size:18px;color:var(--accent-green)">₹${formatMoney(c.fees)}</div><div class="stat-label">Total Fees</div></div>
        <div class="stat-card"><div class="stat-value" style="font-size:18px;color:var(--primary)">₹${formatMoney(c.fees_paid)}</div><div class="stat-label">Fees Paid</div></div>
        <div class="stat-card"><div class="stat-value" style="font-size:18px">${c.ai_risk_score || 'N/A'}</div><div class="stat-label">AI Risk Score</div></div>
      </div>

      ${c.ai_summary ? `
      <div class="ai-summary-box">
        <h4>🤖 AI Case Summary</h4>
        <p>${c.ai_summary}</p>
      </div>` : ''}

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px">
        <div class="card">
          <div class="card-header"><span class="card-title">📋 Case Details</span></div>
          <div class="card-body">
            <div class="detail-grid">
              <div class="detail-item"><span class="detail-label">Court</span><span class="detail-value">${c.court || 'TBD'}</span></div>
              <div class="detail-item"><span class="detail-label">Judge</span><span class="detail-value">${c.judge_name || 'TBD'}</span></div>
              <div class="detail-item"><span class="detail-label">Act / Section</span><span class="detail-value">${c.act_section || 'TBD'}</span></div>
              <div class="detail-item"><span class="detail-label">Next Hearing</span><span class="detail-value">${c.next_hearing ? formatDate(c.next_hearing) : 'None scheduled'}</span></div>
              <div class="detail-item"><span class="detail-label">Senior Advocate</span><span class="detail-value">${c.senior_name || 'N/A'}</span></div>
              <div class="detail-item"><span class="detail-label">Created</span><span class="detail-value">${formatDateTime(c.created_at)}</span></div>
            </div>
            ${c.description ? `<div style="margin-top:16px"><span class="detail-label">Description</span><p style="font-size:13px;margin-top:4px;line-height:1.6">${c.description}</p></div>` : ''}
          </div>
        </div>

        <div class="card">
          <div class="card-header"><span class="card-title">👤 Client Information</span></div>
          <div class="card-body">
            ${c.client_name ? `
            <div class="detail-grid">
              <div class="detail-item"><span class="detail-label">Name</span><span class="detail-value">${c.client_name}</span></div>
              <div class="detail-item"><span class="detail-label">Phone</span><span class="detail-value">${c.client_phone || 'N/A'}</span></div>
              <div class="detail-item"><span class="detail-label">Email</span><span class="detail-value">${c.client_email || 'N/A'}</span></div>
              <div class="detail-item"><span class="detail-label">City</span><span class="detail-value">${c.client_city || 'N/A'}</span></div>
              <div class="detail-item" style="grid-column:1/-1"><span class="detail-label">Address</span><span class="detail-value">${c.client_address || 'N/A'}</span></div>
            </div>` : '<p style="color:var(--text-muted);text-align:center;padding:20px">No client linked</p>'}
          </div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:20px">
        <div class="card">
          <div class="card-header">
            <span class="card-title">✅ Tasks (${c.tasks.length})</span>
            <button class="btn btn-sm btn-primary" onclick="showNewTaskModal(${c.id})">+ Add Task</button>
          </div>
          <div class="card-body" style="padding:0">
            ${c.tasks.length ? `<table class="data-table">
              <thead><tr><th>Task</th><th>Assigned To</th><th>Priority</th><th>Status</th></tr></thead>
              <tbody>
                ${c.tasks.map(t => `
                <tr>
                  <td><strong>${t.title}</strong><br><span style="font-size:11px;color:var(--text-muted)">${t.description || ''}</span></td>
                  <td>${t.assigned_to_name || '—'}</td>
                  <td><span class="badge badge-${t.priority}">${t.priority}</span></td>
                  <td>
                    <select onchange="updateTaskStatus(${t.id}, this.value)" style="padding:4px 8px;border:1px solid var(--border);border-radius:4px;font-size:12px">
                      <option value="pending" ${t.status==='pending'?'selected':''}>Pending</option>
                      <option value="in_progress" ${t.status==='in_progress'?'selected':''}>In Progress</option>
                      <option value="completed" ${t.status==='completed'?'selected':''}>Completed</option>
                    </select>
                  </td>
                </tr>`).join('')}
              </tbody>
            </table>` : '<div class="empty-state"><p>No tasks for this case</p></div>'}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <span class="card-title">📄 Documents (${c.documents.length})</span>
          </div>
          <div class="card-body">
            ${c.documents.length ? c.documents.map(d => `
              <div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--border)">
                <span style="font-size:24px">${getDocIcon(d.doc_type)}</span>
                <div style="flex:1">
                  <div style="font-size:13px;font-weight:600">${d.filename}</div>
                  <div style="font-size:11px;color:var(--text-muted)">${d.doc_type} • ${formatFileSize(d.file_size)} • by ${d.uploaded_by_name || 'Unknown'}</div>
                </div>
              </div>
            `).join('') : '<div class="empty-state"><p>No documents uploaded</p></div>'}
          </div>
        </div>
      </div>

      ${c.events.length ? `
      <div class="card" style="margin-top:20px">
        <div class="card-header"><span class="card-title">📅 Case Events</span></div>
        <div class="card-body" style="padding:0">
          <table class="data-table">
            <thead><tr><th>Event</th><th>Date</th><th>Type</th><th>Location</th></tr></thead>
            <tbody>
              ${c.events.map(e => `
              <tr>
                <td><strong>${e.title}</strong></td>
                <td>${formatDateTime(e.event_date)}</td>
                <td><span class="badge badge-${e.event_type}">${e.event_type}</span></td>
                <td>${e.location || '—'}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>` : ''}
    `;
  } catch (err) {
    content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><h3>Error</h3><p>${err.message}</p></div>`;
  }
}

// ─── Clients ──────────────────────────────────────────────────
async function renderClients() {
  const content = document.getElementById('content-area');
  content.innerHTML = '<div class="spinner"></div>';

  try {
    const clients = await apiFetch('/api/clients');
    const colors = ['#1a56db', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#ec4899'];

    content.innerHTML = `
      <div class="page-header">
        <h2>Client Directory</h2>
        <button class="btn btn-primary" onclick="showNewClientModal()">+ Add Client</button>
      </div>
      <div class="clients-grid">
        ${clients.length ? clients.map((cl, i) => `
          <div class="client-card">
            <div class="client-header">
              <div class="client-avatar" style="background:${colors[i % colors.length]}">${cl.name.split(' ').map(n=>n[0]).join('').slice(0,2)}</div>
              <div>
                <div class="client-name">${cl.name}</div>
                <div class="client-occupation">${cl.occupation || 'N/A'}</div>
              </div>
            </div>
            <div class="client-details">
              ${cl.phone ? `<span>📱 ${cl.phone}</span>` : ''}
              ${cl.email ? `<span>✉️ ${cl.email}</span>` : ''}
              ${cl.address ? `<span>📍 ${cl.address}${cl.city ? ', ' + cl.city : ''}</span>` : ''}
              ${cl.state ? `<span>🗺️ ${cl.state}</span>` : ''}
            </div>
            <div class="client-footer">
              <span style="font-size:12px;color:var(--text-secondary)">${cl.case_count} case(s)</span>
              <div>
                <button class="btn btn-sm btn-ghost" onclick="editClientModal(${cl.id})">✏️</button>
                <button class="btn btn-sm btn-ghost" onclick="deleteClient(${cl.id})">🗑️</button>
              </div>
            </div>
          </div>
        `).join('') : `
          <div class="empty-state" style="grid-column:1/-1">
            <div class="empty-state-icon">👤</div>
            <h3>No clients yet</h3>
            <button class="btn btn-primary" onclick="showNewClientModal()">+ Add First Client</button>
          </div>
        `}
      </div>
    `;
  } catch (err) {
    content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><h3>Error</h3><p>${err.message}</p></div>`;
  }
}

// ─── Calendar ─────────────────────────────────────────────────
async function renderCalendar() {
  const content = document.getElementById('content-area');
  content.innerHTML = '<div class="spinner"></div>';

  try {
    const events = await apiFetch(`/api/calendar?month=${calendarMonth}&year=${calendarYear}`);
    const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    const dayNames = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

    const firstDay = new Date(calendarYear, calendarMonth - 1, 1).getDay();
    const daysInMonth = new Date(calendarYear, calendarMonth, 0).getDate();
    const daysInPrevMonth = new Date(calendarYear, calendarMonth - 1, 0).getDate();
    const today = new Date();

    let calendarDays = '';
    // Previous month days
    for (let i = firstDay - 1; i >= 0; i--) {
      calendarDays += `<div class="calendar-day other-month"><div class="calendar-day-number">${daysInPrevMonth - i}</div></div>`;
    }
    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${calendarYear}-${String(calendarMonth).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const isToday = today.getDate() === d && today.getMonth() + 1 === calendarMonth && today.getFullYear() === calendarYear;
      const dayEvents = events.filter(e => e.event_date && e.event_date.startsWith(dateStr));

      calendarDays += `
        <div class="calendar-day ${isToday ? 'today' : ''}">
          <div class="calendar-day-number">${d}</div>
          ${dayEvents.slice(0, 3).map(e => `
            <div class="calendar-event ${e.event_type}" title="${e.title}\n${e.location || ''}">${e.title}</div>
          `).join('')}
          ${dayEvents.length > 3 ? `<div style="font-size:10px;color:var(--text-muted)">+${dayEvents.length - 3} more</div>` : ''}
        </div>`;
    }
    // Next month days
    const totalCells = firstDay + daysInMonth;
    const remaining = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
    for (let i = 1; i <= remaining; i++) {
      calendarDays += `<div class="calendar-day other-month"><div class="calendar-day-number">${i}</div></div>`;
    }

    content.innerHTML = `
      <div class="page-header">
        <h2>Calendar</h2>
        <button class="btn btn-primary" onclick="showNewEventModal()">+ Add Event</button>
      </div>
      <div class="calendar-header">
        <div class="calendar-nav">
          <button onclick="changeMonth(-1)">◀</button>
          <span class="calendar-month">${monthNames[calendarMonth - 1]} ${calendarYear}</span>
          <button onclick="changeMonth(1)">▶</button>
        </div>
      </div>
      <div class="calendar-grid">
        ${dayNames.map(d => `<div class="calendar-day-header">${d}</div>`).join('')}
        ${calendarDays}
      </div>

      <div class="card" style="margin-top:24px">
        <div class="card-header"><span class="card-title">📋 Events This Month (${events.length})</span></div>
        <div class="card-body" style="padding:0">
          <table class="data-table">
            <thead><tr><th>Event</th><th>Date & Time</th><th>Type</th><th>Location</th><th>Case</th></tr></thead>
            <tbody>
              ${events.map(e => `
              <tr>
                <td><strong>${e.title}</strong></td>
                <td>${formatDateTime(e.event_date)}</td>
                <td><span class="badge badge-${e.event_type}">${e.event_type}</span></td>
                <td>${e.location || '—'}</td>
                <td>${e.case_number || '—'}</td>
              </tr>`).join('') || '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:30px">No events this month</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } catch (err) {
    content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><h3>Error</h3><p>${err.message}</p></div>`;
  }
}

function changeMonth(delta) {
  calendarMonth += delta;
  if (calendarMonth > 12) { calendarMonth = 1; calendarYear++; }
  if (calendarMonth < 1) { calendarMonth = 12; calendarYear--; }
  renderCalendar();
}

// ─── Tasks ────────────────────────────────────────────────────
let taskFilter = 'all';

async function renderTasks() {
  const content = document.getElementById('content-area');
  content.innerHTML = '<div class="spinner"></div>';

  try {
    const tasks = await apiFetch(`/api/tasks?status=${taskFilter}`);
    const pending = tasks.filter(t => t.status === 'pending');
    const inProgress = tasks.filter(t => t.status === 'in_progress');
    const completed = tasks.filter(t => t.status === 'completed');

    content.innerHTML = `
      <div class="page-header">
        <h2>Task Board</h2>
        <button class="btn btn-primary" onclick="showNewTaskModal()">+ New Task</button>
      </div>
      <div class="filter-bar">
        ${['all', 'pending', 'in_progress', 'completed'].map(f => `
          <button class="filter-btn ${taskFilter === f ? 'active' : ''}" onclick="taskFilter='${f}';renderTasks()">${f === 'in_progress' ? 'In Progress' : f.charAt(0).toUpperCase() + f.slice(1)}</button>
        `).join('')}
      </div>
      <div class="task-board">
        <div class="task-column">
          <div class="task-column-header">📋 Pending <span class="task-column-count">${pending.length}</span></div>
          ${pending.map(t => renderTaskCard(t)).join('') || '<div class="empty-state" style="padding:20px"><p>No pending tasks</p></div>'}
        </div>
        <div class="task-column">
          <div class="task-column-header">🔄 In Progress <span class="task-column-count">${inProgress.length}</span></div>
          ${inProgress.map(t => renderTaskCard(t)).join('') || '<div class="empty-state" style="padding:20px"><p>No tasks in progress</p></div>'}
        </div>
        <div class="task-column">
          <div class="task-column-header">✅ Completed <span class="task-column-count">${completed.length}</span></div>
          ${completed.map(t => renderTaskCard(t)).join('') || '<div class="empty-state" style="padding:20px"><p>No completed tasks</p></div>'}
        </div>
      </div>
    `;
  } catch (err) {
    content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><h3>Error</h3><p>${err.message}</p></div>`;
  }
}

function renderTaskCard(t) {
  return `
    <div class="task-card">
      <div class="task-card-title">${t.title}</div>
      <div class="task-card-meta">
        <span class="badge badge-${t.priority}">${t.priority}</span>
        <span>${t.due_date ? formatDate(t.due_date) : 'No due date'}</span>
      </div>
      <div style="font-size:11px;color:var(--text-muted);margin-top:6px">
        ${t.case_number ? `📁 ${t.case_number}` : ''} ${t.assigned_by_name ? `• 👤 ${t.assigned_by_name}` : ''}
      </div>
      <div class="task-actions">
        ${t.status !== 'completed' ? `
          <button class="btn btn-sm btn-success" onclick="updateTaskStatus(${t.id}, 'completed')">✅ Done</button>
          ${t.status === 'pending' ? `<button class="btn btn-sm btn-primary" onclick="updateTaskStatus(${t.id}, 'in_progress')">▶ Start</button>` : ''}
        ` : `<button class="btn btn-sm btn-secondary" onclick="updateTaskStatus(${t.id}, 'pending')">↩ Reopen</button>`}
      </div>
    </div>`;
}

// ─── Team ─────────────────────────────────────────────────────
async function renderTeam() {
  const content = document.getElementById('content-area');
  content.innerHTML = '<div class="spinner"></div>';

  try {
    const team = await apiFetch('/api/team');
    const colors = ['#1a56db', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b'];

    content.innerHTML = `
      <div class="page-header">
        <h2>Team Management</h2>
      </div>
      <div class="team-grid">
        ${team.length ? team.map((m, i) => `
          <div class="team-card">
            <div class="team-card-header">
              <div class="team-avatar" style="background:${colors[i % colors.length]}">${m.name.split(' ').map(n=>n[0]).join('').slice(0,2)}</div>
              <div>
                <div class="team-name">${m.name}</div>
                <div class="team-spec">${m.specialization || currentUser.role === 'senior' ? 'Junior Advocate' : 'Senior Advocate'}</div>
              </div>
            </div>
            <div style="font-size:13px;color:var(--text-secondary)">
              <div>📧 ${m.email}</div>
              ${m.phone ? `<div>📱 ${m.phone}</div>` : ''}
              ${m.enrollment_number ? `<div>🆔 ${m.enrollment_number}</div>` : ''}
              ${m.experience_years ? `<div>📅 ${m.experience_years} years experience</div>` : ''}
            </div>
            <div class="team-stats">
              <div class="team-stat">
                <div class="team-stat-value">${m.pending_tasks || 0}</div>
                <div class="team-stat-label">Pending</div>
              </div>
              <div class="team-stat">
                <div class="team-stat-value">${m.completed_tasks || 0}</div>
                <div class="team-stat-label">Completed</div>
              </div>
            </div>
            ${currentUser.role === 'senior' ? `
            <div style="margin-top:14px;display:flex;gap:8px">
              <button class="btn btn-sm btn-primary" style="flex:1" onclick="showAssignTaskModal(${m.id}, '${m.name}')">📋 Assign Task</button>
            </div>` : ''}
          </div>
        `).join('') : `
          <div class="empty-state" style="grid-column:1/-1">
            <div class="empty-state-icon">👥</div>
            <h3>No team members</h3>
            <p>Invite junior advocates to your team</p>
          </div>
        `}
      </div>
    `;
  } catch (err) {
    content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><h3>Error</h3><p>${err.message}</p></div>`;
  }
}

// ─── AI Assistant ─────────────────────────────────────────────
let aiChatHistory = [];

function renderAI() {
  const content = document.getElementById('content-area');
  content.innerHTML = `
    <div class="ai-container">
      <div class="ai-chat">
        <div class="ai-chat-header">
          <div class="ai-avatar">🤖</div>
          <div>
            <div style="font-weight:700">KanoonSetu AI Assistant</div>
            <div style="font-size:12px;color:var(--accent-green)">● Online — Powered by IBM Granite</div>
          </div>
        </div>
        <div class="ai-messages" id="ai-messages">
          <div class="ai-message assistant">Namaste! 🙏 I'm your AI Legal Assistant from KanoonSetu, powered by IBM Granite AI model.

I can help you with:
📋 Case analysis and summaries
🔍 Legal research (Acts, Sections, provisions)
✅ Task suggestions for your cases
⏰ Deadline tracking
💰 Fee calculations

How can I assist you today?</div>
        </div>
        <div class="ai-input">
          <input type="text" id="ai-input" placeholder="Ask me anything about law..." onkeypress="if(event.key==='Enter')sendAIMessage()">
          <button class="btn btn-primary" onclick="sendAIMessage()">Send</button>
        </div>
      </div>
      <div class="ai-quick-actions">
        <h4 style="font-size:14px;font-weight:700;margin-bottom:6px">⚡ Quick Actions</h4>
        <div class="ai-quick-card" onclick="aiQuickAction('What is the limitation period for filing a civil suit?')">
          <h4>⏰ Limitation Period</h4>
          <p>Ask about time limits for filing cases</p>
        </div>
        <div class="ai-quick-card" onclick="aiQuickAction('What are the bail provisions in Indian law?')">
          <h4>⚖️ Bail Provisions</h4>
          <p>Regular, anticipatory, and default bail</p>
        </div>
        <div class="ai-quick-card" onclick="aiQuickAction('What is the stamp duty for sale deed?')">
          <h4>📜 Stamp Duty</h4>
          <p>Stamp duty rates and calculations</p>
        </div>
        <div class="ai-quick-card" onclick="aiQuickAction('What are the advocate fee guidelines?')">
          <h4>💰 Advocate Fees</h4>
          <p>Fee guidelines and court fees</p>
        </div>
        <div class="ai-quick-card" onclick="aiQuickAction('Guide me on jurisdiction rules')">
          <h4>🏛️ Jurisdiction</h4>
          <p>Which court has jurisdiction?</p>
        </div>
        <div class="ai-quick-card" onclick="aiQuickAction('help')">
          <h4>❓ Help</h4>
          <p>What can AI assistant do?</p>
        </div>
      </div>
    </div>
  `;
}

async function sendAIMessage() {
  const input = document.getElementById('ai-input');
  const msg = input.value.trim();
  if (!msg) return;

  const messagesDiv = document.getElementById('ai-messages');
  messagesDiv.innerHTML += `<div class="ai-message user">${escapeHtml(msg)}</div>`;
  input.value = '';
  messagesDiv.innerHTML += `<div class="ai-message assistant" id="ai-loading"><div class="spinner" style="margin:10px auto"></div></div>`;
  messagesDiv.scrollTop = messagesDiv.scrollHeight;

  try {
    const data = await apiFetch('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ message: msg })
    });
    document.getElementById('ai-loading').remove();
    messagesDiv.innerHTML += `<div class="ai-message assistant">${escapeHtml(data.response)}</div>`;
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
  } catch (err) {
    document.getElementById('ai-loading')?.remove();
    messagesDiv.innerHTML += `<div class="ai-message assistant" style="color:var(--accent-red)">Error: ${err.message}</div>`;
  }
}

function aiQuickAction(msg) {
  document.getElementById('ai-input').value = msg;
  sendAIMessage();
}

// ─── Modals ───────────────────────────────────────────────────
function openModal(title, bodyHtml) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = bodyHtml;
  document.getElementById('modal-overlay').style.display = 'flex';
}

function closeModal() {
  document.getElementById('modal-overlay').style.display = 'none';
}

async function showNewCaseModal() {
  const clients = await apiFetch('/api/clients');
  openModal('📁 New Case', `
    <form id="new-case-form" onsubmit="submitNewCase(event)">
      <div class="form-group">
        <label>Case Title *</label>
        <input type="text" id="nc-title" placeholder="e.g. Sharma vs Verma — Property Dispute" required>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Case Type *</label>
          <select id="nc-type" required>
            <option value="Property Dispute">Property Dispute</option>
            <option value="Criminal Defense">Criminal Defense</option>
            <option value="Family Law">Family Law</option>
            <option value="Consumer Complaint">Consumer Complaint</option>
            <option value="Corporate Law">Corporate Law</option>
            <option value="Civil Suit">Civil Suit</option>
            <option value="Labor Law">Labor Law</option>
            <option value="Intellectual Property">Intellectual Property</option>
          </select>
        </div>
        <div class="form-group">
          <label>Client</label>
          <select id="nc-client">
            <option value="">Select client...</option>
            ${clients.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Court</label>
          <input type="text" id="nc-court" placeholder="e.g. Bombay High Court">
        </div>
        <div class="form-group">
          <label>Judge Name</label>
          <input type="text" id="nc-judge" placeholder="e.g. Justice Mehta">
        </div>
      </div>
      <div class="form-group">
        <label>Act / Section</label>
        <input type="text" id="nc-act" placeholder="e.g. Transfer of Property Act — Sec 52, 53">
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Fees (₹)</label>
          <input type="number" id="nc-fees" placeholder="0">
        </div>
        <div class="form-group">
          <label>Next Hearing</label>
          <input type="date" id="nc-hearing">
        </div>
      </div>
      <div class="form-group">
        <label>Description</label>
        <textarea id="nc-desc" rows="3" placeholder="Brief case description..." style="width:100%;padding:10px;border:1px solid var(--border);border-radius:var(--radius);font-family:inherit;font-size:14px"></textarea>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">Create Case</button>
      </div>
    </form>
  `);
}

async function submitNewCase(e) {
  e.preventDefault();
  try {
    await apiFetch('/api/cases', {
      method: 'POST',
      body: JSON.stringify({
        title: document.getElementById('nc-title').value,
        case_type: document.getElementById('nc-type').value,
        client_id: document.getElementById('nc-client').value || null,
        court: document.getElementById('nc-court').value,
        judge_name: document.getElementById('nc-judge').value,
        act_section: document.getElementById('nc-act').value,
        fees: parseFloat(document.getElementById('nc-fees').value) || 0,
        next_hearing: document.getElementById('nc-hearing').value || null,
        description: document.getElementById('nc-desc').value,
      })
    });
    closeModal();
    showToast('Case created successfully!', 'success');
    renderCases();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function showNewClientModal() {
  openModal('👤 New Client', `
    <form id="new-client-form" onsubmit="submitNewClient(event)">
      <div class="form-group">
        <label>Full Name *</label>
        <input type="text" id="ncl-name" placeholder="e.g. Amit Sharma" required>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Phone</label>
          <input type="tel" id="ncl-phone" placeholder="9876543210">
        </div>
        <div class="form-group">
          <label>Email</label>
          <input type="email" id="ncl-email" placeholder="email@example.com">
        </div>
      </div>
      <div class="form-group">
        <label>Address</label>
        <input type="text" id="ncl-address" placeholder="Full address">
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>City</label>
          <input type="text" id="ncl-city" placeholder="Mumbai">
        </div>
        <div class="form-group">
          <label>State</label>
          <input type="text" id="ncl-state" placeholder="Maharashtra">
        </div>
      </div>
      <div class="form-group">
        <label>Occupation</label>
        <input type="text" id="ncl-occupation" placeholder="e.g. Businessman">
      </div>
      <div class="form-group">
        <label>Notes</label>
        <textarea id="ncl-notes" rows="2" style="width:100%;padding:10px;border:1px solid var(--border);border-radius:var(--radius);font-family:inherit;font-size:14px" placeholder="Any notes..."></textarea>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">Add Client</button>
      </div>
    </form>
  `);
}

async function submitNewClient(e) {
  e.preventDefault();
  try {
    await apiFetch('/api/clients', {
      method: 'POST',
      body: JSON.stringify({
        name: document.getElementById('ncl-name').value,
        phone: document.getElementById('ncl-phone').value,
        email: document.getElementById('ncl-email').value,
        address: document.getElementById('ncl-address').value,
        city: document.getElementById('ncl-city').value,
        state: document.getElementById('ncl-state').value,
        occupation: document.getElementById('ncl-occupation').value,
        notes: document.getElementById('ncl-notes').value,
      })
    });
    closeModal();
    showToast('Client added successfully!', 'success');
    renderClients();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function showNewTaskModal(caseId) {
  const cases = await apiFetch('/api/cases');
  let juniors = [];
  try {
    juniors = await apiFetch('/api/team/all-juniors');
  } catch(e) {}

  openModal('✅ New Task', `
    <form id="new-task-form" onsubmit="submitNewTask(event)">
      <div class="form-group">
        <label>Case *</label>
        <select id="nt-case" required>
          <option value="">Select case...</option>
          ${cases.map(c => `<option value="${c.id}" ${caseId == c.id ? 'selected' : ''}>${c.case_number} — ${c.title}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Assign To *</label>
        <select id="nt-to" required>
          <option value="">Select junior advocate...</option>
          ${juniors.map(j => `<option value="${j.id}">${j.name} (${j.specialization || 'General'})</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Task Title *</label>
        <input type="text" id="nt-title" placeholder="e.g. File bail application" required>
      </div>
      <div class="form-group">
        <label>Description</label>
        <textarea id="nt-desc" rows="2" style="width:100%;padding:10px;border:1px solid var(--border);border-radius:var(--radius);font-family:inherit;font-size:14px" placeholder="Detailed instructions..."></textarea>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Priority</label>
          <select id="nt-priority">
            <option value="medium">Medium</option>
            <option value="low">Low</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>
        </div>
        <div class="form-group">
          <label>Due Date</label>
          <input type="date" id="nt-due">
        </div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">Assign Task</button>
      </div>
    </form>
  `);
}

async function submitNewTask(e) {
  e.preventDefault();
  try {
    await apiFetch('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({
        case_id: document.getElementById('nt-case').value || null,
        assigned_to: document.getElementById('nt-to').value,
        title: document.getElementById('nt-title').value,
        description: document.getElementById('nt-desc').value,
        priority: document.getElementById('nt-priority').value,
        due_date: document.getElementById('nt-due').value || null,
      })
    });
    closeModal();
    showToast('Task assigned successfully!', 'success');
    if (currentPage === 'tasks') renderTasks();
    else if (currentPage === 'team') renderTeam();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function showNewEventModal() {
  const cases = await apiFetch('/api/cases');
  openModal('📅 New Calendar Event', `
    <form onsubmit="submitNewEvent(event)">
      <div class="form-group">
        <label>Event Title *</label>
        <input type="text" id="ne-title" placeholder="e.g. Court Hearing — Sharma vs Verma" required>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Date & Time *</label>
          <input type="datetime-local" id="ne-date" required>
        </div>
        <div class="form-group">
          <label>Event Type</label>
          <select id="ne-type">
            <option value="hearing">Court Hearing</option>
            <option value="meeting">Meeting</option>
            <option value="deadline">Deadline</option>
            <option value="filing">Filing</option>
            <option value="personal">Personal</option>
          </select>
        </div>
      </div>
      <div class="form-group">
        <label>Related Case</label>
        <select id="ne-case">
          <option value="">None</option>
          ${cases.map(c => `<option value="${c.id}">${c.case_number} — ${c.title}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Location</label>
        <input type="text" id="ne-location" placeholder="e.g. Bombay High Court, Court Room 12">
      </div>
      <div class="form-group">
        <label>Notes</label>
        <textarea id="ne-notes" rows="2" style="width:100%;padding:10px;border:1px solid var(--border);border-radius:var(--radius);font-family:inherit;font-size:14px" placeholder="Additional notes..."></textarea>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">Add Event</button>
      </div>
    </form>
  `);
}

async function submitNewEvent(e) {
  e.preventDefault();
  try {
    await apiFetch('/api/calendar', {
      method: 'POST',
      body: JSON.stringify({
        title: document.getElementById('ne-title').value,
        event_date: document.getElementById('ne-date').value,
        event_type: document.getElementById('ne-type').value,
        case_id: document.getElementById('ne-case').value || null,
        location: document.getElementById('ne-location').value,
        notes: document.getElementById('ne-notes').value,
      })
    });
    closeModal();
    showToast('Event added to calendar!', 'success');
    if (currentPage === 'calendar') renderCalendar();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function showAssignTaskModal(juniorId, juniorName) {
  const cases = await apiFetch('/api/cases');
  try {
    const suggested = await apiFetch('/api/ai/suggest-tasks', {
      method: 'POST',
      body: JSON.stringify({ case_type: 'default' })
    });
  } catch(e) {}

  openModal(`📋 Assign Task to ${juniorName}`, `
    <form onsubmit="submitAssignTask(event, ${juniorId})">
      <div class="form-group">
        <label>Case *</label>
        <select id="at-case" required>
          <option value="">Select case...</option>
          ${cases.map(c => `<option value="${c.id}">${c.case_number} — ${c.title}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Task Title *</label>
        <input type="text" id="at-title" placeholder="e.g. Prepare witness list" required>
      </div>
      <div class="form-group">
        <label>Description</label>
        <textarea id="at-desc" rows="2" style="width:100%;padding:10px;border:1px solid var(--border);border-radius:var(--radius);font-family:inherit;font-size:14px" placeholder="Detailed instructions..."></textarea>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Priority</label>
          <select id="at-priority">
            <option value="medium">Medium</option>
            <option value="low">Low</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>
        </div>
        <div class="form-group">
          <label>Due Date</label>
          <input type="date" id="at-due">
        </div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">Assign</button>
      </div>
    </form>
  `);
}

async function submitAssignTask(e, juniorId) {
  e.preventDefault();
  try {
    await apiFetch('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({
        case_id: document.getElementById('at-case').value || null,
        assigned_to: juniorId,
        title: document.getElementById('at-title').value,
        description: document.getElementById('at-desc').value,
        priority: document.getElementById('at-priority').value,
        due_date: document.getElementById('at-due').value || null,
      })
    });
    closeModal();
    showToast('Task assigned to junior lawyer!', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ─── Task Actions ─────────────────────────────────────────────
async function updateTaskStatus(taskId, status) {
  try {
    await apiFetch(`/api/tasks/${taskId}`, {
      method: 'PUT',
      body: JSON.stringify({ status })
    });
    showToast(`Task marked as ${status.replace('_', ' ')}`, 'success');
    if (currentPage === 'tasks') renderTasks();
    else if (currentPage === 'cases') viewCase(document.querySelector('.page-header h2')?.dataset?.caseId || 0);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function deleteCase(id) {
  if (!confirm('Are you sure you want to delete this case?')) return;
  try {
    await apiFetch(`/api/cases/${id}`, { method: 'DELETE' });
    showToast('Case deleted', 'success');
    navigateTo('cases');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function deleteClient(id) {
  if (!confirm('Delete this client?')) return;
  try {
    await apiFetch(`/api/clients/${id}`, { method: 'DELETE' });
    showToast('Client deleted', 'success');
    renderClients();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ─── Helpers ──────────────────────────────────────────────────
function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatDateTime(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatMoney(amount) {
  if (!amount) return '0';
  return Number(amount).toLocaleString('en-IN');
}

function formatFileSize(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1048576).toFixed(1) + ' MB';
}

function truncate(str, len) {
  if (!str) return '';
  return str.length > len ? str.slice(0, len) + '...' : str;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function getDocIcon(type) {
  const icons = {
    'legal_document': '📄', 'court_filing': '⚖️', 'evidence': '🔍',
    'financial': '💰', 'correspondence': '✉️', 'identity': '🪪', 'other': '📎'
  };
  return icons[type] || '📎';
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `${type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️'} ${message}`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

function toggleSidebar() {
  document.querySelector('.sidebar').classList.toggle('open');
}

function toggleNotifications() {
  showToast('3 upcoming hearings this week', 'info');
}

function handleGlobalSearch(e) {
  if (e.key === 'Enter') {
    const q = e.target.value;
    if (q) {
      casesSearch = q;
      navigateTo('cases');
    }
  }
}

// ─── Init ─────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  if (getToken()) {
    const saved = localStorage.getItem('kanoonsetu_user');
    if (saved) {
      currentUser = JSON.parse(saved);
      showApp();
    }
  }
});
