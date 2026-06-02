// ポップアップUI制御。Meetタブを探して content script にコマンドを送る。

const $ = (id) => document.getElementById(id);
const t = (key, subs) => chrome.i18n.getMessage(key, subs);

const meetStatus = $('meet-status');
const captureStatus = $('capture-status');
const btnStart = $('btn-start');
const btnStop = $('btn-stop');
const btnCopy = $('btn-copy');
const btnDownload = $('btn-download');
const btnCopyRaw = $('btn-copy-raw');
const btnOptions = $('open-options');
const resultSection = $('result');
const resultMd = $('result-md');
const errorBox = $('error');

let activeTabId = null;
let lastMarkdown = '';
let lastTranscriptText = '';
let statsTimer = null;

function showError(msg) {
  errorBox.hidden = false;
  errorBox.textContent = msg;
}
function clearError() {
  errorBox.hidden = true;
  errorBox.textContent = '';
}

async function findMeetTab() {
  const tabs = await chrome.tabs.query({ url: 'https://meet.google.com/*' });
  // アクティブな方を優先
  const active = tabs.find((t) => t.active) || tabs[0];
  return active || null;
}

async function sendToTab(tabId, msg) {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, msg, (resp) => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: chrome.runtime.lastError.message });
      } else {
        resolve(resp || { ok: false, error: 'no response' });
      }
    });
  });
}

async function ensureContentScript(tabId) {
  // Meet ページにロード直後だと content script が未注入のことがあるため明示的に注入
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content.js']
    });
  } catch (e) {
    // 既に注入済みなら無視
  }
}

async function refreshMeetStatus() {
  const tab = await findMeetTab();
  if (!tab) {
    meetStatus.textContent = t('noMeetTab');
    meetStatus.className = 'status error';
    activeTabId = null;
    btnStart.disabled = true;
    return null;
  }
  activeTabId = tab.id;
  meetStatus.textContent = t('meetDetected', [tab.title || tab.url]);
  meetStatus.className = 'status';
  btnStart.disabled = false;
  return tab;
}

async function refreshCaptureStats() {
  if (!activeTabId) return;
  const resp = await sendToTab(activeTabId, { type: 'AIGIJIROKU_STATS' });
  if (!resp.ok) {
    captureStatus.textContent = t('statusUnavailable');
    captureStatus.className = 'status muted';
    return;
  }
  const { stats } = resp;
  if (stats.running) {
    const state = t(stats.containerFound ? 'captionsFound' : 'captionsNotFound');
    captureStatus.innerHTML =
      '<span class="spinner"></span>' + t('recording', [String(stats.commitCount), state]);
    captureStatus.className = 'status running';
    btnStart.disabled = true;
    btnStop.disabled = false;
  } else {
    captureStatus.textContent = stats.commitCount
      ? t('stoppedWithCount', [String(stats.commitCount)])
      : t('statusIdle');
    captureStatus.className = 'status muted';
    btnStart.disabled = false;
    btnStop.disabled = true;
  }
}

function startPolling() {
  if (statsTimer) return;
  statsTimer = setInterval(refreshCaptureStats, 1000);
}
function stopPolling() {
  if (statsTimer) clearInterval(statsTimer);
  statsTimer = null;
}

btnStart.addEventListener('click', async () => {
  clearError();
  if (!activeTabId) {
    await refreshMeetStatus();
    if (!activeTabId) return;
  }
  await ensureContentScript(activeTabId);
  const resp = await sendToTab(activeTabId, { type: 'AIGIJIROKU_START' });
  if (!resp.ok) {
    showError(t('startFailed', [resp.error]));
    return;
  }
  resultSection.hidden = true;
  startPolling();
  await refreshCaptureStats();
});

btnStop.addEventListener('click', async () => {
  clearError();
  if (!activeTabId) return;
  btnStop.disabled = true;
  captureStatus.innerHTML = '<span class="spinner"></span>' + t('generating');
  captureStatus.className = 'status running';

  const resp = await sendToTab(activeTabId, { type: 'AIGIJIROKU_STOP' });
  stopPolling();
  if (!resp.ok) {
    showError(t('stopFailed', [resp.error]));
    btnStop.disabled = false;
    return;
  }
  const transcript = resp.transcript || [];
  if (!transcript.length) {
    showError(t('noCaptionsCaptured'));
    await refreshCaptureStats();
    return;
  }

  // 要約をサービスワーカー経由で実行
  chrome.runtime.sendMessage({ type: 'AIGIJIROKU_SUMMARIZE', transcript }, (sumResp) => {
    if (!sumResp?.ok) {
      showError(t('summarizeFailed', [sumResp?.error || '']));
      refreshCaptureStats();
      return;
    }
    lastMarkdown = sumResp.markdown || '';
    lastTranscriptText = sumResp.transcriptText || '';
    resultMd.textContent = lastMarkdown;
    resultSection.hidden = false;
    captureStatus.textContent = t('doneWithCount', [String(transcript.length)]);
    captureStatus.className = 'status';
    btnStart.disabled = false;
  });
});

btnCopy.addEventListener('click', async () => {
  if (!lastMarkdown) return;
  await navigator.clipboard.writeText(lastMarkdown);
  btnCopy.textContent = t('btnCopied');
  setTimeout(() => (btnCopy.textContent = t('btnCopy')), 1500);
});

btnCopyRaw.addEventListener('click', async () => {
  if (!lastTranscriptText) return;
  await navigator.clipboard.writeText(lastTranscriptText);
  btnCopyRaw.textContent = '✓';
  setTimeout(() => (btnCopyRaw.textContent = t('btnRaw')), 1500);
});

btnDownload.addEventListener('click', () => {
  if (!lastMarkdown) return;
  const ts = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const filename = `meeting-${ts.getFullYear()}${pad(ts.getMonth() + 1)}${pad(ts.getDate())}-${pad(ts.getHours())}${pad(ts.getMinutes())}.md`;
  chrome.runtime.sendMessage(
    { type: 'AIGIJIROKU_DOWNLOAD', content: lastMarkdown, filename },
    (resp) => {
      if (!resp?.ok) showError(t('downloadFailed', [resp?.error || '']));
    }
  );
});

btnOptions.addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

(async function init() {
  const tab = await refreshMeetStatus();
  if (tab) {
    await ensureContentScript(tab.id);
    await refreshCaptureStats();
    // 既に走っていたらポーリング再開
    const r = await sendToTab(tab.id, { type: 'AIGIJIROKU_STATS' });
    if (r.ok && r.stats.running) startPolling();
  }
})();
