# Dbviewer

SQLiteデータベースをブラウザで閲覧するシンプルなWebビューア。

## 使い方

```bash
# 基本
dbviewer /path/to/database.db

# ポート指定
dbviewer /path/to/database.db -p 8080

# ブラウザを自動で開かない
dbviewer /path/to/database.db --no-browser
```

### オプション

| オプション | 説明 | デフォルト |
|-----------|------|-----------|
| `-p, --port` | サーバーのポート番号 | 5555 |
| `--no-browser` | ブラウザを自動で開かない | false |

## 開発環境

### 依存パッケージ

```toml
dependencies = [
    "flask>=2.0.0",    # Webフレームワーク
    "click>=8.0.0",    # CLIフレームワーク
]
```

### インストール方法

#### pipx (推奨: どこからでも使いたい場合)

```bash
# 通常インストール
pipx install /path/to/dbviewer

# 開発用 (コード変更が即反映)
pipx install -e /path/to/dbviewer
```

#### venv (開発用)

```bash
cd APP/dbviewer
python -m venv .venv
source .venv/bin/activate
pip install -e .
```

### プロジェクト構造

```
dbviewer/
├── src/dbviewer/
│   ├── __init__.py
│   ├── __main__.py
│   ├── cli.py          # CLIエントリーポイント
│   ├── app.py          # Flaskアプリ
│   ├── db_utils.py     # DB操作ユーティリティ
│   ├── templates/
│   │   └── index.html
│   └── static/
│       ├── css/style.css
│       └── js/main.js
└── pyproject.toml
```

## pipx管理コマンド

```bash
# インストール済みパッケージ確認
pipx list

# 依存パッケージ追加
pipx inject dbviewer <package-name>

# アンインストール
pipx uninstall dbviewer

# 再インストール
pipx reinstall dbviewer
```
