// サービスワーカー: 設定の初期化と Ollama 呼び出しの中継。

const DEFAULTS = {
  endpoint: 'http://localhost:11434',
  model: 'llama3.1',
  temperature: 0.2,
  systemPrompt: '',
  numCtx: 8192
};

chrome.runtime.onInstalled.addListener(async () => {
  const cur = await chrome.storage.sync.get(Object.keys(DEFAULTS));
  const merged = { ...DEFAULTS, ...cur };
  await chrome.storage.sync.set(merged);
});

// UI言語に合わせて要約プロンプトを切り替える(出力言語は字幕の言語に合わせるよう指示)。
const UI_LANG = (chrome.i18n.getUILanguage?.() || 'en').split('-')[0];

const SYSTEM_PROMPTS = {
  ja: `あなたは優秀な議事録作成アシスタントです。Google Meetの字幕記録から、構造化された議事録を作成します。憶測で情報を補わず、字幕に書かれた内容のみを根拠としてください。議事録は字幕と同じ言語で書いてください。`,
  en: `You are an excellent meeting-minutes assistant. From Google Meet caption logs you produce structured meeting minutes. Do not add speculative information; rely only on what is written in the captions. Write the minutes in the same language as the transcript.`
};

const USER_TEMPLATES = {
  ja: (transcriptText) => `次のテキストはGoogle Meet会議の字幕記録です(話者ごとに区切られています)。これを整理し、以下のMarkdownフォーマットで議事録を作成してください。

# 出力フォーマット
## 会議概要
- 推定される会議の目的・トピック
- 参加者(字幕に出てきた話者名)

## 主な議題
- トピックごとに箇条書きで整理

## 決定事項
- 明示的に決まった事項のみ

## ToDo / アクションアイテム
- 担当者: タスク (期限があれば記載)

## 会議の流れ
- 時系列で要点を5〜10項目程度に圧縮

## 補足・未確定事項
- 結論が出ていない論点、宿題、再確認が必要な事項

# ルール
- 字幕にない情報を創作しない
- 雑談・あいさつは省略
- 体言止めで簡潔に
- 不明な担当者は "未定" と記載

# 字幕記録
${transcriptText}`,
  en: (transcriptText) => `The text below is a Google Meet caption log (separated by speaker). Organize it and produce meeting minutes in the following Markdown format.

# Output format
## Overview
- Inferred purpose / topic of the meeting
- Participants (speaker names that appear in the captions)

## Topics
- Bullet points organized by topic

## Decisions
- Only explicitly decided items

## To-dos / Action items
- Owner: task (with due date if any)

## Timeline
- Compress the flow into ~5-10 key points in chronological order

## Notes / Open issues
- Unresolved points, homework, items needing follow-up

# Rules
- Do not invent information not present in the captions
- Omit small talk and greetings
- Be concise
- Mark unknown owners as "TBD"

# Caption log
${transcriptText}`
};

const DEFAULT_SYSTEM = SYSTEM_PROMPTS[UI_LANG] || SYSTEM_PROMPTS.en;
const USER_TEMPLATE = USER_TEMPLATES[UI_LANG] || USER_TEMPLATES.en;

function fmtTime(ts) {
  const d = new Date(ts);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function transcriptToText(transcript) {
  return transcript
    .map((u) => `[${fmtTime(u.ts)}] ${u.speaker}: ${u.text}`)
    .join('\n');
}

async function callOllama({ endpoint, model, temperature, numCtx, system, user }) {
  const url = `${endpoint.replace(/\/+$/, '')}/api/chat`;
  const body = {
    model,
    stream: false,
    options: {
      temperature: Number(temperature) || 0.2,
      num_ctx: Number(numCtx) || 8192
    },
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user }
    ]
  };
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    let msg = `Ollama ${res.status}: ${t || res.statusText}`;
    // 403 は拡張機能オリジンの拒否が典型。OLLAMA_ORIGINS の設定を促す。
    if (res.status === 403) msg += chrome.i18n.getMessage('ollamaForbiddenHint');
    throw new Error(msg);
  }
  const data = await res.json();
  return data?.message?.content || '';
}

async function checkOllama(endpoint) {
  const url = `${endpoint.replace(/\/+$/, '')}/api/tags`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return (data.models || []).map((m) => m.name);
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'AIGIJIROKU_SUMMARIZE') {
    (async () => {
      try {
        const cfg = await chrome.storage.sync.get(Object.keys(DEFAULTS));
        const merged = { ...DEFAULTS, ...cfg };
        const transcriptText = transcriptToText(msg.transcript || []);
        if (!transcriptText.trim()) throw new Error(chrome.i18n.getMessage('bgNoCaptions'));
        const system = (merged.systemPrompt || '').trim() || DEFAULT_SYSTEM;
        const user = USER_TEMPLATE(transcriptText);
        const content = await callOllama({
          endpoint: merged.endpoint,
          model: merged.model,
          temperature: merged.temperature,
          numCtx: merged.numCtx,
          system,
          user
        });
        sendResponse({ ok: true, markdown: content, transcriptText });
      } catch (e) {
        sendResponse({ ok: false, error: String(e?.message || e) });
      }
    })();
    return true; // async
  }

  if (msg?.type === 'AIGIJIROKU_CHECK_OLLAMA') {
    (async () => {
      try {
        const cfg = await chrome.storage.sync.get(['endpoint']);
        const endpoint = cfg.endpoint || DEFAULTS.endpoint;
        const models = await checkOllama(endpoint);
        sendResponse({ ok: true, models, endpoint });
      } catch (e) {
        sendResponse({ ok: false, error: String(e?.message || e) });
      }
    })();
    return true;
  }

  if (msg?.type === 'AIGIJIROKU_DOWNLOAD') {
    (async () => {
      try {
        // MV3 の Service Worker では URL.createObjectURL が使えないため data: URL を使う。
        const dataUrl =
          'data:text/markdown;charset=utf-8,' + encodeURIComponent(msg.content || '');
        const id = await chrome.downloads.download({
          url: dataUrl,
          filename: msg.filename || 'meeting-minutes.md',
          saveAs: true
        });
        sendResponse({ ok: true, id });
      } catch (e) {
        sendResponse({ ok: false, error: String(e?.message || e) });
      }
    })();
    return true;
  }

  return false;
});
