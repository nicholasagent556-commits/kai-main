// Kai Dashboard - Application Logic

const DATA_DIR = 'data/';

// Data storage objects
let dashboardData = {
    tokens: [],
    agents: [],
    requests: [],
    activity: []
};

// Initialize dashboard
document.addEventListener('DOMContentLoaded', init);

async function init() {
    await loadAllData();
    setupEventListeners();
    startClock();
    refreshDashboard();
}

// Load all data from JSON files
async function loadAllData() {
    try {
        const [tokensData, agentsData, requestsData] = await Promise.all([
            fetchJSON('tokens'),
            fetchJSON('agents'),
            fetchJSON('requests')
        ]);
        
        dashboardData.tokens = tokensData || generateSampleTokens();
        dashboardData.agents = agentsData || generateSampleAgents();
        dashboardData.requests = requestsData || generateSampleRequests();
        
        // Generate some sample activity
        if (!dashboardData.activity.length) {
            dashboardData.activity = generateSampleActivity();
        }
    } catch (error) {
        console.log('Using sample data:', error.message);
        loadSampleDataObjects();
    }
}

function fetchJSON(name) {
    return new Promise((resolve) => {
        fetch(`${DATA_DIR}${name}.json`)
            .then(res => res.ok ? res.json() : null)
            .catch(() => null)
            .then(data => resolve(data));
    });
}

// Setup event listeners
function setupEventListeners() {
    const toggle = document.getElementById('regulatoryToggle');
    if (toggle) {
        toggle.addEventListener('change', (e) => {
            const badge = document.getElementById('regulatoryStatus');
            if (e.target.checked) {
                badge.innerHTML = '<span class="badge-dot"></span>Regulatory Active';
                badge.style.color = 'var(--primary)';
            } else {
                badge.innerHTML = '<span class="badge-dot" style="background: var(--text-muted)"></span>Regulatory Inactive';
                badge.style.color = 'var(--text-muted)';
            }
        });
    }
}

// Refresh all dashboard panels
function refreshDashboard() {
    renderTokens();
    renderAgents();
    renderQueue();
    renderActivity();
}

// Start clock
function startClock() {
    function updateTime() {
        const now = new Date();
        const timeStr = now.toUTCString().split(' ')[4];
        const el = document.getElementById('currentTime');
        if (el) el.textContent = timeStr;
    }
    updateTime();
    setInterval(updateTime, 1000);
}

// Render token usage panel
function renderTokens() {
    const data = dashboardData.tokens;
    
    // Calculate totals
    const now = new Date();
    const currentHour = now.getUTCHours();
    const thisHourData = data.find(d => d.hour === currentHour) || { count: 0 };
    const last24h = data.reduce((sum, d) => sum + d.count, 0);
    
    // Update stat values
    document.getElementById('tokensThisHour').textContent = formatNumber(thisHourData.count);
    document.getElementById('tokensLast24h').textContent = formatNumber(last24h);
    document.getElementById('tokensTotal').textContent = formatNumber(last24h * 3); // Estimate
    
    // Render graph bars
    const graphEl = document.getElementById('tokenGraph');
    if (graphEl) {
        const maxCount = Math.max(...data.map(d => d.count), 1);
        graphEl.innerHTML = data.map(d => {
            const height = (d.count / maxCount) * 100;
            return `
                <div class="graph-bar" style="height: ${height}%" data-hour="${d.hour}h">
                    <span class="bar-tooltip">${formatNumber(d.count)} tokens</span>
                </div>
            `;
        }).join('');
    }
}

// Render agents panel
function renderAgents() {
    const listEl = document.getElementById('agentList');
    if (listEl) {
        listEl.innerHTML = dashboardData.agents.map(agent => `
            <li class="agent-card ${agent.status}">
                <div class="agent-header">
                    <span class="agent-name">${escapeHtml(agent.name)}</span>
                    <span class="agent-status ${agent.status}">${agent.status}</span>
                </div>
                <div class="agent-task">${escapeHtml(agent.task)}</div>
                <div class="agent-meta">
                    <span>⏱ ${agent.runtime}s</span>
                    <span>💭 ${formatNumber(agent.tokens)} tokens</span>
                </div>
            </li>
        `).join('');
    }
}

// Render queue panel
function renderQueue() {
    const listEl = document.getElementById('queueList');
    if (listEl) {
        listEl.innerHTML = dashboardData.requests.map((req, i) => `
            <li class="queue-item" onclick="toggleRequest(${i})">
                <div class="queue-checkbox ${req.complete ? 'checked' : ''}"></div>
                <div class="queue-content">
                    <div class="queue-description">${escapeHtml(req.description)}</div>
                    <div class="queue-status ${req.status}">${req.status}</div>
                </div>
            </li>
        `).join('');
    }
}

// Toggle request completion
function toggleRequest(index) {
    const req = dashboardData.requests[index];
    req.complete = !req.complete;
    req.status = req.complete ? 'done' : 'pending';
    renderQueue();
    saveData('requests', dashboardData.requests);
}

// Render activity panel
function renderActivity() {
    const listEl = document.getElementById('activityLog');
    if (listEl) {
        listEl.innerHTML = dashboardData.activity.slice(0, 10).map(item => `
            <li class="activity-item">
                <span class="activity-dot ${item.type}"></span>
                <span class="activity-text">${escapeHtml(item.message)}</span>
                <span class="activity-time">${item.time}</span>
            </li>
        `).join('');
    }
}

// Save data to localStorage (simulating file save)
function saveData(name, data) {
    try {
        localStorage.setItem(`kai_${name}`, JSON.stringify(data));
    } catch (e) {
        console.warn('Could not save data:', e);
    }
}

// Generate sample data
function loadSampleData() {
    loadSampleDataObjects();
    refreshDashboard();
}

function loadSampleDataObjects() {
    dashboardData.tokens = generateSampleTokens();
    dashboardData.agents = generateSampleAgents();
    dashboardData.requests = generateSampleRequests();
    dashboardData.activity = generateSampleActivity();
}

function generateSampleTokens() {
    const hours = [];
    const now = new Date();
    for (let i = 23; i >= 0; i--) {
        const hour = new Date(now.getUTCMilliseconds() - i * 3600000);
        hours.push({
            hour: hour.getUTCHours(),
            count: Math.floor(Math.random() * 5000) + 100
        });
    }
    return hours;
}

function generateSampleAgents() {
    return [
        {
            name: 'dashboard-dev',
            task: 'Build the Kai Dashboard based on SPEC.md',
            status: 'done',
            runtime: 45,
            tokens: 12500
        },
        {
            name: 'file-agent',
            task: 'Organize workspace files by category',
            status: 'running',
            runtime: 12,
            tokens: 3200
        },
        {
            name: 'research-agent',
            task: 'Research webhook integrations',
            status: 'failed',
            runtime: 28,
            tokens: 8100
        }
    ];
}

function generateSampleRequests() {
    return [
        {
            description: 'Check system health status',
            status: 'done',
            complete: true
        },
        {
            description: 'Update agent memory with new preferences',
            status: 'in-progress',
            complete: false
        },
        {
            description: 'Review pending webhook configurations',
            status: 'pending',
            complete: false
        }
    ];
}

function generateSampleActivity() {
    return [
        { type: 'success', message: 'Agent task completed: dashboard-dev', time: '09:15' },
        { type: 'info', message: 'Regulatory check passed for response', time: '09:14' },
        { type: 'warning', message: 'Agent failed: research-agent (timeout)', time: '09:12' },
        { type: 'highlight', message: 'User preference stored: language = English', time: '09:10' },
        { type: 'info', message: 'Token usage: 4,230 this hour', time: '09:08' },
        { type: 'success', message: 'Request fulfilled: system health check', time: '09:05' },
        { type: 'info', message: 'Subagent spawned: file-agent', time: '09:02' },
        { type: 'info', message: 'Standards loaded: 5 active rules', time: '09:00' }
    ];
}

// Utilities
function formatNumber(num) {
    if (num >= 1000) {
        return (num / 1000).toFixed(1) + 'k';
    }
    return num.toString();
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Expose functions globally for onclick handlers
window.refreshDashboard = refreshDashboard;
window.loadSampleData = loadSampleData;
window.toggleRequest = toggleRequest;