# Changelog

All notable changes to this project are documented here.
This project adheres to [Semantic Versioning](https://semver.org/).

## [0.2.0] - 2026-06-02

### Fixed
- **拡張がロードできない致命的バグ**: `default_locale` を指定していたのに `_locales` が無かった問題を解消(`_locales/ja`・`_locales/en` を追加)。
- **`.md`保存が失敗するバグ**: Service Worker では使えない `URL.createObjectURL` を `data:` URL 方式に変更。
- **Ollama接続失敗時のガイド不足**: 403(オリジン拒否)を検出して `OLLAMA_ORIGINS` 設定を促すヒントを表示。

### Added
- 日本語/英語の i18n 対応(UIテキストを `_locales` に集約)。
- ツールバー/ストア用アイコン(16/32/48/128px)を追加。依存なしの生成スクリプト `icons/generate-icons.mjs` 付き。
- 配布パッケージ生成スクリプト `build.sh`(`dist/ai-gijiroku-vX.Y.Z.zip`)。
- i18nキー整合チェック `tools/check-i18n.mjs`。
- 公開用ドキュメント: `LICENSE`(MIT)、`docs/PRIVACY.md`、`docs/STORE_LISTING.md`、`CHANGELOG.md`。
- UI言語に応じた要約プロンプト(日本語/英語)の自動切り替え。

## [0.1.0] - 初期版

- Google Meet 字幕キャプチャ + Ollama 要約による議事録自動生成(MVP)。
