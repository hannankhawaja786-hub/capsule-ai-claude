// Capsule — Generator
// Builds structured capsules from captured conversations and renders them
// for injection, JSON download, or Markdown export.

'use strict';

window.CapsuleGenerator = {

  /** Generate a complete capsule object from messages. */
  create(messages, meta = {}) {
    const sessionId = `cap_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const tokens = (typeof CapsuleMD !== 'undefined' && CapsuleMD.capsuleTokens)
      ? CapsuleMD.capsuleTokens({ messages }) : null;
    return {
      version: '4.0.0',
      tool: 'CapsuleAI',
      id: sessionId,
      createdAt: new Date().toISOString(),
      savedAt: Date.now(),
      meta: {
        platform: 'claude.ai',
        totalMessages: messages.length,
        tokensApprox: tokens,
        url: window.location.href,
        title: (document.title || 'Claude Session').replace(/\s*[-–|]\s*Claude.*$/i, '').trim() || 'Claude Session',
        ...meta
      },
      messages
    };
  },

  /**
   * Select which messages to include for a given restore mode + token budget.
   *   mode 'full'    — every message
   *   mode 'recent'  — only the most recent turns that fit the budget
   *   mode 'compact' — recent turns verbatim; older turns digested to a line
   * Returns { messages, digest, dropped } where digest is an optional
   * one-line-per-turn summary of older content (compact mode only).
   */
  selectForRestore(capsule, { mode = 'full', budget = null, recentTurns = 10 } = {}) {
    const all = capsule.messages || [];
    const est = t => (typeof CapsuleMD !== 'undefined' ? CapsuleMD.estimateTokens(t) : Math.ceil((t || '').length / 4));

    if (mode === 'full' && !budget) return { messages: all, digest: [], dropped: 0 };

    // Walk backwards keeping the most recent turns. Stop when EITHER the token
    // budget is exceeded, OR (for recent/compact) we've kept recentTurns turns.
    // Always keep at least the final turn.
    const keep = [];
    let used = 0;
    const cap = budget || Infinity;
    const limitTurns = mode === 'full' ? Infinity : recentTurns;
    for (let i = all.length - 1; i >= 0; i--) {
      const cost = est(all[i].content) + 4;
      if (keep.length >= 1 && (used + cost > cap || keep.length >= limitTurns)) break;
      keep.unshift(all[i]);
      used += cost;
    }
    const older = all.slice(0, all.length - keep.length);

    let digest = [];
    if (mode === 'compact' && older.length) {
      digest = older.map(m => {
        const who = m.role === 'human' ? 'Me' : 'Claude';
        const firstLine = (m.content || '').replace(/```[\s\S]*?```/g, '[code]').replace(/\s+/g, ' ').trim();
        return `- ${who}: ${firstLine.slice(0, 160)}${firstLine.length > 160 ? '…' : ''}`;
      });
    }
    return { messages: keep, digest, dropped: older.length };
  },

  /**
   * Format a capsule into a prompt that restores context in a fresh chat.
   * Insert-only: the user reviews and sends it themselves.
   * opts: { mode: 'full'|'recent'|'compact', budget, recentTurns }
   */
  formatForInjection(capsule, opts = {}) {
    const { meta, createdAt } = capsule;
    if (!capsule.messages || capsule.messages.length === 0) return null;

    const { messages, digest } = this.selectForRestore(capsule, opts);
    const lines = [];
    lines.push('--- CAPSULE: RESTORED CONTEXT ---');
    lines.push(`Saved: ${new Date(createdAt).toLocaleString()}  |  Messages: ${meta.totalMessages}`);
    if (meta.title) lines.push(`Topic: ${meta.title}`);
    lines.push('');
    lines.push('Below is a transcript of an earlier conversation I had. Please read it for');
    lines.push('context, then continue from where it left off with the same understanding —');
    lines.push("no need to re-summarize unless I ask. Start by telling me where we were.");
    lines.push('');

    if (digest && digest.length) {
      lines.push('=== EARLIER (condensed) ===');
      lines.push(...digest);
      lines.push('');
    }

    lines.push('=== TRANSCRIPT ===');
    lines.push('');
    messages.forEach((msg, i) => {
      const role = msg.role === 'human' ? 'ME' : 'CLAUDE';
      lines.push(`[${i + 1}] ${role}:`);
      lines.push(msg.content);
      lines.push('');
    });

    lines.push('=== END OF TRANSCRIPT — continue from here ===');
    return lines.join('\n');
  },

  /** Render a capsule as clean Markdown for archiving or sharing. */
  toMarkdown(capsule) {
    const { messages, meta, createdAt } = capsule;
    const out = [];
    out.push(`# ${meta?.title || 'Claude Conversation'}`);
    out.push('');
    out.push(`*Saved ${new Date(createdAt).toLocaleString()} · ${meta?.totalMessages ?? messages.length} messages*`);
    out.push('');
    out.push('---');
    out.push('');
    (messages || []).forEach(msg => {
      out.push(msg.role === 'human' ? '### 🧑 Me' : '### 🤖 Claude');
      out.push('');
      out.push(msg.content);
      out.push('');
    });
    return out.join('\n');
  },

  toJSON(capsule) {
    return JSON.stringify(capsule, null, 2);
  },

  fromJSON(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      if (!parsed || parsed.tool !== 'CapsuleAI' || !Array.isArray(parsed.messages)) return null;
      return parsed;
    } catch { return null; }
  },

  _stamp() {
    return new Date().toISOString().slice(0, 16).replace('T', '_').replace(':', '-');
  },

  _saveBlob(content, mime, filename) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  /** Download capsule as a .capsule.json file. */
  download(capsule) {
    this._saveBlob(this.toJSON(capsule), 'application/json', `capsule-${this._stamp()}.capsule.json`);
  },

  /** Download capsule as a .md file. */
  downloadMarkdown(capsule) {
    this._saveBlob(this.toMarkdown(capsule), 'text/markdown', `capsule-${this._stamp()}.md`);
  }
};
