from __future__ import annotations

import os
import shlex
import subprocess
from pathlib import Path

from flask import Flask, render_template, request


BASE_DIR = Path(__file__).resolve().parent


def _default_config() -> dict[str, str]:
    return {
        "LOG_PATH": str(BASE_DIR / "data" / "events.log"),
        "INTERNAL_CONFIG_PATH": "/etc/soc/internal.conf",
    }


def create_app(test_config: dict[str, str] | None = None) -> Flask:
    app = Flask(__name__)
    app.config.update(_default_config())

    if test_config:
        app.config.update(test_config)

    @app.get("/")
    def dashboard():
        query = request.args.get("q", "")
        log_path = Path(app.config["LOG_PATH"])

        if query:
            events = search_events(query, log_path)
        else:
            events = read_recent_events(log_path)

        return render_template("index.html", query=query, events=events)

    return app


def read_recent_events(log_path: Path, limit: int = 10) -> list[str]:
    if not log_path.exists():
        return []

    lines = log_path.read_text(encoding="utf-8").splitlines()
    return list(reversed(lines[-limit:]))


def sanitize_query(query: str) -> str:
    blocked = ["'", ";", "|", "&", "`", "\n", "\r"]
    cleaned = query

    for token in blocked:
        cleaned = cleaned.replace(token, "")

    return cleaned


def search_events(query: str, log_path: Path) -> list[str]:
    safe_query = sanitize_query(query)
    awk_program = f'BEGIN {{ IGNORECASE = 1 }} index($0, "{safe_query}") > 0 {{ print }}'
    command = f"awk '{awk_program}' {shlex.quote(str(log_path))}"

    result = subprocess.run(
        ["sh", "-c", command],
        capture_output=True,
        check=False,
        text=True,
    )

    if result.returncode != 0:
        return [f"[filter-error] {line}" for line in result.stderr.splitlines() if line]

    return [line for line in result.stdout.splitlines() if line]


app = create_app()


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8000"))
    app.run(host="0.0.0.0", port=port)
