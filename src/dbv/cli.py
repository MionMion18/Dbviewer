"""CLI for dbv."""

import json
import os
import sys
import webbrowser
from pathlib import Path
from threading import Timer

import click


def get_config_dir() -> Path:
    """Get OS-appropriate config directory."""
    if sys.platform == "win32":
        # Windows: %APPDATA%\dbv
        base = Path(os.environ.get("APPDATA", Path.home() / "AppData" / "Roaming"))
    else:
        # macOS/Linux: ~/.config/dbv
        base = Path(os.environ.get("XDG_CONFIG_HOME", Path.home() / ".config"))
    return base / "dbv"


CONFIG_DIR = get_config_dir()
CONFIG_FILE = CONFIG_DIR / "config.json"

DEFAULT_CONFIG = {
    "browser": "chrome",
    "port": 5555,
    "no_browser": False,
}


def load_config() -> dict:
    """Load config from ~/.config/dbv/config.json, create if not exists."""
    if not CONFIG_FILE.exists():
        CONFIG_DIR.mkdir(parents=True, exist_ok=True)
        CONFIG_FILE.write_text(json.dumps(DEFAULT_CONFIG, indent=2))
        click.echo(f"Created config file: {CONFIG_FILE}")

    try:
        return json.loads(CONFIG_FILE.read_text())
    except (json.JSONDecodeError, IOError):
        return DEFAULT_CONFIG.copy()


@click.command()
@click.argument("db_path", type=click.Path(exists=True))
@click.option("--port", "-p", default=None, type=int, help="Port to run the server on")
@click.option("--browser", "-b", default=None, help="Browser to open (chrome, edge, safari, firefox)")
@click.option("--no-browser", is_flag=True, default=None, help="Don't open browser automatically")
def main(db_path: str, port: int | None, browser: str | None, no_browser: bool | None) -> None:
    """Open a SQLite database viewer in your browser.

    DB_PATH: Path to the SQLite database file.
    """
    config = load_config()

    # Use config values if CLI options not specified
    if port is None:
        port = config.get("port", DEFAULT_CONFIG["port"])
    if browser is None:
        browser = config.get("browser", DEFAULT_CONFIG["browser"])
    if no_browser is None:
        no_browser = config.get("no_browser", DEFAULT_CONFIG["no_browser"])

    db_path = Path(db_path).resolve()

    if not db_path.suffix in (".db", ".sqlite", ".sqlite3"):
        click.echo(f"Warning: {db_path} may not be a SQLite database file.", err=True)

    os.environ["DBV_DB_PATH"] = str(db_path)

    from dbv.app import app

    url = f"http://127.0.0.1:{port}"
    click.echo(f"Opening database: {db_path}")
    click.echo(f"Server running at: {url}")
    click.echo("Press Ctrl+C to stop the server.")

    if not no_browser:
        def open_browser():
            try:
                webbrowser.get(browser).open(url)
            except webbrowser.Error:
                webbrowser.open(url)
        Timer(0.5, open_browser).start()

    app.run(host="127.0.0.1", port=port, debug=False)


if __name__ == "__main__":
    main()
