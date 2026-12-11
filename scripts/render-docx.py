#!/usr/bin/env python3
"""Render the SRS markdown into a docx with the same headings, lists and tables."""
from pathlib import Path
import re
from docx import Document
from docx.oxml.ns import qn
from docx.shared import Pt

root = Path(__file__).resolve().parents[1]
md = (root / "【晓艾】内容管理系统_需求规格说明书_V1.0.1.md").read_text(encoding="utf-8").replace("\r\n", "\n")
out = root / "【晓艾】内容管理系统_需求规格说明书_V1.0.1.docx"

doc = Document()
style = doc.styles["Normal"]
style.font.name = "Calibri"
style.font.size = Pt(11)
style.element.rPr.rFonts.set(qn("w:eastAsia"), "宋体")


def add_text(paragraph, text):
    parts = re.split(r"(\*\*[^*]+\*\*)", text)
    for part in parts:
        if part.startswith("**") and part.endswith("**"):
            run = paragraph.add_run(part[2:-2])
            run.bold = True
        else:
            paragraph.add_run(part)


lines = md.split("\n")
i = 0
while i < len(lines):
    line = lines[i]
    heading = re.match(r"^(#{1,4})\s+(.*)$", line)
    if heading:
        level = len(heading.group(1))
        doc.add_heading(heading.group(2).strip(), level=min(level, 4))
        i += 1
        continue
    if line.strip().startswith("|"):
        rows = []
        while i < len(lines) and lines[i].strip().startswith("|"):
            cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
            if not all(re.fullmatch(r":?-{3,}:?", c) for c in cells):
                rows.append(cells)
            i += 1
        if rows:
            width = max(len(r) for r in rows)
            table = doc.add_table(rows=len(rows), cols=width)
            table.style = "Table Grid"
            for r, row in enumerate(rows):
                for c in range(width):
                    table.rows[r].cells[c].text = row[c] if c < len(row) else ""
        continue
    item = re.match(r"^(\s*)(?:[-*]|\d+\.)\s+(.*)$", line)
    if item:
        while i < len(lines) and re.match(r"^(\s*)(?:[-*]|\d+\.)\s+(.*)$", lines[i]):
            match = re.match(r"^(\s*)(?:[-*]|\d+\.)\s+(.*)$", lines[i])
            depth = len(match.group(1)) // 2
            style_name = "List Number" if re.match(r"^\s*\d+\.", lines[i]) else "List Bullet"
            paragraph = doc.add_paragraph(style=style_name)
            if depth:
                paragraph.paragraph_format.left_indent = Pt(18 * depth)
            add_text(paragraph, match.group(2))
            i += 1
        continue
    if not line.strip():
        i += 1
        continue
    buf = [line.strip()]
    i += 1
    while i < len(lines) and lines[i].strip() and not re.match(r"^#{1,4}\s+", lines[i]) and not lines[i].strip().startswith("|") and not re.match(r"^\s*(?:[-*]|\d+\.)\s+", lines[i]):
        buf.append(lines[i].strip())
        i += 1
    paragraph = doc.add_paragraph()
    add_text(paragraph, "".join(buf))

doc.save(out)
print(f"docx saved {out.name}")
