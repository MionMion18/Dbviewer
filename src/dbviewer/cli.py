"""CLI for DB Viewer."""

import os
import sys
import webbrowser
from pathlib import Path
from threading import Timer

import click


@click.command()
@click.argument("db_path", type=click.Path(exists=True))
@click.option("--port", "-p", default=5555, help="Port to run the server on")
@click.option("--no-browser", is_flag=True, help="Don't open browser automatically")
def main(db_path: str, port: int, no_browser: bool) -> None:
    """Open a SQLite database viewer in your browser.

    DB_PATH: Path to the SQLite database file.
    """
    db_path = Path(db_path).resolve()

    if not db_path.suffix in (".db", ".sqlite", ".sqlite3"):
        click.echo(f"Warning: {db_path} may not be a SQLite database file.", err=True)

    os.environ["DB_VIEWER_DB_PATH"] = str(db_path)

    from dbviewer.app import app

    url = f"http://127.0.0.1:{port}"
    click.echo(f"Opening database: {db_path}")
    click.echo(f"Server running at: {url}")
    click.echo("Press Ctrl+C to stop the server.")

    if not no_browser:
        Timer(0.5, lambda: webbrowser.open(url)).start()

    app.run(host="127.0.0.1", port=port, debug=False)


if __name__ == "__main__":
    main()
