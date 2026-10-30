"""
Complete SRS Generator for LabReportHub
Generates:
  1. LabReportHub_SRS_v1.0.md
  2. LabReportHub_SRS_print.html
  3. LabReportHub_SRS_v1.0.pdf (via Puppeteer)
  4. LabReportHub_SRS_v1.0.docx (via python-docx)
  5. Page audit and image rendering via pypdfium2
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

from scripts.srs_data import PAGES_DATA

MD_PATH = os.path.join(WORKSPACE_DIR, "LabReportHub_SRS_v1.0.md")
HTML_PATH = os.path.join(WORKSPACE_DIR, "LabReportHub_SRS_print.html")
PDF_PATH = os.path.join(WORKSPACE_DIR, "LabReportHub_SRS_v1.0.pdf")
DOCX_PATH = os.path.join(WORKSPACE_DIR, "LabReportHub_SRS_v1.0.docx")
INSPECT_DIR = os.path.join(WORKSPACE_DIR, "pdf_pages_srs")

os.makedirs(INSPECT_DIR, exist_ok=True)


# ==============================================================================
# 1. MARKDOWN EXPORTER
# ==============================================================================
def export_markdown():
    print(f"Generating Markdown specification: {MD_PATH}")
    lines = []
    lines.append("# LabReportHub – Medical Test Report Management and Comparison System")
    lines.append("## Software Requirements Specification (SRS) — Version 1.0")
    lines.append("**Document Version:** 1.0  ")
    lines.append("**Preparation Date:** October 2026  ")
    lines.append("**Classification:** Academic Software Engineering Project  ")
    lines.append("**Standard Framework:** In accordance with IEEE/ISO/IEC 29148:2018 principles  ")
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
# 2. HTML EXPORTER (FOR EXACT 15-PAGE PUPPETEER RENDERING)
# ==============================================================================
def export_html():
    print(f"Generating HTML print template: {HTML_PATH}")
    html_parts = []
    html_parts.append("""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>LabReportHub SRS v1.0 - Academic Specification</title>
<style>
  @page {
    size: A4 portrait;
    margin: 0;
  }
  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  body {
    margin: 0;
    padding: 0;
    background-color: #555;
    font-family: "Times New Roman", Times, "Liberation Serif", serif;
    color: #111;
  }
  .page {
    width: 210mm;
    height: 297mm;
    margin: 0 auto 10mm auto;
    background: #fff;
    padding: 13mm 16mm 13mm 16mm;
    page-break-after: always;
    overflow: hidden;
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .page:last-child {
    page-break-after: avoid;
    margin-bottom: 0;
  }
  @media print {
    body {
      background: none;
    }
    .page {
      margin: 0;
      height: 297mm;
      width: 210mm;
    }
  }

  /* Header & Footer Rules:
     Header ONLY: LabReportHub | Software Requirements Specification
     Footer ONLY: Page X of 15
  */
  .page-header {
    height: 8mm;
    border-bottom: 1.2px solid #222;
    display: flex;
    justify-content: flex-start;
    align-items: flex-end;
    font-size: 8.5pt;
    color: #222;
    padding-bottom: 2px;
    margin-bottom: 3.5mm;
  }
  .page-header .brand {
    font-weight: bold;
    color: #111;
    letter-spacing: 0.02em;
  }
  .page-footer {
    height: 7mm;
    border-top: 1.2px solid #222;
    display: flex;
    justify-content: center;
    align-items: flex-start;
    font-size: 8pt;
    color: #333;
    padding-top: 2.5px;
    margin-top: auto;
  }
  .page-footer .page-num {
    font-weight: bold;
    color: #111;
  }

  /* Body Content */
  .page-content {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
    overflow: hidden;
  }

  /* Typography */
  h1.page-title {
    font-size: 13.5pt;
    font-weight: bold;
    color: #111;
    margin: 0 0 3mm 0;
    text-transform: uppercase;
    letter-spacing: 0.02em;
    border-bottom: 0.8px solid #999;
    padding-bottom: 1.5mm;
  }
  h2.sec-title {
    font-size: 9.8pt;
    font-weight: bold;
    color: #111;
    margin: 2.2mm 0 1.2mm 0;
    letter-spacing: -0.01em;
  }
  p {
    font-size: 8.4pt;
    line-height: 1.26;
    margin: 0 0 1.8mm 0;
    text-align: justify;
    color: #1a1a1a;
  }
  p.compact {
    font-size: 8pt;
    line-height: 1.2;
    margin: 0 0 1.2mm 0;
  }

  /* Tables */
  table.data-table {
    width: 100%;
    border-collapse: collapse;
    margin: 1.5mm 0 2.2mm 0;
    font-size: 7.3pt;
    line-height: 1.18;
  }
  table.data-table th, table.data-table td {
    border: 0.8px solid #555;
    padding: 2.2px 3.5px;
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
    font-size: 7.8pt;
    font-weight: bold;
    color: #222;
    margin: 1.5mm 0 1mm 0;
    font-style: italic;
  }

  /* Page-specific density tuning */
  .page-12 table.data-table {
    font-size: 6.8pt;
    line-height: 1.12;
    margin: 1.0mm 0 1.5mm 0;
  }
  .page-12 table.data-table th, .page-12 table.data-table td {
    padding: 1.5px 3px;
  }
  .page-12 p {
    font-size: 7.9pt;
    line-height: 1.18;
    margin: 0 0 1.2mm 0;
  }

  .page-13 table.data-table {
    font-size: 6.8pt;
    line-height: 1.12;
    margin: 1.0mm 0 1.5mm 0;
  }
  .page-13 table.data-table th, .page-13 table.data-table td {
    padding: 1.5px 3px;
  }
  .page-13 pre.diagram {
    font-family: "Courier New", Courier, monospace;
    font-size: 5.6pt;
    line-height: 1.05;
    background: #f8f8f9;
    border: 0.8px solid #666;
    padding: 2.5px 5px;
    margin: 1.0mm 0;
    white-space: pre;
    color: #000;
  }
  .page-13 p {
    font-size: 7.9pt;
    line-height: 1.18;
    margin: 0 0 1.2mm 0;
  }

  .page-15 .uc-box {
    margin-bottom: 1.2mm;
    font-size: 7.2pt;
    line-height: 1.14;
    padding: 1.5px 4px;
    background: #fafaf8;
    border-left: 2.5px solid #333;
  }
  .page-15 table.data-table {
    font-size: 6.8pt;
    line-height: 1.12;
    margin: 1.0mm 0 1.5mm 0;
  }
  .page-15 table.data-table th, .page-15 table.data-table td {
    padding: 1.5px 3px;
  }
  .page-15 p {
    font-size: 7.8pt;
    line-height: 1.18;
    margin: 0 0 1.2mm 0;
  }

  /* TOC Layout */
  .toc-container {
    display: flex;
    flex-direction: column;
    gap: 1.8mm;
    margin: 2mm 0;
  }
  .toc-item {
    display: flex;
    justify-content: space-between;
    font-size: 8.4pt;
    line-height: 1.2;
    border-bottom: 1px dotted #888;
    padding-bottom: 1px;
  }
  .toc-item .title {
    font-weight: 500;
  }
  .toc-item .page-no {
    font-weight: bold;
    color: #111;
  }

  /* ASCII Diagram */
  pre.diagram {
    font-family: "Courier New", Courier, monospace;
    font-size: 6.2pt;
    line-height: 1.05;
    background: #f8f8f9;
    border: 0.8px solid #666;
    padding: 3px 5px;
    margin: 1.5mm 0;
    white-space: pre;
    color: #000;
  }

  /* Use Case Items */
  .uc-box {
    margin-bottom: 1.6mm;
    font-size: 7.6pt;
    line-height: 1.18;
    background: #fafaf8;
    border-left: 2.5px solid #333;
    padding: 2px 5px;
  }
  .uc-title {
    font-weight: bold;
    color: #000;
  }

  /* Title Page Custom Styles */
  .title-page-container {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    height: 100%;
    border: 2px solid #222;
    padding: 12mm 14mm;
    text-align: center;
  }
  .tp-header {
    border-bottom: 1.5px solid #222;
    padding-bottom: 4mm;
  }
  .tp-discipline {
    font-size: 11pt;
    font-weight: bold;
    color: #111;
    margin-top: 1mm;
    letter-spacing: 0.05em;
  }
  .tp-main {
    margin: 8mm 0;
  }
  .tp-title {
    font-size: 26pt;
    font-weight: 900;
    color: #000;
    letter-spacing: -0.02em;
    margin: 0 0 3mm 0;
  }
  .tp-subtitle {
    font-size: 12.5pt;
    font-weight: bold;
    color: #333;
    margin: 0 0 5mm 0;
  }
  .tp-meta-table {
    width: 95%;
    margin: 4mm auto;
    border-collapse: collapse;
    font-size: 8.5pt;
    text-align: left;
  }
  .tp-meta-table td {
    padding: 2.5px 6px;
    border-bottom: 0.5px solid #ccc;
  }
  .tp-meta-table td.meta-label {
    font-weight: bold;
    width: 38%;
    color: #222;
  }
  .tp-persona-box {
    background: #fbfbf9;
    border: 1px solid #777;
    padding: 3.5mm 5mm;
    margin: 4mm auto;
    width: 95%;
    text-align: left;
    font-size: 8pt;
    line-height: 1.25;
  }
  .tp-persona-title {
    font-weight: bold;
    text-transform: uppercase;
    font-size: 8.2pt;
    border-bottom: 1px solid #999;
    padding-bottom: 1.5px;
    margin-bottom: 2mm;
    color: #111;
  }
  .tp-disclaimer {
    font-size: 7.2pt;
    color: #555;
    line-height: 1.2;
    border-top: 1px solid #222;
    padding-top: 3mm;
    font-style: italic;
  }
</style>
</head>
<body>
""")

    for p in PAGES_DATA:
        p_num = p["page_num"]
        p_type = p.get("type", "standard")

        html_parts.append(f'<!-- PAGE {p_num} -->')
        html_parts.append(f'<div class="page page-{p_num}">')

        if p_type == "title_page":
            c = p["content"]
            html_parts.append('<div class="title-page-container">')
            html_parts.append('  <div class="tp-header">')
            html_parts.append(f'    <div class="tp-discipline">{c["discipline"]}</div>')
            html_parts.append('  </div>')

            html_parts.append('  <div class="tp-main">')
            html_parts.append(f'    <div class="tp-title">{c["main_title"]}</div>')
            html_parts.append(f'    <div class="tp-subtitle">{c["subtitle"]}</div>')
            html_parts.append('    <div style="font-size: 10pt; font-weight: bold; color: #555; margin-bottom: 4mm;">Document Version 1.0 · University Software Engineering Project</div>')
            
            html_parts.append('    <table class="tp-meta-table">')
            for k, v in c["academic_meta"]:
                html_parts.append(f'      <tr><td class="meta-label">{k}:</td><td>{v}</td></tr>')
            html_parts.append('    </table>')

            dp = c["demo_profile"]
            html_parts.append('    <div class="tp-persona-box">')
            html_parts.append(f'      <div class="tp-persona-title">{dp["title"]}</div>')
            for k, v in dp["fields"]:
                html_parts.append(f'      <div><strong>{k}:</strong> {v}</div>')
            html_parts.append('    </div>')
            html_parts.append('  </div>')

            html_parts.append(f'  <div class="tp-disclaimer">{c["disclaimer"]}</div>')
            html_parts.append('</div>')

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
                            p_cls = "compact" if p_num in [4, 7, 8, 9, 10, 11, 12, 14, 15] else ""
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
# 3. PUPPETEER PDF RENDERER (CREATING LabReportHub_SRS_v1.0.pdf)
# ==============================================================================
def render_pdf_with_puppeteer():
    temp_pdf = os.path.join(WORKSPACE_DIR, "scripts", "temp_srs.pdf")
    print(f"Launching Puppeteer to render PDF: {temp_pdf}")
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

    script_path = os.path.join(WORKSPACE_DIR, "scripts", "render_srs_puppeteer.js")
    with open(script_path, "w", encoding="utf-8") as f:
        f.write(node_script_content)

    res = subprocess.run(["node", script_path], capture_output=True, text=True)
    print("Puppeteer stdout:", res.stdout)
    if res.stderr:
        print("Puppeteer stderr:", res.stderr)
    if res.returncode != 0:
        raise RuntimeError("Puppeteer PDF generation failed!")

    # Copy to documentation/LabReportHub_SRS_v1.0.pdf
    doc_pdf_dest = os.path.join(WORKSPACE_DIR, "documentation", "LabReportHub_SRS_v1.0.pdf")
    shutil.copyfile(temp_pdf, doc_pdf_dest)
    print(f"Puppeteer PDF saved to: {doc_pdf_dest}")

    # Safely copy to root LabReportHub_SRS_v1.0.pdf if not locked
    try:
        shutil.copyfile(temp_pdf, PDF_PATH)
        print(f"Puppeteer PDF also saved to: {PDF_PATH}")
    except Exception as e:
        print(f"Notice: Root PDF is currently open in a viewer ({e}), documentation copy updated.")


# ==============================================================================
# 4. WORD DOCX EXPORTER (CREATING LabReportHub_SRS_v1.0.docx)
# ==============================================================================
def set_cell_background(cell, fill_hex):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    tcPr.append(shd)

def set_cell_margins(cell, top=100, bottom=100, left=150, right=150):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = parse_xml(f'<w:tcMar {nsdecls("w")}><w:top w:w="{top}" w:type="dxa"/><w:bottom w:w="{bottom}" w:type="dxa"/><w:left w:w="{left}" w:type="dxa"/><w:right w:w="{right}" w:type="dxa"/></w:tcMar>')
    tcPr.append(tcMar)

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
            p_ref.paragraph_format.space_before = Pt(25)
            p_ref.paragraph_format.space_after = Pt(25)

            p_title = doc.add_paragraph()
            p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r_title = p_title.add_run(c["main_title"])
            r_title.font.name = "Times New Roman"
            r_title.font.size = Pt(26)
            r_title.font.bold = True
            r_title.font.color.rgb = RGBColor(17, 19, 21)
            p_title.paragraph_format.space_after = Pt(6)

            p_sub = doc.add_paragraph()
            p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r_sub = p_sub.add_run(c["subtitle"])
            r_sub.font.name = "Times New Roman"
            r_sub.font.size = Pt(14)
            r_sub.font.bold = True
            r_sub.font.color.rgb = RGBColor(60, 60, 60)
            p_sub.paragraph_format.space_after = Pt(20)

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
                r_l.font.size = Pt(9.5)

                p_v = cell_val.paragraphs[0]
                r_v = p_v.add_run(val)
                r_v.font.name = "Times New Roman"
                r_v.font.size = Pt(9.5)
                set_cell_margins(cell_lbl, 50, 50, 80, 80)
                set_cell_margins(cell_val, 50, 50, 80, 80)

            doc.add_paragraph().paragraph_format.space_before = Pt(15)

            # Persona Box
            dp = c["demo_profile"]
            p_box_title = doc.add_paragraph()
            r_bt = p_box_title.add_run(dp["title"].upper())
            r_bt.font.name = "Times New Roman"
            r_bt.font.bold = True
            r_bt.font.size = Pt(9)
            r_bt.font.color.rgb = RGBColor(40, 40, 40)
            p_box_title.paragraph_format.space_after = Pt(4)

            table_dp = doc.add_table(rows=len(dp["fields"]), cols=2)
            table_dp.alignment = WD_TABLE_ALIGNMENT.CENTER
            for idx, (lbl, val) in enumerate(dp["fields"]):
                cell_lbl = table_dp.cell(idx, 0)
                cell_val = table_dp.cell(idx, 1)
                cell_lbl.width = Inches(2.2)
                cell_val.width = Inches(4.6)
                set_cell_background(cell_lbl, "F8F8F6")
                set_cell_background(cell_val, "F8F8F6")
                
                p_l = cell_lbl.paragraphs[0]
                r_l = p_l.add_run(lbl + ":")
                r_l.font.name = "Times New Roman"
                r_l.font.bold = True
                r_l.font.size = Pt(8.5)

                p_v = cell_val.paragraphs[0]
                r_v = p_v.add_run(val)
                r_v.font.name = "Times New Roman"
                r_v.font.size = Pt(8.5)
                set_cell_margins(cell_lbl, 40, 40, 80, 80)
                set_cell_margins(cell_val, 40, 40, 80, 80)

            p_disc = doc.add_paragraph()
            p_disc.paragraph_format.space_before = Pt(25)
            r_disc = p_disc.add_run(c["disclaimer"])
            r_disc.font.name = "Times New Roman"
            r_disc.font.size = Pt(8)
            r_disc.font.italic = True
            r_disc.font.color.rgb = RGBColor(100, 100, 100)

        else:
            # Standard Section Page
            p_title = doc.add_paragraph()
            r_title = p_title.add_run(p["title"])
            r_title.font.name = "Times New Roman"
            r_title.font.size = Pt(14)
            r_title.font.bold = True
            r_title.font.color.rgb = RGBColor(17, 19, 21)
            p_title.paragraph_format.space_after = Pt(8)

            if "sections" in p:
                for s in p["sections"]:
                    p_head = doc.add_paragraph()
                    r_head = p_head.add_run(s["heading"])
                    r_head.font.name = "Times New Roman"
                    r_head.font.size = Pt(11)
                    r_head.font.bold = True
                    r_head.font.color.rgb = RGBColor(30, 30, 30)
                    p_head.paragraph_format.space_before = Pt(6)
                    p_head.paragraph_format.space_after = Pt(3)

                    if "paragraphs" in s:
                        for para in s["paragraphs"]:
                            p_para = doc.add_paragraph()
                            p_para.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
                            r_para = p_para.add_run(para)
                            r_para.font.name = "Times New Roman"
                            r_para.font.size = Pt(9.5)
                            p_para.paragraph_format.space_after = Pt(4)
                            p_para.paragraph_format.line_spacing = 1.15

                    if "toc" in s:
                        table_toc = doc.add_table(rows=len(s["toc"]), cols=2)
                        table_toc.alignment = WD_TABLE_ALIGNMENT.CENTER
                        for idx, (t_item, t_page) in enumerate(s["toc"]):
                            c_item = table_toc.cell(idx, 0)
                            c_page = table_toc.cell(idx, 1)
                            c_item.width = Inches(5.6)
                            c_page.width = Inches(1.2)
                            
                            p_i = c_item.paragraphs[0]
                            r_i = p_i.add_run(t_item)
                            r_i.font.name = "Times New Roman"
                            r_i.font.size = Pt(9)

                            p_p = c_page.paragraphs[0]
                            p_p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
                            r_p = p_p.add_run(t_page)
                            r_p.font.name = "Times New Roman"
                            r_p.font.bold = True
                            r_p.font.size = Pt(9)
                            set_cell_margins(c_item, 30, 30, 40, 40)
                            set_cell_margins(c_page, 30, 30, 40, 40)

                    if "diagram" in s:
                        p_diag = doc.add_paragraph()
                        r_diag = p_diag.add_run(s["diagram"].strip())
                        r_diag.font.name = "Courier New"
                        r_diag.font.size = Pt(6.5)
                        p_diag.paragraph_format.space_before = Pt(4)
                        p_diag.paragraph_format.space_after = Pt(4)

                    if "use_cases" in s:
                        for uc_title, uc_desc in s["use_cases"]:
                            p_uc = doc.add_paragraph()
                            r_uct = p_uc.add_run(uc_title + ": ")
                            r_uct.font.name = "Times New Roman"
                            r_uct.font.bold = True
                            r_uct.font.size = Pt(8.5)

                            r_ucd = p_uc.add_run(uc_desc)
                            r_ucd.font.name = "Times New Roman"
                            r_ucd.font.size = Pt(8.5)
                            p_uc.paragraph_format.space_after = Pt(3)

                    if "table" in s:
                        t = s["table"]
                        p_cap = doc.add_paragraph()
                        r_cap = p_cap.add_run(t["caption"])
                        r_cap.font.name = "Times New Roman"
                        r_cap.font.bold = True
                        r_cap.font.size = Pt(9)
                        r_cap.font.italic = True
                        p_cap.paragraph_format.space_before = Pt(4)
                        p_cap.paragraph_format.space_after = Pt(2)

                        table = doc.add_table(rows=len(t["rows"]) + 1, cols=len(t["headers"]))
                        table.alignment = WD_TABLE_ALIGNMENT.CENTER

                        # Table Header
                        for col_idx, h_text in enumerate(t["headers"]):
                            cell = table.cell(0, col_idx)
                            set_cell_background(cell, "EAEAEA")
                            p_c = cell.paragraphs[0]
                            r_c = p_c.add_run(h_text)
                            r_c.font.name = "Times New Roman"
                            r_c.font.bold = True
                            r_c.font.size = Pt(8)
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
    doc_dest = os.path.join(WORKSPACE_DIR, "documentation", "LabReportHub_SRS_v1.0.docx")
    doc.save(doc_dest)
    print(f"Word document also saved to: {doc_dest}")


# ==============================================================================
# 5. AUDIT AND INSPECT PDF
# ==============================================================================
def audit_pdf():
    target_pdf = os.path.join(WORKSPACE_DIR, "documentation", "LabReportHub_SRS_v1.0.pdf")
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
    print("STARTING LABREPORTHUB SRS REVISION PIPELINE")
    print("==================================================")

    export_markdown()
    export_html()
    render_pdf_with_puppeteer()
    export_docx()
    audit_pdf()

    print("==================================================")
    print("LABREPORTHUB SRS REVISION PIPELINE COMPLETE")
    print("==================================================")
