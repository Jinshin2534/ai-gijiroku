const DEFAULTS = {
  endpoint: 'http://localhost:11434',
  model: 'llama3.1',
  temperature: 0.2,
  systemPrompt: '',
  numCtx: 8192
};

const $ = (id) => document.getElementById(id);
const t = (key, subs) => chrome.i18n.getMessage(key, subs);

async function load() {
  const cur = await chrome.storage.sync.get(Object.keys(DEFAULTS));
  const v = { ...DEFAULTS, ...cur };
  $('endpoint').value = v.endpoint;
  $('model').value = v.model;
  $('temperature').value = v.temperature;
  $('numCtx').value = v.numCtx;
  $('systemPrompt').value = v.systemPrompt || '';
}

async function save() {
  const v = {
    endpoint: $('endpoint').value.trim() || DEFAULTS.endpoint,
    model: $('model').value.trim() || DEFAULTS.model,
    temperature: parseFloat($('temperature').value) || DEFAULTS.temperature,
    numCtx: parseInt($('numCtx').value, 10) || DEFAULTS.numCtx,
    systemPrompt: $('systemPrompt').value
  };
  await chrome.storage.sync.set(v);
  const s = $('save-status');
  s.textContent = t('saved');
  s.className = 'ok';
  setTimeout(() => (s.textContent = ''), 2000);
}

async function reset() {
  if (!confirm(t('confirmReset'))) return;
  await chrome.storage.sync.set(DEFAULTS);
  await load();
}

function checkConnection() {
  const box = $('check-result');
  const list = $('model-list');
  box.textContent = t('checking');
  box.className = '';
  list.textContent = '';

  // 入力中のエンドポイントを一旦保存してから問い合わせる
  chrome.storage.sync.set({ endpoint: $('endpoint').value.trim() || DEFAULTS.endpoint }, () => {
    chrome.runtime.sendMessage({ type: 'AIGIJIROKU_CHECK_OLLAMA' }, (resp) => {
      if (!resp?.ok) {
        box.textContent = t('checkFailed', [resp?.error || '']);
        box.className = 'ng';
        return;
      }
      box.textContent = t('checkSuccess', [resp.endpoint]);
      box.className = 'ok';
      if (resp.models?.length) {
        list.textContent = t('availableModels', [resp.models.join(', ')]);
      } else {
        list.textContent = t('noModels');
      }
    });
  });
}

$('btn-save').addEventListener('click', save);
$('btn-reset').addEventListener('click', reset);
$('btn-check').addEventListener('click', checkConnection);

load();
