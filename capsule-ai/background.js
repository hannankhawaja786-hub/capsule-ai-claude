// CapsuleAI — Background Service Worker
// Handles cross-tab communication and storage management

'use strict';

// ==================== MESSAGE HANDLER ====================
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {

    case 'SAVE_CAPSULE': {
      const { sessionId, messages, meta } = message.payload;
      const capsuleData = {
        id: sessionId,
        savedAt: Date.now(),
        meta,
        messages
      };
      chrome.storage.local.set({ [`capsule_${sessionId}`]: capsuleData }, () => {
        chrome.storage.local.set({ lastCapsuleId: sessionId }, () => {
          sendResponse({ success: true, capsuleId: sessionId });
        });
      });
      return true; // async
    }

    case 'GET_LAST_CAPSULE': {
      chrome.storage.local.get(['lastCapsuleId'], (result) => {
        if (!result.lastCapsuleId) {
          sendResponse({ capsule: null });
          return;
        }
        chrome.storage.local.get([`capsule_${result.lastCapsuleId}`], (data) => {
          sendResponse({ capsule: data[`capsule_${result.lastCapsuleId}`] || null });
        });
      });
      return true;
    }

    case 'GET_ALL_CAPSULES': {
      chrome.storage.local.get(null, (items) => {
        const capsules = Object.entries(items)
          .filter(([key]) => key.startsWith('capsule_'))
          .map(([, val]) => val)
          // pinned first, then most recent
          .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.savedAt - a.savedAt);
        sendResponse({ capsules });
      });
      return true;
    }

    case 'IMPORT_CAPSULE': {
      const c = message.payload?.capsule;
      if (!c || !c.id || !Array.isArray(c.messages)) { sendResponse({ success: false, error: 'invalid' }); return true; }
      const record = {
        id: c.id, savedAt: c.savedAt || Date.now(),
        createdAt: c.createdAt, version: c.version, tool: c.tool || 'CapsuleAI',
        meta: c.meta || {}, messages: c.messages, pinned: !!c.pinned, imported: true
      };
      chrome.storage.local.set({ [`capsule_${c.id}`]: record }, () => {
        chrome.storage.local.set({ lastCapsuleId: c.id }, () => sendResponse({ success: true, capsuleId: c.id }));
      });
      return true;
    }

    case 'UPDATE_CAPSULE': {
      const { capsuleId, patch } = message.payload || {};
      const key = `capsule_${capsuleId}`;
      chrome.storage.local.get([key], (data) => {
        const existing = data[key];
        if (!existing) { sendResponse({ success: false, error: 'not found' }); return; }
        const next = { ...existing, ...patch };
        if (patch && patch.meta) next.meta = { ...existing.meta, ...patch.meta };
        chrome.storage.local.set({ [key]: next }, () => sendResponse({ success: true, capsule: next }));
      });
      return true;
    }

    case 'DELETE_CAPSULE': {
      const { capsuleId } = message.payload;
      chrome.storage.local.remove(`capsule_${capsuleId}`, () => {
        sendResponse({ success: true });
      });
      return true;
    }

    case 'CLEAR_ALL_CAPSULES': {
      chrome.storage.local.get(null, (items) => {
        const keys = Object.keys(items).filter(k => k.startsWith('capsule_') || k === 'lastCapsuleId');
        chrome.storage.local.remove(keys, () => {
          sendResponse({ success: true });
        });
      });
      return true;
    }

    case 'UPDATE_LIVE_MESSAGES': {
      const { count } = message.payload || {};
      const tabId = sender.tab?.id;
      if (tabId != null) {
        chrome.action.setBadgeText({ text: count > 0 ? String(count) : '', tabId });
        chrome.action.setBadgeBackgroundColor({ color: '#6366f1', tabId });
      }
      sendResponse({ success: true });
      return true;
    }

    default:
      sendResponse({ error: 'Unknown message type' });
  }
});

// ==================== INSTALL HANDLER ====================
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    console.log('[CapsuleAI] Installed successfully. Ready to carry your context.');
  }
});
