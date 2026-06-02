# AI議事録 for Google Meet

Google Meetの**字幕(Closed Caption)**をリアルタイムでキャプチャし、
ローカルLLM (**Ollama**) で要約して議事録Markdownを自動生成するChrome拡張です。

- 🔒 録音不要・クラウド送信なし(すべてローカル処理)
- 📝 話者ごとに発言を整理 → 議題/決定事項/ToDoの構造化Markdown
- 🌐 日本語 / 英語UI(ブラウザの言語で自動切替)
- ⚙️ モデル・プロンプト・コンテキスト長を自由にカスタマイズ

> English: A Chrome extension that captures Google Meet captions and summarizes them with a local LLM (Ollama) to auto-generate meeting minutes. All processing is local — no recording, no cloud upload. See `docs/PRIVACY.md`.

## 前提

### 1. Ollama を起動済みであること

```bash
brew install ollama        # 未インストールなら
ollama pull llama3.1       # モデルを取得 (好みのものを)
```

日本語の議事録なら以下が安定:
- `qwen2.5:7b` / `qwen2.5:14b`
- `gemma2:9b`
- `elyza/Llama-3-ELYZA-JP-8B` (要 `ollama pull`)

### 2. ⚠️ OLLAMA_ORIGINS に拡張機能を許可すること(重要)

Ollama は既定では Chrome 拡張(`chrome-extension://...`)からのアクセスを **403 で拒否** します。
拡張からの要約リクエストを通すため、**サーバー起動前**に環境変数を設定してください。

```bash
# 都度起動する場合
OLLAMA_ORIGINS='chrome-extension://*' ollama serve
```

macOS のメニューバー版 Ollama を使う場合は、恒久設定にして再起動:

```bash
launchctl setenv OLLAMA_ORIGINS 'chrome-extension://*'
# その後 Ollama アプリを再起動
```

> 設定が漏れていると、議事録生成時に「要約に失敗(403)」が表示されます。

### 3. Google Meetで「字幕(CC)」をオンにできること

- Meet画面下部の `字幕をオンにする` ボタン (または `c` キー)
- **字幕がオンになっていないと拡張は何もキャプチャできません**

## インストール

### A. パッケージ化されていない拡張機能として読み込む(開発・お試し)

1. Chrome を開き `chrome://extensions/` にアクセス
2. 右上の **デベロッパーモード** をオン
3. **「パッケージ化されていない拡張機能を読み込む」** をクリック
4. このディレクトリ (`AI議事録/`) を選択

### B. zip を配布する(身内・社内向け)

```bash
bash build.sh
# → dist/ai-gijiroku-vX.Y.Z.zip が生成される
```

受け取った人は zip を展開し、上記 A の手順 4 で展開フォルダを選択します。

## 使い方

1. Google Meet 会議に参加
2. Meetの「字幕」をオンにする
3. ツールバーの **AI議事録** アイコンをクリック
4. **「録音開始」** を押す
5. 会議終了時に **「終了 & 議事録生成」** を押す
6. 生成されたMarkdownを **コピー** / **.md保存** / 字幕の **生ログ** で取り出し

設定 (⚙️) からモデル名・エンドポイント・温度・プロンプトを変更可能。

## 仕組み

```
Meet 字幕 DOM
   ↓  MutationObserver で話者+発言を抽出
content.js (transcript 蓄積)
   ↓  popup.js から STOP コマンド
background.js (Service Worker)
   ↓  http://localhost:11434/api/chat へ POST
Ollama → Markdown議事録
   ↓
popup に表示 / クリップボード / .md ダウンロード
```

## 制限・注意

- 字幕がオフだと何もキャプチャしません(Meetの仕様上、音声はChrome拡張から直接拾えません)
- Meetは内部DOM構造が頻繁に変わるため、字幕が取得できないケースが発生し得ます。その場合は popup の **「字幕未検出」** が出続けます
- 議事録の品質はモデル能力に依存します。短い会議で `qwen2.5:7b` などから試すのが無難
- 長時間会議では字幕全文が `num_ctx` を超えることがあります。設定でコンテキスト長を上げてください
- 字幕の精度はGoogle Meet側の音声認識精度に依存します

## 開発

| コマンド | 用途 |
|---|---|
| `node icons/generate-icons.mjs` | アイコン(16/32/48/128px)を再生成 |
| `node tools/check-i18n.mjs` | i18nキーが全ロケールに揃っているか検証 |
| `bash build.sh` | 配布用 zip を生成(上記2つも自動実行) |

多言語テキストは `_locales/<lang>/messages.json` に集約。HTML は `data-i18n*` 属性、
JS は `chrome.i18n.getMessage()` で参照します。新しい文言を追加したら両ロケールに登録してください。

## 公開 (Chrome Web Store)

`docs/STORE_LISTING.md` に、ストア掲載文(日英)・単一目的の説明・権限の理由・データ利用開示・
公開前チェックリストをまとめています。`docs/PRIVACY.md` はプライバシーポリシー(公開時に URL 化が必要)。

おおまかな流れ:
1. デベロッパー登録($5 / 一回限り)
2. `bash build.sh` で zip 作成
3. ダッシュボードで zip をアップロード、`docs/STORE_LISTING.md` の内容を記入
4. スクリーンショット(1280x800 等)とプライバシーポリシー URL を登録して審査提出

## ファイル構成

```
AI議事録/
├── manifest.json          # 拡張機能定義 (MV3)
├── content.js             # Meetページに注入、字幕キャプチャ
├── background.js          # Ollama呼び出しとダウンロード処理
├── popup.html/.js         # 録音開始/停止 UI
├── options.html/.js       # 設定画面
├── popup.css              # スタイル
├── i18n.js                # HTML静的テキストの多言語化
├── _locales/ja|en/        # 翻訳リソース
├── icons/                 # アイコン + 生成スクリプト
├── tools/check-i18n.mjs   # i18n整合チェック
├── build.sh               # 配布zip生成
├── docs/                  # PRIVACY / STORE_LISTING
├── CHANGELOG.md
└── README.md
```

## ライセンス

MIT — `LICENSE` 参照
