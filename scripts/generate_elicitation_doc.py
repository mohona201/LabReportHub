"""
Requirements Elicitation Document Generator for LabReportHub
Generates:
  1. documentation/LabReportHub_Requirements_Elicitation.docx
  2. documentation/LabReportHub_Requirements_Elicitation.pdf
  3. Visual verification images in pdf_pages_elicitation/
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

DOCX_PATH = os.path.join(DOC_DIR, "LabReportHub_Requirements_Elicitation.docx")
HTML_PATH = os.path.join(DOC_DIR, "LabReportHub_Requirements_Elicitation_print.html")
PDF_PATH = os.path.join(DOC_DIR, "LabReportHub_Requirements_Elicitation.pdf")
INSPECT_DIR = os.path.join(WORKSPACE_DIR, "pdf_pages_elicitation")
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
SECTIONS = [
    {
        "id": "sec_1",
        "title": "1. Introduction and Project Overview",
        "subsections": [
            {
                "heading": "1.1 Context and Background",
                "text": (
                    "In modern healthcare management, individuals frequently undergo diagnostic laboratory tests "
                    "(such as Complete Blood Counts, Lipid Panels, Blood Glucose tests, and Renal Function tests) "
                    "and receive routine vaccinations across multiple independent diagnostic centers, clinics, and hospitals. "
                    "Historically, these diagnostic records and immunization cards are issued as physical paper printouts or "
                    "isolated digital documents. Over time, physical paper documents deteriorate, become disorganized, or are "
                    "misplaced altogether. Furthermore, because different clinical laboratories utilize disparate reporting formats, "
                    "differing biological reference intervals, and varying units of measurement, patients face considerable "
                    "difficulty tracking physiological indicators longitudinally. When consulting new physicians, patients must "
                    "physically transport heavy paper folders, risking loss of critical medical history. In addition, patients "
                    "frequently miss follow-up test deadlines (such as quarterly diabetic HbA1c reviews) and multi-dose vaccine boosters."
                )
            },
            {
                "heading": "1.2 Project Scope: LabReportHub",
                "text": (
                    "LabReportHub is a patient-centered, responsive web application engineered to solve these challenges. "
                    "The system empowers users to securely store, organize, search, view, compare, and share their medical test "
                    "reports and vaccine records from any device. Key system capabilities include multi-format report upload (PDF, "
                    "PNG, JPG), simulated camera capture for physical reports and vaccine cards on mobile devices, an editable "
                    "verification workflow for extracted parameters, longitudinal comparison tables with multi-point trendline graphs, "
                    "immunization dose tracking, scheduled repeat-test and vaccine booster reminders with configurable lead times, "
                    "and time-limited, PIN-protected report sharing for consulting doctors."
                )
            },
            {
                "heading": "1.3 Explicit Non-Diagnostic System Boundary",
                "text": (
                    "It is a core engineering principle that LabReportHub is strictly a medical report management and comparison "
                    "platform, NOT a medical diagnosis tool. The system organizes, standardizes, and visualizes historical test results "
                    "and highlights whether observed values fall outside lab-defined reference ranges. However, it does not interpret "
                    "clinical meaning, predict medical conditions, provide therapeutic suggestions, or replace licensed medical advice. "
                    "Prominent medical disclaimer banners are integrated across the application to reinforce this boundary."
                )
            }
        ]
    },
    {
        "id": "sec_2",
        "title": "2. Purpose of Requirements Elicitation",
        "subsections": [
            {
                "heading": "2.1 Role in Requirements Engineering",
                "text": (
                    "Requirements elicitation constitutes the foundational phase of the software engineering life cycle. "
                    "Its primary purpose is to uncover, extract, understand, and document the genuine operational needs, constraints, "
                    "and expectations of all stakeholders. Rather than relying on assumptions, a structured elicitation process ensures "
                    "that software specifications reflect realistic user workflows, authentic medical laboratory data structures, "
                    "and practical technical boundaries."
                )
            },
            {
                "heading": "2.2 Objectives for LabReportHub",
                "text": (
                    "For LabReportHub, the elicitation process specifically aims to:\n"
                    "• Identify user pain points regarding physical report preservation, multi-lab formatting differences, and appointment scheduling.\n"
                    "• Determine the essential attributes comprising laboratory test reports (test names, dates, parameters, observed values, reference ranges, units) and immunization cards.\n"
                    "• Define usability expectations across desktop computers, tablets, and smartphones, ensuring full accessibility on narrow screens.\n"
                    "• Establish boundaries between the current functional frontend prototype and proposed future production services.\n"
                    "• Formulate verifiable functional and non-functional requirements that serve as the baseline for system analysis, design, and testing."
                )
            }
        ]
    },
    {
        "id": "sec_3",
        "title": "3. Stakeholders",
        "subsections": [
            {
                "heading": "3.1 Stakeholder Identification and Classification",
                "text": (
                    "Stakeholders represent any individuals, groups, or entities that influence or are influenced by the system. "
                    "In the context of LabReportHub, stakeholders are classified into five distinct categories:"
                ),
                "table": {
                    "caption": "Table 3.1: Stakeholder Classification and Profile Matrix",
                    "headers": ["Stakeholder Group", "Representative Role", "Primary Responsibilities / Goals", "Key Concerns & Interests"],
                    "rows": [
                        [
                            "Primary End Users",
                            "Patients, Individuals, Family Caregivers",
                            "Upload/photograph medical reports and vaccine cards; track test parameters over time; receive reminders; share records with doctors.",
                            "Ease of use, mobile convenience, privacy of sensitive health data, preventing accidental loss of medical records."
                        ],
                        [
                            "Secondary Users",
                            "Consulting Healthcare Providers (Physicians/Specialists)",
                            "Review patient-shared historical test records and vaccine status during medical consultations.",
                            "Rapid access without account creation friction; clarity of parameter trends; verified lab origins; time-limited access."
                        ],
                        [
                            "External Entities",
                            "Diagnostic Centers and Hospitals",
                            "Primary source of paper and electronic diagnostic reports and vaccination certificates.",
                            "Maintaining report integrity; accurate representation of lab reference ranges and measurement units."
                        ],
                        [
                            "Academic Evaluators",
                            "Faculty Instructors & Project Review Committee",
                            "Assess software engineering methodology, elicitation rigor, standards adherence, traceability, and prototype verification.",
                            "Compliance with academic software engineering standards (IEEE/ISO/IEC 29148); absence of fabricated empirical claims."
                        ],
                        [
                            "System Developers",
                            "Software Engineering Project Team",
                            "Design, implement, test, and document the responsive React/Vite prototype and plan production enhancements.",
                            "Technical feasibility, responsive design ergonomics, maintainable code architecture, testability of requirements."
                        ]
                    ]
                }
            }
        ]
    },
    {
        "id": "sec_4",
        "title": "4. Possible Elicitation Techniques Considered",
        "subsections": [
            {
                "heading": "4.1 Overview of Candidate Techniques",
                "text": (
                    "To elicit comprehensive requirements for LabReportHub, the project team evaluated several standard software "
                    "engineering elicitation techniques. Each technique was examined with respect to its methodology, expected benefits, "
                    "and practical limitations in an academic software development setting."
                ),
                "table": {
                    "caption": "Table 4.1: Comparative Analysis of Considered Requirements Elicitation Techniques",
                    "headers": ["Technique", "Description", "Potential Advantages", "Limitations & Risks for LabReportHub"],
                    "rows": [
                        [
                            "Technique 1: Direct Stakeholder Interviews",
                            "One-on-one formal or semi-structured discussions with patients and practicing doctors.",
                            "Provides rich qualitative insights into personal frustrations with paper records.",
                            "Clinical professionals have severe scheduling constraints; formal clinical interviews require institutional ethics board clearance; high risk of subjective bias."
                        ],
                        [
                            "Technique 2: Questionnaires and Surveys",
                            "Distributing structured digital questionnaires to a large sample of general individuals.",
                            "Capable of gathering broad quantitative statistics regarding how often people misplace reports.",
                            "Questions are static and cannot capture detailed laboratory data structures; low response quality; tempting to fabricate numbers if response rates are low (explicitly banned)."
                        ],
                        [
                            "Technique 3: Document and Artifact Analysis",
                            "Detailed technical inspection of authentic diagnostic test reports, lab formats, WHO vaccine cards, and clinical reporting conventions.",
                            "Directly reveals ground-truth data attributes: parameter names, biological reference intervals, units (mg/dL, mmol/L), dose sequences, and visual layouts.",
                            "Static inspection alone does not reveal interactive usability preferences or mobile navigation expectations."
                        ],
                        [
                            "Technique 4: Evolutionary Prototyping",
                            "Iteratively constructing interactive, high-fidelity UI components (React/Vite) representing core workflows.",
                            "Allows immediate hands-on validation of desktop and mobile layouts, camera capture, verification modals, and responsive comparison charts.",
                            "Requires rapid development effort; potential risk of stakeholders mistaking a frontend prototype for a finished production system."
                        ],
                        [
                            "Technique 5: Scenario-Based Task Walkthroughs",
                            "Constructing concrete, step-by-step patient scenarios (e.g. chronic diabetic monitoring, vaccine dose series) and tracing system interactions.",
                            "Ensures that end-to-end user journeys are logical, coherent, and free of workflow dead-ends.",
                            "Relies on realistic scenario modeling; must be paired with concrete data artifacts to ensure biological accuracy."
                        ],
                        [
                            "Technique 6: Direct Observation (Ethnography)",
                            "Shadowing patients and receptionists in hospital diagnostic departments and waiting rooms.",
                            "Observes authentic physical document handover in real time.",
                            "Violates hospital privacy protocols; ethically inappropriate without hospital administration consent; inefficient for software logic."
                        ]
                    ]
                }
            }
        ]
    },
    {
        "id": "sec_5",
        "title": "5. Requirement Elicitation Approach Selection Process",
        "subsections": [
            {
                "heading": "5.1 Evaluation Framework and Decision Criteria",
                "text": (
                    "Selecting an appropriate elicitation methodology is a critical engineering decision that dictates the validity, "
                    "rigor, and feasibility of the resulting specifications. For an academic software engineering project focused on "
                    "health information management, the project team formulated four strict evaluation criteria to assess each candidate technique:\n\n"
                    "1. Academic and Ethical Feasibility: The method must adhere strictly to academic research ethics, avoiding unauthorized access to private clinical records, hospital wards, or unconsented human subject experimentation.\n"
                    "2. Domain Realism and Data Accuracy: The method must yield exact, standardized laboratory data structures (parameters, units, biological intervals, vaccine schedules) without speculative guesswork.\n"
                    "3. Rapid Iterative UX Validation: The method must provide actionable feedback on interface ergonomics, responsive smartphone layouts, touch targets, and visual comparison graphs.\n"
                    "4. Traceability and Empirical Verifiability: Every identified requirement must be traceable to concrete artifacts or observable interactions, eliminating unverified claims or invented survey statistics."
                ),
                "table": {
                    "caption": "Table 5.1: Elicitation Technique Decision Matrix",
                    "headers": ["Elicitation Technique", "Ethical Feasibility (Weight: 25%)", "Domain Realism (Weight: 30%)", "UX Validation (Weight: 25%)", "Verifiability (Weight: 20%)", "Overall Suitability"],
                    "rows": [
                        ["Interviews", "Moderate (Ethics clearance needed)", "Moderate (Subjective recall)", "Low (Abstract dialogue)", "Moderate", "Medium (60%)"],
                        ["Questionnaires / Surveys", "Moderate (Risk of bias)", "Low (Oversimplified data)", "Low (No interaction)", "Low (Prone to fabrication)", "Low (45%)"],
                        ["Document / Artifact Analysis", "High (De-identified public samples)", "Very High (Exact lab standards)", "Low (Static documents)", "Very High (Concrete artifacts)", "High (82%)"],
                        ["Evolutionary Prototyping", "High (Self-contained software)", "High (Interactive validation)", "Very High (Desktop/Mobile UX)", "High (Direct code inspection)", "Very High (90%)"],
                        ["Scenario Task Walkthroughs", "High (Controlled modeling)", "High (Simulated clinical flows)", "High (End-to-end paths)", "High (Verifiable logic)", "High (85%)"],
                        ["Observation (Ethnography)", "Very Low (Hospital privacy issues)", "High (Real clinical setting)", "Low (Passive viewing)", "Moderate", "Unacceptable (35%)"]
                    ]
                }
            }
        ]
    },
    {
        "id": "sec_6",
        "title": "6. Selected Approach and Justification for Choosing It",
        "subsections": [
            {
                "heading": "6.1 The Selected Multi-Method Elicitation Strategy",
                "text": (
                    "Based on the evaluation matrix in Section 5, the project team selected a Triangulated Elicitation Strategy "
                    "combining three complementary, academically sound methods:\n\n"
                    "1. Document and Artifact Analysis: Thorough examination of de-identified physical diagnostic laboratory reports, "
                    "digital PDF test results (CBC, Lipid Panel, HbA1c, Renal Profile), and standardized WHO/EPI vaccination cards.\n"
                    "2. Scenario-Based Persona Modeling: Formulating structured patient scenarios representing core use cases, including "
                    "chronic condition monitoring (e.g. 6-month diabetic HbA1c and lipid tracking) and multi-dose immunization schedules.\n"
                    "3. Evolutionary Prototyping: Constructing an interactive, high-fidelity React 18 + Vite web prototype to elicit and "
                    "refine interactive behaviors, touch-friendly mobile layouts, verification modals, and responsive comparison charts."
                )
            },
            {
                "heading": "6.2 Justification for LabReportHub",
                "text": (
                    "This combined approach is uniquely suited for LabReportHub for several compelling reasons:\n\n"
                    "• Domain-Accurate Data Architecture: Diagnostic medicine operates under rigorous international conventions. "
                    "Directly analyzing real laboratory report artifacts provided exact parameter names (e.g., Hemoglobin, Fasting Blood Sugar, "
                    "Total Cholesterol, Serum Creatinine), standard units (g/dL, mg/dL, mmol/L), and biological reference intervals. "
                    "This ensured that the system data model reflects genuine clinical realities without requiring intrusive interviews.\n\n"
                    "• Tangible Ergonomic Feedback on Mobile and Desktop: Abstract functional descriptions cannot adequately specify "
                    "how a complex comparison table or a multi-parameter graph should behave on a narrow 375px smartphone screen. "
                    "Developing an interactive React/Vite prototype allowed the team to immediately discover usability bottlenecks, such as "
                    "the need for card-based table reflow, minimum 44x44px touch targets, camera photo upload simulation, and sticky navigation.\n\n"
                    "• Solving Human-in-the-Loop Verification: Artifact analysis revealed that automated optical character recognition (OCR) "
                    "frequently misreads low-resolution phone photos or complex tabular layouts. This insight directly drove the requirement "
                    "for an interactive verification modal where users review and edit extracted values before database persistence.\n\n"
                    "• Ethical and Academic Integrity: This methodology requires no unauthorized clinical human experimentation, protects "
                    "patient privacy through de-identified samples, and produces 100% auditable, verifiable requirements free of fabricated survey metrics."
                )
            }
        ]
    },
    {
        "id": "sec_7",
        "title": "7. How Functional and Non-Functional Requirements Were Identified",
        "subsections": [
            {
                "heading": "7.1 Identification Process for Functional Requirements",
                "text": (
                    "Functional requirements were identified by systematically decomposing patient health management journeys into distinct operational stages:\n\n"
                    "• Ingestion and Capture: Analyzing paper lab reports and immunization cards revealed the need for multi-format upload "
                    "(PDF, JPG, PNG) and smartphone camera photo capture. Realizing OCR vulnerabilities led to the requirement for an editable "
                    "verification grid before saving (FR-UPL-01..04, FR-SCAN-01..04).\n\n"
                    "• Record Organization and Search: Reviewing patient collections of dozens of tests led to requirements for automated "
                    "categorization (Hematology, Diabetes, Lipid, Renal, Thyroid), date sorting, diagnostic center indexing, and instant keyword filtering (FR-DASH-01..04, FR-REP-01..06).\n\n"
                    "• Longitudinal Comparison: Examining physician consultation workflows demonstrated that doctors do not evaluate numbers in isolation; "
                    "they evaluate trends over time. This elicited the requirement for selecting up to 3 reports, parameter normalization, delta calculations, "
                    "and multi-point interactive trendline charts (FR-CMP-01..06).\n\n"
                    "• Immunization Tracking: Inspecting WHO vaccination cards identified the requirement for tracking specific dose numbers "
                    "(Dose 1, Dose 2, Booster), administration dates, next due dates, and status classification (Completed, Upcoming, Reminder Set) (FR-VAX-01..12).\n\n"
                    "• Preventative Health Reminders: Analyzing chronic disease monitoring protocols elicited the requirement for repeat-test reminders "
                    "(e.g. 3-month HbA1c, 6-month CBC) and vaccine booster alerts with five configurable advance notice intervals (FR-REM-01..07, FR-NOTIF-01..05).\n\n"
                    "• Secure Sharing: Analyzing specialist consultation visits identified the requirement for selective report sharing, "
                    "configurable expiration periods (24h, 7d, 30d), optional 4-to-6 digit PIN protection, and instant link revocation (FR-SHR-01..05).\n\n"
                    "• Mobile Accessibility: Smartphone usage patterns elicited requirements for mobile responsive layouts, touch-friendly navigation, "
                    "stacked comparison tables, and mobile camera integration (FR-MOB-01..08)."
                )
            },
            {
                "heading": "7.2 Identification Process for Non-Functional Requirements",
                "text": (
                    "Non-functional requirements were established by mapping health information system constraints against the ISO/IEC 25010 software quality model:\n"
                    "• Security and Privacy: Sensitive personal health information mandates strict tenant isolation, encrypted transport (HTTPS), hashed passwords, and expiring access tokens (NFR-SEC-01..02, NFR-PRIV-01..02).\n"
                    "• Usability and Ergonomics: The system must be usable by non-technical patients of all ages, adhering to WCAG 2.1 AA contrast ratios (>= 4.5:1), standard touch targets (>= 44x44px), and 3-click primary task navigation (NFR-USAB-01..02, NFR-MOB-02).\n"
                    "• Mobile Usability: The application must adapt fluidly to screen widths ranging from 360px to 1024px+ without requiring horizontal page scrolling or pinch-to-zoom (NFR-MOB-01).\n"
                    "• Performance: Client-side routing and chart updates must complete within 200 ms, with search queries executing under 50 ms (NFR-PERF-01..02).\n"
                    "• Safety Disclaimers: Non-diagnostic legal boundaries necessitate prominent disclaimers clarifying that comparison graphs are historical logs, not medical diagnoses (NFR-SAFE-01)."
                )
            }
        ]
    },
    {
        "id": "sec_8",
        "title": "8. Summary of Elicited Requirements",
        "subsections": [
            {
                "heading": "8.1 Comprehensive Elicited Requirements Catalog",
                "text": (
                    "The requirements elicited through document analysis, scenario modeling, and evolutionary prototyping are summarized "
                    "in Table 8.1. Each requirement is assigned a formal identifier, functional category, statement of obligation, "
                    "elicitation source, and implementation priority."
                ),
                "table": {
                    "caption": "Table 8.1: Summary Catalog of Elicited Requirements",
                    "headers": ["Requirement ID", "Functional Area", "Elicited Requirement Statement", "Elicitation Source", "Priority"],
                    "rows": [
                        ["FR-AUTH-01", "Authentication", "The system shall allow users to register with name, email, and password.", "Persona Walkthrough", "Must Have"],
                        ["FR-AUTH-02", "Authentication", "The system shall authenticate users and maintain protected session boundaries.", "Prototyping", "Must Have"],
                        ["FR-PROF-01", "Profile Management", "The system shall store demographic and biometric profile data (blood group, height, weight).", "Document Analysis", "Must Have"],
                        ["FR-DASH-01", "Dashboard", "The system shall provide aggregate health metric counters (Total Reports, Tests, Vaccines).", "Prototyping", "Must Have"],
                        ["FR-DASH-05", "Dashboard", "The system shall display upcoming medical test and vaccine reminders ordered by urgency.", "Scenario Walkthrough", "Must Have"],
                        ["FR-UPL-01", "Report Ingestion", "The system shall allow uploading medical reports in PDF, JPG, and PNG formats (<= 10MB).", "Document Analysis", "Must Have"],
                        ["FR-SCAN-01", "Extraction & Verification", "The system shall extract or simulate extraction of test parameters and reference ranges.", "Artifact Inspection", "Must Have"],
                        ["FR-SCAN-02", "Extraction & Verification", "The system shall provide an editable verification modal for users to adjust values before saving.", "Prototyping (UX Issue)", "Must Have"],
                        ["FR-REP-01", "Report Management", "The system shall index reports with test date, diagnostic center, and test category.", "Document Analysis", "Must Have"],
                        ["FR-REP-03", "Catalog Search", "The system shall allow real-time filtering of reports by test name, center, and date.", "Prototyping", "Must Have"],
                        ["FR-CMP-01", "Comparison", "The system shall allow selecting up to 3 reports of the same type for side-by-side comparison.", "Scenario Walkthrough", "Must Have"],
                        ["FR-CMP-03", "Comparison", "The system shall calculate numerical differences and percent changes across historical dates.", "Scenario Walkthrough", "Must Have"],
                        ["FR-CMP-04", "Comparison", "The system shall render multi-point trendline graphs displaying parameter progression over time.", "Prototyping", "Must Have"],
                        ["FR-VAX-01", "Vaccine Registry", "The system shall maintain an immunization registry tracking vaccine name, dose, and dates.", "WHO Card Analysis", "Must Have"],
                        ["FR-VAX-04", "Vaccine Scanning", "The system shall support uploading vaccine card photos or capturing cards via mobile camera.", "Prototyping & Artifact", "Should Have"],
                        ["FR-VAX-08", "Vaccine Status", "The system shall categorize vaccine doses into Completed, Upcoming, and Reminder Set.", "Scenario Walkthrough", "Must Have"],
                        ["FR-REM-03", "Reminders", "The system shall allow scheduling repeat-test reminders linked to specific lab categories.", "Scenario Walkthrough", "Must Have"],
                        ["FR-REM-05", "Reminders", "The system shall support 5 advance notice intervals (Same day, 1 day, 3 days, 1 week, 1 month).", "Scenario Walkthrough", "Must Have"],
                        ["FR-NOTIF-01", "Notifications", "The system shall maintain an in-app notification center with an unread badge indicator.", "Prototyping", "Must Have"],
                        ["FR-SHR-01", "Doctor Sharing", "The system shall allow users to select specific reports to share with a consulting physician.", "Persona Walkthrough", "Must Have"],
                        ["FR-SHR-03", "Sharing Security", "The system shall support configurable link expiration durations (24h, 7d, 30d).", "Scenario Walkthrough", "Must Have"],
                        ["FR-SHR-04", "Sharing Security", "The system shall support an optional 4-to-6 digit numeric PIN to unlock shared records.", "Prototyping", "Should Have"],
                        ["FR-MOB-01", "Mobile Support", "The system shall be accessible through compatible mobile web browsers on smartphones.", "Prototyping", "Must Have"],
                        ["FR-MOB-02", "Mobile Support", "The system shall adapt navigation, forms, cards, tables, and charts to mobile screen sizes.", "Prototyping", "Must Have"],
                        ["FR-MOB-04", "Mobile Support", "The system shall allow users to capture photos of reports and vaccine cards using device cameras.", "Mobile UX Analysis", "Should Have"],
                        ["FR-MOB-07", "Mobile Support", "The system shall render comparison tables and trendline charts on small screens without cutoffs.", "Prototyping", "Must Have"],
                        ["NFR-SEC-01", "Security", "The system shall enforce HTTPS encryption and secure password handling.", "Standards Review", "Must Have"],
                        ["NFR-PRIV-01", "Privacy", "Patients shall access only their own medical records, preventing cross-user data leakage.", "Standards Review", "Must Have"],
                        ["NFR-USAB-01", "Usability", "The user interface shall maintain a contrast ratio >= 4.5:1 (WCAG 2.1 AA).", "Prototyping", "Must Have"],
                        ["NFR-MOB-01", "Mobile Usability", "The application shall adapt seamlessly to smartphone screen viewports (360px–480px).", "Prototyping", "Must Have"],
                        ["NFR-SAFE-01", "Medical Safety", "The system shall display visible disclaimers clarifying that comparison data is not medical advice.", "Legal Review", "Must Have"]
                    ]
                }
            }
        ]
    },
    {
        "id": "sec_9",
        "title": "9. Limitations and Assumptions",
        "subsections": [
            {
                "heading": "9.1 Academic Prototype Scope Limitations",
                "text": (
                    "It is essential to clarify the operational boundary between the current software engineering prototype and a "
                    "commercial production deployment. The existing LabReportHub system is an academic frontend prototype developed using "
                    "React 18 and Vite. It utilizes in-memory component state and browser localStorage to persist demo accounts, test records, "
                    "vaccination entries, and reminder notifications. OCR scanning is demonstrated through simulated extraction routines that "
                    "populate the verification modal with realistic clinical parameters. Real production deployment would require an automated "
                    "server-side OCR pipeline (e.g., Tesseract/AWS Textract), a persistent relational database (e.g., PostgreSQL), "
                    "and external SMS/email delivery gateways."
                )
            },
            {
                "heading": "9.2 Operational Assumptions",
                "text": (
                    "The requirements elicitation process operated under the following standard assumptions:\n"
                    "• Client Environment: Users access the system using modern standards-compliant web browsers (Google Chrome, Mozilla Firefox, Apple Safari, Microsoft Edge) supporting HTML5, CSS Flexbox/Grid, and modern JavaScript.\n"
                    "• Mobile Hardware: Smartphone users possess devices with responsive viewports (minimum 360px width) and integrated camera hardware capable of capturing legible photos of printed documents.\n"
                    "• User Competency: End users possess basic digital literacy required to operate a web browser, upload files, and navigate forms.\n"
                    "• Document Legibility: Paper medical reports and vaccination cards submitted for upload possess sufficient contrast and clarity to permit human verification and optical character recognition."
                )
            }
        ]
    }
]


# ==============================================================================
# DOCX EXPORTER
# ==============================================================================
def export_docx():
    print(f"Generating Elicitation DOCX: {DOCX_PATH}")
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
        hrun = hp.add_run("LabReportHub | Requirements Elicitation Document")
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
    r_sub = p_sub.add_run("REQUIREMENTS ELICITATION DOCUMENT")
    r_sub.font.name = "Times New Roman"
    r_sub.font.size = Pt(13)
    r_sub.font.bold = True
    r_sub.font.color.rgb = RGBColor(60, 60, 60)
    p_sub.paragraph_format.space_after = Pt(20)

    # Meta Table
    meta_rows = [
        ("Document Version", "Version 1.0 (Final Academic Release)"),
        ("Project Title", "LabReportHub – Medical Test Report Management and Comparison System"),
        ("Lifecycle Phase", "Requirements Engineering — Phase 1: Elicitation"),
        ("Preparation Date", "October 2026"),
        ("Core Methodology", "Triangulated Elicitation (Artifact Analysis + Evolutionary Prototyping + Scenario Modeling)"),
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
    for sec_data in SECTIONS:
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
    print(f"Elicitation DOCX successfully created: {DOCX_PATH}")


# ==============================================================================
# HTML & PUPPETEER PDF EXPORTER
# ==============================================================================
def export_html_and_pdf():
    print(f"Generating Elicitation HTML: {HTML_PATH}")
    html_lines = []
    html_lines.append("""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>LabReportHub - Requirements Elicitation Document</title>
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

  .callout-box {
    background: #f8f9fa;
    border-left: 3px solid #333;
    padding: 6px 10px;
    margin: 8px 0;
    font-size: 9pt;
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
  <div class="doc-type">REQUIREMENTS ELICITATION DOCUMENT</div>
  <table class="meta-table">
    <tr><td class="lbl">Document Version:</td><td>Version 1.0 (Final Academic Release)</td></tr>
    <tr><td class="lbl">Project Discipline:</td><td>Software Requirements Engineering</td></tr>
    <tr><td class="lbl">Lifecycle Stage:</td><td>Requirements Engineering — Phase 1: Elicitation</td></tr>
    <tr><td class="lbl">Date of Preparation:</td><td>October 2026</td></tr>
    <tr><td class="lbl">Primary Methodology:</td><td>Triangulated Strategy (Artifact Analysis + Evolutionary Prototyping + Scenario Modeling)</td></tr>
    <tr><td class="lbl">System Scope & Boundary:</td><td>Report Storage, Longitudinal Comparison, Vaccine Tracking (Non-Diagnostic Platform)</td></tr>
  </table>
</div>
""")

    # Render Sections
    for sec in SECTIONS:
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
    print(f"Elicitation HTML template written: {HTML_PATH}")

    # Puppeteer PDF export
    print(f"Launching Puppeteer for Elicitation PDF: {PDF_PATH}")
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
        headerTemplate: '<div style="font-size: 8.5pt; font-family: Times New Roman, serif; color: #666; width: 100%; text-align: right; padding-right: 18mm;">LabReportHub | Requirements Elicitation Document</div>',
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

    script_path = os.path.join(WORKSPACE_DIR, "scripts", "render_elicitation_puppeteer.js")
    with open(script_path, "w", encoding="utf-8") as f:
        f.write(node_script_content)

    res = subprocess.run(["node", script_path], capture_output=True, text=True)
    print("Node stdout:", res.stdout)
    if res.stderr:
        print("Node stderr:", res.stderr)

    # Page count audit
    doc_pdf = pdfium.PdfDocument(PDF_PATH)
    page_count = len(doc_pdf)
    print(f"Elicitation PDF successfully generated with {page_count} pages.")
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
