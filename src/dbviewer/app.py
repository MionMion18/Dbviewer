"""Flask application for DB Viewer."""

import os
from pathlib import Path

from flask import Flask, jsonify, render_template, request, send_file, Response

from dbviewer import db_utils

app = Flask(
    __name__,
    template_folder=str(Path(__file__).parent / "templates"),
    static_folder=str(Path(__file__).parent / "static"),
)


@app.route("/")
def index():
    """Render the main page."""
    db_path = db_utils.get_db_path()
    return render_template("index.html", db_name=db_path.name, db_path=str(db_path))


@app.route("/api/tables")
def api_tables():
    """Get list of all tables."""
    try:
        tables = db_utils.get_tables()
        return jsonify({"tables": tables})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/tables/<table_name>")
def api_table_data(table_name: str):
    """Get data from a table."""
    try:
        offset = request.args.get("offset", 0, type=int)
        limit = request.args.get("limit", 100, type=int)
        order_by = request.args.get("order_by")
        order_dir = request.args.get("order_dir", "asc")

        data = db_utils.get_table_data(
            table_name,
            offset=offset,
            limit=limit,
            order_by=order_by,
            order_dir=order_dir,
        )
        return jsonify(data)
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/tables/<table_name>/schema")
def api_table_schema(table_name: str):
    """Get schema for a table."""
    try:
        schema = db_utils.get_table_schema(table_name)
        return jsonify({"columns": schema})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/query", methods=["POST"])
def api_query():
    """Execute a SQL query."""
    try:
        data = request.get_json()
        sql = data.get("sql", "")
        if not sql:
            return jsonify({"error": "No SQL query provided"}), 400

        result = db_utils.execute_query(sql)
        return jsonify(result)
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/export/<table_name>")
def api_export(table_name: str):
    """Export table data as CSV or JSON."""
    try:
        fmt = request.args.get("format", "csv")

        if fmt == "json":
            content = db_utils.export_table_json(table_name)
            mimetype = "application/json"
            filename = f"{table_name}.json"
        else:
            content = db_utils.export_table_csv(table_name)
            mimetype = "text/csv"
            filename = f"{table_name}.csv"

        return Response(
            content,
            mimetype=mimetype,
            headers={"Content-Disposition": f"attachment; filename={filename}"},
        )
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/image")
def serve_image():
    """Serve a local image file."""
    try:
        path = request.args.get("path", "")
        if not path:
            return jsonify({"error": "No path provided"}), 400

        image_path = Path(path)
        if not image_path.is_absolute():
            db_dir = db_utils.get_db_path().parent
            image_path = db_dir / path

        if not image_path.exists():
            return jsonify({"error": f"File not found: {image_path}"}), 404

        image_path = image_path.resolve()
        return send_file(image_path)
    except Exception as e:
        return jsonify({"error": str(e)}), 500
