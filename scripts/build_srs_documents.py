"""
LabReportHub SRS Builder Script
Generates:
1. LabReportHub_SRS_v1.0.md
2. LabReportHub_SRS_v1.0.docx
3. LabReportHub_SRS_print.html -> LabReportHub_SRS_v1.0.pdf (via Puppeteer)
"""

import os
import sys
import subprocess
import pypdfium2 as pdfium
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

print("Script template ready.")
