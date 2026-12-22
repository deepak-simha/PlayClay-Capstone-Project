"""Build qa/test-cases/manual-test-cases.xlsx from the manual CSV plus rows moved
from the automation CSV. Columns: ID, Module, Title, Requirements, Priority,
Preconditions, Steps, Expected, Test data, Blocked by. Wrapped text, frozen
header, filters. A second sheet keeps execution columns for recording results.

    python tools/build_manual_xlsx.py
"""
from __future__ import annotations

import csv
import sys
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

AUTOMATION = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AUTOMATION))
from utils.csv_cases import MOVED_TO_MANUAL, automation_rows, manual_rows  # noqa: E402

OUT = AUTOMATION.parent / "test-cases" / "manual-test-cases.xlsx"
DEFECTS = AUTOMATION.parent / "test-cases" / "defect-log.csv"

# Manual rows that cannot run yet, and why (qa-analysis.md "Pending items").
BLOCKED_BY = {
    "MT-008": "Needs an org with exactly 42 leads on staging (BA/QA data)",
    "MT-018": "DEF-003 status path not rendered",
    "MT-022": "DEF-013",
    "MT-031": "R20.AC2 needs ICP v2.0 config (developers)",
    "MT-045": "Bedrock access on the BFF (developers)",
    "MT-046": "Bedrock access; DEF-006",
    "MT-047": "Bedrock access (developers)",
    "MT-048": "Staged AI response in the BFF (developers)",
    "MT-049": "Bedrock access (developers)",
    "MT-050": "Bedrock access; DEF-012",
    "MT-051": "Bedrock access (developers)",
    "MT-052": "Bedrock access (developers)",
    "MT-053": "Bedrock access; DEF-007",
    "MT-054": "Bedrock access (developers)",
    "MT-055": "Bedrock access; DEF-006",
    "MT-056": "Bedrock access + BFF payload capture (developers)",
    "MT-057": "Bedrock access (developers)",
    "MT-058": "Bedrock access (developers)",
    "MT-059": "Bedrock access (developers); DEF-014 spec conflict",
    "MT-060": "Bedrock access (developers)",
    "MT-061": "Bedrock access (developers)",
    "MT-062": "Bedrock access + BFF logs (developers)",
    "MT-069": "Staging host for the BFF (Q18) and a load tool",
    "MT-070": "BFF log access on staging (Q18)",
    "MT-072": "Staging network capture (Q18)",
    "MT-074": "Bedrock access + BFF egress logs (developers)",
    "MT-075": "Staging + EU test lead (sponsor/BA)",
    "MT-079": "Q18: no BFF staging host or BFF deploy step",
    "TC-071": "Staged AI response in the BFF (developers)",
    "TC-073": "Staged AI response in the BFF (developers)",
    "TC-074": "Staged AI response in the BFF (developers)",
    "TC-076": "Bedrock access (developers)",
    "TC-094": "Bedrock access + BFF payload capture (developers)",
    "TC-096": "Bedrock access + BFF payload capture (developers)",
    "TC-107": "Bedrock access + BFF payload capture (developers)",
    "TC-108": "Bedrock access + BFF payload capture (developers)",
}
COLS = ["ID", "Module", "Title", "Requirements", "Priority", "Preconditions", "Steps", "Expected", "Test data",
        "Blocked by"]
WIDTHS = [10, 18, 36, 18, 9, 34, 60, 60, 34, 30]
EXEC_COLS = ["ID", "Title", "Environment", "Actual Result", "Status", "Executed By", "Execution Date",
             "Defect ID", "Comments"]


def _rows() -> list[list[str]]:
    out = []
    for mid, r in manual_rows().items():
        out.append([mid, r["Module"], r["Test Scenario"], f"{r['Requirement']} ({r['User Story']})", r["Priority"],
                    r["Preconditions"], r["Test Steps"], r["Expected Result"], r["Test Data"],
                    BLOCKED_BY.get(mid, "")])
    autos = automation_rows()
    for tc, reason in MOVED_TO_MANUAL.items():
        r = autos[tc]
        out.append([tc, f"{r['Category']} (moved from automation)", r["Test Scenario"],
                    f"{r['Requirement']} ({r['User Story']})", r["Priority"], r["Preconditions"], r["Test Steps"],
                    r["Expected Result"], r["Test Data"], BLOCKED_BY.get(tc, "") or f"Moved: {reason}"])
    return out


def _sheet(ws, header: list[str], rows: list[list[str]], widths: list[int]) -> None:
    ws.append(header)
    for row in rows:
        ws.append(row)
    fill = PatternFill("solid", fgColor="002D56")
    for c in ws[1]:
        c.font = Font(bold=True, color="FFFFFF")
        c.fill = fill
        c.alignment = Alignment(vertical="center", wrap_text=True)
    for row in ws.iter_rows(min_row=2):
        for c in row:
            c.alignment = Alignment(vertical="top", wrap_text=True)
    for i, w in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions


def main() -> None:
    rows = _rows()
    wb = Workbook()
    ws = wb.active
    ws.title = "Manual test cases"
    _sheet(ws, COLS, rows, WIDTHS)
    ex = wb.create_sheet("Execution")
    _sheet(ex, EXEC_COLS, [[r[0], r[2], "staging / dev", "", "Not Run", "", "", "", ""] for r in rows],
           [10, 40, 14, 50, 10, 16, 14, 10, 30])
    if DEFECTS.exists():
        with open(DEFECTS, encoding="utf-8", newline="") as fh:
            reader = list(csv.reader(fh))
        dw = wb.create_sheet("Defects")
        _sheet(dw, reader[0], reader[1:], [9, 40, 18, 18, 12, 40, 40, 40, 14, 8, 12])
    wb.save(OUT)
    print(f"{OUT.name}: {len(rows)} rows ({len(manual_rows())} manual + {len(MOVED_TO_MANUAL)} moved)")


if __name__ == "__main__":
    main()
