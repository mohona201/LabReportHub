"""
srs_data.py - Revised Structured Data and Content for LabReportHub SRS v1.0
Simplified, clear academic requirements specification with full Desktop and Mobile support.
Contains exact content for all 15 pages.
"""

PAGES_DATA = [
    # PAGE 1: TITLE PAGE
    {
        "page_num": 1,
        "title": "Title Page",
        "type": "title_page",
        "content": {
            "discipline": "SOFTWARE REQUIREMENTS SPECIFICATION (SRS)",
            "main_title": "LabReportHub",
            "subtitle": "Medical Test Report Management and Comparison System",
            "academic_meta": [
                ("Document Type", "Software Requirements Specification (SRS)"),
                ("Document Version", "1.0"),
                ("Preparation Date", "October 2026"),
                ("Project Classification", "University Software Engineering Project"),
                ("Prepared by", "Project Team"),
                ("Department", "Department of Computer Science & Engineering [Editable Placeholder]"),
                ("Institution", "School of Science and Engineering [Editable Placeholder]"),
                ("Course / Module", "SWE-4101: Software Requirements Engineering & Architecture"),
                ("Faculty Evaluator", "Academic Project Evaluation Committee [Editable Placeholder]")
            ],
            "demo_profile": {
                "title": "Demonstration Patient Profile (Baseline Test Context)",
                "fields": [
                    ("Patient Name", "Mohona Hossain Madhu"),
                    ("Biometric Baseline", "Female, Age 28 | Blood Group: A+ | Height: 160 cm | Weight: 55 kg"),
                    ("Contact Credentials", "mohona.madhu@example.com | +880 17XXXXXXXX | Dhaka, Bangladesh"),
                    ("Clinical Scope", "CBC, Vitamin D, Lipid Profile, Thyroid Profile, HbA1c, Immunization History")
                ]
            },
            "disclaimer": "Academic Project Documentation: This document specifies the software requirements for LabReportHub across desktop and mobile platforms. All medical reports, laboratory values, and patient records are realistic demonstration data used for software engineering specification and academic evaluation."
        }
    },

    # PAGE 2: DOCUMENT CONTROL & TABLE OF CONTENTS
    {
        "page_num": 2,
        "title": "Document Control & Table of Contents",
        "type": "standard",
        "sections": [
            {
                "heading": "Document Control and Project Summary",
                "paragraphs": [
                    "This Software Requirements Specification (SRS) defines the formal requirements for the LabReportHub platform, Version 1.0. The report describes the system's desktop and mobile capabilities for an academic software engineering evaluation. The document explains both the demonstrated features in the React and Vite frontend prototype and the recommended requirements for a future production deployment."
                ],
                "table": {
                    "caption": "Table 0.1: Document Revision and Approval Baseline",
                    "headers": ["Version", "Release Date", "Author(s)", "Document Status", "Intended Readership"],
                    "rows": [
                        ["1.0", "October 2026", "Project Team", "Final Academic Baseline", "Course Instructors, Project Evaluators, Software Engineering Students"]
                    ]
                }
            },
            {
                "heading": "Table of Contents",
                "toc": [
                    ("Section 1: Introduction (Purpose, Scope, Audience, Conventions, Definitions)", "Page 3"),
                    ("Section 2: Overall System Description (Perspective, Objectives, Functions, Users, Runtime)", "Page 4"),
                    ("Section 2 (Cont.): Assumptions, Constraints, Dependencies & Scope Limitations", "Page 5"),
                    ("Section 3: External Interface Requirements (Desktop & Mobile UIs, Software, Hardware)", "Page 6"),
                    ("Section 4: Functional Requirements I: Authentication, Profile & Dashboard", "Page 7"),
                    ("Section 4: Functional Requirements II: Report Upload, Camera Capture & Scanning", "Page 8"),
                    ("Section 4: Functional Requirements III: Report Management & Comparison", "Page 9"),
                    ("Section 4: Functional Requirements IV: Vaccine Records & History", "Page 10"),
                    ("Section 4: Functional Requirements V: Reminders & Notifications", "Page 11"),
                    ("Section 4: Functional Requirements VI: Sharing, Settings, Recovery & Mobile Support", "Page 12"),
                    ("Section 5: Data Requirements and Simple Logical Data Model", "Page 13"),
                    ("Section 6: Non-Functional Requirements (Security, Usability, Mobile Compatibility)", "Page 14"),
                    ("Section 7: Use Cases, Acceptance Criteria, Traceability Matrix & References", "Page 15")
                ]
            },
            {
                "heading": "Index of Formal Requirement and Data Tables",
                "paragraphs": [
                    "Table 1.1: Standardized Definitions and Clinical Terms (Page 3); Table 4.1: Authentication, Profile & Dashboard Requirements (Page 7); Table 4.2: Report Upload, Mobile Capture & Scanning Requirements (Page 8); Table 4.3: Report Management & Comparison Requirements (Page 9); Table 4.4: Vaccine Record Requirements (Page 10); Table 4.5: Reminder & Notification Requirements (Page 11); Table 4.6: Sharing, Settings & Mobile Functional Requirements (Page 12); Table 5.1: Logical Data Dictionary & Entity Descriptions (Page 13); Table 6.1: Non-Functional Requirements & Verification Methods (Page 14); Table 7.1: Requirements Traceability Matrix (Page 15)."
                ]
            }
        ]
    },

    # PAGE 3: SECTION 1 - INTRODUCTION
    {
        "page_num": 3,
        "title": "1. Introduction",
        "type": "standard",
        "sections": [
            {
                "heading": "1.1 Purpose",
                "paragraphs": [
                    "This Software Requirements Specification (SRS) establishes the functional and quality requirements for LabReportHub – Medical Test Report Management and Comparison System, Version 1.0. Written for an academic software engineering project, this document provides a clear, structured guide for instructors, evaluators, and student developers to understand system capabilities across desktop, tablet, and smartphone web browsers."
                ]
            },
            {
                "heading": "1.2 Scope",
                "paragraphs": [
                    "LabReportHub is a patient-centered, responsive web application designed to help users store, organize, track, and compare their medical test reports and vaccine records in one central platform. The application supports desktop computers, tablets, and smartphones, enabling users to upload digital files (PDF, JPG, PNG) or capture photos of paper records using mobile cameras. The system extracts report values for user verification, plots trends over time, sets reminders for repeat tests and vaccine doses, and allows time-limited record sharing with healthcare professionals. Scope Boundary: The platform is designed strictly for medical record organization and historical tracking; it does not diagnose illnesses, prescribe medication, or provide clinical triage."
                ]
            },
            {
                "heading": "1.3 Intended Audience",
                "paragraphs": [
                    "This specification is intended for academic project evaluators, software engineering faculty, system analysts, frontend and backend developers, UI/UX designers, and student peer reviewers assessing system completeness and design quality."
                ]
            },
            {
                "heading": "1.4 Document Conventions and Requirement Numbering",
                "paragraphs": [
                    "Following standard software requirements conventions, mandatory requirements use the word 'shall', recommended enhancements use 'should', and optional features use 'could'. Requirements use distinct category prefixes: FR-AUTH (Authentication), FR-PROF (Profile), FR-DASH (Dashboard), FR-UPL (Upload), FR-SCAN (Scanning), FR-REP (Reports), FR-CMP (Comparison), FR-VAX (Vaccines), FR-REM (Reminders), FR-NOTIF (Notifications), FR-SHR (Sharing), FR-SET (Settings), FR-MOB (Mobile Responsiveness), and NFR- (Non-Functional Requirements). Each requirement is identifiable, unique, and testable."
                ]
            },
            {
                "heading": "1.5 Definitions, Acronyms, and Abbreviations",
                "table": {
                    "caption": "Table 1.1: Standardized Definitions and Technical Abbreviations",
                    "headers": ["Term", "Full Expansion", "Meaning in LabReportHub Context"],
                    "rows": [
                        ["SRS", "Software Requirements Specification", "Formal document detailing functional, behavioral, and quality requirements."],
                        ["UI / UX", "User Interface / User Experience", "Visual screens, layout styling, navigation ergonomics, and interactive workflows."],
                        ["CRUD", "Create, Read, Update, Delete", "Basic data management operations for reports, vaccines, reminders, and profiles."],
                        ["OCR", "Optical Character Recognition", "Technology that reads text and numbers from scanned lab slips and vaccine cards."],
                        ["PDF / PNG / JPG", "Standard Document & Image Formats", "Accepted file types for medical report documents and vaccine card photos."],
                        ["FR / NFR", "Functional / Non-Functional Req.", "Features the software must perform (FR) vs. system quality targets (NFR)."],
                        ["CBC", "Complete Blood Count", "Common blood test measuring Hemoglobin, WBC count, Platelets, and RBC."],
                        ["HbA1c", "Glycated Hemoglobin", "Blood test measuring average blood glucose percentage over the past 3 months."],
                        ["LFT / RFT", "Liver / Renal Function Tests", "Lab panels assessing liver enzymes (SGPT/SGOT) and kidney function (Creatinine)."],
                        ["TSH", "Thyroid Stimulating Hormone", "Hormone biomarker used to evaluate thyroid gland health and metabolic function."],
                        ["Mobile Responsive", "Responsive Web Design", "Web design approach ensuring pages automatically adapt to phone, tablet, and desktop screens."],
                        ["Prototype vs Prod.", "Prototype vs. Production", "Distinction between the implemented React/Vite demo and proposed backend services."]
                    ]
                }
            }
        ]
    },

    # PAGE 4: SECTION 2 - OVERALL SYSTEM DESCRIPTION
    {
        "page_num": 4,
        "title": "2. Overall System Description",
        "type": "standard",
        "sections": [
            {
                "heading": "2.1 Product Perspective",
                "paragraphs": [
                    "Patients frequently receive medical reports from different hospitals, diagnostic clinics, and laboratories. These documents are often scattered as paper receipts, photos on phones, and separate PDF files, making it hard to find past records, track health changes over time, or remember repeat tests. LabReportHub is a centralized, patient-oriented web application accessible from desktop computers, tablets, and smartphones. It allows patients to digitize, organize, and compare their medical test records and vaccine history without requiring complex integration with hospital IT systems."
                ]
            },
            {
                "heading": "2.2 Product Objectives",
                "paragraphs": [
                    "The primary goals of LabReportHub are: (1) Provide an organized digital repository for medical reports and vaccine cards accessible from both desktop and mobile devices; (2) Enable easy upload of PDF files, images, or phone camera photos; (3) Extract structured test values for patient review; (4) Provide clear side-by-side comparison tables and graphical trends across multiple test dates; (5) Schedule helpful reminders for repeat tests and vaccine doses; (6) Allow patients to securely share specific reports with consulting doctors."
                ]
            },
            {
                "heading": "2.3 Major Product Functions",
                "paragraphs": [
                    "The system provides eight main functions: (A) User Account & Profile Management: Register, log in, and maintain health baseline details; (B) Report Upload & Camera Capture: Ingest PDFs, images, or direct mobile camera photos; (C) Report Scanning & Extraction: Read test parameters and display an interactive verification grid for user correction; (D) Report Organization & Search: Browse, search, filter, preview, and download archived records; (E) Longitudinal Report Comparison: Compare identical test types across dates with delta values and visual trendlines; (F) Vaccine Record Management: Track immunization doses, scan vaccine cards, and view timelines; (G) Temporal Reminders & Notifications: Schedule repeat tests and vaccine reminders with configurable advance notices; (H) Selective Doctor Sharing: Generate time-limited, PIN-protected links for consulting physicians."
                ]
            },
            {
                "heading": "2.4 User Classes and Characteristics",
                "paragraphs": [
                    "1. Primary Patient (Desktop and Smartphone Users): General individuals or family caregivers (represented by demonstration persona Mohona Hossain Madhu). They require a clean, jargon-free interface with straightforward navigation, readable cards, and mobile-friendly touch controls.",
                    "2. Consulting Healthcare Professional (Authorized Recipient): Doctors or clinic staff receiving a patient-shared link. They need quick, read-only access to specific test tables and trends without creating an account.",
                    "3. System Administrator (Proposed Future Role): Technical personnel managing platform health, user accounts, and storage capacity."
                ]
            },
            {
                "heading": "2.5 Operating Environment",
                "paragraphs": [
                    "Implemented Prototype Environment: Built using React 18, Vite, modern JavaScript, and CSS variables with a clean medical color theme (Charcoal #111315, Warm White #FBFBF9, Cream #F4F3EE, Burnt Orange #C85A32, Forest Green #1E5E41). It runs smoothly in modern web browsers on desktop (Chrome, Firefox, Safari, Edge) and mobile devices (Chrome Mobile on Android, Safari on iOS).",
                    "Proposed Production Environment: A full production deployment would add a secure web server (e.g. Node.js or Python FastAPI), a relational database (such as PostgreSQL) for persistent records, secure cloud storage for report files, an automated OCR service, and scheduled email/SMS reminder services."
                ]
            }
        ]
    },

    # PAGE 5: SECTION 2 (CONT.) - ASSUMPTIONS, CONSTRAINTS, DEPENDENCIES & SCOPE LIMITATIONS
    {
        "page_num": 5,
        "title": "2. Assumptions, Constraints, Dependencies & Limitations",
        "type": "standard",
        "sections": [
            {
                "heading": "2.6 Assumptions",
                "paragraphs": [
                    "1. Document Quality: Users upload authentic, legible digital files or clear, well-lit smartphone camera photos of medical reports and vaccine cards.",
                    "2. Human Verification: Users review and verify extracted values before finalizing them, correcting any reading mistakes.",
                    "3. Laboratory Normal Ranges: Reference intervals differ between diagnostic centers; users understand that status indicators are based on the specific laboratory's printed reference range.",
                    "4. Contact Accuracy: Users provide accurate email addresses and phone numbers so reminder notifications can be sent successfully."
                ]
            },
            {
                "heading": "2.7 Constraints",
                "paragraphs": [
                    "1. Supported File Formats: Uploads are restricted to PDF, JPG, and PNG formats, with a maximum file size of 10.0 MB per document to maintain fast browser performance and prevent storage overload.",
                    "2. Web Application Runtime: The software runs inside web browsers on computers, tablets, and phones. Mobile camera capture depends on standard HTML5 browser permissions.",
                    "3. Prototype Data Boundary: The existing prototype operates entirely in frontend state using mock data and browser LocalStorage. Permanent data storage and cross-device syncing require a future production backend.",
                    "4. Screen Size Support: The interface must adapt cleanly across common smartphone screens (360px–480px width), tablets (768px–1024px width), and desktop displays (1280px width and above)."
                ]
            },
            {
                "heading": "2.8 Dependencies",
                "paragraphs": [
                    "1. Frontend Libraries: The user interface depends on React 18, React Router for page navigation, and Lucide icons for visual symbols.",
                    "2. Device Capabilities: Mobile camera capture depends on the smartphone's camera hardware and the mobile browser's media capture support.",
                    "3. Production Service Dependencies: Real-world operational deployment depends on a database for storing accounts and records, an optical character recognition service, and email/SMS delivery gateways."
                ]
            },
            {
                "heading": "2.9 Scope Limitations (Mandatory Medical Disclaimer)",
                "paragraphs": [
                    "1. Non-Diagnostic Purpose: LabReportHub is an organizational, educational, and chronological tracking tool. It DOES NOT diagnose illnesses, interpret medical conditions, calculate disease risks, suggest treatments, or replace certified doctors.",
                    "2. Visual Status Indicators: Badges such as 'Normal', 'Attention', 'Borderline', and 'Insufficient' are simple automated reflections of laboratory-printed reference ranges, not clinical conclusions.",
                    "3. Emergency Exclusion: The platform is not built for acute emergency care. Patients with urgent symptoms must seek immediate medical attention from licensed healthcare providers."
                ]
            }
        ]
    },

    # PAGE 6: SECTION 3 - EXTERNAL INTERFACE REQUIREMENTS
    {
        "page_num": 6,
        "title": "3. External Interface Requirements",
        "type": "standard",
        "sections": [
            {
                "heading": "3.1 Desktop and Mobile User Interface Requirements",
                "paragraphs": [
                    "LabReportHub employs a formal, easy-to-read medical color system: Dark Charcoal (#111315) for headings and text, Warm White (#FBFBF9) and Cream (#F4F3EE) for card backgrounds, Burnt Orange (#C85A32) for interactive action buttons, Forest Green (#1E5E41) for normal biological values, and Alert Yellow (#C28E15) for reminders and attention flags.",
                    "Desktop Interface: On desktop displays (>=1280px), the interface uses a persistent left navigation sidebar, multi-column dashboard metric cards, side-by-side comparison tables, and full-screen document preview modals.",
                    "Mobile Interface Requirements: On tablets and smartphones (360px–768px), the interface shall adapt with: (1) A responsive top navigation bar or collapsible menu; (2) Stacked single-column card layouts; (3) Touch-friendly buttons and controls (minimum touch target 44x44 pixels); (4) Horizontally scrollable or stacked comparison cards so tables remain readable without clipping; (5) Easy-to-use mobile date pickers and dropdowns; (6) Mobile camera photo capture for instant paper slip upload; (7) Clean, readable font sizes avoiding excessive pinch-zooming."
                ]
            },
            {
                "heading": "3.2 Software Interface Requirements",
                "paragraphs": [
                    "1. Client Web Application: Built with React 18 and Vite, serving responsive HTML, CSS, and modern JavaScript.",
                    "2. Proposed Production API: RESTful web services exchanging structured JSON data for user accounts, reports, vaccine logs, reminders, and sharing links.",
                    "3. Proposed OCR Service: An automated extraction service that accepts uploaded PDFs or images and returns extracted text and numerical parameters for user review.",
                    "4. Proposed Database Interface: A relational database (e.g. PostgreSQL) to securely store user profiles, reports, parameters, and reminders."
                ]
            },
            {
                "heading": "3.3 Hardware Interface Requirements",
                "paragraphs": [
                    "1. Desktop / Laptop Computers: Standard PC or Mac with minimum 1280x800 resolution, keyboard, and mouse or touchpad.",
                    "2. Mobile Devices: Smartphones and tablets running iOS or Android with touchscreen displays (minimum 360px width) and an optional built-in camera for photographing medical reports and vaccine cards."
                ]
            },
            {
                "heading": "3.4 Communication Interface Requirements",
                "paragraphs": [
                    "1. Secure Transport Protocol: In production, all communications shall use HTTPS (TLS encryption) to protect sensitive patient records.",
                    "2. API Data Transmission: Client-server data exchanges shall transmit standard HTTP headers with secure authorization tokens.",
                    "3. Notification Gateways: External reminder delivery shall use standard SMTP email servers and mobile SMS gateway services. (Simulated in prototype)."
                ]
            }
        ]
    },

    # PAGE 7: SECTION 4 - FUNCTIONAL REQUIREMENTS I: AUTH, PROFILE & DASHBOARD
    {
        "page_num": 7,
        "title": "4. Functional Requirements I: Authentication, Profile & Dashboard",
        "type": "standard",
        "sections": [
            {
                "heading": "4.1 User Registration",
                "paragraphs": [
                    "The system shall provide a clear, mobile-friendly registration form enabling patients to create an account. The form shall validate inputs on both desktop and mobile keyboards, ensuring demographic and contact details are collected accurately."
                ]
            },
            {
                "heading": "4.2 User Login, Authentication, and Session Handling",
                "paragraphs": [
                    "The system shall authenticate users with their email/username and password. Prototype Behavior: Demonstrated using pre-configured mock user profiles stored in React state. Production Requirement: Requires secure password hashing and encrypted sessions with automatic timeout after prolonged inactivity."
                ]
            },
            {
                "heading": "4.3 Patient Profile Management",
                "paragraphs": [
                    "The system shall provide a profile page where patients can view and update their personal information, physiological measurements, and emergency contact details on both desktop and mobile devices."
                ]
            },
            {
                "heading": "4.4 Patient Dashboard and Health Summary",
                "paragraphs": [
                    "The dashboard shall act as the home screen, displaying summary statistics, recent test reports, upcoming reminders, and quick-action buttons in a layout that stacks gracefully on mobile screens."
                ]
            },
            {
                "heading": "Table 4.1: Authentication, Profile & Dashboard Functional Requirements",
                "table": {
                    "caption": "Table 4.1: Authentication, Profile & Dashboard Requirements",
                    "headers": ["Req ID", "Requirement Statement (Obligation)", "Priority", "Prototype Status", "Verification Method"],
                    "rows": [
                        ["FR-AUTH-01", "The system shall collect Full Name, Phone, Address, Email, Blood Group, Height (cm), Weight (kg), and Password during registration.", "Must", "Implemented (UI/Mock)", "Form Input Test"],
                        ["FR-AUTH-02", "The system shall validate that the email has a valid format and the password is at least 8 characters long.", "Must", "Implemented (Client)", "Validation Test Suite"],
                        ["FR-AUTH-03", "The system shall prevent duplicate registrations using an already registered email address.", "Must", "Proposed Production", "Duplicate Check Test"],
                        ["FR-AUTH-04", "The system shall authenticate users with matching credentials and display a clear error message on failed attempts.", "Must", "Implemented (Mock/UI)", "Negative Login Test"],
                        ["FR-AUTH-05", "The system shall keep the user logged in across page navigations without requiring credential re-entry.", "Must", "Implemented (Context)", "Session Persistence Test"],
                        ["FR-AUTH-06", "The system shall terminate user sessions immediately upon clicking 'Logout' and return to the login screen.", "Must", "Implemented (Context)", "Logout Action Test"],
                        ["FR-PROF-01", "The system shall display the patient profile (Mohona Hossain Madhu, Blood Group A+, 160 cm, 55 kg) on the Profile screen.", "Must", "Implemented", "Data Rendering Audit"],
                        ["FR-PROF-02", "The system shall allow users to edit phone number, address, height, weight, and emergency contact details.", "Must", "Implemented (Context)", "Field Edit & Save Test"],
                        ["FR-DASH-01", "The dashboard shall display four metric cards: Total Reports (12), Active Reminders (2), Completed Vaccines (6), and Alerts (4).", "Must", "Implemented", "Metric Accuracy Audit"],
                        ["FR-DASH-02", "The dashboard shall display recent reports showing test name, diagnostic center, date, and status badge.", "Must", "Implemented", "List Rendering Test"],
                        ["FR-DASH-03", "The dashboard shall feature an 'Upcoming Reminders' module listing pending repeat tests and vaccine doses.", "Must", "Implemented", "Reminder Widget Check"],
                        ["FR-DASH-04", "The dashboard shall provide one-tap quick action buttons to Upload Report, Compare Results, View Vaccines, and Share.", "Must", "Implemented", "Quick Action Test"]
                    ]
                }
            }
        ]
    },

    # PAGE 8: SECTION 4 - FUNCTIONAL REQUIREMENTS II: REPORT UPLOAD, CAMERA CAPTURE & SCANNING
    {
        "page_num": 8,
        "title": "4. Functional Requirements II: Report Upload, Camera Capture & Scanning",
        "type": "standard",
        "sections": [
            {
                "heading": "4.5 Medical Report Upload & Mobile Camera Ingestion",
                "paragraphs": [
                    "The system shall allow users to upload medical reports in PDF, JPG, and PNG formats up to 10.0 MB. On mobile devices and tablets, the system shall allow users to either choose an existing file from phone storage or take a photo of paper test sheets using the phone's camera."
                ]
            },
            {
                "heading": "4.6 Report Clinical Metadata Association",
                "paragraphs": [
                    "Users shall tag every uploaded document with basic clinical details: Test Category (e.g. CBC, Vitamin D, Lipid Profile), Test Date, Diagnostic Center (e.g. Apollo Hospital, City Diagnostic Center), Report Title, Attending Doctor, and optional notes."
                ]
            },
            {
                "heading": "4.7 Optical Scanning and Human-in-the-Loop Verification",
                "paragraphs": [
                    "The system shall provide a scanning interface. Prototype Distinction: In the React prototype, optical scanning is simulated with realistic processing delays and pre-configured test parameters (e.g. Hemoglobin, WBC Count, Platelets). In production, an automated OCR service would read the text. Crucially, both prototype and production require a Human Verification Grid where the patient can review, edit values, correct errors, or add missing numbers before saving."
                ]
            },
            {
                "heading": "4.8 Upload Validation and Error Recovery",
                "paragraphs": [
                    "The system shall validate file size and format before uploading, alerting the user immediately if a file exceeds 10 MB or is an unsupported format. If an upload fails, the user shall be prompted to retry without losing entered metadata."
                ]
            },
            {
                "heading": "4.9 Post-Upload Repeat-Test Reminder Prompt",
                "paragraphs": [
                    "After a report is successfully saved, the system shall show a friendly prompt: 'Would you like to schedule a reminder for when this test needs to be repeated?' Users can choose a recommended interval (e.g. 3 months, 6 months) or skip the step."
                ]
            },
            {
                "heading": "Table 4.2: Report Upload, Mobile Capture & Scanning Requirements",
                "table": {
                    "caption": "Table 4.2: Report Upload, Mobile Capture & Scanning Requirements",
                    "headers": ["Req ID", "Requirement Statement (Obligation)", "Priority", "Prototype Status", "Verification Method"],
                    "rows": [
                        ["FR-UPL-01", "The system shall accept report uploads in PDF, JPG, and PNG formats up to 10.0 MB.", "Must", "Implemented", "File Upload Test"],
                        ["FR-UPL-02", "On mobile devices, the system shall allow users to select files from device storage or capture photos with the camera.", "Must", "Implemented (Mobile)", "Mobile File/Camera Test"],
                        ["FR-UPL-03", "The system shall mandate selecting Test Category, Test Date, and Diagnostic Center before saving a report.", "Must", "Implemented", "Required Field Audit"],
                        ["FR-UPL-04", "The system shall reject files larger than 10.0 MB or unsupported file types with a clear user alert.", "Must", "Implemented", "Boundary Size Upload Test"],
                        ["FR-SCAN-01", "The system shall provide a document scan view showing a preview of the report sheet before extraction.", "Must", "Implemented", "Scan Preview Inspection"],
                        ["FR-SCAN-02", "The system shall extract or simulate extraction of parameter names, numerical values, units, and reference ranges.", "Must", "Implemented (Simulated)", "Extraction Parsing Audit"],
                        ["FR-SCAN-03", "The system shall present an interactive verification table where users can edit and correct extracted values before saving.", "Must", "Implemented", "In-Place Value Edit Test"],
                        ["FR-SCAN-04", "The system shall label scanned reports with an 'OCR Scanned Document' badge in the report history.", "Must", "Implemented", "Badge Display Check"],
                        ["FR-REM-01", "The system shall prompt users after a successful upload to optionally schedule a repeat-test reminder.", "Should", "Implemented", "Post-Upload Modal Trigger"],
                        ["FR-REM-02", "The system shall allow users to configure repeat intervals (e.g., 3 months, 6 months) or dismiss the prompt.", "Should", "Implemented", "Interval Selection Test"]
                    ]
                }
            }
        ]
    },

    # PAGE 9: SECTION 4 - FUNCTIONAL REQUIREMENTS III: REPORT MANAGEMENT & COMPARISON
    {
        "page_num": 9,
        "title": "4. Functional Requirements III: Report Management and Comparison",
        "type": "standard",
        "sections": [
            {
                "heading": "4.10 Report Catalog, Filtering, and Real-Time Search",
                "paragraphs": [
                    "The system shall display all saved reports in reverse chronological order. Users shall be able to search reports by typing keywords (test name, hospital, doctor) and filter by Diagnostic Center or Test Type on both desktop and mobile screens."
                ]
            },
            {
                "heading": "4.11 Detailed Report Inspection and Document Viewing",
                "paragraphs": [
                    "Selecting any report shall open a detailed view showing hospital metadata, clinical notes, attending physician, and the full structured parameter table. An embedded document viewer allows users to preview the original PDF or photo and download the file."
                ]
            },
            {
                "heading": "4.12 Structured Test Results and Status Badges",
                "paragraphs": [
                    "Test parameters shall be stored as distinct fields: Parameter Name, Numerical Result, Unit of Measure, Laboratory Reference Range, and an automated Status Flag ('Normal', 'Low', 'High', 'Borderline', 'Insufficient') with clear color badges."
                ]
            },
            {
                "heading": "4.13 Longitudinal Report Comparison Selection",
                "paragraphs": [
                    "Users can select between 2 and 3 historical reports of the same test type (e.g. three CBC reports from Jun 20, Aug 12, and Oct 05, 2026). Incompatibility Rule: If a user selects reports of different test types (e.g. CBC and Lipid Profile), the system shall show a helpful message explaining they cannot be compared."
                ]
            },
            {
                "heading": "4.14 Comparison Tables and Visual Trend Graphs",
                "paragraphs": [
                    "The comparison module generates: (1) A side-by-side Comparison Table aligning parameters across dates with calculated differences and percentage changes; (2) A Longitudinal Trend Graph plotting values over time against shaded normal reference bands. Mobile Adaptation: On small screens, tables scroll smoothly horizontally or switch to stacked cards, and graphs resize responsively to fit portrait mode without clipping data."
                ]
            },
            {
                "heading": "Table 4.3: Report Management & Comparison Requirements",
                "table": {
                    "caption": "Table 4.3: Report Management & Comparison Requirements",
                    "headers": ["Req ID", "Requirement Statement (Obligation)", "Priority", "Prototype Status", "Verification Method"],
                    "rows": [
                        ["FR-REP-01", "The system shall display all saved reports in reverse chronological order with date, hospital, and test type.", "Must", "Implemented", "Chronological Order Audit"],
                        ["FR-REP-02", "The system shall provide real-time search filtering across report title, test type, hospital, and doctor name.", "Must", "Implemented", "Search Input Test"],
                        ["FR-REP-03", "The system shall allow filtering by Diagnostic Center (e.g., Apollo Hospital) and Test Type (e.g., CBC).", "Must", "Implemented", "Filter Dropdown Test"],
                        ["FR-REP-04", "The system shall display structured parameters with Name, Result, Unit, Reference Range, and Status Badge.", "Must", "Implemented", "Parameter Grid Inspection"],
                        ["FR-REP-05", "The system shall provide a modal preview of the original uploaded PDF or image file.", "Must", "Implemented", "Modal Preview Test"],
                        ["FR-REP-06", "The system shall provide a download button allowing patients to download the original document.", "Must", "Implemented", "Download Action Test"],
                        ["FR-CMP-01", "The system shall allow selecting 2 to 3 historical reports of the same test type for comparison.", "Must", "Implemented", "Multi-Select Checkbox Test"],
                        ["FR-CMP-02", "The system shall prevent comparing incompatible test types and inform the user with a helpful alert.", "Must", "Implemented", "Incompatibility Alert Test"],
                        ["FR-CMP-03", "The system shall render a comparative table showing parameter values across dates and calculated deltas.", "Must", "Implemented", "Delta Math Audit"],
                        ["FR-CMP-04", "The system shall render visual trendline graphs showing parameter trajectories over time.", "Must", "Implemented", "Trendline Render Test"],
                        ["FR-CMP-05", "The system shall display normal reference boundaries as shaded green bands behind trendlines.", "Should", "Implemented", "Visual Boundary Check"],
                        ["FR-CMP-06", "The comparison view shall display a clear disclaimer stating that trends do not constitute medical diagnosis.", "Must", "Implemented", "Disclaimer Placement Audit"]
                    ]
                }
            }
        ]
    },

    # PAGE 10: SECTION 4 - FUNCTIONAL REQUIREMENTS IV: VACCINE RECORDS
    {
        "page_num": 10,
        "title": "4. Functional Requirements IV: Vaccine Records",
        "type": "standard",
        "sections": [
            {
                "heading": "4.15 Vaccine Record Management and Immunization Registry",
                "paragraphs": [
                    "The system shall provide an immunization tracking module allowing patients to view, add, edit, and delete vaccine records on desktop and mobile devices. It supports common vaccines including COVID-19, Influenza, Hepatitis B, Tetanus, HPV, and Typhoid."
                ]
            },
            {
                "heading": "4.16 Vaccine Card Upload, Camera Capture, and Scanning",
                "paragraphs": [
                    "Patients shall be able to upload a digital vaccine card or use their smartphone camera to photograph physical immunization cards. Prototype vs. Production: The prototype demonstrates card scanning using simulated extraction of sample dose details (e.g. Hepatitis B, Dose 2, given 15 Sep 2026, next due 15 Mar 2027); production would use an automated OCR service. In all cases, users must verify and adjust extracted fields in a confirmation modal before saving."
                ]
            },
            {
                "heading": "4.17 Immunization Record Fields",
                "paragraphs": [
                    "Each vaccine entry captures: Vaccine Name, Dose Label (e.g. Dose 1, Dose 2, Booster, Annual), Date Administered, Next Due Date (if applicable), Vaccination Center, Manufacturer Batch/Lot Number, and optional notes."
                ]
            },
            {
                "heading": "4.18 Vaccine History and Status Classification",
                "paragraphs": [
                    "Vaccine entries are organized into three status categories: (1) Completed (verified dose already administered); (2) Upcoming (future booster dose required); (3) Reminder Set (linked to an active temporal alert). The records are presented in a clear chronological timeline."
                ]
            },
            {
                "heading": "4.19 Vaccine Record Validation and Clinical Integrity",
                "paragraphs": [
                    "The system shall ensure that Date Administered is not set to a future date, and Next Due Date is after the administration date. Missing batch numbers or unknown next due dates are saved gracefully without inventing medical facts."
                ]
            },
            {
                "heading": "Table 4.4: Immunization Tracking & Card Scanning Requirements",
                "table": {
                    "caption": "Table 4.4: Immunization Tracking & Card Scanning Requirements",
                    "headers": ["Req ID", "Requirement Statement (Obligation)", "Priority", "Prototype Status", "Verification Method"],
                    "rows": [
                        ["FR-VAX-01", "The system shall maintain an immunization registry supporting adding, viewing, editing, and deleting records.", "Must", "Implemented", "CRUD Lifecycle Test"],
                        ["FR-VAX-02", "The system shall display aggregate summary metrics: Total Vaccines, Completed Doses, and Upcoming Boosters.", "Must", "Implemented", "Summary Counter Audit"],
                        ["FR-VAX-03", "The system shall provide a manual entry modal to add vaccine records with dose numbers and centers.", "Must", "Implemented", "Manual Entry Form Test"],
                        ["FR-VAX-04", "The system shall support uploading vaccine card files or capturing photos using mobile device cameras.", "Must", "Implemented (Mobile)", "Card Photo Capture Test"],
                        ["FR-VAX-05", "The system shall extract or simulate extraction of vaccine name, dose label, date given, and next due date.", "Must", "Implemented (Simulated)", "Card Extraction Audit"],
                        ["FR-VAX-06", "The system shall provide a confirmation modal where users verify and edit extracted fields before saving.", "Must", "Implemented", "Verification Modal Test"],
                        ["FR-VAX-07", "The system shall store Vaccine Name, Dose, Date Given, Next Due, Center, Batch No, and Clinical Notes.", "Must", "Implemented", "Schema Integrity Check"],
                        ["FR-VAX-08", "The system shall categorize records into 'Completed', 'Upcoming', and 'Reminder Set' with distinct status badges.", "Must", "Implemented", "Badge Rendering Test"],
                        ["FR-VAX-09", "The system shall present a chronological timeline of all administered and upcoming vaccines.", "Should", "Implemented", "Timeline View Audit"],
                        ["FR-VAX-10", "The system shall enforce that Date Given <= Current Date and Next Due Date > Date Given.", "Must", "Implemented (Client)", "Date Boundary Test"],
                        ["FR-VAX-11", "The system shall require explicit user confirmation before permanently deleting an immunization record.", "Must", "Implemented", "Delete Confirmation Test"],
                        ["FR-VAX-12", "The system shall allow setting an automatic next-dose reminder directly from a vaccine record.", "Should", "Implemented", "Reminder Linkage Test"]
                    ]
                }
            }
        ]
    },

    # PAGE 11: SECTION 4 - FUNCTIONAL REQUIREMENTS V: REMINDERS & NOTIFICATIONS
    {
        "page_num": 11,
        "title": "4. Functional Requirements V: Reminders and Notifications",
        "type": "standard",
        "sections": [
            {
                "heading": "4.20 Medical Test Repeat Reminders",
                "paragraphs": [
                    "The system shall provide a reminder tool for medical tests that must be repeated at regular intervals (e.g. 3-month HbA1c diabetic monitoring, 6-month CBC follow-up, annual lipid screening). Users specify Target Due Date, Delivery Time, and Advance Notice Interval."
                ]
            },
            {
                "heading": "4.21 Vaccine Booster Reminders",
                "paragraphs": [
                    "Users shall be able to set reminders for future vaccine doses (e.g. Hepatitis B Dose 3 scheduled 6 months after Dose 2). Vaccine reminders link directly to the corresponding immunization registry entry."
                ]
            },
            {
                "heading": "4.22 Configurable Advance Notice Lead Times",
                "paragraphs": [
                    "The reminder subsystem shall support five standard advance notice options to fit different patient preferences: (1) Same day; (2) 1 day before; (3) 3 days before; (4) 1 week before; (5) 1 month before. Users can also select their preferred reminder time (e.g. 09:00 AM)."
                ]
            },
            {
                "heading": "4.23 In-App Notification Center and Delivery Architecture",
                "paragraphs": [
                    "The system maintains an in-app Notification Center that records: Report Upload Confirmation, Comparison Readiness, Test Reminders, Vaccine Alerts, and Report Sharing Activity. Prototype vs. Production: In the prototype, notifications are managed inside frontend state with interactive 'Mark as Read' buttons and an unread badge. In production, a backend notification service would deliver scheduled alerts through email and SMS."
                ]
            },
            {
                "heading": "4.24 Dashboard and Top Navigation Bar Integration",
                "paragraphs": [
                    "Upcoming reminders shall be prominently featured in the dashboard's priority reminder card. On both desktop and mobile headers, an interactive bell icon shall display an unread notification count badge."
                ]
            },
            {
                "heading": "Table 4.5: Reminder & Notification Functional Requirements",
                "table": {
                    "caption": "Table 4.5: Reminder & Notification Functional Requirements",
                    "headers": ["Req ID", "Requirement Statement (Obligation)", "Priority", "Prototype Status", "Verification Method"],
                    "rows": [
                        ["FR-REM-03", "The system shall allow users to schedule repeat medical test reminders linked to specific report categories.", "Must", "Implemented", "Reminder Creation Test"],
                        ["FR-REM-04", "The system shall allow users to specify Target Due Date and Reminder Time (e.g., 09:00 AM) for reminders.", "Must", "Implemented", "Time Picker Audit"],
                        ["FR-REM-05", "The system shall support advance notice intervals: Same day, 1 day, 3 days, 1 week, and 1 month before.", "Must", "Implemented", "Dropdown Interval Test"],
                        ["FR-REM-06", "The system shall allow users to edit due dates or cancel active reminders at any time.", "Must", "Implemented", "Edit / Delete Action Test"],
                        ["FR-REM-07", "The system shall allow creating vaccine booster reminders directly linked to immunization records.", "Must", "Implemented", "Vaccine Linkage Test"],
                        ["FR-NOTIF-01", "The system shall generate in-app notification items when reports are uploaded, compared, or shared.", "Must", "Implemented", "Event Trigger Audit"],
                        ["FR-NOTIF-02", "The system shall display notifications in a sliding drawer and dedicated standalone view on desktop and mobile.", "Must", "Implemented", "Notification Drawer Test"],
                        ["FR-NOTIF-03", "The system shall display an unread badge counter on the top navigation bar bell icon.", "Must", "Implemented", "Badge Counter Test"],
                        ["FR-NOTIF-04", "The system shall provide 'Mark as Read' and 'Mark All as Read' buttons to clear unread alerts.", "Must", "Implemented", "Read State Toggle Test"],
                        ["FR-NOTIF-05", "In production, the system shall deliver scheduled email and SMS reminders to the user's contact details.", "Must", "Proposed Production", "External Delivery Simulation"],
                        ["FR-DASH-05", "The dashboard shall display an 'Upcoming Reminders' card sorting events by nearest due date.", "Must", "Implemented", "Feed Sorting Audit"]
                    ]
                }
            }
        ]
    },

    # PAGE 12: SECTION 4 - FUNCTIONAL REQUIREMENTS VI: SHARING, SETTINGS, ERROR HANDLING & MOBILE SUPPORT
    {
        "page_num": 12,
        "title": "4. Functional Requirements VI: Sharing, Settings, Recovery & Mobile Support",
        "type": "standard",
        "sections": [
            {
                "heading": "4.25 Patient-Controlled Selective Report Sharing",
                "paragraphs": [
                    "The system shall provide a secure sharing workflow allowing patients to share specific medical test reports with consulting doctors or clinics without exposing their entire health history. Patients select individual reports, enter recipient details (Doctor Name, Specialty, Clinic), and generate an access bundle."
                ]
            },
            {
                "heading": "4.26 Sharing Security, Expiration, and PIN Protection",
                "paragraphs": [
                    "To prevent open-ended access, sharing links shall have configurable expiration periods (24 Hours, 7 Days, 30 Days) and optional 4-to-6 digit numeric PIN protection. Patients shall be able to revoke active share links immediately at any time."
                ]
            },
            {
                "heading": "4.27 User Account Settings and Privacy Controls",
                "paragraphs": [
                    "The settings view allows patients to update passwords, configure notification preferences (email, SMS, push toggles), and request permanent account and record deletion."
                ]
            },
            {
                "heading": "4.28 Empty States, Error Handling, and Resilient Recovery",
                "paragraphs": [
                    "The system provides helpful empty states (No Reports Found, No Reminders Set, No Vaccines Recorded) with direct action buttons. Form fields provide instant validation messages, and system alerts notify users of successful saves or network errors."
                ]
            },
            {
                "heading": "4.29 Mobile Functional Requirements (FR-MOB-01 to FR-MOB-08)",
                "paragraphs": [
                    "The system shall provide full mobile support through the following formal requirements:"
                ]
            },
            {
                "heading": "Table 4.6: Sharing, Settings, Error Recovery & Mobile Requirements",
                "table": {
                    "caption": "Table 4.6: Sharing, Settings, Error Recovery & Mobile Requirements",
                    "headers": ["Req ID", "Requirement Statement (Obligation)", "Priority", "Prototype Status", "Verification Method"],
                    "rows": [
                        ["FR-SHR-01", "The system shall allow users to select specific reports for sharing using checkboxes.", "Must", "Implemented", "Selection Checkbox Test"],
                        ["FR-SHR-02", "The system shall capture Recipient Name, Specialty, Clinic/Hospital, and Consultation Purpose.", "Must", "Implemented", "Recipient Form Audit"],
                        ["FR-SHR-03", "The system shall support link expiration durations of 24 Hours, 7 Days, and 30 Days.", "Must", "Implemented", "Expiration Duration Test"],
                        ["FR-SHR-04", "The system shall support an optional 4-to-6 digit PIN required to unlock shared records.", "Should", "Implemented", "PIN Protection Test"],
                        ["FR-SHR-05", "The system shall allow patients to view active share links and immediately revoke access.", "Must", "Implemented", "Revocation Action Test"],
                        ["FR-SET-01", "The system shall allow patients to change their account password with confirmation.", "Must", "Implemented", "Password Change Test"],
                        ["FR-SET-02", "The system shall provide toggles to enable or disable Email, SMS, and Push notifications.", "Should", "Implemented", "Toggle Persistence Test"],
                        ["FR-ERR-01", "The system shall display helpful empty state cards with direct action buttons when zero records exist.", "Must", "Implemented", "Empty View Inspection"],
                        ["FR-MOB-01", "The system shall allow users to access the application through compatible mobile web browsers.", "Must", "Implemented", "Mobile Browser Access Test"],
                        ["FR-MOB-02", "The system shall adapt its navigation, forms, cards, tables, and charts to available screen sizes.", "Must", "Implemented", "Responsive Layout Test"],
                        ["FR-MOB-03", "The system shall allow users to select supported report files from mobile device storage.", "Must", "Implemented", "Mobile Storage Upload Test"],
                        ["FR-MOB-04", "The system should allow users to capture a photo of a report or vaccine card using the mobile camera.", "Should", "Implemented (Mobile)", "Mobile Camera Capture Test"],
                        ["FR-MOB-05", "The system shall allow users to view, add, and manage vaccine records from mobile devices.", "Must", "Implemented", "Mobile Vaccine Flow Test"],
                        ["FR-MOB-06", "The system shall allow users to create, view, edit, and cancel test and vaccine reminders on mobile.", "Must", "Implemented", "Mobile Reminder Flow Test"],
                        ["FR-MOB-07", "The system shall render comparison tables and graphs on small screens without losing essential data.", "Must", "Implemented", "Mobile Comparison Test"],
                        ["FR-MOB-08", "The mobile interface shall provide readable text, clear navigation, and touch targets >= 44x44px.", "Must", "Implemented", "Mobile Touch Target Audit"]
                    ]
                }
            }
        ]
    },

    # PAGE 13: SECTION 5 - DATA REQUIREMENTS & SIMPLE LOGICAL DATA MODEL
    {
        "page_num": 13,
        "title": "5. Data Requirements and Simple Logical Data Model",
        "type": "standard",
        "sections": [
            {
                "heading": "5.1 Logical Data Organization and Record Relationships",
                "paragraphs": [
                    "LabReportHub organizes patient medical records into eight straightforward, interconnected entities. Each registered User owns their Medical Reports, Vaccine Records, Reminders, Notifications, and Shared Records. Medical Reports contain individual Test Results (such as Hemoglobin or Cholesterol), which correspond to standardized Test Parameters with normal reference intervals. Reminders can be linked to a specific medical report (for follow-up tests) or a vaccine record (for booster doses). Sharing permissions define time-limited doctor access to specific selected reports."
                ]
            },
            {
                "heading": "5.2 Simple Entity Relationship Diagram",
                "diagram": """
+-------------------------------------------------------------------------------------------------+
|                                     [ USER ACCOUNT ]                                            |
|                    (user_id, email, full_name, blood_group, height, weight)                     |
+-------------------------------------------------------------------------------------------------+
         |                           |                           |                      |
         | 1:N                       | 1:N                       | 1:N                  | 1:N
         v                           v                           v                      v
+------------------+       +-------------------+       +------------------+   +-------------------+
|  MEDICAL REPORT  |       |  VACCINE RECORD   |       |   NOTIFICATION   |   |   SHARE RECORD    |
| (report_id, date,|       | (vaccine_id, name,|       | (notif_id, title,|   | (share_id, doctor,|
|  hospital, type) |       |  dose, date, due) |       |  message, time)  |   |  token, expires)  |
+------------------+       +-------------------+       +------------------+   +-------------------+
    |            |                   |                                                  |
    | 1:N        | 0..1:N            | 0..1:N                                           | 1:N
    v            v                   v                                                  v
+--------------+ +-------------------------------------+                      +-------------------+
| TEST RESULT  | |              REMINDER               |                      | SHARED REPORT ITEM|
| (result_id,  | | (reminder_id, title, due_date, time,|                      | (links share_id to|
|  name, value,| |  advance_notice, report/vaccine_id) |                      |  report_id)       |
|  unit, status| +-------------------------------------+                      +-------------------+
+--------------+
        ^ N:1
+--------------+
|TEST PARAMETER| (Standardized test reference ranges and measurement units)
+--------------+
"""
            },
            {
                "heading": "Table 5.1: Logical Data Dictionary & Entity Descriptions",
                "table": {
                    "caption": "Table 5.1: Logical Data Dictionary & Entity Descriptions",
                    "headers": ["Entity Name", "Primary Key", "Relationship / Foreign Key", "Key Attributes & Data Types", "Validation & Business Rules"],
                    "rows": [
                        ["User", "user_id", "None", "email (text), name (text), phone (text), blood_group (text), height_cm (number), weight_kg (number)", "Email unique, valid blood group (A/B/AB/O +/-), height & weight > 0."],
                        ["MedicalReport", "report_id", "user_id -> User", "test_name (text), test_date (date), diagnostic_center (text), file_path (text), file_type (text)", "test_date <= current date, file_type IN ('PDF','JPG','PNG'), file_size <= 10MB."],
                        ["TestResult", "result_id", "report_id -> MedicalReport, param_id -> TestParameter", "param_name (text), result_value (text), unit (text), reference_range (text), status (text)", "status IN ('Normal','Low','High','Borderline','Insufficient'); value verified by user."],
                        ["TestParameter", "param_id", "None", "standard_name (text), category (text), default_unit (text), ref_min (number), ref_max (number)", "Standard name unique across test category; provides baseline reference range."],
                        ["VaccineRecord", "vaccine_id", "user_id -> User", "vaccine_name (text), dose_label (text), date_given (date), next_due (date), center (text)", "date_given <= current date, next_due > date_given, status IN ('Completed','Upcoming','Reminder Set')."],
                        ["Reminder", "reminder_id", "user_id, optional report_id or vaccine_id", "reminder_type (text), title (text), due_date (date), reminder_time (text), reminder_before (text)", "reminder_type IN ('test','vaccine'), due_date >= current date, advance notice selectable."],
                        ["Notification", "notif_id", "user_id -> User", "title (text), description (text), category (text), timestamp (datetime), is_read (boolean)", "Default is_read = false; records upload, reminder, comparison, and sharing events."],
                        ["ShareRecord", "share_id", "user_id -> User", "recipient_name (text), access_token (text), pin_code (text), expires_at (datetime), is_revoked (boolean)", "expires_at > current time; access_token is unique; optional 4-6 digit numeric PIN."]
                    ]
                }
            },
            {
                "heading": "5.3 Data Validation, Date Handling & Storage Architecture",
                "paragraphs": [
                    "All calendar dates are formatted in standard ISO 8601 notation (YYYY-MM-DD) to prevent timezone and formatting confusion. Document filenames and upload dates are tracked to identify duplicate files. Prototype vs. Production: The existing React prototype maintains records inside memory and browser LocalStorage for immediate demonstration. A production system would store these entities in a secure relational database (e.g. PostgreSQL) with automated backups."
                ]
            }
        ]
    },

    # PAGE 14: SECTION 6 - NON-FUNCTIONAL REQUIREMENTS
    {
        "page_num": 14,
        "title": "6. Non-Functional Requirements",
        "type": "standard",
        "sections": [
            {
                "heading": "6.1 Security and Authentication Safeguards",
                "paragraphs": [
                    "Patient health information requires strong protection. In production, passwords must be securely hashed before storage, and all data transmission must use HTTPS (TLS encryption). In the prototype, session boundaries ensure unauthorized pages redirect to login."
                ]
            },
            {
                "heading": "6.2 Privacy, Confidentiality, and User Control",
                "paragraphs": [
                    "The system adheres to medical privacy principles. Patients have complete ownership over their records; sharing links expire automatically, and users can revoke active links immediately. Account deletion allows users to permanently erase their data."
                ]
            },
            {
                "heading": "6.3 Usability and Ergonomics",
                "paragraphs": [
                    "The interface adheres to accessible design principles (WCAG 2.1 Level AA) with high-contrast text against cards (minimum 4.5:1 ratio). Primary workflows (uploading, comparing, adding vaccines) can be completed in three clicks or taps from the dashboard."
                ]
            },
            {
                "heading": "6.4 Mobile Usability and Compatibility",
                "paragraphs": [
                    "The website shall operate reliably on commonly used mobile browsers (Chrome Mobile on Android, Safari on iOS). Pages must resize smoothly without clipping text or controls. Interactive buttons and inputs must have adequate spacing and minimum 44x44 pixel touch areas to prevent accidental taps. No feature shall rely exclusively on mouse-hover interactions."
                ]
            },
            {
                "heading": "6.5 Performance Targets (Proposed Production Targets)",
                "paragraphs": [
                    "The React web application should switch views and render charts within 200 ms on modern hardware. In production, API queries should respond within 350 ms, and automated report scanning should complete within 5 seconds for a standard single-page document."
                ]
            },
            {
                "heading": "6.6 Reliability, Data Integrity, and Safety Limitations",
                "paragraphs": [
                    "The application validates all inputs to prevent blank submissions and malformed numbers. Medical Disclaimer: The system displays prominent disclaimers reminding users that comparison tables and trendlines are historical records, not medical diagnoses."
                ]
            },
            {
                "heading": "Table 6.1: Non-Functional Requirements & Verification Specifications",
                "table": {
                    "caption": "Table 6.1: Non-Functional Requirements & Verification Specifications",
                    "headers": ["Req ID", "Category", "Measurable Specification & Operational Obligation", "Priority", "Verification Method"],
                    "rows": [
                        ["NFR-SEC-01", "Security", "In production, user passwords shall be hashed securely and HTTPS encryption enforced for all web traffic.", "Must", "Security Protocol Inspection"],
                        ["NFR-SEC-02", "Security", "Shared doctor links shall automatically expire after the set duration or upon manual revocation.", "Must", "Token Expiry Simulation Test"],
                        ["NFR-PRIV-01", "Privacy", "Patients shall access only their own medical records, preventing any cross-user data leakage.", "Must", "Access Control Inspection"],
                        ["NFR-PRIV-02", "Privacy", "Account deletion shall permanently erase the user's profile, reports, parameters, and reminders.", "Must", "Account Purge Audit"],
                        ["NFR-USAB-01", "Usability", "Text typography shall maintain a minimum contrast ratio of 4.5:1 complying with accessibility guidelines.", "Must", "Contrast Ratio Scanner Audit"],
                        ["NFR-USAB-02", "Usability", "Core tasks (Upload, Compare, Vaccine Add) shall be reachable in <= 3 clicks or taps from the Dashboard.", "Should", "Click / Tap Path Analysis"],
                        ["NFR-MOB-01", "Mobile Usability", "The application shall adapt seamlessly to smartphone screens (360px–480px) and tablet screens (768px–1024px).", "Must", "Responsive Viewport Suite"],
                        ["NFR-MOB-02", "Mobile Touch", "All interactive mobile buttons, links, and inputs shall provide a minimum touch target size of 44x44 pixels.", "Must", "Touch Target Size Audit"],
                        ["NFR-PERF-01", "Performance", "Client-side page navigation within the web application shall render in <= 200 milliseconds.", "Must", "Browser DevTools Performance Profile"],
                        ["NFR-PERF-02", "Performance", "Proposed production server endpoints should respond to queries in <= 350 milliseconds.", "Should", "API Latency Benchmark"],
                        ["NFR-REL-01", "Reliability", "The application shall catch form errors and network exceptions without crashing to a blank screen.", "Must", "Input Exception Fuzz Testing"],
                        ["NFR-COMP-01", "Compatibility", "The application shall render uniformly across Chrome, Firefox, Safari, Edge, Chrome Mobile, and iOS Safari.", "Must", "Cross-Browser Compatibility Test"],
                        ["NFR-SAFE-01", "Medical Safety", "The system shall display visible disclaimers clarifying that comparisons are records, not medical advice.", "Must", "UI Disclaimer Inspection"]
                    ]
                }
            }
        ]
    },

    # PAGE 15: SECTION 7 - USE CASES, ACCEPTANCE CRITERIA, TRACEABILITY & REFERENCES
    {
        "page_num": 15,
        "title": "7. Use Cases, Acceptance Criteria, Traceability & References",
        "type": "standard",
        "sections": [
            {
                "heading": "7.1 Principal System Use Cases (UC-01 to UC-10)",
                "use_cases": [
                    ("UC-01: User Registration & Login", "Actor: Patient | Device: Desktop / Mobile | Main Flow: User submits registration form -> Validates credentials -> Creates account -> Logs in -> Lands on Dashboard."),
                    ("UC-02: Upload Medical Report", "Actor: Patient | Device: Desktop / Mobile | Main Flow: User selects PDF/image or takes camera photo -> Enters test type, date, center -> Submits -> Report stored in catalog."),
                    ("UC-03: Review Extracted Report Values", "Actor: Patient | Device: Desktop / Mobile | Main Flow: User initiates scan -> System extracts parameter values -> Displays verification grid -> User reviews/corrects numbers -> Saves."),
                    ("UC-04: Search & Filter Reports", "Actor: Patient | Device: Desktop / Mobile | Main Flow: User enters keyword or selects hospital/test filter -> System immediately renders matching report list."),
                    ("UC-05: Compare Reports Over Time", "Actor: Patient | Device: Desktop / Mobile | Main Flow: User selects 2-3 matching reports -> Clicks Compare -> System displays comparison table and multi-point trend graph."),
                    ("UC-06: Set Repeat-Test Reminder", "Actor: Patient | Device: Desktop / Mobile | Main Flow: User chooses target date, reminder time, and lead time -> System saves reminder -> Displays alert on Dashboard."),
                    ("UC-07: Add or Scan Vaccine Record", "Actor: Patient | Device: Desktop / Mobile | Main Flow: User uploads vaccine card photo or fills manual form -> Confirms dose and date -> Saves record in registry."),
                    ("UC-08: Set Vaccine Booster Reminder", "Actor: Patient | Device: Desktop / Mobile | Main Flow: User selects vaccine record with next due date -> Configures reminder timing -> Saves reminder."),
                    ("UC-09: Share Selected Reports with Doctor", "Actor: Patient | Device: Desktop / Mobile | Main Flow: User selects specific reports -> Enters doctor details -> Selects 7-day expiry and PIN -> Generates share link."),
                    ("UC-10: Update Patient Profile", "Actor: Patient | Device: Desktop / Mobile | Main Flow: User navigates to Profile -> Updates biometrics, phone, or address -> Saves changes successfully.")
                ]
            },
            {
                "heading": "7.2 Formal Observable Acceptance Criteria (Desktop & Mobile)",
                "paragraphs": [
                    "AC-1: The system accepts PDF, JPG, and PNG uploads <= 10MB and rejects oversized files with an error message; AC-2: Extracted values can be edited directly by the user before saving; AC-3: Comparison module accurately calculates differences and displays trendlines across up to 3 reports; AC-4: Scheduled reminders trigger in-app alerts on the dashboard; AC-5: The website functions on mobile browsers, supporting touch navigation, camera photo capture, and responsive comparison views without horizontal clipping."
                ]
            },
            {
                "heading": "Table 7.1: End-to-End Requirements Traceability Matrix",
                "table": {
                    "caption": "Table 7.1: End-to-End Requirements Traceability Matrix",
                    "headers": ["Requirement ID", "Functional Module", "Mapped Use Case", "Prototype Component Reference", "Verification Method"],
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
                "heading": "7.3 Prototype Limitations vs. Future Production Roadmap",
                "paragraphs": [
                    "Implemented Prototype: Built with React 18 and Vite; responsive across desktop and mobile screens; stores data in React state and browser LocalStorage; demonstrates simulated OCR extraction with editable verification grids; generates client-side notifications and simulated sharing links. Proposed Production System: Adds a secure backend database (e.g. PostgreSQL) for persistent accounts; integrates an automated OCR engine; provides background email/SMS reminder delivery; and validates doctor sharing links securely on the server."
                ]
            },
            {
                "heading": "7.4 Formal References and Standards",
                "paragraphs": [
                    "[1] IEEE/ISO/IEC 29148:2018, Systems and software engineering — Life cycle processes — Requirements engineering. [2] IEEE Std 830-1998, Recommended Practice for Software Requirements Specifications. [3] RFC 2119, Key words for use in RFCs to Indicate Requirement Levels, IETF. [4] W3C, Web Content Accessibility Guidelines (WCAG) 2.1. [5] LabReportHub Prototype Documentation and Component Architecture, October 2026."
                ]
            }
        ]
    }
]
