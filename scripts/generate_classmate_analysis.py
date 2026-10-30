"""
Generate Requirements Analysis Document for ClassMate AI (.docx and .pdf)
Project: ClassMate AI — A Multilingual AI Lecture Assistant for Intelligent Lecture Analysis and Study Notes
"""

import os
import sys
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

sys.path.append(os.path.dirname(__file__))
from docx_academic_helper import apply_academic_styles, format_academic_table, set_cell_margins
from classmate_analysis_data import fr_data, nfr_data, use_cases, data_dict, moscow_data, rtm_data, test_cases

def add_heading_with_spacing(doc, text, level, before=12, after=6):
    h = doc.add_heading(text, level=level)
    h.paragraph_format.space_before = Pt(before)
    h.paragraph_format.space_after = Pt(after)
    h.paragraph_format.keep_with_next = True
    for run in h.runs:
        run.font.name = 'Times New Roman'
        run.font.color.rgb = RGBColor(0, 0, 0)
        if level == 1:
            run.font.size = Pt(15)
            run.font.bold = True
        elif level == 2:
            run.font.size = Pt(13)
            run.font.bold = True
        elif level == 3:
            run.font.size = Pt(11.5)
            run.font.bold = True
        else:
            run.font.size = Pt(11)
            run.font.bold = True
    return h

def add_paragraph(doc, text, bold_prefix="", italic=False, space_after=6):
    p = doc.add_paragraph()
    p.paragraph_format.line_spacing = 1.15
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    if bold_prefix:
        r_pre = p.add_run(bold_prefix)
        r_pre.font.name = 'Times New Roman'
        r_pre.font.size = Pt(11)
        r_pre.font.bold = True
        r_pre.font.color.rgb = RGBColor(0, 0, 0)
    r = p.add_run(text)
    r.font.name = 'Times New Roman'
    r.font.size = Pt(11)
    r.font.italic = italic
    r.font.color.rgb = RGBColor(0, 0, 0)
    return p

def add_bullet(doc, text, bold_prefix=""):
    p = doc.add_paragraph(style='List Bullet')
    p.paragraph_format.line_spacing = 1.15
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.space_before = Pt(1)
    p.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
    if bold_prefix:
        r_pre = p.add_run(bold_prefix)
        r_pre.font.name = 'Times New Roman'
        r_pre.font.size = Pt(11)
        r_pre.font.bold = True
        r_pre.font.color.rgb = RGBColor(0, 0, 0)
    r = p.add_run(text)
    r.font.name = 'Times New Roman'
    r.font.size = Pt(11)
    r.font.color.rgb = RGBColor(0, 0, 0)
    return p

def add_code_block(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.line_spacing = 1.0
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.left_indent = Inches(0.2)
    r = p.add_run(text)
    r.font.name = 'Courier New'
    r.font.size = Pt(9.0)
    r.font.color.rgb = RGBColor(0, 0, 0)
    return p

def build_analysis_docx(target_docx_path):
    doc = docx.Document()
    apply_academic_styles(doc)

    # ==========================
    # TITLE PAGE
    # ==========================
    p_title_space = doc.add_paragraph()
    p_title_space.paragraph_format.space_before = Pt(40)
    
    p_inst = doc.add_paragraph()
    p_inst.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_inst.paragraph_format.space_after = Pt(4)
    r_inst = p_inst.add_run("[Institution / University Name]")
    r_inst.font.name = 'Times New Roman'
    r_inst.font.size = Pt(13)
    r_inst.font.bold = True

    p_dept = doc.add_paragraph()
    p_dept.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_dept.paragraph_format.space_after = Pt(36)
    r_dept = p_dept.add_run("[Department of Computer Science and Engineering]\n[Course Name / Code: Software Engineering / Requirements Engineering]")
    r_dept.font.name = 'Times New Roman'
    r_dept.font.size = Pt(11)

    p_doc_title = doc.add_paragraph()
    p_doc_title.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_doc_title.paragraph_format.space_after = Pt(12)
    r_doc_title = p_doc_title.add_run("REQUIREMENTS ANALYSIS DOCUMENT")
    r_doc_title.font.name = 'Times New Roman'
    r_doc_title.font.size = Pt(18)
    r_doc_title.font.bold = True

    p_sub = doc.add_paragraph()
    p_sub.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_sub.paragraph_format.space_after = Pt(10)
    r_sub = p_sub.add_run("Project: ClassMate AI")
    r_sub.font.name = 'Times New Roman'
    r_sub.font.size = Pt(14)
    r_sub.font.bold = True

    p_sub2 = doc.add_paragraph()
    p_sub2.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_sub2.paragraph_format.space_after = Pt(60)
    r_sub2 = p_sub2.add_run("A Multilingual AI Lecture Assistant for Intelligent Lecture Analysis and Study Notes")
    r_sub2.font.name = 'Times New Roman'
    r_sub2.font.size = Pt(12)
    r_sub2.font.italic = True

    # Metadata Block
    p_meta = doc.add_paragraph()
    p_meta.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_meta.paragraph_format.line_spacing = 1.3
    p_meta.paragraph_format.space_after = Pt(60)
    
    r_meta = p_meta.add_run(
        "Prepared By:\n"
        "[Student Name(s) and ID(s)]\n\n"
        "Supervised By:\n"
        "[Supervisor Name and Designation]\n"
        "[Department of Computer Science and Engineering]\n\n"
        "Submission Date: [Submission Date: October 2026]\n"
        "Document Version: 1.0 (Academic Requirements Engineering Submission)"
    )
    r_meta.font.name = 'Times New Roman'
    r_meta.font.size = Pt(11)

    doc.add_page_break()

    # ==========================
    # TABLE OF CONTENTS
    # ==========================
    add_heading_with_spacing(doc, "TABLE OF CONTENTS", level=1, before=10, after=12)
    
    toc_items = [
        ("1.0 Introduction", "3"),
        ("    1.1 Document Purpose", "3"),
        ("    1.2 Relationship to Requirements Elicitation Document", "3"),
        ("2.0 System Overview", "3"),
        ("    2.1 System Description and Core Mission", "3"),
        ("    2.2 Educational Need and Value Proposition", "4"),
        ("3.0 Scope of the System", "4"),
        ("    3.1 Current Planned Scope", "4"),
        ("    3.2 Scope of Existing Frontend Prototype", "5"),
        ("    3.3 Proposed Backend and Infrastructure Scope", "5"),
        ("    3.4 Out-of-Scope Capabilities and Future Enhancements", "5"),
        ("4.0 Stakeholders and User Classes", "6"),
        ("    4.1 Primary User: University Students", "6"),
        ("    4.2 Specialized User Profiles and Operational Needs", "6"),
        ("5.0 Functional Requirements Specification (FR-001 to FR-046)", "7"),
        ("    5.1 Functional Requirements Taxonomy", "7"),
        ("    5.2 Master Functional Requirements Table (Table 5.1)", "7"),
        ("6.0 Non-Functional Requirements Specification (NFR-001 to NFR-022)", "15"),
        ("    6.1 Quality Attributes and Standards", "15"),
        ("    6.2 Master Non-Functional Requirements Table (Table 6.1)", "15"),
        ("7.0 Use Case Analysis (UC-01 to UC-07)", "19"),
        ("    7.1 UC-01: User Login and Session Initialization", "19"),
        ("    7.2 UC-02: Upload Lecture Media and Course Materials", "20"),
        ("    7.3 UC-03: Process Lecture Media and Generate Multilingual Transcript", "21"),
        ("    7.4 UC-04: Match Transcript Segments with Slides", "22"),
        ("    7.5 UC-05: Analyze Lecture and Generate Study Notes", "23"),
        ("    7.6 UC-06: Search and Review Stored Lectures", "24"),
        ("    7.7 UC-07: Export Study Notes to PDF", "25"),
        ("8.0 System Models and Architectural Diagrams", "26"),
        ("    8.1 Use Case Model (Figure 8.1)", "26"),
        ("    8.2 End-to-End System Workflow Pipeline (Figure 8.2)", "27"),
        ("    8.3 Level 0 System Context Diagram (Figure 8.3)", "28"),
        ("    8.4 Conceptual Data Model (Figure 8.4)", "29"),
        ("9.0 Data Requirements and Data Dictionary", "30"),
        ("    9.1 Entity Definitions and Data Dictionary (Table 9.1)", "30"),
        ("    9.2 Data Lifecycle and Privacy Constraints", "32"),
        ("10.0 External Interface Requirements", "32"),
        ("    10.1 User Interface Prototype Walkthrough (Screens 1 to 8)", "32"),
        ("    10.2 Hardware and Device Interfaces", "34"),
        ("    10.3 Software Interfaces", "34"),
        ("    10.4 Communications Interfaces", "35"),
        ("11.0 Business Rules", "35"),
        ("12.0 Technical and Environmental Constraints", "36"),
        ("13.0 Engineering Assumptions and Dependencies", "37"),
        ("14.0 Requirements Prioritization (MoSCoW Summary)", "38"),
        ("15.0 Requirements Traceability Matrix (RTM)", "39"),
        ("16.0 Acceptance and Verification Strategy", "43"),
        ("    16.1 Verification Methodology", "43"),
        ("    16.2 Sample Verification Test Cases (TC-01 to TC-08)", "43"),
        ("17.0 Open Issues and Implementation Risks", "46"),
        ("18.0 Conclusion", "47")
    ]
    
    for title, pg in toc_items:
        p_toc = doc.add_paragraph()
        p_toc.paragraph_format.line_spacing = 1.15
        p_toc.paragraph_format.space_after = Pt(2.5)
        r_t = p_toc.add_run(title)
        r_t.font.name = 'Times New Roman'
        r_t.font.size = Pt(10)
        
        dots_count = max(4, 72 - len(title))
        r_d = p_toc.add_run(" " + "." * dots_count + " ")
        r_d.font.name = 'Times New Roman'
        r_d.font.size = Pt(9)
        r_d.font.color.rgb = RGBColor(120, 120, 120)
        
        r_p = p_toc.add_run(pg)
        r_p.font.name = 'Times New Roman'
        r_p.font.size = Pt(10)
        r_p.font.bold = True

    doc.add_page_break()

    # ==========================
    # SECTION 1.0 INTRODUCTION
    # ==========================
    add_heading_with_spacing(doc, "1.0 INTRODUCTION", level=1)
    add_heading_with_spacing(doc, "1.1 Document Purpose", level=2)
    add_paragraph(doc,
        "This Requirements Analysis Document presents a comprehensive, formal, and testable specification of the software requirements "
        "and system behavior for ClassMate AI — A Multilingual AI Lecture Assistant for Intelligent Lecture Analysis and Study Notes. "
        "The primary purpose of this document is to bridge the conceptual needs discovered during requirements elicitation with the formal "
        "architectural, data, and functional specifications necessary for system implementation and verification. It establishes the "
        "definitive contract between end users (university students and instructors) and the software engineering team, delineating system "
        "boundaries, operational use cases, quality standards, and verifiable acceptance criteria."
    )

    add_heading_with_spacing(doc, "1.2 Relationship to Requirements Elicitation Document", level=2)
    add_paragraph(doc,
        "This document directly succeeds and operationalizes the findings of the companion Requirements Elicitation Document for ClassMate AI. "
        "While the elicitation document justified the multi-method discovery strategy (incorporating prototype walkthroughs, stakeholder "
        "interviews, surveys, and technical workshops), this analysis document formalizes the raw user insights into unambiguous functional "
        "requirements (FR-001 through FR-046), quantifiable non-functional constraints (NFR-001 through NFR-022), detailed use cases "
        "(UC-01 through UC-07), system models, and a complete bidirectional requirements traceability matrix."
    )

    # ==========================
    # SECTION 2.0 SYSTEM OVERVIEW
    # ==========================
    add_heading_with_spacing(doc, "2.0 SYSTEM OVERVIEW", level=1)
    add_heading_with_spacing(doc, "2.1 System Description and Core Mission", level=2)
    add_paragraph(doc,
        "ClassMate AI is a specialized web-based academic productivity platform engineered to resolve the severe cognitive and logistical "
        "challenges students encounter when reviewing oral classroom lectures. The system ingests multi-modal lecture materials—specifically "
        "audio or video recordings paired with digital presentation slide decks (PDF/PPTX)—and executes an automated, asynchronous processing "
        "pipeline. This pipeline extracts speech audio, generates time-synchronized transcripts supporting multilingual and code-switched "
        "dialogue (Bengali, English, and conversational Banglish), aligns spoken time intervals with corresponding visual slides, and utilizes "
        "large language models to synthesize structured, high-retention study notes. Students interact with the platform through a unified "
        "web interface to monitor processing status, review synchronized audio-transcript-slide streams, search across historical archives, "
        "and export clean, print-ready PDF study guides."
    )

    add_heading_with_spacing(doc, "2.2 Educational Need and Value Proposition", level=2)
    add_paragraph(doc,
        "Modern university instruction across South Asia and bilingual academic institutions relies extensively on hybrid oral delivery. "
        "Instructors routinely switch between English technical nomenclature and Bengali grammatical structures, creating complex code-switched "
        "speech patterns that conventional monolingual speech-to-text systems fail to transcribe accurately. Furthermore, students are forced "
        "to manually reconcile hour-long audio recordings with detached slide decks, leading to cognitive fragmentation and inefficient exam "
        "preparation. ClassMate AI transforms monolithic, unindexed classroom recordings into structured, searchable, and interconnected "
        "knowledge assets. By providing slide-aligned timestamps, verified definitions, illustrative examples, and offline PDF exports, the "
        "system democratizes academic comprehension and reduces revision overhead for students of diverse linguistic backgrounds."
    )

    # ==========================
    # SECTION 3.0 SCOPE OF THE SYSTEM
    # ==========================
    add_heading_with_spacing(doc, "3.0 SCOPE OF THE SYSTEM", level=1)
    add_paragraph(doc,
        "To establish rigorous engineering accountability and prevent scope creep, system capabilities are explicitly partitioned across "
        "four operational dimensions:"
    )

    add_heading_with_spacing(doc, "3.1 Current Planned Scope", level=2)
    add_paragraph(doc,
        "The current planned scope encompasses the complete end-to-end web application workflow for authenticated students, including:"
    )
    add_bullet(doc, " User authentication, secure session handling, and personal workspace isolation.", "Authentication & Workspace:")
    add_bullet(doc, " Client-side validation and multipart upload of lecture audio/video files and presentation slides.", "Multi-Modal Ingestion:")
    add_bullet(doc, " Asynchronous job dispatching, progress tracking across processing stages, and failure notification.", "Processing Orchestration:")
    add_bullet(doc, " Multi-dialect speech recognition supporting Bengali, English, and code-switched Banglish with millisecond timestamps.", "Multilingual ASR:")
    add_bullet(doc, " Temporal and visual-textual alignment associating transcript intervals with individual presentation slides.", "Slide Alignment:")
    add_bullet(doc, " AI-powered extraction of comprehensive summaries, core concepts, formal definitions, and practical examples.", "Study Note Synthesis:")
    add_bullet(doc, " Full-text keyword and metadata searching across processed lecture transcripts and note archives.", "Search & Retrieval:")
    add_bullet(doc, " Standardized academic PDF generation for offline study guide distribution.", "PDF Documentation Export:")

    add_heading_with_spacing(doc, "3.2 Scope of Existing Frontend Prototype", level=2)
    add_paragraph(doc,
        "The project currently features a functioning, interactive eight-screen React prototype that establishes the visual hierarchy, "
        "navigational structure, and user interaction patterns. The eight screens encompass: (1) Welcome / Login, (2) Student Dashboard, "
        "(3) Add / Upload Lecture, (4) Lecture Processing, (5) Lecture Analysis Overview, (6) Multilingual Transcript + Slide Match, "
        "(7) AI-Generated Study Notes, and (8) Search & Review Lecture. These screens demonstrate the intended user experience but operate "
        "with simulated local state; they do not possess live backend connections."
    )

    add_heading_with_spacing(doc, "3.3 Proposed Backend and Infrastructure Scope", level=2)
    add_paragraph(doc,
        "The backend services represent proposed engineering requirements to be constructed during subsequent implementation phases. "
        "These include: relational PostgreSQL database schemas for persistence; Amazon S3 or Supabase Storage compatible object stores for "
        "heavy media files; Redis-backed Celery job queues for asynchronous audio extraction and transcoding (via FFmpeg); containerized "
        "Whisper-based ASR inference microservices; and an orchestrated LLM synthesis pipeline utilizing structured JSON prompting."
    )

    add_heading_with_spacing(doc, "3.4 Out-of-Scope Capabilities and Future Enhancements", level=2)
    add_paragraph(doc,
        "The following capabilities are explicitly declared out-of-scope for the current project release and are reserved for future academic "
        "cycles: direct integration with third-party Learning Management Systems (e.g., Google Classroom, Moodle, Canvas API); real-time "
        "live lecture streaming and live-captioning; multi-speaker voice biometric diarization (distinguishing student questions from instructor "
        "delivery); and automated quiz generation with grading integration."
    )

    # ==========================
    # SECTION 4.0 STAKEHOLDERS & USER CLASSES
    # ==========================
    add_heading_with_spacing(doc, "4.0 STAKEHOLDERS AND USER CLASSES", level=1)
    add_heading_with_spacing(doc, "4.1 Primary User: University Students", level=2)
    add_paragraph(doc,
        "The primary user class consists of university students enrolled in undergraduate and graduate degree programs. These users possess "
        "standard digital literacy, access the web primarily via personal laptops and desktop computers (with occasional mobile browsing), and "
        "face acute time constraints during mid-semester and final examination periods. Their primary operational goals are rapid lecture "
        "comprehension, locating specific instructor explanations without listening to hours of recordings, and generating clean revision materials."
    )

    add_heading_with_spacing(doc, "4.2 Specialized User Profiles and Operational Needs", level=2)
    add_paragraph(doc,
        "Within the student population, three distinct operational sub-profiles are identified:"
    )
    add_bullet(doc, " Responsible for capturing high-quality classroom audio/video on behalf of their cohort, uploading materials promptly, and generating standardized study guides for class distribution. Needs: Bulk upload capabilities, fast processing, and high-fidelity PDF exports.", "1. Student Class Representatives (Power Users):")
    add_bullet(doc, " Students who struggle with English technical jargon or rapid instructor code-switching. Needs: Accurate Bengali script and Banglish transcription, clear vocabulary definitions, and split-screen visual slide synchronization.", "2. Multilingual & ESL Learners:")
    add_bullet(doc, " Students who cannot effectively rely on oral lectures and require structured text transcripts and visual slide alignment for equitable learning. Needs: High-contrast typography, keyboard navigation, and accurate text representations.", "3. Auditory Accommodation Learners:")
    add_paragraph(doc,
        "Secondary stakeholders include Academic Course Instructors (who require assurances regarding intellectual property and recording "
        "confidentiality) and System Administrators (who oversee compute quotas, server storage, and API budget allocations)."
    )

    # ==========================
    # SECTION 5.0 FUNCTIONAL REQUIREMENTS
    # ==========================
    add_heading_with_spacing(doc, "5.0 FUNCTIONAL REQUIREMENTS SPECIFICATION (FR-001 TO FR-046)", level=1)
    add_heading_with_spacing(doc, "5.1 Functional Requirements Taxonomy", level=2)
    add_paragraph(doc,
        "The functional requirements define the mandatory behavioral capabilities that ClassMate AI must execute. Each requirement is assigned "
        "a permanent, unique identifier (FR-001 through FR-046) and categorized across fourteen functional domains: (1) User Authentication & "
        "Account Management, (2) Student Dashboard & Navigation, (3) Lecture Audio & Video Upload, (4) Presentation Slide Upload, (5) File "
        "Validation & Processing Orchestration, (6) Multilingual Speech Transcription, (7) Transcript Timestamps & Segmentation, (8) Slide-to-Transcript "
        "Synchronization, (9) Lecture Content Analysis, (10) Study Note Synthesis, (11) Study Note Viewing & Editing, (12) Search & Information "
        "Retrieval, (13) PDF Study Guide Export, and (14) Data Storage, Security & Isolation. All statements use standard 'The system shall...' "
        "syntax and incorporate verifiable acceptance criteria."
    )

    add_heading_with_spacing(doc, "5.2 Master Functional Requirements Table", level=2)
    
    p_tbl51 = doc.add_paragraph()
    p_tbl51.paragraph_format.space_before = Pt(6)
    p_tbl51.paragraph_format.space_after = Pt(2)
    r_t51 = p_tbl51.add_run("Table 5.1: Master Functional Requirements Specification (FR-001 to FR-046)")
    r_t51.font.name = 'Times New Roman'
    r_t51.font.size = Pt(10)
    r_t51.font.bold = True

    tbl_fr = doc.add_table(rows=len(fr_data) + 1, cols=5)
    headers_fr = ["Req ID", "Requirement Description", "Priority", "Source / Rationale", "Acceptance Criteria"]
    for j, h in enumerate(headers_fr):
        tbl_fr.rows[0].cells[j].paragraphs[0].text = h

    for i, row in enumerate(fr_data):
        for j, val in enumerate(row):
            tbl_fr.rows[i+1].cells[j].paragraphs[0].text = val

    format_academic_table(tbl_fr, col_widths=[0.9, 2.5, 0.9, 1.2, 1.7])

    # ==========================
    # SECTION 6.0 NON-FUNCTIONAL REQUIREMENTS
    # ==========================
    add_heading_with_spacing(doc, "6.0 NON-FUNCTIONAL REQUIREMENTS SPECIFICATION (NFR-001 TO NFR-022)", level=1)
    add_heading_with_spacing(doc, "6.1 Quality Attributes and Standards", level=2)
    add_paragraph(doc,
        "Non-functional requirements specify the operational quality standards, performance ceilings, architectural safeguards, "
        "and usability criteria that govern ClassMate AI. Each requirement is assigned a unique identifier (NFR-001 through NFR-022) "
        "and mapped across ten standard software quality dimensions: (1) Performance & Scalability, (2) Security & Privacy, "
        "(3) Reliability & Fault Tolerance, (4) Usability & User Experience, (5) Maintainability & Modularity, (6) Portability & Independence, "
        "(7) Compatibility & Interoperability, (8) Robustness & Exception Handling, (9) Multilingual Support Quality, and (10) Testability. "
        "In accordance with academic engineering standards, unrealistic promises (such as zero percent word error rates or sub-second AI inference) "
        "are strictly rejected in favor of empirical, verifiable benchmarks."
    )

    add_heading_with_spacing(doc, "6.2 Master Non-Functional Requirements Table", level=2)
    
    p_tbl61 = doc.add_paragraph()
    p_tbl61.paragraph_format.space_before = Pt(6)
    p_tbl61.paragraph_format.space_after = Pt(2)
    r_t61 = p_tbl61.add_run("Table 6.1: Master Non-Functional Requirements Specification (NFR-001 to NFR-022)")
    r_t61.font.name = 'Times New Roman'
    r_t61.font.size = Pt(10)
    r_t61.font.bold = True

    tbl_nfr = doc.add_table(rows=len(nfr_data) + 1, cols=5)
    headers_nfr = ["NFR ID", "Quality Dimension", "Requirement Description", "Priority", "Verification Standard"]
    for j, h in enumerate(headers_nfr):
        tbl_nfr.rows[0].cells[j].paragraphs[0].text = h

    for i, row in enumerate(nfr_data):
        for j, val in enumerate(row):
            tbl_nfr.rows[i+1].cells[j].paragraphs[0].text = val

    format_academic_table(tbl_nfr, col_widths=[0.9, 1.4, 2.3, 0.9, 1.7])

    # ==========================
    # SECTION 7.0 USE CASE ANALYSIS
    # ==========================
    add_heading_with_spacing(doc, "7.0 USE CASE ANALYSIS (UC-01 TO UC-07)", level=1)
    add_paragraph(doc,
        "Use case analysis establishes the operational behavior of ClassMate AI by modeling user-system interactions. Seven primary use cases "
        "encompassing the complete student workflow are formalized below in structured academic tabular specifications."
    )

    for uc in use_cases:
        add_heading_with_spacing(doc, f"{uc['id']}: {uc['name']}", level=2)
        add_paragraph(doc, uc['desc'], bold_prefix="Description: ")
        add_paragraph(doc, uc['actor'], bold_prefix="Primary Actor: ")
        add_paragraph(doc, uc['pre'], bold_prefix="Preconditions: ")
        add_paragraph(doc, uc['trigger'], bold_prefix="Trigger: ")
        
        add_paragraph(doc, "Main Success Scenario:", bold_prefix="")
        for step in uc['main']:
            add_bullet(doc, step)
            
        add_paragraph(doc, "Alternative Flows and Exception Handlers:", bold_prefix="")
        for alt_step in uc['alt']:
            add_bullet(doc, alt_step)
            
        add_paragraph(doc, uc['post'], bold_prefix="Postconditions: ")
        add_paragraph(doc, uc['fr'], bold_prefix="Related Functional Requirements: ", space_after=12)

    # ==========================
    # SECTION 8.0 SYSTEM MODELS & DIAGRAMS
    # ==========================
    add_heading_with_spacing(doc, "8.0 SYSTEM MODELS AND ARCHITECTURAL DIAGRAMS", level=1)
    add_paragraph(doc,
        "System models provide rigorous visual abstractions of the ClassMate AI operational architecture, behavioral workflows, "
        "and data structures. In compliance with formal academic engineering standards, diagrams are presented using clean, structured "
        "typographic models designed for clarity and print reproducibility."
    )

    add_heading_with_spacing(doc, "8.1 Use Case Model", level=2)
    add_paragraph(doc,
        "Figure 8.1 models the structural relationships between the primary actor (University Student), supporting external AI services, "
        "and the seven core system use cases."
    )
    add_code_block(doc,
"""+-----------------------------------------------------------------------------------------+
|                                    CLASSMATE AI SYSTEM                                  |
|                                                                                         |
|       +-------------------------------------------------------------------------+       |
|       | UC-01: User Authentication & Session Management                         |       |
|       +-------------------------------------------------------------------------+       |
|            ^                                                                            |
|            |                                                                            |
|       +-------------------------------------------------------------------------+       |
|       | UC-02: Upload Lecture Media (Audio/Video) & Presentation Slides (PDF)   |       |
|       +-------------------------------------------------------------------------+       |
|            |                                                                            |
|            v <<invokes asynchronous pipeline>>                                          |
|       +-------------------------------------------------------------------------+       |
|       | UC-03: Process Lecture & Generate Multilingual ASR Transcript           |       |
|       +-------------------------------------------------------------------------+       |
|            |                                                    |                       |
|            v <<includes>>                                       v <<includes>>          |
|       +-----------------------------------+   +---------------------------------------+ |
|       | UC-04: Match Transcript to Slides |   | UC-05: Analyze & Generate Study Notes | |
|       +-----------------------------------+   +---------------------------------------+ |
|            |                                                    |                       |
|            +--------------------------+-------------------------+                       |
|                                       v                                                 |
|       +-------------------------------------------------------------------------+       |
|       | UC-06: Search & Review Historical Lectures by Timestamp / Concept       |       |
|       +-------------------------------------------------------------------------+       |
|            |                                                                            |
|            v <<optional>>                                                               |
|       +-------------------------------------------------------------------------+       |
|       | UC-07: Export Formatted Study Notes to Standardized Print-Ready PDF     |       |
|       +-------------------------------------------------------------------------+       |
+-----------------------------------------------------------------------------------------+
       ^                                                                ^
       |                                                                |
+------------------+                                            +------------------+
|    <<Actor>>     |                                            |    <<Service>>   |
|     STUDENT      |                                            |  EXTERNAL ASR /  |
|  (Primary User)  |                                            |     LLM APIs     |
+------------------+                                            +------------------+
Figure 8.1: Formal Use Case Model Diagram for ClassMate AI"""
    )

    add_heading_with_spacing(doc, "8.2 End-to-End System Workflow Pipeline", level=2)
    add_paragraph(doc,
        "Figure 8.2 illustrates the end-to-end operational pipeline from initial media ingestion through speech recognition, multi-modal "
        "slide synchronization, natural language summarization, and final student consumption."
    )
    add_code_block(doc,
"""[Client: Screen 3]          [Worker: Ingestion]          [Engine: ASR]           [Worker: Sync & LLM]        [Client: Screens 6 & 7]
  Student Uploads               Audio Extraction           Speech Recognition      Slide OCR & LLM Analysis     Student Review & Export
+-----------------+           +------------------+       +------------------+    +-----------------------+    +-----------------------+
|  Dropzone 1:    |           |                  |       |                  |    |                       |    |                       |
|  Audio / Video  | --------> |  FFmpeg extracts | ----> | Whisper Engine   | -> | OCR extracts text     | -> | Screen 6:             |
|  (MP3/MP4/WAV)  |           |  16kHz mono WAV  |       | generates Bangla |    | from slides;          |    | Split Transcript      |
|                 |           |  audio stream    |       | /English/Banglish|    | heuristic aligns time |    | & Slide Match View    |
|  Dropzone 2:    |           +------------------+       | segments + time  |    | intervals to slides   |    +-----------------------+
|  Slide Deck     |                                      +------------------+    +-----------------------+                |
|  (PDF / PPTX)   |                                                |                         |                            v
|                 |                                                |                         v                +-----------------------+
|  Metadata:      |                                                |             +-----------------------+    | Screen 7:             |
|  Course, Topic, |                                                +-----------> | LLM Synthesizes Notes:| -> | Categorized Notes     |
|  Language Pref  |                                                              | Overview, Concepts,   |    | (Overview, Concepts,  |
+-----------------+                                                              | Definitions, Examples |    | Definitions, Examples)|
                                                                                 +-----------------------+    +-----------------------+
                                                                                                                          |
                                                                                                                          v
                                                                                                              +-----------------------+
                                                                                                              | Screen 7 Export:      |
                                                                                                              | Print-Ready PDF Guide |
                                                                                                              +-----------------------+
Figure 8.2: End-to-End Asynchronous Data Processing Pipeline Workflow"""
    )

    add_heading_with_spacing(doc, "8.3 Level 0 System Context Diagram", level=2)
    add_paragraph(doc,
        "Figure 8.3 models the Level 0 data flow context diagram, defining system boundaries and data interactions between external entities "
        "and ClassMate AI."
    )
    add_code_block(doc,
"""                                  +------------------------------------+
                                  |     Object Media Store / Disk      |
                                  |   (Encrypted Audio, Video, Slides) |
                                  +------------------------------------+
                                           ^                  |
                          Raw Media Upload |                  | Read Extracted Audio
                                           |                  v
+------------------+              +------------------------------------+              +-------------------+
|                  |  Credentials |                                    |  Audio Feed  |                   |
|                  | -----------> |                                    | -----------> | Multilingual ASR  |
|                  |  Media/Slide |                                    | <----------- | Inference Service |
|                  | -----------> |                                    |  Transcripts |                   |
|     STUDENT      |              |            CLASSMATE AI            |              +-------------------+
|  (Primary User)  |  Notes / PDF |         PROCESSING SYSTEM          |
|                  | <----------- |                                    |  Transcript  +-------------------+
|                  |  Search Hits |                                    | -----------> |                   |
|                  | <----------- |                                    | <----------- |  LLM Note Engine  |
+------------------+              +------------------------------------+  JSON Notes  |    (AI Service)   |
                                           ^                  |                       +-------------------+
                          Persist Metadata |                  | Query Records
                                           |                  v
                                  +------------------------------------+
                                  |      Relational Database Store     |
                                  | (Users, Transcripts, Notes, Slugs) |
                                  +------------------------------------+
Figure 8.3: Level 0 Context Diagram (DFD Level 0) for ClassMate AI"""
    )

    add_heading_with_spacing(doc, "8.4 Conceptual Data Model (Entity-Relationship)", level=2)
    add_paragraph(doc,
        "Figure 8.4 illustrates the conceptual entity-relationship model, highlighting multi-tenant isolation, 1-to-many parent-child "
        "associations, and temporal segment-to-slide linkages."
    )
    add_code_block(doc,
"""+-----------------------+          1:N          +-----------------------+
|         USER          | --------------------> |        LECTURE        |
+-----------------------+                       +-----------------------+
| PK  user_id           |                       | PK  lecture_id        |
|     email             |                       | FK  user_id           |
|     password_hash     |                       |     course_code       |
|     full_name         |                       |     topic_title       |
|     created_at        |                       |     lecture_date      |
+-----------------------+                       |     processing_status |
                                                |     audio_quality     |
                                                |     created_at        |
                                                +-----------------------+
                                                     |        |        |
                                       +-------------+        |        +-------------+
                                   1:N |                  1:N |                  1:1 |
                                       v                      v                      v
        +-----------------------+  1:N  +-----------------------+  +-----------------------+
        |         SLIDE         | <---  |  TRANSCRIPT_SEGMENT   |  |      STUDY_NOTE       |
        +-----------------------+       +-----------------------+  +-----------------------+
        | PK  slide_id          |       | PK  segment_id        |  | PK  note_id           |
        | FK  lecture_id        |       | FK  lecture_id        |  | FK  lecture_id        |
        |     slide_number      |       | FK  slide_id (matched)|  |     overview_summary  |
        |     image_path        |       |     start_time_ms     |  |     key_concepts_json |
        |     extracted_text    |       |     end_time_ms       |  |     definitions_json  |
        +-----------------------+       |     transcript_text   |  |     examples_json     |
                                        |     detected_language |  |     exam_points_json  |
                                        |     confidence_score  |  |     updated_at        |
                                        +-----------------------+  +-----------------------+
Figure 8.4: Conceptual Entity-Relationship Data Model Diagram"""
    )

    # ==========================
    # SECTION 9.0 DATA REQUIREMENTS
    # ==========================
    add_heading_with_spacing(doc, "9.0 DATA REQUIREMENTS AND DATA DICTIONARY", level=1)
    add_heading_with_spacing(doc, "9.1 Entity Definitions and Data Dictionary", level=2)
    add_paragraph(doc,
        "The data requirements define the logical data schema, attribute specifications, relationships, and integrity rules required "
        "to persist lecture archives and study assets. Table 9.1 specifies the data dictionary for the seven primary system entities."
    )

    p_tbl91 = doc.add_paragraph()
    p_tbl91.paragraph_format.space_before = Pt(6)
    p_tbl91.paragraph_format.space_after = Pt(2)
    r_t91 = p_tbl91.add_run("Table 9.1: Data Dictionary and Entity Relationship Specification")
    r_t91.font.name = 'Times New Roman'
    r_t91.font.size = Pt(10)
    r_t91.font.bold = True

    tbl_dd = doc.add_table(rows=len(data_dict) + 1, cols=5)
    headers_dd = ["Entity Name", "Description", "Core Attributes & Types", "Structural Relationships", "Privacy / Integrity Rules"]
    for j, h in enumerate(headers_dd):
        tbl_dd.rows[0].cells[j].paragraphs[0].text = h

    for i, row in enumerate(data_dict):
        for j, val in enumerate(row):
            tbl_dd.rows[i+1].cells[j].paragraphs[0].text = val

    format_academic_table(tbl_dd, col_widths=[1.1, 1.4, 2.3, 1.2, 1.2])

    add_heading_with_spacing(doc, "9.2 Data Lifecycle and Privacy Constraints", level=2)
    add_paragraph(doc,
        "Referential integrity is maintained through foreign key constraints with ON DELETE CASCADE applied to lecture child entities "
        "(Uploaded_File, Slide, Transcript_Segment, Study_Note). When a student confirms deletion of a lecture from the dashboard, all "
        "associated transcript segments, slide images, notes, and raw media files are permanently expunged from the database and object "
        "storage, ensuring total compliance with data privacy mandates."
    )

    # ==========================
    # SECTION 10.0 EXTERNAL INTERFACE REQUIREMENTS
    # ==========================
    add_heading_with_spacing(doc, "10.0 EXTERNAL INTERFACE REQUIREMENTS", level=1)
    add_heading_with_spacing(doc, "10.1 User Interface Prototype Walkthrough (Screens 1 to 8)", level=2)
    add_paragraph(doc,
        "The ClassMate AI user experience is established by eight high-fidelity React frontend screens. The functional role, interface "
        "controls, and behavioral flow of each screen are analyzed below:"
    )
    add_bullet(doc, " Serves as the initial entry portal. Features clean branding, email and password input fields, real-time client-side form validation, password visibility toggling, and 'Sign In' / 'Register' action buttons.", "Screen 1: Welcome / Login Screen:")
    add_bullet(doc, " The central workspace hub. Renders summary statistics (Total Lectures, Hours Processed, Notes Created), recent lecture cards with visual status badges ('Completed', 'Processing', 'Failed'), and primary navigation buttons ('Upload New Lecture', 'Search Archives').", "Screen 2: Student Dashboard:")
    add_bullet(doc, " Ingestion portal. Features dual drag-and-drop dropzones: one for audio/video media (MP3/MP4/WAV) and one for slide decks (PDF/PPTX). Includes metadata inputs for Course Code, Topic Title, Date, and language selection ('Multilingual Bangla/English').", "Screen 3: Add / Upload Lecture Screen:")
    add_bullet(doc, " Live operational monitor. Displays five animated sequential progress stages: (1) Uploading Files, (2) Audio Extraction, (3) Multilingual Speech Recognition, (4) Slide OCR & Alignment, and (5) AI Study Note Generation, with error recovery prompts.", "Screen 4: Lecture Processing Screen:")
    add_bullet(doc, " Post-processing executive dashboard. Displays high-level lecture metrics: overall topic summary, detected duration, word count, audio fidelity score, and direct navigation links to the transcript viewer (Screen 6) and study notes (Screen 7).", "Screen 5: Lecture Analysis Overview Screen:")
    add_bullet(doc, " Core multi-modal workspace. Features a balanced split-view layout. The left pane provides an interactive HTML5 audio player and scrollable time-stamped transcript segments with language confidence badges. The right pane displays the synchronized presentation slide image with manual override controls.", "Screen 6: Multilingual Transcript + Slide Match Screen:")
    add_bullet(doc, " Educational synthesis portal. Organizes notes into five tabbed categories: (1) Executive Overview, (2) Key Concepts, (3) Terminology & Definitions, (4) Practical Examples, and (5) Exam Points. Features 'Copy to Clipboard' and 'Download PDF' buttons.", "Screen 7: AI-Generated Study Notes Screen:")
    add_bullet(doc, " Archive retrieval interface. Provides a prominent keyword search query bar, multi-attribute filter sidebar (Course Code, Date Range, Tag), and result cards displaying matching lecture titles and highlighted transcript/note excerpts.", "Screen 8: Search & Review Lecture Screen:")

    add_heading_with_spacing(doc, "10.2 Hardware and Device Interfaces", level=2)
    add_paragraph(doc,
        "Client Hardware: ClassMate AI is optimized for standard personal computers, laptops, and tablets. Minimum client requirements "
        "comprise a dual-core 1.8 GHz processor, 4 GB of RAM, a 1280x720 display, and standard audio playback hardware (speakers/headphones). "
        "Server Hardware: Processing workers require multi-core x86_64 CPU architectures (minimum 4 cores, 16 GB RAM) with GPU acceleration "
        "(e.g., NVIDIA T4 / A10G) recommended for low-latency Whisper and FFmpeg execution."
    )

    add_heading_with_spacing(doc, "10.3 Software Interfaces", level=2)
    add_paragraph(doc,
        "Client Software: Fully compatible with any modern ECMAScript 2022+ compliant web browser (Chrome 100+, Firefox 98+, Safari 15+, "
        "Edge 100+). Server Software: Containerized Python 3.11+ runtime, Node.js v20+ for React SSR/bundling, PostgreSQL 15+ database engine, "
        "Redis 7+ for task queues, and FFmpeg 6.0+ for media transcoding."
    )

    add_heading_with_spacing(doc, "10.4 Communications Interfaces", level=2)
    add_paragraph(doc,
        "All client-server communications occur over HTTPS utilizing TLS 1.3 encryption on standard TCP port 443. Data exchange utilizes "
        "RESTful JSON payloads for CRUD operations and Server-Sent Events (SSE) or WebSockets for real-time progress streaming on Screen 4."
    )

    # ==========================
    # SECTION 11.0 BUSINESS RULES
    # ==========================
    add_heading_with_spacing(doc, "11.0 BUSINESS RULES", level=1)
    add_paragraph(doc,
        "The operational behavior of ClassMate AI is governed by six immutable business rules:"
    )
    add_bullet(doc, " A student user may only view, process, search, or export lecture materials associated with their own authenticated account. Cross-tenant data leakage is strictly prohibited.", "BR-01: Tenant and User Isolation:")
    add_bullet(doc, " Any uploaded file that fails format validation, exceeds size quotas (500 MB video, 100 MB audio), or fails cryptographic integrity checks must be immediately rejected with an explicit client notification.", "BR-02: Strict File Validation and Rejection:")
    add_bullet(doc, " Uploaded lecture media, slide images, and generated notes shall remain in the user's private library indefinitely until the user explicitly requests deletion, which requires positive dialog confirmation.", "BR-03: Material Retention and Deletion Confirmation:")
    add_bullet(doc, " All summaries, concepts, definitions, and transcripts produced by machine learning pipelines must be explicitly labeled as 'AI-Generated Content' to maintain academic integrity and encourage student critical review.", "BR-04: AI Transparency and User Review:")
    add_bullet(doc, " Automated slide-to-transcript temporal alignment shall only execute if a valid slide presentation file (PDF/PPTX) is supplied; in the absence of slides, the system must provide clean fallback discussion placeholders.", "BR-05: Slide Synchronization Dependency:")
    add_bullet(doc, " PDF export functionality shall remain disabled until study note synthesis has completed successfully and valid content is persisted in the database.", "BR-06: Export Availability Condition:")

    # ==========================
    # SECTION 12.0 CONSTRAINTS
    # ==========================
    add_heading_with_spacing(doc, "12.0 TECHNICAL AND ENVIRONMENTAL CONSTRAINTS", level=1)
    add_paragraph(doc,
        "System design and implementation are bound by six critical constraints:"
    )
    add_bullet(doc, " The existing eight-screen React component hierarchy, visual layout tokens, and navigation routes form the mandatory baseline for client-side development.", "1. React Frontend Prototype Baseline:")
    add_bullet(doc, " The backend database schemas, asynchronous Celery workers, and API controllers are currently unimplemented and must be developed from architectural specifications.", "2. Unimplemented Backend Infrastructure:")
    add_bullet(doc, " The system relies heavily on third-party speech recognition (Whisper) and language processing (LLM) APIs, subjecting processing latency and operational costs to external quota limits.", "3. AI Model API Dependency:")
    add_bullet(doc, " Speech delivered in conversational Banglish exhibits extreme phonetic variability and non-standardized spellings, constraining transcription accuracy compared to formal monolingual English.", "4. Linguistic Complexity of Code-Switching:")
    add_bullet(doc, " Server disk space and student upload network bandwidth necessitate strict file size ceilings (500 MB video, 100 MB audio, 50 MB slides).", "5. File Size and Bandwidth Quotas:")
    add_bullet(doc, " Direct synchronization with Google Classroom, Canvas, or Moodle is explicitly excluded from the current release scope.", "6. Exclusion of External LMS Integration:")

    # ==========================
    # SECTION 13.0 ASSUMPTIONS & DEPENDENCIES
    # ==========================
    add_heading_with_spacing(doc, "13.0 ENGINEERING ASSUMPTIONS AND DEPENDENCIES", level=1)
    add_paragraph(doc,
        "Assumptions: (1) Students have obtained verbal or institutional permission from course lecturers to record classroom audio/video "
        "for personal study. (2) Uploaded recordings possess sufficient acoustic clarity that speech is intelligible to human listeners. "
        "(3) Presentation slide decks correspond chronologically to the lecture recording. (4) Student devices possess modern web browsers "
        "with active Internet connections."
    )
    add_paragraph(doc,
        "Dependencies: (1) Availability of FFmpeg media processing binaries on server worker nodes. (2) Stable cloud or local hosting "
        "infrastructure for PostgreSQL and Redis. (3) Continuous availability and API quota allocations for Whisper speech recognition and "
        "LLM inference endpoints. (4) System fonts supporting Bengali Unicode script rendering during PDF compilation."
    )

    # ==========================
    # SECTION 14.0 MOSCOW PRIORITIZATION
    # ==========================
    add_heading_with_spacing(doc, "14.0 REQUIREMENTS PRIORITIZATION (MOSCOW SUMMARY)", level=1)
    add_paragraph(doc,
        "Table 14.1 summarizes the allocation of all 46 functional requirements and 22 non-functional requirements across the MoSCoW framework."
    )

    p_tbl14 = doc.add_paragraph()
    p_tbl14.paragraph_format.space_before = Pt(6)
    p_tbl14.paragraph_format.space_after = Pt(2)
    r_t14 = p_tbl14.add_run("Table 14.1: MoSCoW Prioritization Summary Table")
    r_t14.font.name = 'Times New Roman'
    r_t14.font.size = Pt(10)
    r_t14.font.bold = True

    tbl_m = doc.add_table(rows=len(moscow_data) + 1, cols=3)
    headers_m = ["MoSCoW Category", "Allocated Requirement IDs", "Engineering Justification"]
    for j, h in enumerate(headers_m):
        tbl_m.rows[0].cells[j].paragraphs[0].text = h

    for i, row in enumerate(moscow_data):
        for j, val in enumerate(row):
            tbl_m.rows[i+1].cells[j].paragraphs[0].text = val

    format_academic_table(tbl_m, col_widths=[1.5, 2.5, 3.2])

    # ==========================
    # SECTION 15.0 TRACEABILITY MATRIX
    # ==========================
    add_heading_with_spacing(doc, "15.0 REQUIREMENTS TRACEABILITY MATRIX (RTM)", level=1)
    add_paragraph(doc,
        "The Requirements Traceability Matrix (Table 15.1) establishes complete bidirectional mapping between elicited user needs, "
        "operational use cases, functional requirement IDs (FR-001 to FR-046), and verification methods."
    )

    p_tbl15 = doc.add_paragraph()
    p_tbl15.paragraph_format.space_before = Pt(6)
    p_tbl15.paragraph_format.space_after = Pt(2)
    r_t15 = p_tbl15.add_run("Table 15.1: Requirements Traceability Matrix (FR-001 to FR-046)")
    r_t15.font.name = 'Times New Roman'
    r_t15.font.size = Pt(10)
    r_t15.font.bold = True

    tbl_rtm = doc.add_table(rows=len(rtm_data) + 1, cols=4)
    headers_rtm = ["Req ID", "Primary Use Case", "Target User / Stakeholder Need", "Verification Method"]
    for j, h in enumerate(headers_rtm):
        tbl_rtm.rows[0].cells[j].paragraphs[0].text = h

    for i, row in enumerate(rtm_data):
        for j, val in enumerate(row):
            tbl_rtm.rows[i+1].cells[j].paragraphs[0].text = val

    format_academic_table(tbl_rtm, col_widths=[0.9, 1.8, 2.8, 1.7])

    # ==========================
    # SECTION 16.0 VERIFICATION STRATEGY
    # ==========================
    add_heading_with_spacing(doc, "16.0 ACCEPTANCE AND VERIFICATION STRATEGY", level=1)
    add_heading_with_spacing(doc, "16.1 Verification Methodology", level=2)
    add_paragraph(doc,
        "Requirements verification ensures that the implemented software complies with every specified functional and non-functional "
        "criterion. The verification methodology integrates unit testing (Pytest/Jest), API integration testing, automated end-to-end "
        "browser walkthroughs, security vulnerability scanning, and bilingual speech transcription benchmark evaluations."
    )

    add_heading_with_spacing(doc, "16.2 Sample Verification Test Cases (TC-01 to TC-08)", level=2)
    add_paragraph(doc,
        "Table 16.1 details eight formal sample verification test cases designed to validate critical system capabilities across authentication, "
        "upload validation, asynchronous processing, multilingual speech transcription, slide synchronization, note generation, search, and "
        "PDF documentation export."
    )

    p_tbl16 = doc.add_paragraph()
    p_tbl16.paragraph_format.space_before = Pt(6)
    p_tbl16.paragraph_format.space_after = Pt(2)
    r_t16 = p_tbl16.add_run("Table 16.1: Formal Sample Verification Test Cases (TC-01 to TC-08)")
    r_t16.font.name = 'Times New Roman'
    r_t16.font.size = Pt(10)
    r_t16.font.bold = True

    tbl_tc = doc.add_table(rows=len(test_cases) + 1, cols=6)
    headers_tc = ["Test ID", "Test Category", "Target Requirements", "Preconditions", "Test Input / Action", "Expected Verifiable Outcome"]
    for j, h in enumerate(headers_tc):
        tbl_tc.rows[0].cells[j].paragraphs[0].text = h

    for i, row in enumerate(test_cases):
        for j, val in enumerate(row):
            tbl_tc.rows[i+1].cells[j].paragraphs[0].text = val

    format_academic_table(tbl_tc, col_widths=[0.8, 1.4, 1.1, 1.2, 1.3, 1.4])

    # ==========================
    # SECTION 17.0 OPEN ISSUES
    # ==========================
    add_heading_with_spacing(doc, "17.0 OPEN ISSUES AND IMPLEMENTATION RISKS", level=1)
    add_paragraph(doc,
        "Prior to finalizing backend implementation, five architectural decisions and technical open issues must be formally resolved:"
    )
    add_bullet(doc, " Evaluating whether local self-hosted Whisper microservices or managed cloud APIs (e.g., OpenAI Whisper API / Groq) best balance transcription latency, Banglish accuracy, and recurring operating costs.", "1. Self-Hosted vs. Cloud ASR Engine Trade-off:")
    add_bullet(doc, " Establishing whether colloquial Banglish phrases should be standardized into authentic Bengali Unicode script ('আমরা এখন...') or maintained in English phonetic transliteration ('Amra ekhon...').", "2. Banglish Orthographic Normalization Policy:")
    add_bullet(doc, " Finalizing per-student storage allocation quotas (e.g., 5 GB default) and automated archival policies for raw video files following note synthesis.", "3. Media Storage Lifecycle and Quota Tiering:")
    add_bullet(doc, " Determining whether client-side (e.g., jsPDF/html2pdf) or server-side (e.g., Puppeteer/WeasyPrint) rendering provides the most consistent, reproducible PDF document formatting.", "4. Client-Side vs. Server-Side PDF Compilation:")
    add_bullet(doc, " Selecting between native email/password authentication or integrating institutional Single Sign-On (Google Workspace / Microsoft 365 OAuth2).", "5. Institutional Single Sign-On (SSO) Integration:")

    # ==========================
    # SECTION 18.0 CONCLUSION
    # ==========================
    add_heading_with_spacing(doc, "18.0 CONCLUSION", level=1)
    add_paragraph(doc,
        "This Requirements Analysis Document delivers a complete, formal, and academically rigorous specification for ClassMate AI — "
        "A Multilingual AI Lecture Assistant for Intelligent Lecture Analysis and Study Notes. By bridging user needs elicited through "
        "empirical discovery with formal software engineering specifications, this document establishes a verifiable foundation for "
        "system architecture, database design, backend implementation, and quality verification."
    )
    add_paragraph(doc,
        "Encompassing 46 uniquely identified functional requirements, 22 quantifiable non-functional constraints, seven detailed operational "
        "use cases, clean architectural diagrams, a complete data dictionary, business rules, MoSCoW priorities, and a bidirectional "
        "traceability matrix, this document eliminates ambiguity and guarantees engineering accountability. Supported by concrete sample "
        "acceptance test cases and proactive risk analysis, ClassMate AI is fully specified to transform multi-modal classroom lectures "
        "into structured, searchable, and accessible educational assets."
    )

    doc.save(target_docx_path)
    print(f"Successfully generated: {target_docx_path}")

if __name__ == "__main__":
    out_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    docx_file = os.path.join(out_dir, "ClassMate_AI_Requirements_Analysis_Document.docx")
    build_analysis_docx(docx_file)
