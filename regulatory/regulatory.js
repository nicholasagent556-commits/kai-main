/**
 * Regulatory Agent Logic
 * Validates requests against user-defined standards before responding
 */

const fs = require('fs');
const path = require('path');

const STANDARDS_FILE = path.join(__dirname, 'standards.json');
const HISTORY_FILE = path.join(__dirname, 'history.json');

// Load or initialize standards
function loadStandards() {
  try {
    if (fs.existsSync(STANDARDS_FILE)) {
      return JSON.parse(fs.readFileSync(STANDARDS_FILE, 'utf8'));
    }
  } catch (err) {
    console.error('[Regulatory] Error loading standards:', err.message);
  }
  return { standards: [], preferences: {} };
}

// Save standards to file
function saveStandards(data) {
  fs.writeFileSync(STANDARDS_FILE, JSON.stringify(data, null, 2));
}

// Load or initialize history
function loadHistory() {
  try {
    if (fs.existsSync(HISTORY_FILE)) {
      return JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8'));
    }
  } catch (err) {
    console.error('[Regulatory] Error loading history:', err.message);
  }
  return { requests: [] };
}

// Save history to file
function saveHistory(data) {
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(data, null, 2));
}

/**
 * Check if a request meets all stored standards
 * @param {Object} request - The request to validate
 * @returns {Object} - Result with isValid, passedChecks, failedChecks
 */
function checkRequest(request) {
  const data = loadStandards();
  const standards = data.standards;
  
  const passedChecks = [];
  const failedChecks = [];
  
  // Check each applicable standard
  for (const standard of standards) {
    if (!standard.enabled) continue;
    
    const field = standard.field;
    const requirement = standard.requirement; // 'required' | 'forbidden' | 'pattern'
    const value = standard.value;
    
    let passed = false;
    
    switch (requirement) {
      case 'required':
        // Field must exist and not be empty/null/undefined
        passed = request[field] !== undefined && request[field] !== null && request[field] !== '';
        break;
        
      case 'forbidden':
        // Field must not exist or must be empty/null/undefined
        passed = !request[field] || request[field] === '' || request[field] === null;
        break;
        
      case 'pattern':
        // Value must match regex pattern
        if (value && standard.pattern) {
          const regex = new RegExp(standard.pattern);
          passed = regex.test(request[field]);
        }
        break;
        
      case 'equals':
        passed = request[field] === value;
        break;
        
      case 'contains':
        passed = typeof request[field] === 'string' && request[field].includes(value);
        break;
        
      default:
        passed = true; // Unknown requirements default to pass
    }
    
    const checkResult = { standard: standard.name, passed };
    if (passed) {
      passedChecks.push(checkResult);
    } else {
      failedChecks.push(checkResult);
    }
  }
  
  // Record request in history
  const historyData = loadHistory();
  historyData.requests.unshift({
    timestamp: new Date().toISOString(),
    request: sanitizeRequest(request),
    status: failedChecks.length === 0 ? 'approved' : 'rejected',
    passedChecks: passedChecks.length,
    failedChecks: failedChecks.length
  });
  
  // Keep only last 100 requests
  historyData.requests = historyData.requests.slice(0, 100);
  saveHistory(historyData);
  
  return {
    isValid: failedChecks.length === 0,
    passedChecks,
    failedChecks,
    summary: `${passedChecks.length}/${passedChecks.length + failedChecks.length} checks passed`
  };
}

/**
 * Sanitize request for logging (remove sensitive fields)
 */
function sanitizeRequest(request) {
  const sensitiveFields = ['password', 'token', 'secret', 'apiKey', 'creditCard'];
  const sanitized = { ...request };
  for (const field of sensitiveFields) {
    if (sanitized[field]) sanitized[field] = '[REDACTED]';
  }
  return sanitized;
}

/**
 * Store a new standard
 * @param {Object} standard - Standard definition
 * @returns {Object} - Result with success, message
 */
function storeStandard(standard) {
  if (!standard.name || !standard.field || !standard.requirement) {
    return { success: false, message: 'Missing required fields: name, field, requirement' };
  }
  
  const data = loadStandards();
  
  // Check if standard with same name exists
  const existingIndex = data.standards.findIndex(s => s.name === standard.name);
  
  const newStandard = {
    name: standard.name,
    field: standard.field,
    requirement: standard.requirement, // 'required' | 'forbidden' | 'pattern' | 'equals' | 'contains'
    value: standard.value || null,
    pattern: standard.pattern || null,
    enabled: standard.enabled !== false,
    createdAt: new Date().toISOString()
  };
  
  if (existingIndex >= 0) {
    data.standards[existingIndex] = { ...data.standards[existingIndex], ...newStandard, updatedAt: new Date().toISOString() };
  } else {
    data.standards.push(newStandard);
  }
  
  saveStandards(data);
  
  return { 
    success: true, 
    message: existingIndex >= 0 ? 'Standard updated' : 'Standard stored',
    standard: newStandard
  };
}

/**
 * Get all standards
 * @returns {Array} - List of all standards
 */
function getStandards() {
  const data = loadStandards();
  return data.standards;
}

/**
 * Get user's preferences
 * @returns {Object} - User preferences
 */
function getPreferences() {
  const data = loadStandards();
  return data.preferences;
}

/**
 * Set a user preference
 * @param {string} key - Preference key
 * @param {*} value - Preference value
 */
function setPreference(key, value) {
  const data = loadStandards();
  data.preferences[key] = value;
  saveStandards(data);
  return { success: true, key, value };
}

/**
 * Get request history
 * @param {number} limit - Max number of requests to return
 * @returns {Array} - List of past requests
 */
function getHistory(limit = 10) {
  const historyData = loadHistory();
  return historyData.requests.slice(0, limit);
}

/**
 * Delete a standard by name
 * @param {string} name - Standard name
 */
function deleteStandard(name) {
  const data = loadStandards();
  const initialLength = data.standards.length;
  data.standards = data.standards.filter(s => s.name !== name);
  
  if (data.standards.length < initialLength) {
    saveStandards(data);
    return { success: true, message: `Standard "${name}" deleted` };
  }
  return { success: false, message: `Standard "${name}" not found` };
}

/**
 * Toggle a standard enabled/disabled
 * @param {string} name - Standard name
 * @param {boolean} enabled - Enabled state
 */
function toggleStandard(name, enabled) {
  const data = loadStandards();
  const standard = data.standards.find(s => s.name === name);
  
  if (standard) {
    standard.enabled = enabled;
    saveStandards(data);
    return { success: true, name, enabled };
  }
  return { success: false, message: `Standard "${name}" not found` };
}

/**
 * Middleware function - validates request before responding
 * Call this at the start of any response handler
 * @param {Object} request - The incoming request
 * @returns {Object|null} - Validation result or null if valid
 */
function middleware(request) {
  const result = checkRequest(request);
  if (!result.isValid) {
    return {
      allowed: false,
      reason: `Request failed standards: ${result.failedChecks.map(c => c.standard).join(', ')}`,
      details: result
    };
  }
  return null; // Valid, proceed
}

module.exports = {
  checkRequest,
  storeStandard,
  getStandards,
  getPreferences,
  setPreference,
  getHistory,
  deleteStandard,
  toggleStandard,
  middleware
};