// Google Meet の字幕(キャプション)をDOM監視で取得する content script
// popup からの開始/停止コマンドを受け、確定した発言を transcript に蓄積。

(() => {
  if (window.__aigijirokuInjected) return;
  window.__aigijirokuInjected = true;

  const UNKNOWN_SPEAKER = chrome.i18n.getMessage('speakerUnknown') || '不明';

  // ---- 字幕キャプチャ実装 ---------------------------------------------------

  // Meet は構造が変わるため複数候補を持つ。優先順に試行。
  const CONTAINER_SELECTORS = [
    'div[jsname="dsyhDe"]',
    'div.a4cQT',
    'div[role="region"][aria-live="polite"]',
    'div[aria-live="polite"]'
  ];

  const ENTRY_SELECTORS = [
    'div[jsname="YSxPC"]',
    'div.iTTPOb',
    'div.TBMuR'
  ];

  const SPEAKER_SELECTORS = [
    'div.zs7s8d',
    'div.NWpY1d',
    'div[jsname="zSCfQc"]',
    'div.KvPUJb'
  ];

  const TEXT_SELECTORS = [
    'div[jsname="tgaKEf"]',
    'div.iTTPOb',
    'span.CNusmb',
    'div.bh44bd'
  ];

  class CaptionCapture {
    constructor() {
      this.transcript = []; // {speaker, text, ts}
      this.active = new Map(); // speaker -> {text, startTs}
      this.observer = null;
      this.container = null;
      this.findTimer = null;
      this.running = false;
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.transcript = [];
      this.active = new Map();
      this.findTimer = setInterval(() => this.ensureContainer(), 1500);
      this.ensureContainer();
    }

    stop() {
      if (!this.running) return;
      this.running = false;
      // 残っている active 発言を確定
      for (const [speaker, data] of this.active) {
        this.commit(speaker, data.text, data.startTs);
      }
      this.active.clear();
      if (this.observer) {
        this.observer.disconnect();
        this.observer = null;
      }
      if (this.findTimer) {
        clearInterval(this.findTimer);
        this.findTimer = null;
      }
      this.container = null;
    }

    ensureContainer() {
      if (this.container && document.body.contains(this.container)) return;
      for (const sel of CONTAINER_SELECTORS) {
        const el = document.querySelector(sel);
        if (el) {
          this.attach(el);
          return;
        }
      }
    }

    attach(el) {
      if (this.observer) this.observer.disconnect();
      this.container = el;
      this.observer = new MutationObserver(() => this.scan());
      this.observer.observe(el, {
        childList: true,
        subtree: true,
        characterData: true
      });
      this.scan();
    }

    findFirst(root, selectors) {
      for (const sel of selectors) {
        const el = root.querySelector(sel);
        if (el) return el;
      }
      return null;
    }

    scan() {
      if (!this.container) return;
      let entries = [];
      for (const sel of ENTRY_SELECTORS) {
        const found = this.container.querySelectorAll(sel);
        if (found.length) {
          entries = Array.from(found);
          break;
        }
      }
      // 何も取れなければコンテナ直下を仮 entry として扱う
      if (!entries.length) entries = [this.container];

      const currentSpeakers = new Set();

      for (const entry of entries) {
        const speakerEl = this.findFirst(entry, SPEAKER_SELECTORS);
        const speaker = (speakerEl?.textContent || '').trim() || UNKNOWN_SPEAKER;
        const textEl = this.findFirst(entry, TEXT_SELECTORS);
        // text 候補が取れなければ entry 全体テキストから話者名を除去
        let text = (textEl?.textContent || '').trim();
        if (!text) {
          const raw = (entry.textContent || '').trim();
          text = speaker && raw.startsWith(speaker) ? raw.slice(speaker.length).trim() : raw;
        }
        if (!text) continue;

        currentSpeakers.add(speaker);
        const prev = this.active.get(speaker);

        if (!prev) {
          this.active.set(speaker, { text, startTs: Date.now() });
        } else if (text === prev.text) {
          // no-op
        } else if (text.length >= prev.text.length && text.startsWith(prev.text.slice(0, Math.min(15, prev.text.length)))) {
          // 同一発言の伸長
          this.active.set(speaker, { text, startTs: prev.startTs });
        } else {
          // リセット = 新しい発言
          this.commit(speaker, prev.text, prev.startTs);
          this.active.set(speaker, { text, startTs: Date.now() });
        }
      }

      // 消えた話者の発言を確定
      for (const [speaker, data] of Array.from(this.active.entries())) {
        if (!currentSpeakers.has(speaker)) {
          this.commit(speaker, data.text, data.startTs);
          this.active.delete(speaker);
        }
      }
    }

    commit(speaker, text, ts) {
      if (!text) return;
      const last = this.transcript[this.transcript.length - 1];
      // 直前と同じ話者&同じテキストはスキップ(重複防止)
      if (last && last.speaker === speaker && last.text === text) return;
      this.transcript.push({ speaker, text, ts });
    }

    getStats() {
      return {
        running: this.running,
        commitCount: this.transcript.length,
        activeCount: this.active.size,
        containerFound: !!this.container
      };
    }

    getTranscript() {
      // 確定済 + 現在進行中(コピー) をまとめて返す
      const combined = this.transcript.slice();
      for (const [speaker, data] of this.active) {
        combined.push({ speaker, text: data.text, ts: data.startTs });
      }
      return combined;
    }
  }

  const capture = new CaptionCapture();

  // ---- メッセージング ------------------------------------------------------

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    try {
      switch (msg?.type) {
        case 'AIGIJIROKU_PING':
          sendResponse({ ok: true, url: location.href });
          return false;
        case 'AIGIJIROKU_START':
          capture.start();
          sendResponse({ ok: true, stats: capture.getStats() });
          return false;
        case 'AIGIJIROKU_STOP':
          capture.stop();
          sendResponse({ ok: true, transcript: capture.getTranscript() });
          return false;
        case 'AIGIJIROKU_STATS':
          sendResponse({ ok: true, stats: capture.getStats() });
          return false;
        case 'AIGIJIROKU_GET_TRANSCRIPT':
          sendResponse({ ok: true, transcript: capture.getTranscript() });
          return false;
        default:
          return false;
      }
    } catch (e) {
      sendResponse({ ok: false, error: String(e) });
      return false;
    }
  });
})();
