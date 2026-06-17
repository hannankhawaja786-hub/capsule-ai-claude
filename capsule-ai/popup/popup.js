// CapsuleAI — Popup Script

'use strict';

// ==================== STATE ====================
let liveMessages = [];
let savedCapsules = [];
let limitDetected = false;

// ==================== DOM REFS ====================
const msgCount = document.getElementById('msg-count');
const limitStatus = document.getElementById('limit-status');
const limitWarning = document.getElementById('limit-warning');
const statusDot = document.getElementById('status-dot');
const btnScan = document.getElementById('btn-scan');
const btnSave = document.getElementById('btn-save');
const btnClear = document.getElementById('btn-clear');
const btnHelp = document.getElementById('btn-help');
const capsulesList = document.getElementById('capsules-list');
const emptyState = document.getElementById('empty-state');
const helpPanel = document.getElementById('help-panel');
const btnLibrary = document.getElementById('btn-library');

// ==================== INIT ====================
async function init() {
  await loadLiveState();
  await loadSavedCapsules();
  setupEventListeners();
}

// ==================== LOAD LIVE STATE ====================
async function loadLiveState() {
  try {
    // Query the active Claude tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab || !tab.url?.includes('claude.ai')) {
      statusDot.className = 'status-dot inactive';
      msgCount.textContent = '—';
      limitStatus.textContent = '—';
      return;
    }

    // Get live state from content script
    chrome.tabs.sendMessage(tab.id, { type: 'GET_LIVE_STATE' }, (response) => {
      if (chrome.runtime.lastError || !response) {
        statusDot.className = 'status-dot inactive';
        return;
      }

      liveMessages = response.messages || [];
      limitDetected = response.limitDetected || false;

      updateLiveUI();
    });
  } catch (err) {
    console.error('[CapsuleAI Popup] Error loading live state:', err);
  }
}

// ==================== UPDATE LIVE UI ====================
function updateLiveUI() {
  msgCount.textContent = liveMessages.length;
  limitStatus.textContent = limitDetected ? '⚠️' : '✅';

  if (limitDetected) {
    statusDot.className = 'status-dot limit';
    limitWarning.classList.remove('hidden');
    btnSave.style.background = 'linear-gradient(135deg, #ef4444, #dc2626)';
    btnSave.style.boxShadow = '0 4px 16px rgba(239, 68, 68, 0.4)';
  } else {
    statusDot.className = 'status-dot';
    limitWarning.classList.add('hidden');
  }
}

// ==================== LOAD SAVED CAPSULES ====================
async function loadSavedCapsules() {
  chrome.runtime.sendMessage({ type: 'GET_ALL_CAPSULES' }, (response) => {
    if (!response) return;
    savedCapsules = response.capsules || [];
    renderCapsulesList();
  });
}

// ==================== RENDER CAPSULES LIST ====================
function renderCapsulesList() {
  if (savedCapsules.length === 0) {
    emptyState.classList.remove('hidden');
    return;
  }

  emptyState.classList.add('hidden');

  // Clear existing items (except empty state)
  const existingItems = capsulesList.querySelectorAll('.capsule-item');
  existingItems.forEach(el => el.remove());

  savedCapsules.forEach(capsule => {
    const item = createCapsuleItem(capsule);
    capsulesList.insertBefore(item, emptyState);
  });
}

function createCapsuleItem(capsule) {
  const item = document.createElement('div');
  item.className = 'capsule-item';

  const date = new Date(capsule.savedAt);
  const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const dateStr = date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  const msgCount = capsule.meta?.totalMessages || capsule.messages?.length || 0;
  let tokenStr = '';
  if (capsule.meta?.tokensApprox != null) tokenStr = ` · ≈${fmtTok(capsule.meta.tokensApprox)} tok`;
  else if (typeof CapsuleMD !== 'undefined') tokenStr = ` · ≈${fmtTok(CapsuleMD.capsuleTokens(capsule))} tok`;

  item.innerHTML = `
    <div class="capsule-icon">💊</div>
    <div class="capsule-info">
      <div class="capsule-title">${dateStr} at ${timeStr}</div>
      <div class="capsule-meta">${msgCount} messages${tokenStr}</div>
    </div>
    <div class="capsule-actions">
      <button class="btn btn-inject" data-id="${capsule.id}" title="Load context into the current Claude tab">
        🚀 Restore
      </button>
      <button class="btn btn-md" data-md="${capsule.id}" title="Export as Markdown">
        📄 .md
      </button>
      <button class="btn btn-danger" data-delete="${capsule.id}" title="Delete capsule">
        ×
      </button>
    </div>
  `;

  // Restore (inject) button
  item.querySelector('.btn-inject').addEventListener('click', () => injectCapsule(capsule));

  // Markdown export button
  item.querySelector('.btn-md').addEventListener('click', () => exportMarkdown(capsule));

  // Delete button
  item.querySelector('.btn-danger').addEventListener('click', () => deleteCapsule(capsule.id));

  return item;
}

// ==================== EXPORT MARKDOWN ====================
function exportMarkdown(capsule) {
  try {
    if (!capsule.messages || !capsule.messages.length) {
      showPopupNotif('This capsule has no messages to export.', 'warning');
      return;
    }
    CapsuleGenerator.downloadMarkdown(capsule);
    showPopupNotif('📄 Markdown exported.', 'success');
  } catch (err) {
    showPopupNotif('Could not export Markdown.', 'error');
  }
}

// ==================== SAVE CAPSULE ====================
async function saveCapsule() {
  if (liveMessages.length === 0) {
    showPopupNotif('No messages to save yet. Chat with Claude first!', 'warning');
    return;
  }

  btnSave.textContent = '⏳ Saving...';
  btnSave.disabled = true;

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab?.url?.includes('claude.ai')) {
      showPopupNotif('Open Claude.ai first!', 'error');
      return;
    }

    // Trigger save from content script (it will download the file)
    chrome.tabs.sendMessage(tab.id, { type: 'SAVE_FROM_POPUP' }, (response) => {
      if (chrome.runtime.lastError) {
        showPopupNotif('Error saving. Try clicking the 💊 button on the Claude page.', 'error');
      } else {
        showPopupNotif(`✅ Capsule saved! ${liveMessages.length} messages.`, 'success');
        setTimeout(loadSavedCapsules, 1000);
      }

      btnSave.innerHTML = '<span class="btn-icon">💾</span> Save Capsule & Download';
      btnSave.disabled = false;
    });
  } catch (err) {
    showPopupNotif('Unexpected error.', 'error');
    btnSave.innerHTML = '<span class="btn-icon">💾</span> Save Capsule & Download';
    btnSave.disabled = false;
  }
}

// ==================== INJECT CAPSULE ====================
async function injectCapsule(capsule) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab?.url?.includes('claude.ai')) {
    showPopupNotif('Open a Claude.ai tab first, then click Inject!', 'warning');
    return;
  }

  chrome.tabs.sendMessage(tab.id, {
    type: 'INJECT_FROM_STORAGE',
    payload: { capsule }
  }, (response) => {
    if (chrome.runtime.lastError) {
      showPopupNotif('Could not inject. Make sure Claude tab is active.', 'error');
    } else {
      showPopupNotif('🚀 Injecting context into Claude...', 'success');
      window.close();
    }
  });
}

// ==================== DELETE CAPSULE ====================
function deleteCapsule(capsuleId) {
  chrome.runtime.sendMessage({
    type: 'DELETE_CAPSULE',
    payload: { capsuleId }
  }, () => {
    savedCapsules = savedCapsules.filter(c => c.id !== capsuleId);
    renderCapsulesList();
  });
}

// ==================== CLEAR ALL ====================
function clearAll() {
  if (!confirm('Delete all saved capsules?')) return;

  chrome.runtime.sendMessage({ type: 'CLEAR_ALL_CAPSULES' }, () => {
    savedCapsules = [];
    renderCapsulesList();
    showPopupNotif('All capsules cleared.', 'success');
  });
}

// ==================== POPUP NOTIFICATION ====================
function showPopupNotif(message, type = 'info') {
  const existing = document.querySelector('.popup-notif');
  if (existing) existing.remove();

  const notif = document.createElement('div');
  notif.className = `popup-notif popup-notif-${type}`;
  notif.textContent = message;
  notif.style.cssText = `
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    padding: 10px 16px;
    font-size: 11px;
    font-weight: 600;
    text-align: center;
    z-index: 9999;
    animation: slideUp 0.2s ease;
    ${type === 'success' ? 'background: #065f46; color: #d1fae5;' : ''}
    ${type === 'error' ? 'background: #7f1d1d; color: #fee2e2;' : ''}
    ${type === 'warning' ? 'background: #78350f; color: #fef3c7;' : ''}
    ${type === 'info' ? 'background: #1e1b4b; color: #e0e7ff;' : ''}
  `;

  document.body.appendChild(notif);

  setTimeout(() => notif.remove(), 3000);
}

// ==================== EVENT LISTENERS ====================
function setupEventListeners() {
  btnSave.addEventListener('click', saveCapsule);
  btnScan.addEventListener('click', forceScan);
  btnClear.addEventListener('click', clearAll);
  btnHelp.addEventListener('click', () => helpPanel.classList.toggle('hidden'));
  if (btnLibrary) btnLibrary.addEventListener('click', openLibrary);
}

// ==================== HELPERS ====================
function fmtTok(n) {
  if (typeof CapsuleMD !== 'undefined' && CapsuleMD.fmtTokens) return CapsuleMD.fmtTokens(n);
  return n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(n);
}

// ==================== OPEN LIBRARY ====================
function openLibrary() {
  chrome.tabs.create({ url: chrome.runtime.getURL('dashboard/dashboard.html') });
  window.close();
}

// ==================== FORCE SCAN ====================
async function forceScan() {
  btnScan.innerHTML = '<span class="btn-icon">⏳</span> Scanning...';
  btnScan.disabled = true;

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url?.includes('claude.ai')) {
      showPopupNotif('Open Claude.ai tab first!', 'error');
      return;
    }

    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        // Fire a custom event to trigger re-scan in content script
        window.dispatchEvent(new CustomEvent('capsuleai-force-scan'));
      }
    });

    showPopupNotif('🔍 Scanning... check count in 2 seconds', 'info');
    setTimeout(() => loadLiveState(), 2000);
  } catch(err) {
    showPopupNotif('Need scripting permission — reload extension.', 'warning');
    // Fallback: just reload live state
    await loadLiveState();
  } finally {
    btnScan.innerHTML = '<span class="btn-icon">🔍</span> Scan Page for Messages';
    btnScan.disabled = false;
  }
}

// ==================== BOOT ====================
init();
