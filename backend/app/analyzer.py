from __future__ import annotations

import io
import math
import re
from collections import Counter
from datetime import datetime, timezone
from typing import Any

import duckdb
import numpy as np
import pandas as pd


MAX_FILE_SIZE = 10 * 1024 * 1024
MAX_ROWS = 100_000
PREVIEW_ROWS = 8

EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
PHONE_PATTERN = re.compile(r"^(?:\+?\d[\d\s().-]{7,}\d)$")
PII_NAME_PATTERN = re.compile(
    r"(?:email|e_mail|phone|mobile|tel|telephone|ssn|passport|resident|"
    r"이메일|전화|휴대폰|주민|여권)",
    re.IGNORECASE,
)


class AnalysisError(ValueError):
    """Raised when an uploaded file cannot be analyzed safely."""


def _read_csv(content: bytes) -> tuple[pd.DataFrame, str]:
    if not content:
        raise AnalysisError("The uploaded file is empty.")
    if len(content) > MAX_FILE_SIZE:
        raise AnalysisError("File size exceeds the 10 MB limit.")

    errors: list[str] = []
    for encoding in ("utf-8-sig", "utf-8", "cp949"):
        try:
            frame = pd.read_csv(
                io.BytesIO(content),
                encoding=encoding,
                nrows=MAX_ROWS + 1,
                low_memory=False,
            )
            if len(frame) > MAX_ROWS:
                raise AnalysisError(f"The file has more than {MAX_ROWS:,} rows.")
            if frame.shape[1] == 0:
                raise AnalysisError("No columns were found in the CSV file.")
            return frame, encoding
        except UnicodeDecodeError as exc:
            errors.append(str(exc))
        except pd.errors.ParserError as exc:
            raise AnalysisError(f"CSV parsing failed: {exc}") from exc

    raise AnalysisError(
        "Could not decode the CSV. Please use UTF-8 or CP949 encoding. "
        + " ".join(errors[-1:])
    )


def _read_xlsx(content: bytes) -> tuple[pd.DataFrame, str]:
    if not content:
        raise AnalysisError("The uploaded file is empty.")
    if len(content) > MAX_FILE_SIZE:
        raise AnalysisError("File size exceeds the 10 MB limit.")

    try:
        workbook = pd.ExcelFile(io.BytesIO(content), engine="openpyxl")
        sheet_name = workbook.sheet_names[0]
        frame = pd.read_excel(
            workbook,
            sheet_name=sheet_name,
            nrows=MAX_ROWS + 1,
            engine="openpyxl",
        )
    except (ValueError, OSError, KeyError) as exc:
        raise AnalysisError(f"XLSX parsing failed: {exc}") from exc

    if len(frame) > MAX_ROWS:
        raise AnalysisError(f"The file has more than {MAX_ROWS:,} rows.")
    if frame.shape[1] == 0:
        raise AnalysisError("No columns were found in the first worksheet.")
    return frame, sheet_name


def _safe_value(value: Any) -> Any:
    if value is None or value is pd.NA:
        return None
    try:
        if bool(pd.isna(value)):
            return None
    except (TypeError, ValueError):
        pass
    if isinstance(value, (pd.Timestamp, datetime)):
        return value.isoformat()
    if isinstance(value, (np.integer,)):
        return int(value)
    if isinstance(value, (np.floating, float)):
        return None if not math.isfinite(float(value)) else round(float(value), 6)
    if isinstance(value, (np.bool_, bool)):
        return bool(value)
    return str(value)[:200]


def _infer_type(series: pd.Series) -> tuple[str, float]:
    non_null = series.dropna()
    if non_null.empty:
        return "empty", 1.0
    if pd.api.types.is_bool_dtype(series):
        return "boolean", 1.0
    if pd.api.types.is_numeric_dtype(series):
        return "numeric", 1.0
    if pd.api.types.is_datetime64_any_dtype(series):
        return "datetime", 1.0

    values = non_null.astype(str).str.strip()
    lowered = values.str.lower()
    boolean_ratio = lowered.isin({"true", "false", "yes", "no", "y", "n"}).mean()
    if boolean_ratio >= 0.9:
        return "boolean", float(boolean_ratio)

    numeric_ratio = pd.to_numeric(values.str.replace(",", "", regex=False), errors="coerce").notna().mean()
    if numeric_ratio >= 0.75:
        return "numeric", float(numeric_ratio)

    date_hint = values.str.contains(r"[-/:T]", regex=True).mean()
    if date_hint >= 0.7:
        parsed_dates = pd.to_datetime(values, errors="coerce", utc=True, format="mixed")
        date_ratio = parsed_dates.notna().mean()
        if date_ratio >= 0.85:
            return "datetime", float(date_ratio)

    return "text", 1.0


def _detect_pii(name: str, series: pd.Series) -> str | None:
    if PII_NAME_PATTERN.search(name):
        return "column name"
    samples = series.dropna().astype(str).str.strip().head(200)
    if len(samples) < 3:
        return None
    email_ratio = samples.map(lambda value: bool(EMAIL_PATTERN.match(value))).mean()
    if email_ratio >= 0.6:
        return "email pattern"
    phone_ratio = samples.map(
        lambda value: len(re.sub(r"\D", "", value)) >= 9 and bool(PHONE_PATTERN.match(value))
    ).mean()
    if phone_ratio >= 0.6:
        return "phone pattern"
    return None


def _column_profile(name: str, series: pd.Series, row_count: int) -> tuple[dict[str, Any], list[dict[str, Any]], int]:
    issues: list[dict[str, Any]] = []
    inferred_type, valid_ratio = _infer_type(series)
    missing_count = int(series.isna().sum())
    missing_rate = missing_count / row_count if row_count else 0.0
    unique_count = int(series.nunique(dropna=True))
    unique_rate = unique_count / max(row_count - missing_count, 1)
    outlier_count = 0

    if missing_rate >= 0.5:
        issues.append({
            "severity": "high",
            "category": "completeness",
            "column": name,
            "title": f"{name} is mostly missing",
            "description": f"{missing_rate:.1%} of values are null.",
            "affected_count": missing_count,
            "recommendation": "Confirm whether this field is required or remove it before downstream analysis.",
        })
    elif missing_rate >= 0.1:
        issues.append({
            "severity": "medium",
            "category": "completeness",
            "column": name,
            "title": f"Missing values in {name}",
            "description": f"{missing_rate:.1%} of values are null.",
            "affected_count": missing_count,
            "recommendation": "Define an imputation or exclusion rule and document it.",
        })

    if valid_ratio < 1.0:
        invalid_count = int(round((1 - valid_ratio) * max(row_count - missing_count, 0)))
        issues.append({
            "severity": "medium",
            "category": "validity",
            "column": name,
            "title": f"Mixed formats in {name}",
            "description": f"Most values look {inferred_type}, but {invalid_count:,} do not match that format.",
            "affected_count": invalid_count,
            "recommendation": f"Standardize this column as {inferred_type} before loading it downstream.",
        })

    if row_count >= 2 and unique_count == 1 and missing_count < row_count:
        issues.append({
            "severity": "low",
            "category": "consistency",
            "column": name,
            "title": f"{name} has one value",
            "description": "The column is constant and may not add analytical value.",
            "affected_count": row_count - missing_count,
            "recommendation": "Verify that the source export did not collapse this field.",
        })

    pii_reason = _detect_pii(name, series)
    if pii_reason:
        issues.append({
            "severity": "high",
            "category": "privacy",
            "column": name,
            "title": f"Possible personal data in {name}",
            "description": f"This field was flagged by its {pii_reason}.",
            "affected_count": row_count - missing_count,
            "recommendation": "Mask, hash, or remove this field before sharing the dataset.",
        })

    numeric_summary: dict[str, Any] | None = None
    if inferred_type == "numeric":
        numeric = pd.to_numeric(series.astype(str).str.replace(",", "", regex=False), errors="coerce").dropna()
        if not numeric.empty:
            q1, q3 = numeric.quantile([0.25, 0.75])
            iqr = q3 - q1
            if iqr > 0:
                outlier_count = int(((numeric < q1 - 1.5 * iqr) | (numeric > q3 + 1.5 * iqr)).sum())
            numeric_summary = {
                "min": _safe_value(numeric.min()),
                "max": _safe_value(numeric.max()),
                "mean": _safe_value(numeric.mean()),
                "median": _safe_value(numeric.median()),
            }
            if outlier_count / max(len(numeric), 1) >= 0.05:
                issues.append({
                    "severity": "medium",
                    "category": "validity",
                    "column": name,
                    "title": f"Potential outliers in {name}",
                    "description": f"{outlier_count:,} values fall outside 1.5x the interquartile range.",
                    "affected_count": outlier_count,
                    "recommendation": "Review these records against domain limits before removing them.",
                })

    top_values = [
        {"value": _safe_value(value), "count": int(count)}
        for value, count in series.dropna().value_counts().head(5).items()
    ]
    sample_values = [_safe_value(value) for value in series.dropna().drop_duplicates().head(3)]
    profile = {
        "name": name,
        "source_type": str(series.dtype),
        "inferred_type": inferred_type,
        "missing_count": missing_count,
        "missing_rate": round(missing_rate, 4),
        "unique_count": unique_count,
        "unique_rate": round(unique_rate, 4),
        "outlier_count": outlier_count,
        "sample_values": sample_values,
        "top_values": top_values,
        "numeric_summary": numeric_summary,
    }
    invalid_count = int(round((1 - valid_ratio) * max(row_count - missing_count, 0)))
    return profile, issues, invalid_count


def _analyze_frame(
    content: bytes,
    filename: str,
    frame: pd.DataFrame,
    file_format: str,
    encoding: str | None = None,
    sheet_name: str | None = None,
) -> dict[str, Any]:
    row_count, column_count = frame.shape
    if row_count == 0:
        raise AnalysisError("The file has headers but no data rows.")

    columns: list[dict[str, Any]] = []
    issues: list[dict[str, Any]] = []
    invalid_cells = 0
    for name in frame.columns:
        profile, column_issues, column_invalid = _column_profile(str(name), frame[name], row_count)
        columns.append(profile)
        issues.extend(column_issues)
        invalid_cells += column_invalid

    connection = duckdb.connect(":memory:")
    try:
        connection.register("dataset", frame)
        duplicate_count = int(
            connection.execute(
                """
                SELECT COALESCE(SUM(record_count - 1), 0)
                FROM (
                    SELECT *, COUNT(*) AS record_count
                    FROM dataset
                    GROUP BY ALL
                    HAVING COUNT(*) > 1
                )
                """
            ).fetchone()[0]
        )
    finally:
        connection.close()
    if duplicate_count:
        duplicate_rate = duplicate_count / row_count
        issues.append({
            "severity": "high" if duplicate_rate >= 0.1 else "medium",
            "category": "uniqueness",
            "column": None,
            "title": "Duplicate rows detected",
            "description": f"{duplicate_count:,} {'row is' if duplicate_count == 1 else 'rows are'} an exact duplicate.",
            "affected_count": duplicate_count,
            "recommendation": "Confirm the record key, then deduplicate before calculating metrics.",
        })

    unnamed = [str(name) for name in frame.columns if str(name).lower().startswith("unnamed:")]
    if unnamed:
        issues.append({
            "severity": "low",
            "category": "consistency",
            "column": ", ".join(unnamed),
            "title": "Unnamed columns detected",
            "description": "These columns may be leftover row indexes from an export.",
            "affected_count": len(unnamed),
            "recommendation": "Remove export indexes or give each field a descriptive name.",
        })

    total_cells = row_count * column_count
    missing_cells = int(frame.isna().sum().sum())
    completeness = 100 * (1 - missing_cells / max(total_cells, 1))
    uniqueness = 100 * (1 - duplicate_count / row_count)
    validity = 100 * (1 - invalid_cells / max(total_cells - missing_cells, 1))
    consistency_penalty = sum(
        8 if issue["severity"] == "high" else 4 if issue["severity"] == "medium" else 2
        for issue in issues
        if issue["category"] in {"consistency", "privacy"}
    )
    consistency = max(0.0, 100.0 - consistency_penalty)
    overall = round(0.35 * completeness + 0.25 * uniqueness + 0.25 * validity + 0.15 * consistency)
    severity_order = {"high": 0, "medium": 1, "low": 2}
    issues.sort(key=lambda item: (severity_order[item["severity"]], -item["affected_count"]))
    severity_counts = Counter(issue["severity"] for issue in issues)
    status = "Ready" if overall >= 90 and severity_counts["high"] == 0 else "Review" if overall >= 70 else "At risk"

    recommendations = list(dict.fromkeys(issue["recommendation"] for issue in issues))[:5]
    if not recommendations:
        recommendations = ["No material issues were detected. Document the schema before production use."]

    preview = [
        {str(key): _safe_value(value) for key, value in row.items()}
        for row in frame.head(PREVIEW_ROWS).to_dict(orient="records")
    ]

    return {
        "file": {
            "name": filename,
            "format": file_format,
            "size_bytes": len(content),
            "encoding": encoding,
            "sheet_name": sheet_name,
            "rows": row_count,
            "columns": column_count,
            "analyzed_at": datetime.now(timezone.utc).isoformat(),
        },
        "quality": {
            "overall": overall,
            "status": status,
            "dimensions": {
                "completeness": round(completeness),
                "uniqueness": round(uniqueness),
                "validity": round(validity),
                "consistency": round(consistency),
            },
        },
        "summary": {
            "missing_cells": missing_cells,
            "duplicate_rows": duplicate_count,
            "issue_count": len(issues),
            "severity_counts": {
                "high": severity_counts["high"],
                "medium": severity_counts["medium"],
                "low": severity_counts["low"],
            },
        },
        "issues": issues,
        "columns": columns,
        "preview": preview,
        "recommendations": recommendations,
    }


def analyze_csv(content: bytes, filename: str) -> dict[str, Any]:
    frame, encoding = _read_csv(content)
    return _analyze_frame(content, filename, frame, "CSV", encoding=encoding)


def analyze_file(content: bytes, filename: str) -> dict[str, Any]:
    lower_name = filename.lower()
    if lower_name.endswith(".csv"):
        return analyze_csv(content, filename)
    if lower_name.endswith(".xlsx"):
        frame, sheet_name = _read_xlsx(content)
        return _analyze_frame(content, filename, frame, "XLSX", sheet_name=sheet_name)
    raise AnalysisError("Only CSV and XLSX files are supported.")
