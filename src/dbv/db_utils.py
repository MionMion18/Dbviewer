"""Database utilities for dbv."""

import csv
import io
import json
import os
import re
import sqlite3
from pathlib import Path
from typing import Any


def get_db_path() -> Path:
    """Get the database path from environment variable."""
    db_path = os.environ.get("DBV_DB_PATH")
    if not db_path:
        raise RuntimeError("DBV_DB_PATH environment variable not set")
    return Path(db_path)


def get_connection() -> sqlite3.Connection:
    """Get a database connection."""
    conn = sqlite3.connect(get_db_path())
    conn.row_factory = sqlite3.Row
    return conn


def get_tables() -> list[dict[str, Any]]:
    """Get list of all tables in the database."""
    conn = get_connection()
    try:
        cursor = conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
        )
        tables = []
        for row in cursor:
            name = row["name"]
            count_cursor = conn.execute(f'SELECT COUNT(*) as count FROM "{name}"')
            count = count_cursor.fetchone()["count"]
            tables.append({"name": name, "row_count": count})
        return tables
    finally:
        conn.close()


def get_table_schema(table_name: str) -> list[dict[str, Any]]:
    """Get schema information for a table."""
    conn = get_connection()
    try:
        cursor = conn.execute(f'PRAGMA table_info("{table_name}")')
        columns = []
        for row in cursor:
            columns.append({
                "cid": row["cid"],
                "name": row["name"],
                "type": row["type"],
                "notnull": bool(row["notnull"]),
                "default": row["dflt_value"],
                "pk": bool(row["pk"]),
            })
        return columns
    finally:
        conn.close()


def get_table_data(
    table_name: str,
    offset: int = 0,
    limit: int = 100,
    order_by: str | None = None,
    order_dir: str = "asc",
) -> dict[str, Any]:
    """Get data from a table with pagination."""
    conn = get_connection()
    try:
        count_cursor = conn.execute(f'SELECT COUNT(*) as count FROM "{table_name}"')
        total = count_cursor.fetchone()["count"]

        schema = get_table_schema(table_name)
        columns = [col["name"] for col in schema]
        column_types = {col["name"]: col["type"] for col in schema}

        query = f'SELECT * FROM "{table_name}"'
        if order_by and order_by in columns:
            direction = "DESC" if order_dir.lower() == "desc" else "ASC"
            query += f' ORDER BY "{order_by}" {direction}'
        query += f" LIMIT {limit} OFFSET {offset}"

        cursor = conn.execute(query)
        rows = [dict(row) for row in cursor]

        return {
            "columns": columns,
            "column_types": column_types,
            "rows": rows,
            "total": total,
            "offset": offset,
            "limit": limit,
        }
    finally:
        conn.close()


def execute_query(sql: str) -> dict[str, Any]:
    """Execute a SELECT query and return results."""
    sql_stripped = sql.strip().upper()
    if not sql_stripped.startswith("SELECT"):
        raise ValueError("Only SELECT queries are allowed")

    dangerous_patterns = [
        r"\bINSERT\b",
        r"\bUPDATE\b",
        r"\bDELETE\b",
        r"\bDROP\b",
        r"\bCREATE\b",
        r"\bALTER\b",
        r"\bTRUNCATE\b",
        r"\bATTACH\b",
        r"\bDETACH\b",
    ]
    for pattern in dangerous_patterns:
        if re.search(pattern, sql, re.IGNORECASE):
            raise ValueError(f"Query contains forbidden operation")

    conn = get_connection()
    try:
        cursor = conn.execute(sql)
        columns = [desc[0] for desc in cursor.description] if cursor.description else []
        rows = [dict(zip(columns, row)) for row in cursor.fetchall()]
        return {
            "columns": columns,
            "rows": rows,
            "total": len(rows),
        }
    finally:
        conn.close()


def export_table_csv(table_name: str) -> str:
    """Export table data as CSV string."""
    data = get_table_data(table_name, offset=0, limit=100000)
    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=data["columns"])
    writer.writeheader()
    writer.writerows(data["rows"])
    return output.getvalue()


def export_table_json(table_name: str) -> str:
    """Export table data as JSON string."""
    data = get_table_data(table_name, offset=0, limit=100000)
    return json.dumps(data["rows"], indent=2, ensure_ascii=False, default=str)


def is_image_path(value: Any) -> bool:
    """Check if a value looks like an image path."""
    if not isinstance(value, str):
        return False
    value_lower = value.lower()
    image_extensions = (".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp", ".svg")
    return any(value_lower.endswith(ext) for ext in image_extensions)
