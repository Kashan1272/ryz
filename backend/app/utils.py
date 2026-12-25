import csv
import io
from typing import Any, Dict, Iterable, Sequence

from fastapi import HTTPException, Response, status


def csv_safe(value: Any) -> str:
    text = "" if value is None else str(value)
    # Stop spreadsheet apps from evaluating user input as a formula.
    return "'" + text if text[:1] in ("=", "+", "-", "@", "\t", "\r") else text


def csv_response(rows: Iterable[Dict[str, Any]], columns: Sequence[str], filename: str) -> Response:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(columns)
    for row in rows:
        writer.writerow([csv_safe(row.get(c)) for c in columns])
    return Response(
        buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


def not_found(what: str) -> HTTPException:
    return HTTPException(status.HTTP_404_NOT_FOUND, f"{what} not found.")
