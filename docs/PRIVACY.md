# プライバシーポリシー / Privacy Policy

最終更新: 2026-06-02

## 日本語

**AI議事録 for Google Meet**(以下「本拡張」)は、ユーザーのプライバシーを最優先に設計されています。

### 収集するデータ
本拡張は、いかなる個人情報・利用統計・テレメトリも**収集しません**。開発者やサードパーティのサーバーへデータを送信することは一切ありません。

### データの処理場所
- Google Meet の**字幕(クローズドキャプション)テキスト**は、会議中のブラウザタブ内(`content.js`)でのみ一時的に保持されます。
- 「終了 & 議事録生成」を押すと、字幕テキストは**ユーザー自身が指定したローカルのOllamaエンドポイント**(既定: `http://localhost:11434`)へのみ送信され、要約に使われます。これはユーザーのマシン上(またはユーザーが設定した自前サーバー)で動作します。
- 生成された議事録はポップアップ画面に表示され、ユーザーの操作によってのみクリップボードへコピー、または `.md` ファイルとして保存されます。

### 保存されるもの
- 設定値(Ollamaのエンドポイント、モデル名、温度、コンテキスト長、システムプロンプト)のみを Chrome の `chrome.storage.sync` に保存します。字幕や議事録の内容は永続保存しません。

### 権限の利用目的
- `storage`: 上記の設定値の保存。
- `downloads`: 議事録を `.md` ファイルとして保存。
- `activeTab` / `scripting`: 現在の Google Meet タブに字幕キャプチャ用スクリプトを注入。
- `host_permissions`(`meet.google.com`, `localhost`, `127.0.0.1`): Meet 画面の読み取りと、ローカル Ollama への要約リクエスト。

### 録音について
本拡張は**音声・映像を録音/録画しません**。Google Meet が生成する字幕テキストのみを扱います。

### お問い合わせ
不具合やプライバシーに関するご質問は、配布元のリポジトリの Issue からご連絡ください。

---

## English

**AI Meeting Minutes for Google Meet** ("the Extension") is designed with privacy first.

### Data we collect
The Extension collects **no** personal data, usage analytics, or telemetry. No data is ever sent to the developer or any third-party server.

### Where data is processed
- Google Meet **caption (closed caption) text** is held only temporarily inside the meeting browser tab (`content.js`).
- When you press "Stop & Generate", the caption text is sent **only to the local Ollama endpoint you configured** (default: `http://localhost:11434`) for summarization. That runs on your own machine (or a server you control).
- The generated minutes are shown in the popup and are only copied to the clipboard or saved as a `.md` file when you choose to.

### What is stored
- Only your settings (Ollama endpoint, model name, temperature, context length, system prompt) are stored via Chrome's `chrome.storage.sync`. Caption and minutes content are never persisted.

### Why each permission is used
- `storage`: store the settings above.
- `downloads`: save minutes as a `.md` file.
- `activeTab` / `scripting`: inject the caption-capture script into the current Google Meet tab.
- `host_permissions` (`meet.google.com`, `localhost`, `127.0.0.1`): read the Meet page and send summarization requests to local Ollama.

### About recording
The Extension does **not** record audio or video. It only processes the caption text produced by Google Meet.

### Contact
For bug reports or privacy questions, please open an issue in the distribution repository.
