#!/usr/bin/env bash
# Chrome Web Store / 手動配布用の zip を生成する。
# 使い方: bash build.sh
set -euo pipefail
cd "$(dirname "$0")"

VERSION="$(node -p "require('./manifest.json').version")"
OUT="dist/ai-gijiroku-v${VERSION}.zip"

# アイコンが無ければ生成
if [ ! -f icons/icon128.png ]; then
  echo "icons/ が無いので生成します..."
  node icons/generate-icons.mjs
fi

# i18n キーの整合チェック(欠けがあれば中断)
node tools/check-i18n.mjs

mkdir -p dist
rm -f "$OUT"

# 配布に必要なファイルのみを同梱(docs/ tools/ dist/ .git/ などは除外)
zip -r "$OUT" \
  manifest.json \
  background.js \
  content.js \
  i18n.js \
  popup.html popup.js popup.css \
  options.html options.js \
  _locales \
  icons/icon16.png icons/icon32.png icons/icon48.png icons/icon128.png \
  LICENSE \
  -x '*.DS_Store' >/dev/null

echo "✅ Built $OUT"
unzip -l "$OUT"
