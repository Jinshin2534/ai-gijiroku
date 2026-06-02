# Chrome Web Store 掲載情報 (下書き)

このファイルは Chrome Web Store のデベロッパーダッシュボードに貼り付けるための原稿です。
実際の登録時にコピペして使ってください。

---

## 基本情報

- **拡張機能名 (JA)**: AI議事録 for Google Meet
- **Name (EN)**: AI Meeting Minutes for Google Meet
- **カテゴリ**: 仕事効率化 (Productivity)
- **言語**: 日本語 / English
- **公式サイト/サポート URL**: (リポジトリ URL を記入)

## 単一目的 (Single purpose) ※審査必須

> Google Meet の字幕テキストをキャプチャし、ユーザーのローカル環境で動作する LLM (Ollama) を用いて議事録を自動生成する。これが本拡張の唯一の目的です。

## 説明文 (詳細)

### 日本語

```
AI議事録は、Google Meet の「字幕(クローズドキャプション)」をリアルタイムにキャプチャし、
あなたのPC上で動くローカルLLM(Ollama)で要約して、構造化された議事録(Markdown)を自動生成する
Chrome拡張です。

■ プライバシー最優先
・録音・録画は一切しません(Meetが出す字幕テキストのみを扱います)
・クラウドへの送信なし。要約はすべてあなたのローカルOllamaで処理されます
・収集するデータ・テレメトリはゼロ

■ できること
・話者ごとに発言を整理
・会議概要 / 議題 / 決定事項 / ToDo / 会議の流れ / 未確定事項 に自動構造化
・ワンクリックでコピー、または .md ファイルとして保存
・モデル名・プロンプト・温度・コンテキスト長を自由にカスタマイズ

■ 必要なもの
・ローカルにインストールした Ollama(例: qwen2.5、gemma2、ELYZA など)
・Google Meet の字幕(CC)をオンにすること

■ 使い方
1. Ollama を起動(ollama serve)し、OLLAMA_ORIGINS に chrome-extension://* を設定
2. Google Meet で字幕をオンにする
3. ツールバーのアイコンから「録音開始」
4. 会議終了時に「終了 & 議事録生成」

※字幕はGoogle Meet側の音声認識精度に依存します。
```

### English

```
AI Meeting Minutes captures Google Meet's live captions (closed captions) and summarizes
them with a local LLM (Ollama) running on your own machine, producing structured meeting
minutes in Markdown automatically.

■ Privacy first
- No audio/video recording (only the caption text Meet provides)
- No cloud upload. Summarization runs entirely on your local Ollama
- Zero data collection / zero telemetry

■ Features
- Organize utterances by speaker
- Auto-structure into Overview / Topics / Decisions / To-dos / Timeline / Open issues
- One-click copy, or save as a .md file
- Customize model, prompt, temperature, and context length

■ Requirements
- A local Ollama install (e.g. qwen2.5, gemma2, ELYZA models)
- Turn on Google Meet captions (CC)

■ How to use
1. Run Ollama (ollama serve) and set OLLAMA_ORIGINS to chrome-extension://*
2. Turn on captions in Google Meet
3. Click the toolbar icon and press Start
4. Press Stop & Generate when the meeting ends

Note: caption accuracy depends on Google Meet's speech recognition.
```

## 権限の理由 (Permission justifications) ※審査で各項目に必要

| 権限 | 申告する理由 |
|---|---|
| `storage` | ユーザー設定(エンドポイント/モデル/温度/コンテキスト長/プロンプト)を保存するため。 |
| `downloads` | 生成した議事録を `.md` ファイルとして保存するため。 |
| `activeTab` | ユーザー操作時に現在の Google Meet タブへアクセスするため。 |
| `scripting` | 字幕キャプチャ用スクリプトを Google Meet タブに注入するため。 |
| `host_permissions: https://meet.google.com/*` | 字幕DOMを読み取るため。 |
| `host_permissions: http://localhost/*`, `http://127.0.0.1/*` | ローカルで動作する Ollama に要約リクエストを送るため。 |
| リモートコード | 使用しません(すべて同梱スクリプト)。 |
| データ利用 | 個人情報の収集・送信・販売を一切行いません。 |

## データ利用の開示 (Data usage disclosure)

- [x] この拡張は個人情報や機密情報を収集しません
- [x] 収集データを第三者に販売しません
- [x] 収集データを本来の単一目的と無関係な用途に使いません
- [x] 信用調査・融資目的の判断に使いません

## 公開前チェックリスト

- [ ] デベロッパー登録($5 / 一回限り)を済ませた
- [ ] `bash build.sh` で `dist/ai-gijiroku-vX.Y.Z.zip` を作成した
- [ ] スクリーンショット(1280x800 または 640x400)を 1 枚以上用意した
- [ ] アイコン 128x128 を用意した(`icons/icon128.png`)
- [ ] プライバシーポリシー URL を用意した(`docs/PRIVACY.md` を公開して URL 化)
- [ ] 単一目的・権限の理由・データ利用開示をすべて記入した
- [ ] バージョン番号(`manifest.json`)を更新した

## 公開後の更新フロー

1. `manifest.json` の `version` を上げる(例: 0.2.0 → 0.2.1)
2. `CHANGELOG.md` に変更を追記する
3. `bash build.sh` で zip を再生成する
4. デベロッパーダッシュボードで新しい zip をアップロードして審査提出する
