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
    "recent_databases": [],
}

MAX_RECENT = 10  # 履歴の最大数


def load_config() -> dict:
    """Load config from ~/.config/dbv/config.json, create if not exists."""
    if not CONFIG_FILE.exists():
        CONFIG_DIR.mkdir(parents=True, exist_ok=True)
        CONFIG_FILE.write_text(json.dumps(DEFAULT_CONFIG, indent=2))
        click.echo(f"Created config file: {CONFIG_FILE}")

    try:
        config = json.loads(CONFIG_FILE.read_text())
        # Ensure recent_databases exists
        if "recent_databases" not in config:
            config["recent_databases"] = []
        return config
    except (json.JSONDecodeError, IOError):
        return DEFAULT_CONFIG.copy()


def save_config(config: dict) -> None:
    """Save config to file."""
    CONFIG_DIR.mkdir(parents=True, exist_ok=True)
    CONFIG_FILE.write_text(json.dumps(config, indent=2))


def add_to_recent(config: dict, db_path: str) -> None:
    """Add a database path to recent list."""
    recent = config.get("recent_databases", [])
    # Remove if already exists (to move to top)
    if db_path in recent:
        recent.remove(db_path)
    # Add to top
    recent.insert(0, db_path)
    # Limit size
    config["recent_databases"] = recent[:MAX_RECENT]
    save_config(config)


def select_from_recent(recent: list[str]) -> str | None:
    """Display recent databases and let user select one."""
    if not recent:
        click.echo("No recent databases found.")
        return None

    click.echo("\nRecent databases:")
    for i, path in enumerate(recent, 1):
        exists = "✓" if Path(path).exists() else "✗"
        click.echo(f"  {i}. [{exists}] {path}")

    click.echo()
    choice = click.prompt("Select number (0 to cancel)", type=int, default=0)

    if choice == 0:
        return None
    if 1 <= choice <= len(recent):
        selected = recent[choice - 1]
        if not Path(selected).exists():
            click.echo(f"Error: File not found: {selected}", err=True)
            return None
        return selected

    click.echo("Invalid selection.", err=True)
    return None


@click.command()
@click.argument("db_path", type=click.Path(exists=True), required=False)
@click.option("--port", "-p", default=None, type=int, help="Port to run the server on")
@click.option("--browser", "-b", default=None, help="Browser to open (chrome, edge, safari, firefox)")
@click.option("--no-browser", is_flag=True, default=None, help="Don't open browser automatically")
@click.option("--resume", "-r", is_flag=True, help="Select from recent databases")
def main(db_path: str | None, port: int | None, browser: str | None, no_browser: bool | None, resume: bool) -> None:
    """Open a SQLite database viewer in your browser.

    DB_PATH: Path to the SQLite database file.
    """
    config = load_config()

    # Handle --resume option
    if resume:
        recent = config.get("recent_databases", [])
        selected = select_from_recent(recent)
        if selected is None:
            sys.exit(0)
        db_path = selected
    elif db_path is None:
        click.echo("Error: Missing argument 'DB_PATH'. Use --resume to select from recent.", err=True)
        sys.exit(1)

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

    # Add to recent databases
    add_to_recent(config, str(db_path))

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
