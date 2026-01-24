# dbv

SQLiteデータベースをブラウザで閲覧するシンプルなWebビューア。

## 機能

- テーブル一覧表示（行数付き）
- テーブルデータの閲覧（ソート、フィルタ、ページネーション対応）
- テーブルスキーマの確認
- カスタムSQLクエリの実行（SELECTのみ）
- CSV/JSON形式でのエクスポート
- 画像パスの自動検出・表示
- ダークテーマUI

## 必要要件

- Python 3.9以上

## インストール

### pipx（推奨）

```bash
# 通常インストール
pipx install /path/to/dbv

# 開発用（コード変更が即反映）
pipx install -e /path/to/dbv
```

### pip

```bash
cd /path/to/dbv
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -e .
```

## 使い方

```bash
# 基本
dbv /path/to/database.db

# ポート指定
dbv /path/to/database.db -p 8080

# ブラウザを自動で開かない
dbv /path/to/database.db --no-browser

# モジュールとして実行
python -m dbv /path/to/database.db
```

### コマンドオプション

| オプション | 説明 | デフォルト |
|-----------|------|-----------|
| `-p, --port` | サーバーのポート番号 | 5555 |
| `--no-browser` | ブラウザを自動で開かない | false |

### 対応ファイル形式

`.db`, `.sqlite`, `.sqlite3`

## API

| エンドポイント | メソッド | 説明 |
|---------------|---------|------|
| `/` | GET | メインページ |
| `/api/tables` | GET | テーブル一覧（行数付き） |
| `/api/tables/<table>` | GET | テーブルデータ取得 |
| `/api/tables/<table>/schema` | GET | テーブルスキーマ取得 |
| `/api/query` | POST | SQLクエリ実行（SELECTのみ） |
| `/api/export/<table>` | GET | エクスポート（`?format=csv|json`） |

## プロジェクト構造

```
dbv/
├── src/dbv/
│   ├── __init__.py       # パッケージ初期化
│   ├── __main__.py       # モジュールエントリーポイント
│   ├── cli.py            # CLIエントリーポイント
│   ├── app.py            # Flaskアプリケーション
│   ├── db_utils.py       # DB操作ユーティリティ
│   ├── templates/
│   │   └── index.html    # メインUI
│   └── static/
│       ├── css/style.css # ダークテーマスタイル
│       └── js/main.js    # フロントエンドロジック
├── pyproject.toml        # プロジェクト設定
└── README.md
```

## 依存パッケージ

```toml
dependencies = [
    "flask>=2.0.0",
    "click>=8.0.0",
]
```

## セキュリティ

- SELECTクエリのみ実行可能（INSERT, UPDATE, DELETE, DROP等は禁止）
- ローカルホスト（127.0.0.1）のみでサーバー起動
- XSS対策としてHTML出力をエスケープ

## pipx管理コマンド

```bash
pipx list             # インストール済みパッケージ確認
pipx uninstall dbv    # アンインストール
pipx reinstall dbv    # 再インストール
```

## ライセンス

MIT
