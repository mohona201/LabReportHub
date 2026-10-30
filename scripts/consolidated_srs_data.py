"""
Consolidated SRS Data Module for LabReportHub
Defines the structured content for the 15-page Consolidated SRS document:
LabReportHub – Software Requirements Specification (SRS)
Integrating:
  - Section 1: Introduction and Project Overview (Page 3)
  - Section 2: Requirements Elicitation & Approach Selection (Pages 4-5)
  - Section 3: Requirements Analysis & Prioritization (Pages 6-7)
  - Section 4: Overall System Description (Page 8)
  - Section 5: External Interface Requirements (Page 9)
  - Section 6: Formal Functional Requirements (Pages 10-12)
  - Section 7: Data Requirements and Logical Data Model (Page 13)
  - Section 8: Non-Functional Requirements (Page 14)
  - Section 9: Use Cases & Acceptance Criteria (Page 15)
  - Section 10: Traceability, Limitations & References (Page 15)
"""

PAGES_DATA = [
    # =========================================================================
    # PAGE 1: TITLE PAGE
    # =========================================================================
    {
        "page_num": 1,
        "title": "Title Page",
        "type": "title_page",
        "content": {
            "discipline": "ACADEMIC SOFTWARE ENGINEERING SPECIFICATION",
            "main_title": "LabReportHub",
            "subtitle": "Medical Test Report Management and Comparison System",
            "edition": "CONSOLIDATED SOFTWARE REQUIREMENTS SPECIFICATION (SRS)",
            "edition_desc": "Integrating Requirements Elicitation, Requirements Analysis, and System Specification",
            "academic_meta": [
                ("Project Title", "LabReportHub – Medical Test Report Management and Comparison System"),
                ("Document Type", "Consolidated Software Requirements Specification (SRS)"),
                ("Document Version", "1.0 (Final Academic Release)"),
                ("Standard Framework", "Guided by ISO/IEC/IEEE 29148:2018 (Systems and Software Engineering — Life Cycle Processes — Requirements Engineering)"),
                ("Lifecycle Phases", "Phase 1: Elicitation | Phase 2: Analysis & Prioritization | Phase 3: System Specification"),
                ("Operating Platforms", "Responsive Web Application (Desktop, Tablet, and Smartphone Browsers)"),
                ("Implementation State", "Frontend Prototype (React 18 + Vite) & Proposed Production Architecture"),
                ("Date of Preparation", "October 2026")
            ],
            "demo_profile": {
                "title": "Demonstration Baseline Persona (Academic Workflow Context)",
                "fields": [
                    ("Patient Name", "Mohona Hossain Madhu"),
                    ("Biometric Details", "Blood Group: O+ | Height: 162 cm | Weight: 58 kg"),
                    ("Demonstration Scenario", "Diabetic monitoring (HbA1c), lipid evaluation, hepatitis B vaccine tracking, repeat-test reminders"),
                    ("Context Purpose", "Illustrative workflow validation and interface walkthroughs only")
                ]
            },
            "disclaimer": (
                "ACADEMIC HEALTH-IT NOTICE & NON-DIAGNOSTIC BOUNDARY: LabReportHub is engineered strictly as an educational and "
                "practical software engineering project for medical test report organization, longitudinal historical comparison, "
                "immunization tracking, and calendar reminders. The system does not provide clinical diagnoses, medical interpretations, "
                "or therapeutic recommendations. All sample medical data used during evaluation are demonstration baselines."
            )
        }
    },

    # =========================================================================
    # PAGE 2: DOCUMENT CONTROL & TABLE OF CONTENTS
    # =========================================================================
    {
        "page_num": 2,
        "title": "Document Control & Table of Contents",
        "sections": [
            {
                "heading": "Document Control & Revision History",
                "table": {
                    "caption": "Table 0.1: Document Revision and Review History",
                    "headers": ["Version", "Release Date", "Author / Role", "Primary Changes & Review Notes"],
                    "rows": [
                        ["0.1", "07 Oct 2026", "Requirements Team", "Initial elicitation draft, artifact review, and core persona scenarios."],
                        ["0.5", "11 Oct 2026", "Analysis Team", "Requirements analysis, MoSCoW prioritization, and interface modeling."],
                        ["0.9", "14 Oct 2026", "System Architect", "Drafting of ISO/IEC/IEEE 29148 formal requirement statements."],
                        ["1.0", "15 Oct 2026", "Lead Project Team", "Final consolidated release integrating Elicitation, Analysis, and SRS."]
                    ]
                }
            },
            {
                "heading": "Table of Contents",
                "toc": [
                    ("1. Introduction and Project Overview", "Page 3"),
                    ("  1.1 Background & Problem Statement | 1.2 Purpose & Scope | 1.3 Definitions & Disclaimers", "Page 3"),
                    ("2. Requirements Elicitation and Approach Selection", "Page 4"),
                    ("  2.1 Elicitation Purpose | 2.2 Stakeholders | 2.3 Candidate Techniques Considered", "Page 4"),
                    ("  2.4 Selection Process & Matrix | 2.5 Selected Approach Justification | 2.6 Elicited Needs Summary", "Page 5"),
                    ("3. Requirements Analysis and Prioritization", "Page 6"),
                    ("  3.1 Classification | 3.2 Functional Module Analysis | 3.3 Non-Functional Analysis", "Page 6"),
                    ("  3.4 MoSCoW Prioritization | 3.5 Feasibility & Constraints | 3.6 Trade-offs | 3.7 Validation", "Page 7"),
                    ("4. Overall System Description", "Page 8"),
                    ("  4.1 Product Perspective | 4.2 User Classes | 4.3 Environment | 4.4 Prototype vs Production", "Page 8"),
                    ("5. External Interface Requirements", "Page 9"),
                    ("  5.1 User Interfaces (Desktop & Mobile) | 5.2 Responsive Layouts | 5.3 Hardware & Software APIs", "Page 9"),
                    ("6. Formal Functional Requirements", "Page 10"),
                    ("  6.1 Auth & Profile | 6.2 Upload, Camera Capture & Verification Modal", "Page 10"),
                    ("  6.3 Catalog Search & Longitudinal Comparison | 6.4 Vaccine Records & Card Scanning", "Page 11"),
                    ("  6.5 Reminders & Notifications | 6.6 Sharing, Settings, Recovery & Mobile Requirements", "Page 12"),
                    ("7. Data Requirements and Logical Data Model", "Page 13"),
                    ("  7.1 Entity Relationships | 7.2 ER Diagram | 7.3 Data Dictionary | 7.4 Date & Storage Rules", "Page 13"),
                    ("8. Non-Functional Requirements", "Page 14"),
                    ("  8.1 Security & Privacy | 8.2 Usability & Accessibility | 8.3 Mobile Usability & Performance", "Page 14"),
                    ("9. Use Cases and Acceptance Criteria", "Page 15"),
                    ("  9.1 Principal Use Cases (UC-01..10) | 9.2 Observable Acceptance Criteria (AC-01..05)", "Page 15"),
                    ("10. Requirements Traceability, Limitations, and References", "Page 15"),
                    ("  10.1 Traceability Matrix | 10.2 Prototype Roadmap | 10.3 Formal References", "Page 15")
                ]
            }
        ]
    },

    # =========================================================================
    # PAGE 3: SECTION 1 — INTRODUCTION AND PROJECT OVERVIEW
    # =========================================================================
    {
        "page_num": 3,
        "title": "1. Introduction and Project Overview",
        "sections": [
            {
                "heading": "1.1 Project Background and Problem Statement",
                "paragraphs": [
                    "Modern personal healthcare involves interacting with multiple diagnostic centers, clinical laboratories, and hospitals. Over time, patients accumulate diverse physical diagnostic reports (e.g., Complete Blood Count, Lipid Profile, Blood Glucose, Renal Function, Liver Function) and immunization cards. This fragmented workflow creates substantial challenges: physical paper documents are easily misplaced, deteriorate over time, and are cumbersome to transport during medical consultations. Furthermore, because different laboratories employ disparate report formats, measurement units, and reference ranges, patients struggle to understand physiological changes over time. Additionally, patients frequently forget follow-up test schedules (e.g., quarterly diabetic HbA1c reviews) and vaccine booster deadlines."
                ]
            },
            {
                "heading": "1.2 Purpose, Objectives, and Scope",
                "paragraphs": [
                    "LabReportHub is a patient-centered, responsive web application engineered to centralize, organize, compare, and manage personal medical test reports and vaccine records. The primary objectives are: (1) Provide secure storage and multi-format upload (PDF, JPG, PNG) with mobile camera support; (2) Enable human-in-the-loop verification of extracted clinical parameters; (3) Facilitate longitudinal comparison across historical tests with variance calculations and visual trendlines; (4) Track immunization dose schedules; (5) Automate preventative health reminders with configurable lead times; and (6) Support time-limited, PIN-protected report sharing for physician consultations across desktop, tablet, and smartphone devices."
                ]
            },
            {
                "heading": "1.3 Stakeholders and Intended Audience",
                "paragraphs": [
                    "The primary stakeholders are: Patients and Caregivers who upload, track, and manage personal health records; Consulting Healthcare Providers who review patient-shared historical reports during visits; System Developers and Maintainers responsible for system construction; and Academic Evaluators assessing software engineering rigor, standards compliance, and prototype fidelity."
                ]
            },
            {
                "heading": "1.4 Definitions, Acronyms, and Explicit Non-Diagnostic Boundary",
                "paragraphs": [
                    "Key definitions: OCR (Optical Character Recognition); Biometric Baseline (demographic health metrics including blood group, height, and weight); Longitudinal Comparison (side-by-side analysis of identical test types over time); Biological Reference Interval (normal clinical range for a parameter).",
                    "Mandatory Non-Diagnostic Boundary: LabReportHub is strictly a medical report management and comparison platform, NOT a medical diagnosis tool. The system organizes, standardizes, and visualizes historical data, but does not interpret clinical conditions, suggest medications, or replace professional medical advice. Prominent disclaimers reinforce this boundary throughout the application."
                ]
            }
        ]
    },

    # =========================================================================
    # PAGE 4: SECTION 2 — REQUIREMENTS ELICITATION AND APPROACH SELECTION (PART 1)
    # =========================================================================
    {
        "page_num": 4,
        "title": "2. Requirements Elicitation and Approach Selection",
        "sections": [
            {
                "heading": "2.1 Purpose of Requirements Elicitation",
                "paragraphs": [
                    "Requirements elicitation is the initial phase of requirements engineering aimed at discovering, understanding, and extracting the genuine operational needs, constraints, and workflow patterns of stakeholders. In healthcare information software, rigorous elicitation prevents false architectural assumptions, aligns system models with authentic clinical laboratory reporting conventions, and establishes a verifiable baseline for subsequent analysis and implementation."
                ]
            },
            {
                "heading": "2.2 Stakeholder Identification",
                "paragraphs": [
                    "Elicitation engaged four primary stakeholder roles: (1) Registered Patients managing personal and family medical history; (2) Consulting Physicians needing rapid, friction-free access to historical patient trends without forced account creation; (3) Software Developers requiring clear technical specifications and test boundaries; and (4) Academic Evaluators assessing requirements completeness and methodology rigor."
                ]
            },
            {
                "heading": "2.3 Elicitation Techniques Considered",
                "paragraphs": [
                    "The project team evaluated six standard software engineering elicitation techniques: (1) One-on-One Interviews with patients and physicians (high qualitative depth, but clinical scheduling constraints and ethics clearance requirements limit feasibility); (2) Questionnaires and Surveys (broad statistical reach, but static forms cannot capture complex lab report structures and risk survey bias); (3) Document and Artifact Analysis (inspection of physical and digital diagnostic reports, WHO vaccine cards, and reference ranges; directly yields ground-truth clinical data structures); (4) Evolutionary Prototyping (rapid development of interactive React/Vite interfaces; provides immediate hands-on validation of desktop and mobile usability); (5) Scenario-Based Task Walkthroughs (step-by-step persona journeys through chronic condition monitoring); and (6) Direct Observation/Ethnography (hospital waiting room observation; rejected due to patient privacy and hospital protocols)."
                ]
            },
            {
                "heading": "2.4 Requirements Elicitation Approach Selection Process",
                "paragraphs": [
                    "To determine the most effective methodology for an academic Health-IT project, candidate techniques were evaluated against five specific criteria: (1) Academic Feasibility and Ethical Compliance (avoiding unauthorized clinical trials); (2) Domain Realism and Data Accuracy (access to exact medical parameters and units); (3) Examination of User Workflows (end-to-end task flows); (4) Support for Desktop and Mobile Usability; and (5) Empirical Verifiability (connecting requirements to observable evidence)."
                ],
                "table": {
                    "caption": "Table 2.1: Elicitation Technique Comparison & Evaluation Matrix",
                    "headers": ["Candidate Technique", "Ethical Feasibility", "Domain Data Realism", "Workflow Examination", "Mobile/Desktop UX", "Overall Suitability"],
                    "rows": [
                        ["Interviews", "Medium (Ethics required)", "Medium (Subjective recall)", "Medium (Verbal narrative)", "Low (Abstract discussion)", "Medium"],
                        ["Questionnaires / Surveys", "Medium (Risk of bias)", "Low (Oversimplified data)", "Low (Static answers)", "Low (No interaction)", "Low"],
                        ["Document & Artifact Analysis", "High (De-identified samples)", "High (Exact lab standards)", "Medium (Document flows)", "Medium (Data structure basis)", "High"],
                        ["Evolutionary Prototyping", "High (Self-contained code)", "High (Structured test data)", "High (Interactive testing)", "High (Responsive validation)", "High"],
                        ["Scenario Task Walkthroughs", "High (Controlled modeling)", "High (Realistic health paths)", "High (Step-by-step logic)", "High (Task verification)", "High"],
                        ["Direct Observation", "Low (Hospital privacy issues)", "High (Authentic clinic scene)", "Medium (Passive shadowing)", "Low (No UI focus)", "Low"]
                    ]
                }
            }
        ]
    },

    # =========================================================================
    # PAGE 5: SECTION 2 — REQUIREMENTS ELICITATION AND APPROACH SELECTION (PART 2)
    # =========================================================================
    {
        "page_num": 5,
        "title": "2. Requirements Elicitation & Approach Selection (Cont.)",
        "sections": [
            {
                "heading": "2.5 Selected Approach and Justification",
                "paragraphs": [
                    "Based on the comparative analysis in Table 2.1, the project selected a Triangulated Elicitation Strategy combining: (1) Document and Artifact Analysis of de-identified medical test reports and vaccination cards; (2) Scenario-Based Persona Walkthroughs; and (3) Evolutionary Prototyping using React 18 and Vite.",
                    "Justification for LabReportHub: Laboratory medicine adheres to strict international conventions. Directly analyzing authentic diagnostic reports (CBC, Lipid Panel, Blood Glucose, Renal Function) and WHO vaccination cards provided exact parameter names, measurement units (mg/dL, mmol/L, g/dL), and biological reference intervals without requiring intrusive clinical observation. Scenario walkthroughs (e.g., tracking a diabetic patient's 6-month HbA1c progression or multi-dose hepatitis B immunization) grounded data structures into meaningful user journeys. Finally, evolutionary prototyping was essential because abstract documents cannot adequately specify mobile touch ergonomics, responsive comparison card reflows, or human-in-the-loop verification modals. Combining these three methods provided complete domain accuracy, user experience validation, and ethical academic rigor without inventing unperformed surveys or clinical interviews."
                ]
            },
            {
                "heading": "2.6 Summary of Elicited User Needs",
                "paragraphs": [
                    "The requirements elicited across all stakeholder groups and evaluation activities are summarized below:"
                ],
                "table": {
                    "caption": "Table 2.2: Summary of Elicited Stakeholder Needs by Functional Area",
                    "headers": ["Functional Area", "Identified Operational Need", "Elicitation Source", "Target Viewport"],
                    "rows": [
                        ["Account & Profile", "Register account, authenticate securely, and store biometric health markers (blood group, height, weight).", "Persona Walkthrough", "Desktop & Mobile"],
                        ["Report Ingestion", "Upload electronic PDFs or take smartphone camera photos of paper reports with instant preview.", "Artifact & Mobile UX", "Desktop & Mobile Camera"],
                        ["Extraction Verification", "Review extracted parameters in an editable grid to correct potential OCR errors before saving.", "Prototyping (Error UX)", "Desktop & Mobile"],
                        ["Catalog & Search", "Organize reports by category and date; provide instant search by test name or diagnostic center.", "Artifact Analysis", "Desktop & Mobile"],
                        ["Result Comparison", "Select up to 3 reports of identical test type; display variances and interactive trendline graphs.", "Scenario Walkthrough", "Desktop & Mobile"],
                        ["Vaccine Tracking", "Log multi-dose immunization series; photograph vaccine cards; classify status (Completed, Upcoming).", "WHO Card Analysis", "Desktop & Mobile Camera"],
                        ["Health Reminders", "Schedule repeat-test dates and vaccine booster alerts with 5 selectable advance notice lead times.", "Scenario Walkthrough", "Desktop & Mobile"],
                        ["Notification Hub", "Maintain in-app notification drawer with unread counter badges and 'Mark as Read' toggles.", "Prototyping", "Desktop & Mobile"],
                        ["Doctor Sharing", "Generate time-limited (24h/7d/30d), PIN-protected web access links for consulting physicians; allow revocation.", "Persona Walkthrough", "Desktop & Mobile"],
                        ["Mobile Ergonomics", "Provide touch-friendly controls (>= 44x44px), card-based table reflow, and mobile camera access.", "Mobile Prototyping", "Smartphone (360-480px)"]
                    ]
                }
            }
        ]
    },

    # =========================================================================
    # PAGE 6: SECTION 3 — REQUIREMENTS ANALYSIS AND PRIORITIZATION (PART 1)
    # =========================================================================
    {
        "page_num": 6,
        "title": "3. Requirements Analysis and Prioritization",
        "sections": [
            {
                "heading": "3.1 Requirement Classification",
                "paragraphs": [
                    "Requirements analysis models, structures, and refines the elicited needs into two formal classes: Functional Requirements (defining behavioral capabilities, data transformations, and user interactions) and Non-Functional Requirements (specifying quality attributes, performance thresholds, security boundaries, and responsive constraints aligned with ISO/IEC 25010)."
                ]
            },
            {
                "heading": "3.2 Functional Requirements Analysis (Module Breakdown)",
                "paragraphs": [
                    "The system capabilities are structured into ten core modules: (1) Registration & Authentication: Email/password validation, credential persistence, and session guarding; (2) Patient Profile: Capturing biometric context (Blood Group, Height, Weight) essential for normal reference evaluation; (3) Dashboard: Aggregating health counters (Total Reports, Tests, Vaccines) and upcoming reminder priority queues; (4) Report Upload & Scanning: File size validation (<= 10MB), simulated OCR parameter extraction, and human-in-the-loop verification; (5) Report Management & Search: Category indexing (Hematology, Diabetes, Lipid, Renal, Thyroid) and sub-50ms search filtering; (6) Longitudinal Comparison: Parameter normalization across differing lab formats, variance computation, and trendline charting; (7) Vaccine Registry: Multi-dose tracking (Dose 1, Dose 2, Booster), administration date vs. next due date verification, and card camera capture; (8) Repeat-Test & Booster Reminders: Configurable due dates and advance lead times (Same day, 1 day, 3 days, 1 week, 1 month); (9) In-App Notifications: Notification drawer with unread badges; and (10) Doctor Sharing & Settings: Expiring access tokens, optional PIN protection, and account deletion controls."
                ]
            },
            {
                "heading": "3.3 Non-Functional Requirements Analysis",
                "paragraphs": [
                    "Quality attributes were analyzed across six dimensions: (1) Security: HTTPS encryption and password protection; (2) Privacy: Tenant isolation preventing cross-patient record visibility; (3) Usability: WCAG 2.1 AA compliance, minimum 4.5:1 text contrast, and 3-click core task navigation; (4) Mobile Compatibility: Fluid reflow across 360px–1024px+ viewports without horizontal clipping; (5) Performance: Client view switching <= 200ms and search filtering <= 50ms; and (6) Clinical Safety: Persistent non-diagnostic disclaimer banners across all analytical screens."
                ]
            }
        ]
    },

    # =========================================================================
    # PAGE 7: SECTION 3 — REQUIREMENTS ANALYSIS AND PRIORITIZATION (PART 2)
    # =========================================================================
    {
        "page_num": 7,
        "title": "3. Requirements Analysis & Prioritization (Cont.)",
        "sections": [
            {
                "heading": "3.4 Requirement Prioritization (MoSCoW Framework)",
                "paragraphs": [
                    "To manage academic scope and establish clear implementation boundaries, requirements were categorized using the MoSCoW prioritization model:"
                ],
                "table": {
                    "caption": "Table 3.1: MoSCoW Requirement Prioritization Matrix",
                    "headers": ["MoSCoW Level", "Target Requirement IDs", "Functional Scope", "Engineering Justification"],
                    "rows": [
                        ["Must Have (M)", "FR-AUTH, FR-PROF, FR-DASH, FR-UPL, FR-SCAN-01..02, FR-REP, FR-CMP-01..04, FR-VAX-01..02, FR-REM-03..05, FR-NOTIF-01, FR-SHR-01, FR-MOB-01..02, FR-MOB-07, NFR-SEC, NFR-PRIV, NFR-USAB, NFR-MOB, NFR-SAFE", "Core Record Management, Comparison, Reminders & Mobile Layout", "Fundamental capabilities indispensable for system operation, data preservation, and academic project evaluation."],
                        ["Should Have (S)", "FR-VAX-04, FR-MOB-04, FR-SHR-03..04, FR-SET-01..02, NFR-PERF, NFR-MOB-02", "Mobile Camera Capture, PIN Protection, Expiration Controls, Touch Target Size", "Significantly improves user convenience, mobile ergonomics, and physician sharing security."],
                        ["Could Have (C)", "FR-CMP-06 (Export Comparison PDF), FR-VAX-12 (Auto-Link Vaccine Reminders), FR-NOTIF-04 (Mark All Read)", "Export Utilities & Workflow Shortcuts", "Helpful conveniences that enrich user satisfaction without altering underlying clinical data structures."],
                        ["Won't Have (W)", "Automated Production SMS Gateway, Direct Hospital EHR Interoperability (FHIR/HL7), Native Compiled Mobile App (APK/IPA)", "External Commercial Infrastructure", "Explicitly excluded from academic prototype; deferred to commercial production deployment."]
                    ]
                }
            },
            {
                "heading": "3.5 Feasibility, Assumptions, and Constraints",
                "paragraphs": [
                    "Feasibility Analysis: Technical feasibility is proven via modern React 18, Vite, and HTML5 Web APIs. Operational feasibility is ensured through intuitive layout metaphors. Economic feasibility requires zero commercial runtime licenses. Constraints include reliance on standards-compliant browsers and simulated backend services in the prototype."
                ]
            },
            {
                "heading": "3.6 Requirement Conflicts and Architectural Trade-Offs",
                "paragraphs": [
                    "Four key engineering trade-offs were analyzed and resolved: (1) Automated OCR Speed vs. Clinical Accuracy: Resolved by enforcing a mandatory human-in-the-loop verification modal before database persistence; (2) Physician Sharing Ease vs. Patient Confidentiality: Resolved via fine-grained report selection, configurable link expiration (24h/7d/30d), optional 4-6 digit PIN, and instant revocation; (3) Dense Multi-Parameter Tables vs. Narrow Mobile Screens: Resolved by adaptive table-to-card reflow and touch-scrollable trend charts; (4) In-App Alerts vs. Real-World Notification Reliability: Resolved by implementing in-app priority queues in the prototype while formally specifying production SMS/email channels."
                ]
            },
            {
                "heading": "3.7 Requirements Validation Methodology",
                "paragraphs": [
                    "Requirements were validated through requirements walkthroughs against persona scenarios, empirical testing of the interactive React/Vite prototype across desktop and mobile viewports, and bidirectional traceability matrix auditing."
                ]
            }
        ]
    },

    # =========================================================================
    # PAGE 8: SECTION 4 — OVERALL SYSTEM DESCRIPTION
    # =========================================================================
    {
        "page_num": 8,
        "title": "4. Overall System Description",
        "sections": [
            {
                "heading": "4.1 Product Perspective and System Context",
                "paragraphs": [
                    "LabReportHub is an independent, patient-centered health management web platform. It operates directly in modern desktop, tablet, and mobile web browsers without requiring native device installations. The platform acts as a secure intermediary between healthcare diagnostic facilities and patient personal archives, consolidating disparate medical documents into a standardized, searchable timeline."
                ]
            },
            {
                "heading": "4.2 Product Objectives and Main Functions",
                "paragraphs": [
                    "The primary functional goals are: (1) Patient Registration and Biometric Profiling; (2) Multi-format Report Ingestion with mobile camera photo capture; (3) Simulated OCR Extraction with mandatory verification modals; (4) Catalog Search and Filtering; (5) Longitudinal Multi-Report Comparison with visual trendlines; (6) Immunization History Tracking; (7) Repeat-Test and Vaccine Reminders with advance notice lead times; (8) In-App Notification Center; and (9) Time-Limited Doctor Sharing with PIN protection."
                ]
            },
            {
                "heading": "4.3 User Classes and Operational Characteristics",
                "paragraphs": [
                    "The system models three user classes: (1) Registered Patient: Full access to personal record creation, upload, comparison, reminder setup, and sharing management; (2) Consulting Healthcare Provider: Temporary guest viewer accessing patient-selected reports via secure link and PIN under read-only permissions; (3) System Administrator / Evaluator: Academic evaluator assessing system integrity and standards adherence."
                ]
            },
            {
                "heading": "4.4 Operating Environment",
                "paragraphs": [
                    "Client Hardware: Desktop computers, laptops, tablets, and smartphones with minimum 360px screen width and camera support. Client Software: Standards-compliant browsers (Google Chrome 110+, Safari 16+, Firefox 110+, Edge 110+). Execution Architecture: Frontend client application built with React 18 and Vite."
                ]
            },
            {
                "heading": "4.5 Assumptions, Dependencies, and Scope Limitations (Prototype vs. Production)",
                "paragraphs": [
                    "Current Implemented Prototype: Developed in React 18 + Vite; maintains records in memory and browser localStorage; demonstrates simulated OCR extraction with interactive verification modals; renders client-side comparison charts and in-app alerts.",
                    "Proposed Future Production System: Requires a secure relational database (e.g., PostgreSQL), an automated server-side OCR engine, cloud encrypted document storage (AWS S3/GCS), and external SMS/email notification delivery services."
                ]
            }
        ]
    },

    # =========================================================================
    # PAGE 9: SECTION 5 — EXTERNAL INTERFACE REQUIREMENTS
    # =========================================================================
    {
        "page_num": 9,
        "title": "5. External Interface Requirements",
        "sections": [
            {
                "heading": "5.1 User Interfaces (Desktop, Tablet, and Mobile Web)",
                "paragraphs": [
                    "LabReportHub provides a unified responsive web interface engineered with a clinical dark-mode aesthetic (charcoal foundations, warm off-white content surfaces, and controlled healthcare accents). The layout adapts fluidly across three screen size categories: Desktop (>= 1280px), Tablet (768px–1024px), and Smartphone (360px–480px). Primary navigation remains accessible on all viewports, utilizing a desktop top bar and an accessible mobile drawer."
                ]
            },
            {
                "heading": "5.2 Mobile Responsive Interface Requirements",
                "paragraphs": [
                    "To ensure complete mobile accessibility without reducing desktop capability, the mobile interface enforces: (1) Fluid CSS grid and flexbox layouts that resize smoothly without horizontal page scrolling; (2) Touch-friendly interactive targets maintaining a minimum size of 44x44 pixels; (3) Mobile keyboards optimized with appropriate input types (email, tel, numeric); (4) Table reflow converting multi-column comparison tables into stacked parameter cards; (5) Interactive SVG trendline charts optimized for touch dragging; and (6) Direct mobile camera integration for capturing paper reports and vaccine cards."
                ]
            },
            {
                "heading": "5.3 Hardware Interfaces and Device Capabilities",
                "paragraphs": [
                    "The web application interfaces with client hardware via standard browser APIs: (1) Camera Capture: Utilizing the HTML5 Media Capture API (file input configured with mobile camera capture parameters) to photograph physical documents on smartphones; (2) Display Hardware: Adapting to high-DPI (Retina) mobile screens and desktop monitors; (3) Local Storage: Interfacing with client browser storage for offline session caching."
                ]
            },
            {
                "heading": "5.4 Software Interfaces and File Formats",
                "paragraphs": [
                    "Supported File Ingestion Formats: Portable Document Format (.pdf), Joint Photographic Experts Group (.jpg, .jpeg), and Portable Network Graphics (.png) up to 10 MB per file. Software Interfaces: Modern ECMAScript 2022 engine, CSS Media Queries Level 4, and Web Storage API. Proposed production interfaces include RESTful JSON endpoints and OAuth 2.0 / JWT session handlers."
                ]
            }
        ]
    },

    # =========================================================================
    # PAGE 10: SECTION 6 — FORMAL FUNCTIONAL REQUIREMENTS (PART 1)
    # =========================================================================
    {
        "page_num": 10,
        "title": "6. Functional Requirements I: Auth, Profile & Ingestion",
        "sections": [
            {
                "heading": "6.1 User Authentication, Profile & Dashboard",
                "paragraphs": [
                    "The system shall authenticate users, enforce session boundaries, manage demographic/biometric profiles, and display personalized dashboard health summaries on desktop and mobile browsers."
                ]
            },
            {
                "heading": "6.2 Report Upload, Camera Capture, Extraction & Verification",
                "paragraphs": [
                    "The system shall support file uploading and mobile camera capture of medical reports, extract or simulate extraction of clinical parameters, and require human verification in an editable modal before saving."
                ],
                "table": {
                    "caption": "Table 6.1: Formal Functional Requirements — Authentication, Ingestion & Scanning",
                    "headers": ["Req ID", "Requirement Statement (Obligation)", "Priority", "Prototype Status", "Verification Method"],
                    "rows": [
                        ["FR-AUTH-01", "The system shall allow users to register with full name, email address, and secure password.", "Must", "Implemented", "Functional Form Test"],
                        ["FR-AUTH-02", "The system shall authenticate users and guard protected routes from unauthorized access.", "Must", "Implemented", "Session Boundary Test"],
                        ["FR-PROF-01", "The system shall capture patient biometric data: Blood Group, Height (cm), and Weight (kg).", "Must", "Implemented", "Profile Update Audit"],
                        ["FR-DASH-01", "The system shall display aggregate metric counters: Total Reports, Tests, and Vaccines.", "Must", "Implemented", "Metric Counter Audit"],
                        ["FR-DASH-05", "The system shall display upcoming medical test and vaccine reminders ordered by urgency.", "Must", "Implemented", "Dashboard Feed Test"],
                        ["FR-UPL-01", "The system shall accept report uploads in PDF, JPG, and PNG formats up to 10 MB.", "Must", "Implemented", "Boundary Upload Test"],
                        ["FR-UPL-02", "The system shall reject unsupported file formats and files exceeding 10 MB with clear error alerts.", "Must", "Implemented", "Validation Rejection Test"],
                        ["FR-UPL-03", "The system shall allow users to capture report photos using device cameras on mobile browsers.", "Should", "Implemented (Mobile)", "Camera Device Test"],
                        ["FR-SCAN-01", "The system shall extract or simulate extraction of parameters, values, units, and reference ranges.", "Must", "Implemented (Simulated)", "Extraction Parser Audit"],
                        ["FR-SCAN-02", "The system shall present an editable verification modal allowing users to correct values before saving.", "Must", "Implemented", "Modal Interaction Test"],
                        ["FR-SCAN-03", "The system shall prevent saving reports with empty test names, dates, or missing parameters.", "Must", "Implemented", "Form Validation Test"],
                        ["FR-SCAN-04", "The system shall index confirmed reports by test date, diagnostic center, and clinical category.", "Must", "Implemented", "Catalog Index Test"]
                    ]
                }
            }
        ]
    },

    # =========================================================================
    # PAGE 11: SECTION 6 — FORMAL FUNCTIONAL REQUIREMENTS (PART 2)
    # =========================================================================
    {
        "page_num": 11,
        "title": "6. Functional Requirements II: Catalog, Comparison & Vaccines",
        "sections": [
            {
                "heading": "6.3 Report Cataloging, Search & Longitudinal Comparison",
                "paragraphs": [
                    "The system shall provide dynamic search filtering and allow patients to compare up to 3 historical test reports side-by-side, calculating variances and rendering interactive trendline graphs on desktop and mobile displays."
                ]
            },
            {
                "heading": "6.4 Vaccine Records, Immunization History & Card Scanning",
                "paragraphs": [
                    "The system shall maintain an immunization registry, support mobile camera card photo capture, verify administration vs. next due dates, and classify dose statuses into Completed, Upcoming, and Reminder Set."
                ],
                "table": {
                    "caption": "Table 6.2: Formal Functional Requirements — Catalog, Comparison & Immunization",
                    "headers": ["Req ID", "Requirement Statement (Obligation)", "Priority", "Prototype Status", "Verification Method"],
                    "rows": [
                        ["FR-REP-01", "The system shall render an indexed catalog displaying test date, lab center, and category.", "Must", "Implemented", "Catalog Render Test"],
                        ["FR-REP-03", "The system shall filter reports in real time (< 50ms) by keyword, center, and category tags.", "Must", "Implemented", "Live Search Test"],
                        ["FR-CMP-01", "The system shall allow selecting up to 3 reports of identical test type for comparative analysis.", "Must", "Implemented", "Selection Boundary Test"],
                        ["FR-CMP-02", "The system shall align corresponding parameters and flag values as Normal, Low, or High.", "Must", "Implemented", "Reference Comparison Test"],
                        ["FR-CMP-03", "The system shall calculate numerical differences and percentage deltas across test dates.", "Must", "Implemented", "Delta Calculation Audit"],
                        ["FR-CMP-04", "The system shall render interactive multi-point trendline graphs displaying parameter progression.", "Must", "Implemented", "Graph Render Test"],
                        ["FR-VAX-01", "The system shall maintain an immunization registry supporting adding, viewing, and editing vaccine records.", "Must", "Implemented", "CRUD Lifecycle Test"],
                        ["FR-VAX-04", "The system shall support uploading vaccine card photos or capturing cards via mobile cameras.", "Must", "Implemented (Mobile)", "Card Photo Capture Test"],
                        ["FR-VAX-08", "The system shall categorize vaccine records into Completed, Upcoming, and Reminder Set.", "Must", "Implemented", "Status Badge Test"],
                        ["FR-VAX-10", "The system shall enforce that Date Given <= Current Date and Next Due Date > Date Given.", "Must", "Implemented", "Date Boundary Test"],
                        ["FR-VAX-11", "The system shall require explicit user confirmation before permanently deleting a vaccine record.", "Must", "Implemented", "Delete Confirmation Test"],
                        ["FR-VAX-12", "The system shall allow setting an automatic next-dose booster reminder directly from a vaccine record.", "Should", "Implemented", "Reminder Linkage Test"]
                    ]
                }
            }
        ]
    },

    # =========================================================================
    # PAGE 12: SECTION 6 — FORMAL FUNCTIONAL REQUIREMENTS (PART 3)
    # =========================================================================
    {
        "page_num": 12,
        "title": "6. Functional Requirements III: Reminders, Sharing & Mobile",
        "sections": [
            {
                "heading": "6.5 Reminders, Notifications, Sharing, Settings & Mobile Support",
                "paragraphs": [
                    "The system shall manage repeat-test and booster reminders, maintain an in-app notification center, generate expiring PIN-protected sharing links for doctors, and deliver full mobile accessibility (FR-MOB-01 to FR-MOB-08)."
                ],
                "table": {
                    "caption": "Table 6.3: Formal Functional Requirements — Reminders, Sharing, Recovery & Mobile",
                    "headers": ["Req ID", "Requirement Statement (Obligation)", "Priority", "Prototype Status", "Verification Method"],
                    "rows": [
                        ["FR-REM-03", "The system shall allow scheduling repeat medical test reminders linked to specific report categories.", "Must", "Implemented", "Reminder Setup Test"],
                        ["FR-REM-05", "The system shall support 5 advance notice intervals: Same day, 1 day, 3 days, 1 week, 1 month.", "Must", "Implemented", "Interval Selector Test"],
                        ["FR-NOTIF-01", "The system shall generate in-app notification items when reports are uploaded, compared, or shared.", "Must", "Implemented", "Event Trigger Audit"],
                        ["FR-NOTIF-03", "The system shall display an interactive unread badge counter on the top navigation bar.", "Must", "Implemented", "Badge Counter Test"],
                        ["FR-SHR-01", "The system shall allow users to select specific reports to share with consulting physicians.", "Must", "Implemented", "Report Selection Test"],
                        ["FR-SHR-03", "The system shall support configurable link expiration durations of 24 Hours, 7 Days, and 30 Days.", "Must", "Implemented", "Expiry Duration Test"],
                        ["FR-SHR-04", "The system shall support an optional 4-to-6 digit numeric PIN required to unlock shared records.", "Should", "Implemented", "PIN Verification Test"],
                        ["FR-SHR-05", "The system shall allow patients to view active share links and immediately revoke access at any time.", "Must", "Implemented", "Revocation Action Test"],
                        ["FR-MOB-01", "The system shall allow users to access all application capabilities through compatible mobile browsers.", "Must", "Implemented", "Mobile Access Test"],
                        ["FR-MOB-02", "The system shall adapt navigation, forms, cards, tables, and charts to available screen sizes.", "Must", "Implemented", "Responsive Layout Test"],
                        ["FR-MOB-03", "The system shall allow users to select supported report and vaccine files from mobile device storage.", "Must", "Implemented", "Mobile Storage Test"],
                        ["FR-MOB-04", "The system shall allow users to photograph reports and vaccine cards using device mobile cameras.", "Should", "Implemented (Mobile)", "Mobile Camera Test"],
                        ["FR-MOB-05", "Users shall be able to view, add, and manage vaccine records from mobile device viewports.", "Must", "Implemented", "Mobile Vaccine Flow"],
                        ["FR-MOB-06", "Users shall be able to create, view, edit, and cancel test and vaccine reminders on mobile devices.", "Must", "Implemented", "Mobile Reminder Flow"],
                        ["FR-MOB-07", "The system shall render comparison tables and trendline graphs on small screens without cutoffs.", "Must", "Implemented", "Mobile Chart Test"],
                        ["FR-MOB-08", "The mobile interface shall provide readable text, clear navigation, and touch targets >= 44x44px.", "Must", "Implemented", "Touch Target Audit"]
                    ]
                }
            }
        ]
    },

    # =========================================================================
    # PAGE 13: SECTION 7 — DATA REQUIREMENTS AND LOGICAL DATA MODEL
    # =========================================================================
    {
        "page_num": 13,
        "title": "7. Data Requirements and Logical Data Model",
        "sections": [
            {
                "heading": "7.1 Logical Data Organization and Record Relationships",
                "paragraphs": [
                    "LabReportHub organizes patient medical data into eight core logical entities. A registered User profile owns associated Medical Reports, Vaccine Records, Reminders, Notifications, and Share Records. Each Medical Report contains multiple Test Results, which correspond to standardized Test Parameters. Reminders link to either a Medical Report or a Vaccine Record."
                ]
            },
            {
                "heading": "7.2 Simple Entity Relationship Diagram",
                "diagram": (
"+---------------------------------------------------------------------------------------------------+\n"
"|                                           USER ACCOUNT                                            |\n"
"|                   (user_id, email, full_name, blood_group, height_cm, weight_kg)                  |\n"
"+---------------------------------------------------------------------------------------------------+\n"
"         | 1:N                          | 1:N                     | 1:N                     | 1:N\n"
"         v                              v                         v                         v\n"
"+-------------------+          +------------------+      +------------------+      +----------------+\n"
"|  MEDICAL REPORT   |          |  VACCINE RECORD  |      |   NOTIFICATION   |      |  SHARE RECORD  |\n"
"| (report_id, date, |          | (vaccine_id,     |      | (notif_id, title,|      | (share_id,     |\n"
"|  hospital, type)  |          |  dose, next_due) |      |  message, time)  |      |  token, expiry)|\n"
"+-------------------+          +------------------+      +------------------+      +----------------+\n"
"    | 1:N        | 0..1:N         | 0..1:N                                                  | 1:N\n"
"    v            +-----------+----+                                                         v\n"
"+-------------+              v                                                     +----------------+\n"
"| TEST RESULT |      +--------------------+                                        | SHARED ITEM    |\n"
"| (result_id, |      |      REMINDER      |                                        | (links share to|\n"
"|  param, val)|      | (rem_id, target,   |                                        |  report_id)    |\n"
"+-------------+      |  lead_time, status)|                                        +----------------+\n"
"    ^ N:1            +--------------------+\n"
"+-------------+\n"
"| TEST PARAM  | (Standardized test reference ranges and measurement units)\n"
"+-------------+"
                )
            },
            {
                "heading": "7.3 Logical Data Dictionary & Entity Descriptions",
                "table": {
                    "caption": "Table 7.1: Logical Data Dictionary & Entity Descriptions",
                    "headers": ["Entity Name", "Primary Key", "Foreign Keys", "Key Attributes & Data Types", "Validation & Business Rules"],
                    "rows": [
                        ["User", "user_id", "None", "email (text), name (text), blood_group (text), height_cm (int), weight_kg (float)", "Email unique; valid blood group (A/B/AB/O +/-); height/weight > 0."],
                        ["MedicalReport", "report_id", "user_id", "test_name (text), test_date (date), diagnostic_center (text), file_type (text)", "test_date <= current date; file_type IN ('PDF','JPG','PNG'); size <= 10MB."],
                        ["TestResult", "result_id", "report_id, param_id", "param_name (text), result_value (text), unit (text), status (text)", "status IN ('Normal','Low','High','Borderline'); value verified by user."],
                        ["TestParameter", "param_id", "None", "standard_name (text), category (text), default_unit (text), ref_min, ref_max", "Provides standardized clinical reference ranges for comparison graphs."],
                        ["VaccineRecord", "vaccine_id", "user_id", "vaccine_name (text), dose_label (text), date_given (date), next_due (date)", "date_given <= current date; next_due > date_given; status verified."],
                        ["Reminder", "reminder_id", "user_id, report/vaccine_id", "reminder_type (text), title (text), due_date (date), advance_notice (text)", "reminder_type IN ('test','vaccine'); advance_notice in 5 standard intervals."],
                        ["Notification", "notif_id", "user_id", "title (text), description (text), category (text), timestamp (datetime), is_read", "Default is_read = false; records upload, reminder, and share events."],
                        ["ShareRecord", "share_id", "user_id", "recipient_name (text), access_token (text), expires_at (datetime), pin_code (text)", "expires_at > current time; token unique; optional 4-6 digit numeric PIN."]
                    ]
                }
            },
            {
                "heading": "7.4 Data Integrity, Date Standards, and Storage Architecture",
                "paragraphs": [
                    "All dates follow ISO 8601 notation (YYYY-MM-DD). The prototype stores data in React state and browser localStorage; production requires a relational database (PostgreSQL) with automated backups."
                ]
            }
        ]
    },

    # =========================================================================
    # PAGE 14: SECTION 8 — NON-FUNCTIONAL REQUIREMENTS
    # =========================================================================
    {
        "page_num": 14,
        "title": "8. Non-Functional Requirements",
        "sections": [
            {
                "heading": "8.1 Security and Privacy Safeguards",
                "paragraphs": [
                    "In production, user passwords shall be hashed securely and data in transit shall use TLS 1.3/HTTPS. Patients maintain absolute ownership of personal records; tenant isolation prevents cross-account data leakage. Expiring share tokens automatically invalidate upon expiration or manual revocation."
                ]
            },
            {
                "heading": "8.2 Usability, Accessibility & Mobile Compatibility",
                "paragraphs": [
                    "The interface complies with WCAG 2.1 AA accessibility guidelines, maintaining a minimum 4.5:1 text-to-background contrast ratio. Primary user journeys (Upload, Compare, Add Vaccine, View Reports) are executable in <= 3 clicks or taps. Interactive touch targets on mobile devices provide a minimum physical boundary of 44x44 pixels."
                ]
            },
            {
                "heading": "8.3 Performance, Reliability, and Medical Safety Boundaries",
                "paragraphs": [
                    "Performance benchmarks specify view switching <= 200 ms and catalog search filtering <= 50 ms. Reliability constraints require graceful input validation without crashing. Prominent medical disclaimers clarify that comparisons are historical records, not medical advice."
                ],
                "table": {
                    "caption": "Table 8.1: Non-Functional Requirements & Verification Specifications",
                    "headers": ["Req ID", "Category", "Measurable Specification & Operational Obligation", "Priority", "Verification Method"],
                    "rows": [
                        ["NFR-SEC-01", "Security", "All data in transit shall be encrypted via TLS/HTTPS. Passwords in production shall be hashed securely.", "Must", "Security Protocol Inspection"],
                        ["NFR-SEC-02", "Security", "Doctor share links shall automatically expire upon reaching duration or upon manual revocation.", "Must", "Token Expiry Simulation"],
                        ["NFR-PRIV-01", "Privacy", "Patients shall access only their authenticated medical records, preventing cross-tenant leakage.", "Must", "Session Isolation Test"],
                        ["NFR-PRIV-02", "Privacy", "Account deletion shall permanently purge user profile, reports, vaccine logs, and reminders.", "Must", "Database Purge Audit"],
                        ["NFR-USAB-01", "Usability", "Text typography shall maintain a minimum color contrast ratio of 4.5:1 against cards (WCAG 2.1 AA).", "Must", "Contrast Scanner Audit"],
                        ["NFR-USAB-02", "Usability", "Core tasks (Upload, Compare, Vaccine Add) shall be reachable in <= 3 clicks or taps from Dashboard.", "Should", "Click / Tap Path Analysis"],
                        ["NFR-MOB-01", "Mobile Usability", "The application shall adapt seamlessly to smartphone screens (360px–480px) without horizontal clipping.", "Must", "Responsive Viewport Suite"],
                        ["NFR-MOB-02", "Mobile Touch", "All interactive mobile buttons, form inputs, and links shall provide touch areas >= 44x44px.", "Must", "Touch Target Size Audit"],
                        ["NFR-PERF-01", "Performance", "Client-side page navigation and chart rendering shall execute in <= 200 milliseconds.", "Must", "Browser DevTools Profiling"],
                        ["NFR-PERF-02", "Performance", "Proposed production server endpoints should respond to queries in <= 350 milliseconds.", "Should", "API Latency Benchmark"],
                        ["NFR-REL-01", "Reliability", "The application shall catch form errors and network exceptions without crashing to a blank screen.", "Must", "Input Exception Fuzzing"],
                        ["NFR-SAFE-01", "Medical Safety", "The system shall display visible disclaimers clarifying that comparisons are records, not medical advice.", "Must", "UI Disclaimer Inspection"]
                    ]
                }
            }
        ]
    },

    # =========================================================================
    # PAGE 15: SECTION 9 & 10 — USE CASES, ACCEPTANCE CRITERIA, TRACEABILITY & REFERENCES
    # =========================================================================
    {
        "page_num": 15,
        "title": "9. Use Cases & 10. Traceability and References",
        "sections": [
            {
                "heading": "9.1 Principal System Use Cases (UC-01 to UC-10)",
                "use_cases": [
                    ("UC-01: User Registration & Login", "Actor: Patient | Device: Desktop / Mobile | Main Flow: User submits valid credentials -> Creates account -> Lands on Dashboard."),
                    ("UC-02: Upload Medical Report", "Actor: Patient | Device: Desktop / Mobile | Main Flow: User selects PDF/image or takes phone photo -> Enters lab details -> Saves report."),
                    ("UC-03: Review Extracted Report Values", "Actor: Patient | Device: Desktop / Mobile | Main Flow: User triggers scan -> Verification grid displays -> Edits values -> Saves."),
                    ("UC-04: Search & Filter Reports", "Actor: Patient | Device: Desktop / Mobile | Main Flow: User inputs keyword or selects category tag -> System filters matching catalog records."),
                    ("UC-05: Compare Reports Over Time", "Actor: Patient | Device: Desktop / Mobile | Main Flow: User selects 2-3 reports -> Clicks Compare -> System displays comparison table and trendline."),
                    ("UC-06: Set Repeat-Test Reminder", "Actor: Patient | Device: Desktop / Mobile | Main Flow: User selects target date, time, and lead time -> System saves reminder -> Displays alert on Dashboard."),
                    ("UC-07: Add or Scan Vaccine Record", "Actor: Patient | Device: Desktop / Mobile | Main Flow: User uploads vaccine card photo or fills form -> Confirms dose details -> Appends to history."),
                    ("UC-08: Set Vaccine Booster Reminder", "Actor: Patient | Device: Desktop / Mobile | Main Flow: User selects vaccine record with next due date -> Configures reminder timing -> Saves."),
                    ("UC-09: Share Reports with Doctor", "Actor: Patient | Device: Desktop / Mobile | Main Flow: User selects reports -> Enters doctor name, 7-day expiry, and PIN -> Generates share link."),
                    ("UC-10: Update Patient Profile", "Actor: Patient | Device: Desktop / Mobile | Main Flow: User navigates to Profile -> Updates biometrics (blood group, height, weight) -> Saves successfully.")
                ]
            },
            {
                "heading": "9.2 Formal Observable Acceptance Criteria (Desktop & Mobile)",
                "paragraphs": [
                    "AC-1: The system accepts PDF, JPG, and PNG uploads <= 10MB and rejects oversized files with an error message; AC-2: Extracted values can be edited directly by the user before saving; AC-3: Comparison module accurately calculates differences and displays trendlines across up to 3 reports; AC-4: Scheduled reminders trigger in-app alerts on the dashboard; AC-5: The website functions on mobile browsers, supporting touch navigation, camera photo capture, and responsive comparison views without horizontal clipping."
                ]
            },
            {
                "heading": "10.1 End-to-End Requirements Traceability Matrix",
                "table": {
                    "caption": "Table 10.1: End-to-End Requirements Traceability Matrix",
                    "headers": ["Requirement ID", "Functional Area", "Mapped Use Case", "Prototype Component Reference", "Verification Method"],
                    "rows": [
                        ["FR-AUTH-01..06", "Authentication", "UC-01: Register & Log In", "LoginPage.jsx, SignUpPage.jsx, AppContext.jsx", "Functional Integration Test"],
                        ["FR-PROF-01..02", "Profile Management", "UC-10: Update Profile", "ProfilePage.jsx, TopNavbar.jsx", "UI Inspection & State Test"],
                        ["FR-DASH-01..04", "Dashboard Summary", "UC-01, UC-04, UC-06", "DashboardPage.jsx, StatCard.jsx", "Visual Layout Audit"],
                        ["FR-UPL-01..04", "Report Ingestion", "UC-02: Upload Report", "UploadPage.jsx, Modal.jsx", "File Boundary & Camera Test"],
                        ["FR-SCAN-01..04", "Optical Extraction", "UC-03: Scan & Extract", "UploadPage.jsx, StatusBadge.jsx", "Extraction Grid Test"],
                        ["FR-REP-01..06", "Report Management", "UC-04: Search & Filter", "ReportsPage.jsx, ReportDetailsPage.jsx", "Live Filter Execution"],
                        ["FR-CMP-01..06", "Report Comparison", "UC-05: Compare Reports", "ComparePage.jsx, CompareTableView.jsx, CompareGraphView.jsx", "Delta & Chart Math Audit"],
                        ["FR-VAX-01..12", "Vaccine Registry", "UC-07, UC-08: Vaccines", "VaccinePage.jsx, Modal.jsx", "Immunization CRUD Test"],
                        ["FR-REM-01..07", "Reminders Engine", "UC-06, UC-08: Reminders", "DashboardPage.jsx, UploadPage.jsx, VaccinePage.jsx", "Scheduling & Lead Time Audit"],
                        ["FR-NOTIF-01..05", "Notifications Hub", "UC-02, UC-06, UC-09", "NotificationsPage.jsx, TopNavbar.jsx", "Event Alert Trigger Test"],
                        ["FR-SHR-01..05", "Doctor Sharing", "UC-09: Share Reports", "SharePage.jsx, Modal.jsx", "Link & PIN Security Check"],
                        ["FR-MOB-01..08", "Mobile Responsiveness", "All Mobile Flows", "All Pages, Responsive Layouts, Camera", "Mobile Viewport Test Suite"],
                        ["NFR-SEC/PRIV-01..02", "Security & Privacy", "All System Modules", "Global Auth, Access Controls, Hashing", "Security & Access Audit"]
                    ]
                }
            },
            {
                "heading": "10.2 Prototype Limitations and Proposed Production Roadmap",
                "paragraphs": [
                    "Implemented Prototype: Built with React 18 and Vite; responsive across desktop and mobile screens; stores data in React state and browser localStorage; demonstrates simulated OCR extraction with editable verification grids; generates client-side notifications and simulated sharing links. Proposed Production System: Adds a secure backend database (e.g. PostgreSQL) for persistent accounts; integrates an automated OCR engine; provides background email/SMS reminder delivery; and validates doctor sharing links securely on the server."
                ]
            },
            {
                "heading": "10.3 Formal References and Standards",
                "paragraphs": [
                    "[1] IEEE/ISO/IEC 29148:2018, Systems and software engineering — Life cycle processes — Requirements engineering. [2] IEEE Std 830-1998, Recommended Practice for Software Requirements Specifications. [3] RFC 2119, Key words for use in RFCs to Indicate Requirement Levels, IETF. [4] W3C, Web Content Accessibility Guidelines (WCAG) 2.1. [5] LabReportHub Prototype Documentation and Component Architecture, October 2026."
                ]
            }
        ]
    }
]
