// i18n キー整合チェッカー。
// HTML(data-i18n*)・JS(chrome.i18n.getMessage)・manifest(__MSG_*__) で参照される
// キーがすべての locale に存在するか検証する。欠けていれば exit 1。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const localesDir = path.join(root, '_locales');

const locales = fs.readdirSync(localesDir).filter((d) =>
  fs.existsSync(path.join(localesDir, d, 'messages.json'))
);

const messages = {};
for (const loc of locales) {
  messages[loc] = JSON.parse(
    fs.readFileSync(path.join(localesDir, loc, 'messages.json'), 'utf8')
  );
}

const used = new Set();
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

// HTML: data-i18n / data-i18n-html / data-i18n-placeholder / data-i18n-title
for (const f of ['popup.html', 'options.html']) {
  const html = read(f);
  for (const m of html.matchAll(/data-i18n(?:-html|-placeholder|-title)?="([^"]+)"/g)) {
    used.add(m[1]);
  }
}

// JS: chrome.i18n.getMessage('key' ...) と、各ページの i18n ラッパー t('key' ...)
for (const f of ['popup.js', 'options.js', 'background.js', 'content.js']) {
  const js = read(f);
  for (const m of js.matchAll(/getMessage\(\s*['"]([^'"]+)['"]/g)) used.add(m[1]);
  for (const m of js.matchAll(/\bt\(\s*['"]([^'"]+)['"]/g)) used.add(m[1]);
}

// manifest: __MSG_key__
const manifest = read('manifest.json');
for (const m of manifest.matchAll(/__MSG_([A-Za-z0-9_]+)__/g)) {
  used.add(m[1]);
}

let failed = false;
for (const key of [...used].sort()) {
  for (const loc of locales) {
    if (!messages[loc][key]) {
      console.error(`❌ [${loc}] にキーが無い: ${key}`);
      failed = true;
    }
  }
}

// 参照されていない定義キー(警告のみ)。
// 三項演算子などで動的に渡すキーも拾うため、全ソースに文字列リテラルが現れるかも確認する。
const allSrc = ['popup.js', 'options.js', 'background.js', 'content.js', 'popup.html', 'options.html', 'manifest.json']
  .map(read)
  .join('\n');
const literallyPresent = (key) => allSrc.includes(`'${key}'`) || allSrc.includes(`"${key}"`) || allSrc.includes(`__MSG_${key}__`);
const defined = new Set(Object.keys(messages[locales[0]]));
for (const key of defined) {
  if (!used.has(key) && !literallyPresent(key)) console.warn(`⚠️  未使用の可能性: ${key}`);
}

if (failed) {
  console.error('\ni18n チェック失敗。');
  process.exit(1);
}
console.log(`✅ i18n OK — ${used.size} keys × ${locales.length} locales (${locales.join(', ')})`);
