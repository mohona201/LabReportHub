"""
Requirements Analysis Document Generator for LabReportHub
Generates:
  1. documentation/LabReportHub_Requirements_Analysis.docx
  2. documentation/LabReportHub_Requirements_Analysis.pdf
  3. Visual verification images in pdf_pages_analysis/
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

WORKSPACE_DIR = r"f:\Code\LabReportHub"
DOC_DIR = os.path.join(WORKSPACE_DIR, "documentation")
os.makedirs(DOC_DIR, exist_ok=True)

DOCX_PATH = os.path.join(DOC_DIR, "LabReportHub_Requirements_Analysis.docx")
HTML_PATH = os.path.join(DOC_DIR, "LabReportHub_Requirements_Analysis_print.html")
PDF_PATH = os.path.join(DOC_DIR, "LabReportHub_Requirements_Analysis.pdf")
INSPECT_DIR = os.path.join(WORKSPACE_DIR, "pdf_pages_analysis")
os.makedirs(INSPECT_DIR, exist_ok=True)


# ==============================================================================
# DOCX XML HELPERS
# ==============================================================================
def set_cell_background(cell, fill_hex):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:val="clear" w:color="auto" w:fill="{fill_hex}"/>')
    tcPr.append(shd)

def set_cell_margins(cell, top=100, bottom=100, left=150, right=150):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = parse_xml(f'<w:tcMar {nsdecls("w")}><w:top w:w="{top}" w:type="dxa"/><w:bottom w:w="{bottom}" w:type="dxa"/><w:left w:w="{left}" w:type="dxa"/><w:right w:w="{right}" w:type="dxa"/></w:tcMar>')
    tcPr.append(tcMar)

def set_table_borders(table, color="D3D3D3", sz="4", val="single"):
    tblPr = table._tbl.tblPr
    borders = parse_xml(f'<w:tblBorders {nsdecls("w")}><w:top w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/><w:left w:val="none"/><w:bottom w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/><w:right w:val="none"/><w:insideH w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/><w:insideV w:val="none"/></w:tblBorders>')
    tblPr.append(borders)

def add_field(p, text):
    run = p.add_run()
    r = run._r
    fldChar1 = parse_xml(f'<w:fldChar {nsdecls("w")} w:fldCharType="begin"/>')
    instrText = parse_xml(f'<w:instrText {nsdecls("w")} xml:space="preserve"> {text} </w:instrText>')
    fldChar2 = parse_xml(f'<w:fldChar {nsdecls("w")} w:fldCharType="separate"/>')
    fldChar3 = parse_xml(f'<w:fldChar {nsdecls("w")} w:fldCharType="end"/>')
    r.append(fldChar1)
    r.append(instrText)
    r.append(fldChar2)
    r.append(fldChar3)


# ==============================================================================
# DOCUMENT CONTENT DEFINITION
# ==============================================================================
ANALYSIS_SECTIONS = [
    {
        "id": "sec_1",
        "title": "1. Introduction",
        "subsections": [
            {
                "heading": "1.1 Role of Requirements Analysis in the Software Life Cycle",
                "text": (
                    "Requirements analysis represents the second fundamental phase of the requirements engineering process. "
                    "While elicitation uncovers the broad needs, operational scenarios, and domain artifacts of stakeholders, "
                    "requirements analysis refines, models, structures, prioritizes, and validates these raw findings. "
                    "The objective of this document is to eliminate ambiguities, resolve architectural trade-offs, define system "
                    "feasibility, categorize requirements using formal prioritization models (MoSCoW), and establish precise "
                    "acceptance criteria. This document bridges the gap between patient problem statements and technical "
                    "system specifications."
                )
            },
            {
                "heading": "1.2 Scope and Medical Context of LabReportHub",
                "text": (
                    "LabReportHub is an academic, responsive web-based medical test report management and comparison system. "
                    "The platform centralizes fragmented laboratory results (such as Complete Blood Counts, Lipid Profiles, "
                    "HbA1c tests, Renal Function markers) and immunization records from multiple independent diagnostic centers. "
                    "Crucially, LabReportHub is engineered exclusively for record organization, longitudinal comparison, and reminder tracking. "
                    "It is explicitly NOT a clinical diagnostic tool or medical recommendation engine. This boundary governs all "
                    "functional capabilities, safety disclaimers, and data presentation models analyzed herein."
                )
            }
        ]
    },
    {
        "id": "sec_2",
        "title": "2. Summary of Identified Requirements",
        "subsections": [
            {
                "heading": "2.1 High-Level Functional Architecture",
                "text": (
                    "The requirements identified during elicitation have been analyzed and grouped into seven cohesive functional "
                    "clusters, supported by an end-to-end responsive mobile and desktop architecture:\n\n"
                    "1. Patient Profile and Access Management: User registration, secure credential verification, personal demographic "
                    "and biometric tracking (blood group, height, weight), and protected session boundaries.\n"
                    "2. Report Ingestion and Human-in-the-Loop Extraction: Drag-and-drop file upload (PDF, JPG, PNG <= 10MB), mobile camera "
                    "capture, optical character recognition simulation, and an editable verification modal allowing users to review extracted values before saving.\n"
                    "3. Medical Report Cataloging and Search: Automated categorization (Hematology, Diabetes, Lipid, Renal, Thyroid), "
                    "chronological sorting, laboratory tagging, and multi-field real-time keyword filtering.\n"
                    "4. Longitudinal Test Result Comparison: Multi-report selection (up to 3 reports), parameter normalization across different "
                    "laboratories, abnormal value flagging (Normal, Low, High), delta variance calculations, and interactive trendline graphs.\n"
                    "5. Immunization Registry and Card Scanning: Digital vaccine dose tracking (Dose 1, Dose 2, Booster), mobile camera scanning "
                    "of physical immunization cards, administration date vs. next due date verification, and status classification.\n"
                    "6. Preventative Health Reminders and Notifications: Scheduled repeat-test reminders (e.g. 3-month HbA1c, 6-month CBC), "
                    "vaccine booster alerts, five configurable advance notice intervals, and an in-app notification center with unread badges.\n"
                    "7. Secure Doctor Sharing and Access Controls: Selective report bundle sharing, configurable expiration periods "
                    "(24 Hours, 7 Days, 30 Days), optional 4-to-6 digit numeric PIN protection, and instant revocation mechanisms."
                )
            },
            {
                "heading": "2.2 High-Level Non-Functional Taxonomy",
                "text": (
                    "Non-functional requirements specify quality attributes and architectural constraints aligned with ISO/IEC 25010:\n"
                    "• Information Security: Enforcing HTTPS encryption, client-side session boundaries, and credential safeguards.\n"
                    "• Privacy and Tenant Isolation: Ensuring patients strictly access only their personal health information, with no public indexing.\n"
                    "• Usability and Ergonomics: Adhering to WCAG 2.1 AA accessibility, minimum 4.5:1 text contrast, touch targets >= 44x44px, and 3-click primary task navigation.\n"
                    "• Mobile Responsiveness: Seamless adaptation to smartphone viewports (360px–480px), tablet screens (768px–1024px), and desktop displays (1280px+).\n"
                    "• System Performance: Client view transitions <= 200 ms, search filtering <= 50 ms, and document upload verification <= 2.5 seconds.\n"
                    "• Clinical Safety: Prominent disclaimers clarifying that numerical comparisons and trendlines are historical records, not clinical diagnoses."
                )
            }
        ]
    },
    {
        "id": "sec_3",
        "title": "3. Functional Requirements Analysis",
        "subsections": [
            {
                "heading": "3.1 Feature 1: Patient Registration, Login, and Profile Management",
                "text": (
                    "Authentication and user profiling establish identity and ownership of medical data. Analysis indicates that "
                    "registration must collect essential fields (Full Name, Email Address, Password) while enforcing password complexity "
                    "(minimum 8 characters, alphanumeric). The patient profile module captures critical clinical context including Blood Group "
                    "(A+, A-, B+, B-, AB+, AB-, O+, O-), Date of Birth, Height (cm), Weight (kg), and Emergency Contact Information. "
                    "State boundaries ensure unauthenticated access redirects to the login screen, preventing unauthorized data inspection."
                )
            },
            {
                "heading": "3.2 Feature 2: Medical Report Upload, Scanning, Organization, and Search",
                "text": (
                    "Medical reports originate from diverse facilities in disparate formats. The system accepts electronic PDF documents "
                    "and smartphone camera photographs (JPG, PNG) with a maximum file size of 10 MB. In the frontend prototype, optical character "
                    "recognition (OCR) is simulated by extracting standardized clinical parameters (e.g., Hemoglobin, Fasting Blood Glucose, "
                    "Total Cholesterol, Serum Creatinine). Because real-world OCR can produce parsing errors, the system enforces a mandatory "
                    "human-in-the-loop verification modal where users must inspect, correct, and confirm all extracted numbers, units, and "
                    "reference ranges before saving. Once confirmed, reports are indexed by test date, diagnostic center, and clinical category, "
                    "enabling instant client-side search and multi-tag filtering."
                )
            },
            {
                "heading": "3.3 Feature 3: Comparing Medical Test Results Over Time",
                "text": (
                    "A critical clinical limitation of physical reports is the inability to track changes over time. LabReportHub analyzes "
                    "and correlates reports of identical test categories across different dates. Users select up to three historical reports "
                    "(e.g., Lipid Profiles from January, June, and December). The system aligns corresponding biological parameters, computes "
                    "absolute numerical variance and percentage change, flags abnormal readings against standard clinical reference intervals, "
                    "and renders responsive SVG/Canvas trendline charts. This visual progression empowers patients to comprehend health trajectory "
                    "without presenting any speculative diagnostic conclusions."
                )
            },
            {
                "heading": "3.4 Feature 4: Vaccine Records and Vaccine-Card Scanning",
                "text": (
                    "Immunization tracking requires structured logging of multi-dose vaccine series (e.g., COVID-19, Hepatitis B, Influenza, "
                    "HPV, Tetanus, Typhoid). The system supports direct manual logging and smartphone camera scanning of physical immunization cards. "
                    "Each entry logs: Vaccine Name, Dose Number (Dose 1, Dose 2, Booster), Administration Date, Next Due Date (if applicable), "
                    "Vaccination Center, and Manufacturer Batch Number. The analysis identified the need for three distinct status badges: "
                    "(1) Completed (verified administered dose), (2) Upcoming (future dose scheduled), and (3) Reminder Set (actively linked to an alert)."
                )
            },
            {
                "heading": "3.5 Feature 5: Medical Test Repeat Reminders and Vaccine Reminders",
                "text": (
                    "Preventative healthcare relies on timely repeated investigations (such as quarterly diabetic HbA1c testing or annual "
                    "lipid panels) and scheduled booster vaccines. The reminder subsystem allows patients to set target due dates, reminder delivery "
                    "times (e.g., 09:00 AM), and select from five standard advance notice intervals: (1) Same Day, (2) 1 Day Before, (3) 3 Days Before, "
                    "(4) 1 Week Before, and (5) 1 Month Before. In the prototype, reminders appear in the dashboard's priority queue and trigger "
                    "interactive in-app alerts. Future production specifications define integration with external SMS and email notification gateways."
                )
            },
            {
                "heading": "3.6 Feature 6: In-App Notifications and Report Sharing",
                "text": (
                    "To support seamless communication, an in-app Notification Center maintains an interactive list of system events "
                    "(Upload Confirmations, Comparison Readiness, Upcoming Reminders, Sharing Expirations) with an unread badge indicator. "
                    "For physician consultations, patients can generate secure, patient-controlled sharing links. The patient explicitly selects "
                    "which reports to include, specifies consulting physician details (Doctor Name, Specialty, Clinic), sets link expiration "
                    "(24 Hours, 7 Days, 30 Days), and configures an optional 4-to-6 digit numeric PIN. Patients retain the ability to instantly "
                    "revoke active share links at any time."
                )
            },
            {
                "heading": "3.7 Feature 7: Responsive Website Support for Desktop, Tablet, and Mobile Devices",
                "text": (
                    "Analysis indicates that a significant percentage of patients interact with health records via smartphones. LabReportHub "
                    "is engineered as a fully responsive web application. The interface fluidly reflows across three primary viewport tiers: "
                    "Smartphones (360px–480px), Tablets (768px–1024px), and Desktops (1280px+). On narrow smartphone displays, data tables "
                    "reflow into stacked card views, touch targets maintain a minimum 44x44px boundary, navigation condenses into an accessible "
                    "drawer, and camera capture hooks directly into HTML5 mobile device APIs without losing desktop analytical parity."
                )
            }
        ]
    },
    {
        "id": "sec_4",
        "title": "4. Non-Functional Requirements Analysis",
        "subsections": [
            {
                "heading": "4.1 Quality Attributes Specification",
                "text": (
                    "Non-functional requirements define the operational qualities, constraints, and performance benchmarks that the system "
                    "must satisfy. Table 4.1 specifies these non-functional requirements, their measurable metrics, and verification methods."
                ),
                "table": {
                    "caption": "Table 4.1: Non-Functional Requirements Specification Matrix",
                    "headers": ["Requirement ID", "Quality Category", "Measurable Specification & Operational Obligation", "Verification Method"],
                    "rows": [
                        ["NFR-SEC-01", "Security", "All data in transit shall be encrypted using TLS 1.3/HTTPS. Passwords in production shall be hashed using secure algorithms.", "Security Inspection"],
                        ["NFR-SEC-02", "Security", "Shared physician links shall automatically expire upon reaching the configured duration or upon manual patient revocation.", "Token Expiry Simulation"],
                        ["NFR-PRIV-01", "Privacy", "Patients shall access only their authenticated medical records; no cross-tenant data leakage shall be permitted.", "Session Isolation Test"],
                        ["NFR-PRIV-02", "Privacy", "Account deletion shall permanently erase patient profile, uploaded reports, and reminder records.", "Database Purge Audit"],
                        ["NFR-USAB-01", "Usability", "Text typography shall maintain a minimum color contrast ratio of 4.5:1 against card backgrounds (WCAG 2.1 AA).", "Accessibility Contrast Scan"],
                        ["NFR-USAB-02", "Usability", "Primary workflows (Upload, Compare, Add Vaccine, View Reports) shall be reachable in <= 3 clicks or taps from Dashboard.", "Click Path Analysis"],
                        ["NFR-MOB-01", "Mobile Usability", "The application shall adapt smoothly to viewport widths between 360px and 480px without horizontal document clipping.", "Viewport Suite Test"],
                        ["NFR-MOB-02", "Mobile Usability", "All interactive mobile buttons, form inputs, and navigation links shall provide touch target areas >= 44x44px.", "Touch Target Audit"],
                        ["NFR-PERF-01", "Performance", "Client-side page view switching and chart re-rendering shall complete in <= 200 milliseconds.", "Browser DevTools Profiling"],
                        ["NFR-PERF-02", "Performance", "Catalog search and tag filtering shall update the visible report list in <= 50 milliseconds for up to 100 records.", "Performance Benchmark"],
                        ["NFR-REL-01", "Reliability", "The application shall intercept and gracefully handle malformed files, invalid numbers, and network errors without crashing.", "Input Fuzz Testing"],
                        ["NFR-SAFE-01", "Clinical Safety", "The interface shall display prominent disclaimers clarifying that numerical comparisons are records, not medical advice.", "Visual Inspection"]
                    ]
                }
            }
        ]
    },
    {
        "id": "sec_5",
        "title": "5. User Roles and Use Cases",
        "subsections": [
            {
                "heading": "5.1 Actor Profiles and Operational Responsibilities",
                "text": (
                    "The system architecture models three distinct human actors:\n\n"
                    "• Actor 1: Registered Patient (Primary Actor): Individuals managing their personal or family health records. "
                    "Has full authority to create an account, edit profile details, upload/scan reports, verify extracted numbers, "
                    "perform comparisons, configure reminders, and manage sharing links.\n\n"
                    "• Actor 2: Consulting Physician / Healthcare Provider (Guest Viewer): Medical professionals who access patient-shared "
                    "records via secure web links. Operates under read-only permissions, requiring no account creation, subject to expiration "
                    "and optional PIN verification.\n\n"
                    "• Actor 3: System Administrator / Academic Evaluator: Faculty members and engineers reviewing system functionality, "
                    "verifying compliance with software engineering requirements, and evaluating prototype fidelity."
                )
            },
            {
                "heading": "5.2 Formal Use Case Specifications (UC-01 to UC-08)",
                "text": (
                    "The operational workflows of LabReportHub are formalized into eight comprehensive use cases covering desktop and mobile devices:"
                ),
                "table": {
                    "caption": "Table 5.1: Formal Use Case Analysis and Flow Specifications",
                    "headers": ["Use Case ID & Title", "Primary Actor", "Preconditions & Trigger", "Main Success Scenario", "Device & Alternative Flow"],
                    "rows": [
                        [
                            "UC-01: User Registration & Login",
                            "Patient",
                            "User has an active internet connection. Trigger: User navigates to application.",
                            "1. User enters email, password, and profile fields. 2. System validates input format. 3. System creates account and initializes dashboard session.",
                            "Desktop / Mobile. Alt: Invalid credentials display inline validation error; session remains locked."
                        ],
                        [
                            "UC-02: Upload & Review Medical Report",
                            "Patient",
                            "Patient is logged in. Trigger: Patient clicks 'Upload Report'.",
                            "1. Patient selects PDF/image or takes phone photo. 2. System simulates OCR extraction. 3. Verification modal displays parameters. 4. Patient confirms/edits values and saves.",
                            "Desktop / Mobile Camera. Alt: File > 10MB or unsupported format triggers immediate rejection error."
                        ],
                        [
                            "UC-03: Search & Filter Report Catalog",
                            "Patient",
                            "Patient is logged in with stored reports. Trigger: User visits 'Reports' page.",
                            "1. System renders catalog. 2. User inputs search keyword or selects category tag. 3. System instantly filters matching records. 4. User views detailed parameters.",
                            "Desktop / Mobile. Alt: No matching reports displays clear empty state with 'Clear Filters' button."
                        ],
                        [
                            "UC-04: Compare Test Results Over Time",
                            "Patient",
                            "Patient has >= 2 reports of identical test category. Trigger: User clicks 'Compare'.",
                            "1. Patient selects 2-3 reports. 2. System correlates parameters. 3. System renders comparison table with deltas and interactive trendline chart.",
                            "Desktop / Mobile. Alt: Selecting mismatched test types displays notification requiring matching categories."
                        ],
                        [
                            "UC-05: Record & Scan Immunization Card",
                            "Patient",
                            "Patient is logged in. Trigger: User navigates to 'Vaccines' and clicks 'Add Vaccine'.",
                            "1. User enters dose details or photographs vaccine card. 2. System records entry. 3. Entry appears in chronological immunization timeline.",
                            "Desktop / Mobile Camera. Alt: Date Given set to future date triggers validation constraint."
                        ],
                        [
                            "UC-06: Schedule Test & Vaccine Reminders",
                            "Patient",
                            "Patient is logged in. Trigger: User clicks 'Add Reminder' or schedules from report.",
                            "1. User chooses test/vaccine category, due date, time, and lead time. 2. System registers reminder. 3. Reminder appears in Dashboard priority queue.",
                            "Desktop / Mobile. Alt: User can edit due dates or cancel active reminders at any time."
                        ],
                        [
                            "UC-07: Share Selected Reports with Doctor",
                            "Patient",
                            "Patient is logged in. Trigger: User navigates to 'Share Records'.",
                            "1. Patient selects specific reports. 2. Patient specifies doctor name, expiration duration (24h/7d/30d), and optional PIN. 3. System generates access link.",
                            "Desktop / Mobile. Alt: Patient can click 'Revoke' at any time to immediately disable link."
                        ],
                        [
                            "UC-08: Access Shared Records via Link",
                            "Consulting Doctor",
                            "Doctor receives shared URL. Trigger: Doctor opens link in browser.",
                            "1. Doctor navigates to URL. 2. If PIN enabled, doctor enters PIN. 3. System displays read-only view of shared reports and parameters.",
                            "Desktop / Mobile. Alt: Expired or revoked link displays 'Access Expired' notice."
                        ]
                    ]
                }
            }
        ]
    },
    {
        "id": "sec_6",
        "title": "6. Requirement Prioritization (MoSCoW Analysis)",
        "subsections": [
            {
                "heading": "6.1 Prioritization Methodology and Criteria",
                "text": (
                    "To manage engineering scope and ensure delivery of a robust, fully functional academic prototype, "
                    "requirements were analyzed using the industry-standard MoSCoW prioritization framework:\n\n"
                    "• Must Have (M): Non-negotiable foundational requirements indispensable for core system utility and academic evaluation. "
                    "Without these, the system cannot function as a report management and comparison platform.\n"
                    "• Should Have (S): High-priority capabilities that significantly enhance convenience, security, or mobile usability "
                    "but can be temporarily worked around if necessary.\n"
                    "• Could Have (C): Desirable enhancements that provide added user satisfaction but are not essential to core workflows.\n"
                    "• Won't Have (W) [Current Release]: Advanced commercial or infrastructure features explicitly excluded from the academic "
                    "prototype and deferred to future production roadmaps."
                ),
                "table": {
                    "caption": "Table 6.1: MoSCoW Requirement Prioritization Matrix",
                    "headers": ["MoSCoW Category", "Requirement Identifiers", "Functional Focus Area", "Engineering Justification"],
                    "rows": [
                        [
                            "Must Have (M)",
                            "FR-AUTH-01..02, FR-PROF-01, FR-DASH-01..05, FR-UPL-01, FR-SCAN-01..02, FR-REP-01..03, FR-CMP-01..04, FR-VAX-01..02, FR-REM-03..05, FR-NOTIF-01, FR-SHR-01, FR-MOB-01..02, FR-MOB-07, NFR-SEC-01, NFR-PRIV-01, NFR-USAB-01, NFR-MOB-01, NFR-SAFE-01",
                            "Core Management, Verification, Comparison, Reminders & Mobile Layout",
                            "Indispensable for authenticating users, uploading reports, human verification, comparison graphs, vaccine tracking, reminders, and mobile responsiveness."
                        ],
                        [
                            "Should Have (S)",
                            "FR-VAX-04, FR-MOB-04, FR-SHR-03..04, FR-SET-01..02, NFR-PERF-01..02, NFR-MOB-02",
                            "Mobile Camera Capture, PIN Protection, Expiry Controls, Touch Target Size",
                            "Significantly improves smartphone user ergonomics and access security for physician sharing."
                        ],
                        [
                            "Could Have (C)",
                            "FR-CMP-06 (Export Comparison PDF), FR-VAX-12 (Automatic Vaccine Reminder Linking), FR-NOTIF-04 (Mark All Read)",
                            "Export Utilities & Workflow Shortcuts",
                            "Helpful workflow accelerators that enrich the platform without affecting underlying health data modeling."
                        ],
                        [
                            "Won't Have (W) [Current Release]",
                            "Automatic Production SMS Gateway, Direct Hospital EHR Interoperability (FHIR/HL7), Native Compiled Mobile App (APK/IPA)",
                            "External Commercial Integrations",
                            "Outside academic project scope; requires commercial telecom contracts and hospital administration clearance."
                        ]
                    ]
                }
            }
        ]
    },
    {
        "id": "sec_7",
        "title": "7. Feasibility and Constraints",
        "subsections": [
            {
                "heading": "7.1 Multi-Dimensional Feasibility Assessment",
                "text": (
                    "A multi-dimensional feasibility assessment was conducted to confirm the viability of the LabReportHub platform:\n\n"
                    "• Technical Feasibility: The application is developed with React 18, Vite, modern CSS Flexbox/Grid, and HTML5 Web APIs. "
                    "These technologies are mature, fully standardized, and supported by all current mobile and desktop browsers. Client-side "
                    "rendering ensures instantaneous view switching and fluid chart rendering without heavyweight dependencies.\n\n"
                    "• Operational Feasibility: The interface requires zero specialized clinical or technical training. By employing familiar "
                    "design metaphors (dashboards, upload zones, verification tables, toggle switches, and calendar pickers), patients of diverse "
                    "age groups and digital literacies can operate the system intuitively.\n\n"
                    "• Economic and Resource Feasibility: Built entirely using open-source web technologies and executed within an academic "
                    "software engineering environment, the project incurs zero licensing or commercial runtime infrastructure costs.\n\n"
                    "• Legal, Ethical, and Regulatory Constraints: LabReportHub models health data privacy principles (inspired by HIPAA/GDPR) "
                    "by isolating user records and avoiding unencrypted public exposure. The non-diagnostic disclaimer guarantees compliance "
                    "with medical software regulations, ensuring the tool is not categorized as a regulated medical device."
                )
            }
        ]
    },
    {
        "id": "sec_8",
        "title": "8. Assumptions and Dependencies",
        "subsections": [
            {
                "heading": "8.1 Operating Assumptions and Environmental Dependencies",
                "text": (
                    "The functional design of LabReportHub is predicated upon specific operational assumptions and dependencies:\n\n"
                    "• User Device Hardware: Users are assumed to access the system using a desktop, laptop, tablet, or smartphone equipped "
                    "with a color display, internet connectivity, and an integrated camera (for mobile document capture).\n\n"
                    "• Web Browser Standards: The system depends on standards-compliant browsers (Google Chrome 110+, Safari 16+, Firefox 110+, "
                    "Edge 110+) supporting modern JavaScript (ES6+), CSS Media Queries Level 4, and HTML5 Canvas.\n\n"
                    "• Document Source Authenticity: Users are assumed to upload legitimate diagnostic reports and vaccination records issued "
                    "by recognized laboratories and healthcare providers. The system does not possess automated fraud detection capabilities.\n\n"
                    "• Future Production Dependencies: Transitioning from the current prototype to commercial production depends on: "
                    "(1) A persistent PostgreSQL relational database, (2) An automated OCR microservice, (3) Cloud blob storage (AWS S3/GCS) "
                    "for encrypted file preservation, and (4) An SMS/Email gateway service (Twilio/SendGrid)."
                )
            }
        ]
    },
    {
        "id": "sec_9",
        "title": "9. Potential Requirement Conflicts or Ambiguities",
        "subsections": [
            {
                "heading": "9.1 Identified Architectural Trade-Offs and Resolutions",
                "text": (
                    "During requirements analysis, four significant trade-offs and potential ambiguities were identified and systematically resolved:"
                ),
                "table": {
                    "caption": "Table 9.1: Requirement Trade-Off Analysis and Engineering Resolutions",
                    "headers": ["Conflict / Ambiguity Area", "Conflicting Requirements", "Identified Engineering Risk", "Architectural Resolution"],
                    "rows": [
                        [
                            "Conflict 1: Automated OCR Speed vs. Clinical Data Accuracy",
                            "Fast instant ingestion vs. Zero medical data errors.",
                            "Automated OCR can misread decimals, units (mg vs. ug), or confusing table layouts, corrupting health logs.",
                            "Enforce a mandatory Human-in-the-Loop verification modal (FR-SCAN-02). Extracted values must be reviewed, edited, and confirmed by the user before database persistence."
                        ],
                        [
                            "Conflict 2: Physician Sharing Ease vs. Patient Confidentiality",
                            "Frictionless doctor access without accounts vs. Preventing unauthorized record exposure.",
                            "Publicly open links risk unauthorized discovery; forcing doctor account registration creates unacceptable clinical friction.",
                            "Implement fine-grained report selection, configurable link expiration (24h/7d/30d), an optional 4-6 digit numeric PIN, and instant manual patient revocation (FR-SHR-03..05)."
                        ],
                        [
                            "Conflict 3: Dense Multi-Report Tables vs. Narrow Smartphone Screens",
                            "Displaying 3 reports with 10+ clinical parameters side-by-side vs. 375px mobile viewport widths.",
                            "Wide multi-column tables cause horizontal clipping, unreadable text, or awkward horizontal scrolling on phones.",
                            "Implement adaptive responsive layouts: tables reflow into stacked parameter cards on mobile, sticky parameter names, and touch-scrollable trend charts (FR-MOB-02, FR-MOB-07)."
                        ],
                        [
                            "Conflict 4: In-App Alerts vs. Real-World Notification Reliability",
                            "In-app notification drawer vs. Ensuring patients do not miss critical repeat tests if offline.",
                            "In-app notifications are only seen when the patient logs in, potentially failing timely reminder delivery.",
                            "In the prototype, provide an interactive dashboard priority queue and in-app alerts. Formally specify production external SMS and email notification channels (FR-NOTIF-05)."
                        ]
                    ]
                }
            }
        ]
    },
    {
        "id": "sec_10",
        "title": "10. Requirements Validation and Acceptance Criteria",
        "subsections": [
            {
                "heading": "10.1 Verification Methodology",
                "text": (
                    "Requirements validation verifies that specifications are correct, complete, consistent, and testable. "
                    "Validation techniques applied include:\n"
                    "• Formal Requirements Walkthroughs: Tracing use case scenarios against requirement statements to ensure end-to-end completeness.\n"
                    "• Prototype Empirical Testing: Executing user journeys on the React/Vite implementation across desktop and mobile viewports.\n"
                    "• Traceability Matrix Auditing: Mapping functional requirement IDs to specific UI components and test verification procedures."
                )
            },
            {
                "heading": "10.2 Formal Observable Acceptance Criteria",
                "text": (
                    "Table 10.1 defines the formal observable acceptance criteria that govern system testing and verification."
                ),
                "table": {
                    "caption": "Table 10.1: Formal Observable Acceptance Criteria Matrix",
                    "headers": ["Criteria ID", "Target Functional Capability", "Test Condition & Observable Pass Criteria", "Target Viewport"],
                    "rows": [
                        ["AC-01", "Registration & Login", "Submitting valid credentials creates a session and redirects to Dashboard; invalid credentials display inline error messages.", "Desktop & Mobile"],
                        ["AC-02", "File Upload Boundary", "Uploading PDF, JPG, or PNG <= 10MB succeeds; uploading files > 10MB or unsupported extensions displays immediate rejection banner.", "Desktop & Mobile"],
                        ["AC-03", "Extraction Verification", "Simulated or automated OCR populates the verification modal; user can edit parameter names, values, units, and ranges before saving.", "Desktop & Mobile"],
                        ["AC-04", "Catalog Filter & Search", "Typing test names or selecting category tags updates the displayed report list in <= 50ms without full page reload.", "Desktop & Mobile"],
                        ["AC-05", "Multi-Report Comparison", "Selecting 2-3 reports of identical test type renders side-by-side comparison with calculated deltas and multi-point trendline chart.", "Desktop & Mobile"],
                        ["AC-06", "Vaccine Card Scanning", "Uploading a vaccine card photo or taking a mobile camera photo extracts dose info and appends entry to chronological vaccine history.", "Desktop & Mobile Camera"],
                        ["AC-07", "Reminder Scheduling", "Setting a repeat test or booster reminder saves the event and displays the alert in the Dashboard's 'Upcoming Reminders' priority card.", "Desktop & Mobile"],
                        ["AC-08", "Secure Doctor Sharing", "Generating a share link with 7-day expiration and PIN enables read-only doctor access; invalid PIN blocks access; 'Revoke' immediately disables URL.", "Desktop & Mobile"],
                        ["AC-09", "Mobile Responsive Flow", "Accessing application at 375px viewport displays mobile drawer navigation, stacked comparison cards, touch targets >= 44x44px, and no horizontal clipping.", "Smartphone (375px)"],
                        ["AC-10", "Medical Disclaimer Visibility", "All comparison views and dashboard summaries display prominent disclaimers stating that data is historical and not medical advice.", "Desktop & Mobile"]
                    ]
                }
            }
        ]
    }
]


# ==============================================================================
# DOCX EXPORTER
# ==============================================================================
def export_docx():
    print(f"Generating Analysis DOCX: {DOCX_PATH}")
    doc = Document()

    for sec in doc.sections:
        sec.page_width = Inches(8.27)
        sec.page_height = Inches(11.69)
        sec.top_margin = Inches(0.8)
        sec.bottom_margin = Inches(0.8)
        sec.left_margin = Inches(0.8)
        sec.right_margin = Inches(0.8)
        sec.different_first_page_header_footer = True

        # Header
        header = sec.header
        hp = header.paragraphs[0]
        hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        hrun = hp.add_run("LabReportHub | Requirements Analysis Document")
        hrun.font.name = "Times New Roman"
        hrun.font.size = Pt(8.5)
        hrun.font.color.rgb = RGBColor(100, 100, 100)

        # Footer
        footer = sec.footer
        fp = footer.paragraphs[0]
        fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        frun1 = fp.add_run("Page ")
        frun1.font.name = "Times New Roman"
        frun1.font.size = Pt(8.5)
        frun1.font.color.rgb = RGBColor(100, 100, 100)
        add_field(fp, "PAGE")
        frun2 = fp.add_run(" of ")
        frun2.font.name = "Times New Roman"
        frun2.font.size = Pt(8.5)
        frun2.font.color.rgb = RGBColor(100, 100, 100)
        add_field(fp, "NUMPAGES")

    # Document Styles
    style_normal = doc.styles['Normal']
    font_normal = style_normal.font
    font_normal.name = 'Times New Roman'
    font_normal.size = Pt(10.5)
    font_normal.color.rgb = RGBColor(30, 30, 30)

    # ------------------ TITLE BLOCK ------------------
    p_meta = doc.add_paragraph()
    p_meta.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_meta = p_meta.add_run("ACADEMIC SOFTWARE ENGINEERING SPECIFICATION")
    r_meta.font.name = "Times New Roman"
    r_meta.font.size = Pt(10.5)
    r_meta.font.bold = True
    r_meta.font.color.rgb = RGBColor(90, 90, 90)
    p_meta.paragraph_format.space_before = Pt(20)
    p_meta.paragraph_format.space_after = Pt(10)

    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_title = p_title.add_run("LabReportHub – Medical Test Report Management\nand Comparison System")
    r_title.font.name = "Times New Roman"
    r_title.font.size = Pt(22)
    r_title.font.bold = True
    r_title.font.color.rgb = RGBColor(20, 20, 20)
    p_title.paragraph_format.space_after = Pt(10)

    p_sub = doc.add_paragraph()
    p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_sub = p_sub.add_run("REQUIREMENTS ANALYSIS DOCUMENT")
    r_sub.font.name = "Times New Roman"
    r_sub.font.size = Pt(13)
    r_sub.font.bold = True
    r_sub.font.color.rgb = RGBColor(60, 60, 60)
    p_sub.paragraph_format.space_after = Pt(20)

    # Meta Table
    meta_rows = [
        ("Document Version", "Version 1.0 (Final Academic Release)"),
        ("Project Title", "LabReportHub – Medical Test Report Management and Comparison System"),
        ("Lifecycle Phase", "Requirements Engineering — Phase 2: Analysis & Modeling"),
        ("Preparation Date", "October 2026"),
        ("Analytical Models", "MoSCoW Prioritization, Use Case Modeling, Feasibility Analysis, Acceptance Criteria"),
        ("System Boundary", "Medical Report Management, Longitudinal Comparison, and Immunization Tracking (Non-Diagnostic)")
    ]
    t_meta = doc.add_table(rows=len(meta_rows), cols=2)
    t_meta.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(t_meta, color="CCCCCC", sz="4")
    for idx, (k, v) in enumerate(meta_rows):
        c0 = t_meta.cell(idx, 0)
        c1 = t_meta.cell(idx, 1)
        c0.width = Inches(2.2)
        c1.width = Inches(4.5)
        set_cell_background(c0, "F5F5F5")
        set_cell_margins(c0, top=60, bottom=60, left=100, right=100)
        set_cell_margins(c1, top=60, bottom=60, left=100, right=100)
        p0 = c0.paragraphs[0]
        r0 = p0.add_run(k)
        r0.font.bold = True
        r0.font.size = Pt(9.5)
        p1 = c1.paragraphs[0]
        r1 = p1.add_run(v)
        r1.font.size = Pt(9.5)

    p_div = doc.add_paragraph()
    p_div.paragraph_format.space_before = Pt(15)
    p_div.paragraph_format.space_after = Pt(15)

    # ------------------ SECTIONS ------------------
    for sec_data in ANALYSIS_SECTIONS:
        # Section Heading
        h1 = doc.add_paragraph()
        r_h1 = h1.add_run(sec_data["title"])
        r_h1.font.name = "Times New Roman"
        r_h1.font.size = Pt(13.5)
        r_h1.font.bold = True
        r_h1.font.color.rgb = RGBColor(17, 19, 21)
        h1.paragraph_format.space_before = Pt(16)
        h1.paragraph_format.space_after = Pt(6)

        for sub in sec_data.get("subsections", []):
            h2 = doc.add_paragraph()
            r_h2 = h2.add_run(sub["heading"])
            r_h2.font.name = "Times New Roman"
            r_h2.font.size = Pt(11.5)
            r_h2.font.bold = True
            r_h2.font.color.rgb = RGBColor(40, 40, 40)
            h2.paragraph_format.space_before = Pt(10)
            h2.paragraph_format.space_after = Pt(4)

            # Paragraphs
            for p_text in sub["text"].split("\n\n"):
                p = doc.add_paragraph()
                p.paragraph_format.line_spacing = 1.15
                p.paragraph_format.space_after = Pt(5)
                # Check for bullet points
                if p_text.startswith("• "):
                    for line in p_text.split("\n"):
                        p_line = doc.add_paragraph(style='List Bullet')
                        p_line.paragraph_format.line_spacing = 1.15
                        p_line.paragraph_format.space_after = Pt(3)
                        r = p_line.add_run(line.replace("• ", ""))
                        r.font.name = "Times New Roman"
                        r.font.size = Pt(10)
                else:
                    r = p.add_run(p_text)
                    r.font.name = "Times New Roman"
                    r.font.size = Pt(10)

            # Tables if any
            if "table" in sub:
                t_info = sub["table"]
                p_cap = doc.add_paragraph()
                r_cap = p_cap.add_run(t_info["caption"])
                r_cap.font.name = "Times New Roman"
                r_cap.font.size = Pt(9.5)
                r_cap.font.bold = True
                r_cap.font.italic = True
                p_cap.paragraph_format.space_before = Pt(8)
                p_cap.paragraph_format.space_after = Pt(3)

                t = doc.add_table(rows=len(t_info["rows"]) + 1, cols=len(t_info["headers"]))
                t.alignment = WD_TABLE_ALIGNMENT.CENTER
                set_table_borders(t, color="B0B0B0", sz="4")

                # Header Row
                for c_idx, h_text in enumerate(t_info["headers"]):
                    cell = t.cell(0, c_idx)
                    set_cell_background(cell, "EAEAEA")
                    set_cell_margins(cell, top=80, bottom=80, left=100, right=100)
                    p_h = cell.paragraphs[0]
                    r_h = p_h.add_run(h_text)
                    r_h.font.name = "Times New Roman"
                    r_h.font.bold = True
                    r_h.font.size = Pt(8.5)

                # Data Rows
                for r_idx, row_data in enumerate(t_info["rows"]):
                    for c_idx, cell_value in enumerate(row_data):
                        cell = t.cell(r_idx + 1, c_idx)
                        if (r_idx % 2) == 1:
                            set_cell_background(cell, "FAFAFA")
                        set_cell_margins(cell, top=60, bottom=60, left=100, right=100)
                        p_c = cell.paragraphs[0]
                        r_c = p_c.add_run(cell_value)
                        r_c.font.name = "Times New Roman"
                        r_c.font.size = Pt(8.5)

                doc.add_paragraph().paragraph_format.space_after = Pt(8)

    doc.save(DOCX_PATH)
    print(f"Analysis DOCX successfully created: {DOCX_PATH}")


# ==============================================================================
# HTML & PUPPETEER PDF EXPORTER
# ==============================================================================
def export_html_and_pdf():
    print(f"Generating Analysis HTML: {HTML_PATH}")
    html_lines = []
    html_lines.append("""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>LabReportHub - Requirements Analysis Document</title>
<style>
  @page {
    size: A4 portrait;
    margin: 22mm 18mm 22mm 18mm;
  }

  body {
    font-family: "Times New Roman", Times, serif;
    font-size: 9.8pt;
    line-height: 1.35;
    color: #1a1a1a;
    margin: 0;
    padding: 0;
  }

  .title-block {
    text-align: center;
    border-bottom: 2px solid #222;
    padding-bottom: 12px;
    margin-bottom: 18px;
  }
  .discipline-tag {
    font-size: 9pt;
    font-weight: bold;
    color: #666;
    letter-spacing: 1px;
    margin-bottom: 8px;
    text-transform: uppercase;
  }
  .main-title {
    font-size: 20pt;
    font-weight: bold;
    color: #111;
    margin: 0 0 6px 0;
    line-height: 1.2;
  }
  .doc-type {
    font-size: 13pt;
    font-weight: bold;
    color: #444;
    margin: 0 0 14px 0;
  }

  table.meta-table {
    width: 100%;
    border-collapse: collapse;
    margin: 12px 0 16px 0;
    font-size: 9pt;
  }
  table.meta-table td {
    padding: 5px 8px;
    border: 1px solid #ccc;
  }
  table.meta-table td.lbl {
    font-weight: bold;
    background: #f4f4f4;
    width: 32%;
  }

  h1.sec-title {
    font-size: 12.5pt;
    font-weight: bold;
    color: #111;
    border-bottom: 1px solid #444;
    padding-bottom: 3px;
    margin: 16px 0 8px 0;
    page-break-after: avoid;
  }

  h2.subsec-title {
    font-size: 10.8pt;
    font-weight: bold;
    color: #2a2a2a;
    margin: 10px 0 4px 0;
    page-break-after: avoid;
  }

  p {
    margin: 0 0 7px 0;
    text-align: justify;
  }

  ul {
    margin: 4px 0 8px 20px;
    padding: 0;
  }
  li {
    margin-bottom: 3px;
  }

  .table-caption {
    font-size: 8.5pt;
    font-weight: bold;
    font-style: italic;
    color: #333;
    margin: 10px 0 3px 0;
    page-break-after: avoid;
  }

  table.data-table {
    width: 100%;
    border-collapse: collapse;
    margin: 4px 0 12px 0;
    font-size: 8pt;
    line-height: 1.2;
    page-break-inside: auto;
  }
  table.data-table tr {
    page-break-inside: avoid;
    page-break-after: auto;
  }
  table.data-table th {
    background: #eaeaea;
    font-weight: bold;
    color: #000;
    text-align: left;
    padding: 4px 6px;
    border: 1px solid #bbb;
  }
  table.data-table td {
    padding: 4px 6px;
    border: 1px solid #ccc;
    vertical-align: top;
  }
  table.data-table tr:nth-child(even) td {
    background: #fafafa;
  }
</style>
</head>
<body>
""")

    # Title Block
    html_lines.append("""
<div class="title-block">
  <div class="discipline-tag">Academic Software Engineering Specification</div>
  <div class="main-title">LabReportHub – Medical Test Report Management and Comparison System</div>
  <div class="doc-type">REQUIREMENTS ANALYSIS DOCUMENT</div>
  <table class="meta-table">
    <tr><td class="lbl">Document Version:</td><td>Version 1.0 (Final Academic Release)</td></tr>
    <tr><td class="lbl">Project Discipline:</td><td>Software Requirements Engineering</td></tr>
    <tr><td class="lbl">Lifecycle Stage:</td><td>Requirements Engineering — Phase 2: Analysis & Modeling</td></tr>
    <tr><td class="lbl">Date of Preparation:</td><td>October 2026</td></tr>
    <tr><td class="lbl">Analytical Framework:</td><td>MoSCoW Prioritization, Use Case Analysis, Feasibility & Acceptance Modeling</td></tr>
    <tr><td class="lbl">System Scope & Boundary:</td><td>Report Storage, Longitudinal Comparison, Vaccine Tracking (Non-Diagnostic Platform)</td></tr>
  </table>
</div>
""")

    # Render Sections
    for sec in ANALYSIS_SECTIONS:
        html_lines.append(f'<h1 class="sec-title">{sec["title"]}</h1>')
        for sub in sec.get("subsections", []):
            html_lines.append(f'<h2 class="subsec-title">{sub["heading"]}</h2>')
            for p_text in sub["text"].split("\n\n"):
                if p_text.startswith("• "):
                    html_lines.append('<ul>')
                    for item in p_text.split("\n"):
                        html_lines.append(f'  <li>{item.replace("• ", "")}</li>')
                    html_lines.append('</ul>')
                else:
                    html_lines.append(f'<p>{p_text}</p>')

            if "table" in sub:
                t = sub["table"]
                html_lines.append(f'<div class="table-caption">{t["caption"]}</div>')
                html_lines.append('<table class="data-table"><thead><tr>')
                for h in t["headers"]:
                    html_lines.append(f'<th>{h}</th>')
                html_lines.append('</tr></thead><tbody>')
                for row in t["rows"]:
                    html_lines.append('<tr>')
                    for c in row:
                        html_lines.append(f'<td>{c}</td>')
                    html_lines.append('</tr>')
                html_lines.append('</tbody></table>')

    html_lines.append("""
</body>
</html>
""")

    with open(HTML_PATH, "w", encoding="utf-8") as f:
        f.write("\n".join(html_lines))
    print(f"Analysis HTML template written: {HTML_PATH}")

    # Puppeteer PDF export
    print(f"Launching Puppeteer for Analysis PDF: {PDF_PATH}")
    html_url = HTML_PATH.replace('\\', '/')
    pdf_dest = PDF_PATH.replace('\\', '/')
    node_script_content = f"""
    import puppeteer from 'puppeteer';

    async function run() {{
      const browser = await puppeteer.launch({{
        headless: true,
        executablePath: "C:\\\\Program Files\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe",
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu']
      }});

      const page = await browser.newPage();
      await page.setViewport({{ width: 1200, height: 1600, deviceScaleFactor: 2 }});
      
      const fileUrl = "file:///{html_url}";
      console.log('Navigating to:', fileUrl);
      await page.goto(fileUrl, {{ waitUntil: ['load', 'networkidle0'], timeout: 60000 }});

      await new Promise(r => setTimeout(r, 1000));

      console.log('Printing PDF to:', "{pdf_dest}");
      await page.pdf({{
        path: "{pdf_dest}",
        format: 'A4',
        landscape: false,
        printBackground: true,
        displayHeaderFooter: true,
        headerTemplate: '<div style="font-size: 8.5pt; font-family: Times New Roman, serif; color: #666; width: 100%; text-align: right; padding-right: 18mm;">LabReportHub | Requirements Analysis Document</div>',
        footerTemplate: '<div style="font-size: 8.5pt; font-family: Times New Roman, serif; color: #666; width: 100%; text-align: center;">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
        margin: {{ top: '22mm', bottom: '22mm', left: '18mm', right: '18mm' }}
      }});

      await browser.close();
      console.log('Puppeteer PDF export completed.');
    }}

    run().catch(err => {{
      console.error('Puppeteer error:', err);
      process.exit(1);
    }});
    """

    script_path = os.path.join(WORKSPACE_DIR, "scripts", "render_analysis_puppeteer.js")
    with open(script_path, "w", encoding="utf-8") as f:
        f.write(node_script_content)

    res = subprocess.run(["node", script_path], capture_output=True, text=True)
    print("Node stdout:", res.stdout)
    if res.stderr:
        print("Node stderr:", res.stderr)

    # Page count audit
    doc_pdf = pdfium.PdfDocument(PDF_PATH)
    page_count = len(doc_pdf)
    print(f"Analysis PDF successfully generated with {page_count} pages.")
    for i in range(page_count):
        page = doc_pdf.get_page(i)
        bitmap = page.render(scale=2.0)
        img = bitmap.to_pil()
        img_path = os.path.join(INSPECT_DIR, f"page_{i+1}.png")
        img.save(img_path)
    print(f"Rendered {page_count} inspection images in: {INSPECT_DIR}")


if __name__ == "__main__":
    export_docx()
    export_html_and_pdf()
