import io

import pandas as pd
import pytest

from app.analyzer import AnalysisError, analyze_csv, analyze_file


def test_analyze_csv_reports_core_quality_issues():
    content = b"id,email,amount\n1,a@example.com,10\n2,,15\n2,,15\n3,c@example.com,bad\n"

    result = analyze_csv(content, "sample.csv")

    assert result["file"]["rows"] == 4
    assert result["summary"]["duplicate_rows"] == 1
    assert result["quality"]["overall"] < 100
    titles = {issue["title"] for issue in result["issues"]}
    assert "Duplicate rows detected" in titles
    assert "Possible personal data in email" in titles
    assert "Mixed formats in amount" in titles


def test_clean_csv_receives_high_score():
    content = b"id,category,amount\n1,A,10\n2,B,15\n3,A,20\n4,C,25\n"

    result = analyze_csv(content, "clean.csv")

    assert result["quality"]["overall"] >= 90
    assert result["summary"]["duplicate_rows"] == 0


def test_empty_upload_is_rejected():
    with pytest.raises(AnalysisError, match="empty"):
        analyze_csv(b"", "empty.csv")


def test_analyze_xlsx_uses_first_worksheet():
    workbook = io.BytesIO()
    with pd.ExcelWriter(workbook, engine="openpyxl") as writer:
        pd.DataFrame(
            {"id": [1, 2, 2], "category": ["A", "B", "B"], "amount": [10, 20, 20]}
        ).to_excel(writer, sheet_name="Orders", index=False)
        pd.DataFrame({"ignored": [1]}).to_excel(writer, sheet_name="Notes", index=False)

    result = analyze_file(workbook.getvalue(), "orders.xlsx")

    assert result["file"]["format"] == "XLSX"
    assert result["file"]["sheet_name"] == "Orders"
    assert result["file"]["rows"] == 3
    assert result["summary"]["duplicate_rows"] == 1
