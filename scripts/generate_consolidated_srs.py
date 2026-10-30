"""
Complete Consolidated SRS Generator for LabReportHub
Generates:
  1. LabReportHub_Consolidated_SRS.md
  2. LabReportHub_Consolidated_SRS_print.html
  3. LabReportHub_Consolidated_SRS.pdf (via Puppeteer, exactly 15 pages)
  4. LabReportHub_Consolidated_SRS.docx (via python-docx)
  5. Copies to documentation/ folder
  6. Visual verification images in pdf_pages_consolidated/
"""

import os
import sys

WORKSPACE_DIR = r"f:\Code\LabReportHub"
if WORKSPACE_DIR not in sys.path:
    sys.path.insert(0, WORKSPACE_DIR)

import json
import shutil
import subprocess
import pypdfium2 as pdfium
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

from scripts.consolidated_srs_data import PAGES_DATA

MD_PATH = os.path.join(WORKSPACE_DIR, "LabReportHub_Consolidated_SRS.md")
HTML_PATH = os.path.join(WORKSPACE_DIR, "LabReportHub_Consolidated_SRS_print.html")
PDF_PATH = os.path.join(WORKSPACE_DIR, "LabReportHub_Consolidated_SRS.pdf")
DOCX_PATH = os.path.join(WORKSPACE_DIR, "LabReportHub_Consolidated_SRS.docx")
DOC_DIR = os.path.join(WORKSPACE_DIR, "documentation")
INSPECT_DIR = os.path.join(WORKSPACE_DIR, "pdf_pages_consolidated")

os.makedirs(DOC_DIR, exist_ok=True)
os.makedirs(INSPECT_DIR, exist_ok=True)


# ==============================================================================
# 1. MARKDOWN EXPORTER
# ==============================================================================
def export_markdown():
    print(f"Generating Markdown specification: {MD_PATH}")
    lines = []
    lines.append("# LabReportHub – Medical Test Report Management and Comparison System")
    lines.append("## Consolidated Software Requirements Specification (SRS) — Version 1.0")
    lines.append("**Document Version:** 1.0  ")
    lines.append("**Preparation Date:** October 2026  ")
    lines.append("**Classification:** Academic Software Engineering Project  ")
    lines.append("**Standard Framework:** In accordance with ISO/IEC/IEEE 29148:2018 principles  ")
    lines.append("**Integration:** Requirements Elicitation, Requirements Analysis, and System Specification in a Single Document  ")
    lines.append("\n---\n")

    for p in PAGES_DATA:
        p_num = p["page_num"]
        lines.append(f"\n<!-- ========================================== PAGE {p_num} ========================================== -->\n")
        lines.append(f"# [PAGE {p_num}] {p['title']}\n")

        if p.get("type") == "title_page":
            c = p["content"]
            lines.append(f"## {c['discipline']}\n")
            lines.append(f"# {c['main_title']}")
            lines.append(f"### {c['subtitle']}\n")
            lines.append(f"**{c['edition']}**  ")
            lines.append(f"*{c['edition_desc']}*\n")
            lines.append("### Academic Project Metadata")
            for k, v in c["academic_meta"]:
                lines.append(f"- **{k}:** {v}")
            lines.append("\n### Demonstration Baseline Patient Profile")
            dp = c["demo_profile"]
            for k, v in dp["fields"]:
                lines.append(f"- **{k}:** {v}")
            lines.append(f"\n> **Notice:** {c['disclaimer']}\n")

        elif "sections" in p:
            for s in p["sections"]:
                lines.append(f"## {s['heading']}\n")
                if "paragraphs" in s:
                    for para in s["paragraphs"]:
                        lines.append(f"{para}\n")
                if "toc" in s:
                    for item, page in s["toc"]:
                        lines.append(f"- **{item}** ........................................................................ *{page}*")
                    lines.append("")
                if "diagram" in s:
                    lines.append("```text")
                    lines.append(s["diagram"].strip())
                    lines.append("```\n")
                if "use_cases" in s:
                    for uc_title, uc_desc in s["use_cases"]:
                        lines.append(f"### {uc_title}")
                        lines.append(f"{uc_desc}\n")
                if "table" in s:
                    t = s["table"]
                    lines.append(f"**{t['caption']}**\n")
                    lines.append("| " + " | ".join(t["headers"]) + " |")
                    lines.append("| " + " | ".join(["---"] * len(t["headers"])) + " |")
                    for row in t["rows"]:
                        clean_row = [cell.replace("|", "\\|") for cell in row]
                        lines.append("| " + " | ".join(clean_row) + " |")
                    lines.append("")

    with open(MD_PATH, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print(f"Markdown successfully saved ({len(lines)} lines).")


# ==============================================================================
# 2. HTML PRINT TEMPLATE GENERATOR
# ==============================================================================
def export_html():
    print(f"Generating HTML print template: {HTML_PATH}")
    html_parts = []

    html_parts.append("""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>LabReportHub - Consolidated Software Requirements Specification</title>
<style>
  @page {
    size: A4 portrait;
    margin: 0;
  }
  *, *::before, *::after {
    box-sizing: border-box;
  }
  body {
    margin: 0;
    padding: 0;
    background-color: #555;
    font-family: "Times New Roman", Times, Georgia, serif;
    color: #111;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  /* Single Page Box - Exactly A4 Height & Width */
  .page-box {
    width: 210mm;
    height: 297mm;
    margin: 0 auto;
    background: #fff;
    position: relative;
    page-break-after: always;
    page-break-inside: avoid;
    overflow: hidden;
    padding: 14mm 16mm 14mm 16mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  /* Running Header: ONLY "LabReportHub | Software Requirements Specification" */
  .page-header {
    height: 6mm;
    border-bottom: 0.8px solid #222;
    display: flex;
    justify-content: flex-end;
    align-items: center;
    font-size: 8.2pt;
    color: #333;
    font-style: italic;
    margin-bottom: 3mm;
    flex-shrink: 0;
  }
  .page-header .brand {
    font-weight: normal;
  }

  /* Running Footer: ONLY "Page X of 15" */
  .page-footer {
    height: 6mm;
    border-top: 0.8px solid #444;
    display: flex;
    justify-content: center;
    align-items: center;
    font-size: 8.2pt;
    color: #333;
    margin-top: 2.5mm;
    flex-shrink: 0;
  }
  .page-footer .page-num {
    font-weight: bold;
  }

  /* Main Content Area */
  .page-content {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
    overflow: hidden;
  }

  /* Typography */
  h1.page-title {
    font-size: 13.0pt;
    font-weight: bold;
    color: #111;
    margin: 0 0 2.5mm 0;
    text-transform: uppercase;
    letter-spacing: 0.02em;
    border-bottom: 0.8px solid #888;
    padding-bottom: 1.2mm;
  }
  h2.sec-title {
    font-size: 9.6pt;
    font-weight: bold;
    color: #111;
    margin: 2.0mm 0 1.0mm 0;
    letter-spacing: -0.01em;
  }
  p {
    font-size: 8.3pt;
    line-height: 1.25;
    margin: 0 0 1.6mm 0;
    text-align: justify;
    color: #1a1a1a;
  }
  p.compact {
    font-size: 7.9pt;
    line-height: 1.18;
    margin: 0 0 1.0mm 0;
  }

  /* Tables */
  table.data-table {
    width: 100%;
    border-collapse: collapse;
    margin: 1.2mm 0 1.8mm 0;
    font-size: 7.2pt;
    line-height: 1.16;
  }
  table.data-table th, table.data-table td {
    border: 0.8px solid #555;
    padding: 2.0px 3.2px;
    vertical-align: top;
  }
  table.data-table th {
    background-color: #eaeaea;
    font-weight: bold;
    color: #000;
    text-align: left;
  }
  table.data-table tr:nth-child(even) td {
    background-color: #fafafa;
  }
  .table-caption {
    font-size: 7.6pt;
    font-weight: bold;
    color: #222;
    margin: 1.2mm 0 0.8mm 0;
    font-style: italic;
  }

  /* Page-specific density tuning */
  .page-4 table.data-table {
    font-size: 7.0pt;
    line-height: 1.14;
    margin: 1.0mm 0 1.2mm 0;
  }
  .page-4 table.data-table th, .page-4 table.data-table td {
    padding: 1.8px 3px;
  }

  .page-5 table.data-table {
    font-size: 6.9pt;
    line-height: 1.12;
    margin: 1.0mm 0 1.2mm 0;
  }
  .page-5 table.data-table th, .page-5 table.data-table td {
    padding: 1.5px 3px;
  }
  .page-5 p {
    font-size: 8.0pt;
    line-height: 1.20;
    margin: 0 0 1.2mm 0;
  }

  .page-7 table.data-table {
    font-size: 7.0pt;
    line-height: 1.14;
    margin: 1.0mm 0 1.2mm 0;
  }
  .page-7 table.data-table th, .page-7 table.data-table td {
    padding: 1.8px 3px;
  }
  .page-7 p {
    font-size: 8.1pt;
    line-height: 1.22;
    margin: 0 0 1.2mm 0;
  }

  .page-10 table.data-table, .page-11 table.data-table {
    font-size: 7.0pt;
    line-height: 1.14;
    margin: 1.0mm 0 1.2mm 0;
  }
  .page-10 table.data-table th, .page-10 table.data-table td,
  .page-11 table.data-table th, .page-11 table.data-table td {
    padding: 1.6px 3px;
  }

  .page-12 table.data-table {
    font-size: 6.7pt;
    line-height: 1.11;
    margin: 0.8mm 0 1.2mm 0;
  }
  .page-12 table.data-table th, .page-12 table.data-table td {
    padding: 1.4px 2.8px;
  }
  .page-12 p {
    font-size: 7.8pt;
    line-height: 1.16;
    margin: 0 0 1.0mm 0;
  }

  .page-13 table.data-table {
    font-size: 6.8pt;
    line-height: 1.12;
    margin: 0.8mm 0 1.2mm 0;
  }
  .page-13 table.data-table th, .page-13 table.data-table td {
    padding: 1.5px 3px;
  }
  .page-13 pre.diagram {
    font-family: "Courier New", Courier, monospace;
    font-size: 5.5pt;
    line-height: 1.04;
    background: #f8f8f9;
    border: 0.8px solid #666;
    padding: 2.5px 5px;
    margin: 0.8mm 0;
    white-space: pre;
    color: #000;
  }
  .page-13 p {
    font-size: 7.9pt;
    line-height: 1.18;
    margin: 0 0 1.0mm 0;
  }

  .page-15 .uc-box {
    margin-bottom: 1.0mm;
    font-size: 7.1pt;
    line-height: 1.13;
    padding: 1.5px 4px;
    background: #fafaf8;
    border-left: 2.5px solid #333;
  }
  .page-15 table.data-table {
    font-size: 6.7pt;
    line-height: 1.11;
    margin: 0.8mm 0 1.2mm 0;
  }
  .page-15 table.data-table th, .page-15 table.data-table td {
    padding: 1.4px 2.8px;
  }
  .page-15 p {
    font-size: 7.7pt;
    line-height: 1.16;
    margin: 0 0 1.0mm 0;
  }

  /* TOC Layout */
  .toc-container {
    margin: 2mm 0 3mm 0;
    border: 0.8px solid #777;
    padding: 3mm 4mm;
    background: #fafaf8;
  }
  .toc-item {
    display: flex;
    justify-content: space-between;
    font-size: 7.9pt;
    line-height: 1.28;
    border-bottom: 0.5px dotted #ccc;
    padding: 1.2px 0;
  }
  .toc-item:last-child {
    border-bottom: none;
  }
  .toc-item .title {
    font-weight: 500;
  }
  .toc-item .page-no {
    font-weight: bold;
    color: #222;
  }

  /* Title Page Specifics */
  .title-page-container {
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    text-align: center;
    padding: 4mm 0 2mm 0;
  }
  .title-header-tag {
    font-size: 10.5pt;
    font-weight: bold;
    color: #555;
    letter-spacing: 0.08em;
  }
  .title-main-block h1 {
    font-size: 26pt;
    font-weight: bold;
    margin: 3mm 0 1mm 0;
    letter-spacing: -0.02em;
    color: #111315;
  }
  .title-main-block h2 {
    font-size: 13.5pt;
    font-weight: normal;
    margin: 0 0 2mm 0;
    color: #444;
  }
  .title-main-block .edition-badge {
    font-size: 11pt;
    font-weight: bold;
    color: #111;
    background: #f0f0f0;
    border: 1px solid #aaa;
    display: inline-block;
    padding: 3px 12px;
    margin-top: 2mm;
    letter-spacing: 0.05em;
  }
  .title-main-block .edition-desc {
    font-size: 8.8pt;
    font-style: italic;
    color: #555;
    margin-top: 1.5mm;
  }

  .meta-grid {
    margin: 3mm auto;
    width: 96%;
    border-collapse: collapse;
    text-align: left;
    font-size: 8.2pt;
    line-height: 1.24;
  }
  .meta-grid td {
    padding: 2.2px 5px;
    border-bottom: 0.5px solid #ddd;
  }
  .meta-grid td.label {
    font-weight: bold;
    color: #222;
    width: 32%;
    border-right: 0.8px solid #ccc;
    background: #f9f9f9;
  }

  .demo-profile-box {
    margin: 2mm auto;
    width: 96%;
    border: 1px solid #888;
    background: #fbfbfb;
    padding: 2.5mm 4mm;
    text-align: left;
    font-size: 8.0pt;
    line-height: 1.22;
  }
  .demo-profile-box .box-title {
    font-weight: bold;
    font-size: 8.4pt;
    border-bottom: 0.6px solid #aaa;
    padding-bottom: 1mm;
    margin-bottom: 1.5mm;
    color: #111;
  }

  .disclaimer-box {
    background: #f5f5f5;
    border-left: 3.5px solid #222;
    padding: 2.5mm 4mm;
    font-size: 7.2pt;
    line-height: 1.2;
    text-align: justify;
    color: #333;
  }
</style>
</head>
<body>
""")

    for p in PAGES_DATA:
        p_num = p["page_num"]
        p_type = p.get("type", "standard")
        p_cls = f"page-box page-{p_num}"

        html_parts.append(f'<div class="{p_cls}">')

        if p_type == "title_page":
            c = p["content"]
            html_parts.append('  <div class="title-page-container">')
            html_parts.append(f'    <div class="title-header-tag">{c["discipline"]}</div>')
            html_parts.append('    <div class="title-main-block">')
            html_parts.append(f'      <h1>{c["main_title"]}</h1>')
            html_parts.append(f'      <h2>{c["subtitle"]}</h2>')
            html_parts.append(f'      <div class="edition-badge">{c["edition"]}</div>')
            html_parts.append(f'      <div class="edition-desc">{c["edition_desc"]}</div>')
            html_parts.append('    </div>')

            html_parts.append('    <table class="meta-grid">')
            for lbl, val in c["academic_meta"]:
                html_parts.append(f'      <tr><td class="label">{lbl}</td><td>{val}</td></tr>')
            html_parts.append('    </table>')

            dp = c["demo_profile"]
            html_parts.append('    <div class="demo-profile-box">')
            html_parts.append(f'      <div class="box-title">{dp["title"]}</div>')
            for f_lbl, f_val in dp["fields"]:
                html_parts.append(f'      <div><strong>{f_lbl}:</strong> {f_val}</div>')
            html_parts.append('    </div>')

            html_parts.append(f'    <div class="disclaimer-box"><strong>NOTICE:</strong> {c["disclaimer"]}</div>')
            html_parts.append('  </div>')

        else:
            # Header: ONLY "LabReportHub | Software Requirements Specification"
            html_parts.append('  <div class="page-header">')
            html_parts.append('    <span class="brand">LabReportHub | Software Requirements Specification</span>')
            html_parts.append('  </div>')

            html_parts.append('  <div class="page-content">')
            html_parts.append(f'    <h1 class="page-title">{p["title"]}</h1>')

            if "sections" in p:
                for s in p["sections"]:
                    html_parts.append(f'    <h2 class="sec-title">{s["heading"]}</h2>')
                    
                    if "paragraphs" in s:
                        for para in s["paragraphs"]:
                            p_cls = "compact" if p_num in [4, 5, 7, 10, 11, 12, 14, 15] else ""
                            html_parts.append(f'    <p class="{p_cls}">{para}</p>')

                    if "toc" in s:
                        html_parts.append('    <div class="toc-container">')
                        for item, pg in s["toc"]:
                            html_parts.append(f'      <div class="toc-item"><span class="title">{item}</span><span class="page-no">{pg}</span></div>')
                        html_parts.append('    </div>')

                    if "diagram" in s:
                        html_parts.append(f'    <pre class="diagram">{s["diagram"].strip()}</pre>')

                    if "use_cases" in s:
                        for uc_title, uc_desc in s["use_cases"]:
                            html_parts.append('    <div class="uc-box">')
                            html_parts.append(f'      <span class="uc-title">{uc_title}:</span> {uc_desc}')
                            html_parts.append('    </div>')

                    if "table" in s:
                        t = s["table"]
                        html_parts.append(f'    <div class="table-caption">{t["caption"]}</div>')
                        html_parts.append('    <table class="data-table">')
                        html_parts.append('      <thead><tr>')
                        for h in t["headers"]:
                            html_parts.append(f'        <th>{h}</th>')
                        html_parts.append('      </tr></thead><tbody>')
                        for row in t["rows"]:
                            html_parts.append('      <tr>')
                            for cell in row:
                                html_parts.append(f'        <td>{cell}</td>')
                            html_parts.append('      </tr>')
                        html_parts.append('    </tbody></table>')

            html_parts.append('  </div>')

            # Footer: ONLY "Page X of 15"
            html_parts.append('  <div class="page-footer">')
            html_parts.append(f'    <span class="page-num">Page {p_num} of 15</span>')
            html_parts.append('  </div>')

        html_parts.append('</div>')

    html_parts.append("""
</body>
</html>
""")

    with open(HTML_PATH, "w", encoding="utf-8") as f:
        f.write("\n".join(html_parts))
    print(f"HTML print template successfully written to: {HTML_PATH}")


# ==============================================================================
# 3. PUPPETEER PDF RENDERER (CREATING LabReportHub_Consolidated_SRS.pdf)
# ==============================================================================
def render_pdf_with_puppeteer():
    temp_pdf = os.path.join(WORKSPACE_DIR, "scripts", "temp_consolidated_srs.pdf")
    print(f"Launching Puppeteer to render Consolidated PDF: {temp_pdf}")
    html_url = HTML_PATH.replace('\\', '/')
    pdf_dest = temp_pdf.replace('\\', '/')
    node_script_content = f"""
    import puppeteer from 'puppeteer';

    async function run() {{
      const browser = await puppeteer.launch({{
        headless: true,
        executablePath: "C:\\\\Program Files\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe",
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-gpu',
          '--font-render-hinting=medium'
        ]
      }});

      const page = await browser.newPage();
      await page.setViewport({{ width: 1200, height: 1600, deviceScaleFactor: 2 }});
      
      const fileUrl = "file:///{html_url}";
      console.log('Navigating to:', fileUrl);
      await page.goto(fileUrl, {{ waitUntil: ['load', 'networkidle0'], timeout: 60000 }});

      await new Promise(r => setTimeout(r, 1500));

      console.log('Printing PDF to:', "{pdf_dest}");
      await page.pdf({{
        path: "{pdf_dest}",
        format: 'A4',
        landscape: false,
        printBackground: true,
        margin: {{ top: 0, bottom: 0, left: 0, right: 0 }}
      }});

      await browser.close();
      console.log('Puppeteer PDF export completed successfully.');
    }}

    run().catch(err => {{
      console.error('Puppeteer error:', err);
      process.exit(1);
    }});
    """

    script_path = os.path.join(WORKSPACE_DIR, "scripts", "render_consolidated_puppeteer.js")
    with open(script_path, "w", encoding="utf-8") as f:
        f.write(node_script_content)

    res = subprocess.run(["node", script_path], capture_output=True, text=True)
    print("Puppeteer stdout:", res.stdout)
    if res.stderr:
        print("Puppeteer stderr:", res.stderr)
    if res.returncode != 0:
        raise RuntimeError("Puppeteer PDF generation failed!")

    # Save to root LabReportHub_Consolidated_SRS.pdf
    try:
        shutil.copyfile(temp_pdf, PDF_PATH)
        print(f"Consolidated PDF saved to: {PDF_PATH}")
    except Exception as e:
        print(f"Notice: Root PDF copy error: {e}")

    # Copy to documentation/LabReportHub_Consolidated_SRS.pdf
    doc_pdf_dest = os.path.join(DOC_DIR, "LabReportHub_Consolidated_SRS.pdf")
    shutil.copyfile(temp_pdf, doc_pdf_dest)
    print(f"Consolidated PDF also saved to: {doc_pdf_dest}")


# ==============================================================================
# 4. WORD DOCX EXPORTER (CREATING LabReportHub_Consolidated_SRS.docx)
# ==============================================================================
def set_cell_background(cell, fill_hex):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    tcPr.append(shd)

def set_cell_margins(cell, top=100, bottom=100, left=150, right=150):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = parse_xml(f'<w:tcMar {nsdecls("w")}><w:top w:w="{top}" w:type="dxa"/><w:bottom w:w="{bottom}" w:type="dxa"/><w:left w:w="{left}" w:type="dxa"/><w:right w:w="{right}" w:type="dxa"/></w:tcMar>')
    tcPr.append(tcMar)

def set_table_borders(table, color="777777", sz="4", val="single"):
    tblPr = table._tbl.tblPr
    borders = parse_xml(f'<w:tblBorders {nsdecls("w")}><w:top w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/><w:left w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/><w:bottom w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/><w:right w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/><w:insideH w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/><w:insideV w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/></w:tblBorders>')
    tblPr.append(borders)

def add_field(p, text):
    run = p.add_run()
    r = run._r
    fldChar1 = parse_xml(r'<w:fldChar %s w:fldCharType="begin"/>' % nsdecls('w'))
    instrText = parse_xml(r'<w:instrText %s xml:space="preserve"> %s </w:instrText>' % (nsdecls('w'), text))
    fldChar2 = parse_xml(r'<w:fldChar %s w:fldCharType="separate"/>' % nsdecls('w'))
    fldChar3 = parse_xml(r'<w:fldChar %s w:fldCharType="end"/>' % nsdecls('w'))
    r.append(fldChar1)
    r.append(instrText)
    r.append(fldChar2)
    r.append(fldChar3)

def export_docx():
    print(f"Generating Word document: {DOCX_PATH}")
    doc = Document()

    # Configure A4 Portrait and Margins
    for sec in doc.sections:
        sec.page_width = Inches(8.27)
        sec.page_height = Inches(11.69)
        sec.top_margin = Inches(0.75)
        sec.bottom_margin = Inches(0.75)
        sec.left_margin = Inches(0.75)
        sec.right_margin = Inches(0.75)
        sec.different_first_page_header_footer = True
        
        # Configure Header: ONLY "LabReportHub | Software Requirements Specification"
        header = sec.header
        hp = header.paragraphs[0]
        hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        hrun = hp.add_run("LabReportHub | Software Requirements Specification")
        hrun.font.name = "Times New Roman"
        hrun.font.size = Pt(8.5)
        hrun.font.color.rgb = RGBColor(90, 90, 90)

        # Configure Footer: ONLY "Page X of 15"
        footer = sec.footer
        fp = footer.paragraphs[0]
        fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        frun1 = fp.add_run("Page ")
        frun1.font.name = "Times New Roman"
        frun1.font.size = Pt(8.5)
        frun1.font.color.rgb = RGBColor(90, 90, 90)
        add_field(fp, "PAGE")
        frun2 = fp.add_run(" of ")
        frun2.font.name = "Times New Roman"
        frun2.font.size = Pt(8.5)
        frun2.font.color.rgb = RGBColor(90, 90, 90)
        add_field(fp, "NUMPAGES")

    # Document Styles
    style_normal = doc.styles['Normal']
    font_normal = style_normal.font
    font_normal.name = 'Times New Roman'
    font_normal.size = Pt(10)
    font_normal.color.rgb = RGBColor(20, 20, 20)

    for i, p in enumerate(PAGES_DATA):
        if i > 0:
            doc.add_page_break()

        p_num = p["page_num"]
        p_type = p.get("type", "standard")

        if p_type == "title_page":
            c = p["content"]
            
            p_ref = doc.add_paragraph()
            p_ref.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r_ref = p_ref.add_run(c["discipline"])
            r_ref.font.name = "Times New Roman"
            r_ref.font.size = Pt(11)
            r_ref.font.bold = True
            r_ref.font.color.rgb = RGBColor(80, 80, 80)
            p_ref.paragraph_format.space_before = Pt(20)
            p_ref.paragraph_format.space_after = Pt(15)

            p_title = doc.add_paragraph()
            p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r_title = p_title.add_run(c["main_title"])
            r_title.font.name = "Times New Roman"
            r_title.font.size = Pt(26)
            r_title.font.bold = True
            r_title.font.color.rgb = RGBColor(17, 19, 21)
            p_title.paragraph_format.space_after = Pt(4)

            p_sub = doc.add_paragraph()
            p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r_sub = p_sub.add_run(c["subtitle"])
            r_sub.font.name = "Times New Roman"
            r_sub.font.size = Pt(14)
            r_sub.font.bold = True
            r_sub.font.color.rgb = RGBColor(60, 60, 60)
            p_sub.paragraph_format.space_after = Pt(12)

            p_ed = doc.add_paragraph()
            p_ed.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r_ed = p_ed.add_run(c["edition"])
            r_ed.font.name = "Times New Roman"
            r_ed.font.size = Pt(11)
            r_ed.font.bold = True
            r_ed.font.color.rgb = RGBColor(20, 20, 20)
            p_ed.paragraph_format.space_after = Pt(18)

            # Metadata Table
            table_meta = doc.add_table(rows=len(c["academic_meta"]), cols=2)
            table_meta.alignment = WD_TABLE_ALIGNMENT.CENTER
            for idx, (lbl, val) in enumerate(c["academic_meta"]):
                cell_lbl = table_meta.cell(idx, 0)
                cell_val = table_meta.cell(idx, 1)
                cell_lbl.width = Inches(2.6)
                cell_val.width = Inches(4.2)
                
                p_l = cell_lbl.paragraphs[0]
                r_l = p_l.add_run(lbl + ":")
                r_l.font.name = "Times New Roman"
                r_l.font.bold = True
                r_l.font.size = Pt(9.0)
                
                p_v = cell_val.paragraphs[0]
                r_v = p_v.add_run(val)
                r_v.font.name = "Times New Roman"
                r_v.font.size = Pt(9.0)
                
                set_cell_background(cell_lbl, "F5F5F5")
                set_cell_margins(cell_lbl, 40, 40, 80, 80)
                set_cell_margins(cell_val, 40, 40, 80, 80)

            # Demo Profile Box
            p_dp_title = doc.add_paragraph()
            p_dp_title.paragraph_format.space_before = Pt(14)
            p_dp_title.paragraph_format.space_after = Pt(4)
            r_dp_t = p_dp_title.add_run("Demonstration Baseline Patient Context")
            r_dp_t.font.name = "Times New Roman"
            r_dp_t.font.bold = True
            r_dp_t.font.size = Pt(10)

            dp = c["demo_profile"]
            table_dp = doc.add_table(rows=len(dp["fields"]), cols=2)
            table_dp.alignment = WD_TABLE_ALIGNMENT.CENTER
            for idx, (f_l, f_v) in enumerate(dp["fields"]):
                c_l = table_dp.cell(idx, 0)
                c_v = table_dp.cell(idx, 1)
                c_l.width = Inches(2.2)
                c_v.width = Inches(4.6)
                p_dl = c_l.paragraphs[0]
                r_dl = p_dl.add_run(f_l + ":")
                r_dl.font.name = "Times New Roman"
                r_dl.font.bold = True
                r_dl.font.size = Pt(8.5)
                p_dv = c_v.paragraphs[0]
                r_dv = p_dv.add_run(f_v)
                r_dv.font.name = "Times New Roman"
                r_dv.font.size = Pt(8.5)
                set_cell_margins(c_l, 30, 30, 60, 60)
                set_cell_margins(c_v, 30, 30, 60, 60)

            # Disclaimer
            p_disc = doc.add_paragraph()
            p_disc.paragraph_format.space_before = Pt(14)
            r_disc_lbl = p_disc.add_run("NOTICE: ")
            r_disc_lbl.font.name = "Times New Roman"
            r_disc_lbl.font.bold = True
            r_disc_lbl.font.size = Pt(8)
            r_disc_lbl.font.color.rgb = RGBColor(90, 90, 90)
            r_disc = p_disc.add_run(c["disclaimer"])
            r_disc.font.name = "Times New Roman"
            r_disc.font.size = Pt(8)
            r_disc.font.color.rgb = RGBColor(90, 90, 90)

        else:
            # Standard Section Page
            p_h1 = doc.add_paragraph()
            p_h1.paragraph_format.space_before = Pt(0)
            p_h1.paragraph_format.space_after = Pt(8)
            r_h1 = p_h1.add_run(f"{p['title']}")
            r_h1.font.name = "Times New Roman"
            r_h1.font.size = Pt(14)
            r_h1.font.bold = True
            r_h1.font.color.rgb = RGBColor(17, 19, 21)

            if "sections" in p:
                for s in p["sections"]:
                    p_h2 = doc.add_paragraph()
                    p_h2.paragraph_format.space_before = Pt(6)
                    p_h2.paragraph_format.space_after = Pt(3)
                    r_h2 = p_h2.add_run(s["heading"])
                    r_h2.font.name = "Times New Roman"
                    r_h2.font.size = Pt(11)
                    r_h2.font.bold = True
                    r_h2.font.color.rgb = RGBColor(40, 40, 40)

                    if "paragraphs" in s:
                        for para in s["paragraphs"]:
                            p_para = doc.add_paragraph()
                            p_para.paragraph_format.line_spacing = 1.15
                            p_para.paragraph_format.space_after = Pt(4)
                            r_p = p_para.add_run(para)
                            r_p.font.name = "Times New Roman"
                            r_p.font.size = Pt(9.5)

                    if "toc" in s:
                        table_toc = doc.add_table(rows=len(s["toc"]), cols=2)
                        table_toc.alignment = WD_TABLE_ALIGNMENT.CENTER
                        for t_idx, (t_name, t_pg) in enumerate(s["toc"]):
                            c_n = table_toc.cell(t_idx, 0)
                            c_p = table_toc.cell(t_idx, 1)
                            c_n.width = Inches(5.8)
                            c_p.width = Inches(1.0)
                            pn = c_n.paragraphs[0]
                            rn = pn.add_run(t_name)
                            rn.font.name = "Times New Roman"
                            rn.font.size = Pt(8.5)
                            pp = c_p.paragraphs[0]
                            pp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
                            rp = pp.add_run(t_pg)
                            rp.font.name = "Times New Roman"
                            rp.font.bold = True
                            rp.font.size = Pt(8.5)
                            set_cell_margins(c_n, 20, 20, 40, 40)
                            set_cell_margins(c_p, 20, 20, 40, 40)

                    if "diagram" in s:
                        p_diag = doc.add_paragraph()
                        p_diag.paragraph_format.line_spacing = 1.0
                        p_diag.paragraph_format.space_before = Pt(4)
                        p_diag.paragraph_format.space_after = Pt(4)
                        r_d = p_diag.add_run(s["diagram"])
                        r_d.font.name = "Courier New"
                        r_d.font.size = Pt(7.0)

                    if "use_cases" in s:
                        for uc_title, uc_desc in s["use_cases"]:
                            p_uc = doc.add_paragraph()
                            p_uc.paragraph_format.line_spacing = 1.12
                            p_uc.paragraph_format.space_after = Pt(2)
                            r_ut = p_uc.add_run(uc_title + ": ")
                            r_ut.font.name = "Times New Roman"
                            r_ut.font.bold = True
                            r_ut.font.size = Pt(8.5)
                            r_ud = p_uc.add_run(uc_desc)
                            r_ud.font.name = "Times New Roman"
                            r_ud.font.size = Pt(8.5)

                    if "table" in s:
                        t = s["table"]
                        p_tcap = doc.add_paragraph()
                        p_tcap.paragraph_format.space_before = Pt(4)
                        p_tcap.paragraph_format.space_after = Pt(2)
                        r_tc = p_tcap.add_run(t["caption"])
                        r_tc.font.name = "Times New Roman"
                        r_tc.font.bold = True
                        r_tc.font.italic = True
                        r_tc.font.size = Pt(8.5)

                        table = doc.add_table(rows=len(t["rows"]) + 1, cols=len(t["headers"]))
                        table.alignment = WD_TABLE_ALIGNMENT.CENTER
                        set_table_borders(table, color="777777", sz="4")

                        # Table Header
                        for col_idx, h_text in enumerate(t["headers"]):
                            cell = table.cell(0, col_idx)
                            set_cell_background(cell, "EAEAEA")
                            p_c = cell.paragraphs[0]
                            r_c = p_c.add_run(h_text)
                            r_c.font.name = "Times New Roman"
                            r_c.font.bold = True
                            r_c.font.size = Pt(7.5)
                            set_cell_margins(cell, 40, 40, 60, 60)

                        # Table Data Rows
                        for row_idx, row in enumerate(t["rows"]):
                            for col_idx, val in enumerate(row):
                                cell = table.cell(row_idx + 1, col_idx)
                                if (row_idx % 2) == 1:
                                    set_cell_background(cell, "F9F9F9")
                                p_c = cell.paragraphs[0]
                                r_c = p_c.add_run(val)
                                r_c.font.name = "Times New Roman"
                                r_c.font.size = Pt(7.5)
                                set_cell_margins(cell, 35, 35, 50, 50)

    doc.save(DOCX_PATH)
    print(f"Word document successfully saved to: {DOCX_PATH}")
    doc_dest = os.path.join(DOC_DIR, "LabReportHub_Consolidated_SRS.docx")
    doc.save(doc_dest)
    print(f"Word document also saved to: {doc_dest}")


# ==============================================================================
# 5. AUDIT AND INSPECT PDF
# ==============================================================================
def audit_pdf():
    target_pdf = os.path.join(DOC_DIR, "LabReportHub_Consolidated_SRS.pdf")
    print(f"Auditing generated PDF: {target_pdf}")
    pdf = pdfium.PdfDocument(target_pdf)
    total_pages = len(pdf)
    print(f"Total Pages in PDF: {total_pages}")
    
    if total_pages != 15:
        print(f"ERROR: Expected exactly 15 pages, but got {total_pages} pages!")
    else:
        print("SUCCESS: Exact 15-page requirement satisfied.")

    print(f"Rendering all {total_pages} pages to images in {INSPECT_DIR} for quality assurance...")
    for idx in range(total_pages):
        page = pdf.get_page(idx)
        image = page.render(scale=2.0).to_pil()
        out_img_path = os.path.join(INSPECT_DIR, f"page_{idx+1}.png")
        image.save(out_img_path)
    print(f"Rendered {total_pages} inspection images successfully.")


# ==============================================================================
# MAIN PIPELINE
# ==============================================================================
if __name__ == "__main__":
    print("==================================================")
    print("STARTING LABREPORTHUB CONSOLIDATED SRS PIPELINE")
    print("==================================================")

    export_markdown()
    export_html()
    render_pdf_with_puppeteer()
    export_docx()
    audit_pdf()

    print("==================================================")
    print("LABREPORTHUB CONSOLIDATED SRS PIPELINE COMPLETE")
    print("==================================================")
