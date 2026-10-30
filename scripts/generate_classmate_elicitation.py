"""
Generate Requirements Elicitation Document for ClassMate AI (.docx and .pdf)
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

# Ensure helper is available
sys.path.append(os.path.dirname(__file__))
from docx_academic_helper import apply_academic_styles, format_academic_table, set_cell_margins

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

def build_elicitation_docx(target_docx_path):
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
    r_doc_title = p_doc_title.add_run("REQUIREMENTS ELICITATION DOCUMENT")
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
        ("    1.1 Purpose of Requirements Elicitation", "3"),
        ("    1.2 Importance for ClassMate AI", "3"),
        ("2.0 Project Overview", "3"),
        ("    2.1 Problem Statement and Educational Context", "3"),
        ("    2.2 Intended User Community", "4"),
        ("    2.3 Project Objectives and Target Capabilities", "4"),
        ("    2.4 Prototype Baseline vs. Proposed Backend Architecture", "4"),
        ("3.0 Requirements Elicitation Objectives", "5"),
        ("4.0 Stakeholder Identification and Analysis", "5"),
        ("    4.1 Stakeholder Profiles and Organizational Roles", "5"),
        ("    4.2 Stakeholder Matrix", "6"),
        ("5.0 Requirements Elicitation Approach Selection Process", "7"),
        ("    5.1 Selection Criteria Definition", "7"),
        ("    5.2 Candidate Elicitation Techniques Considered", "7"),
        ("    5.3 Comparative Evaluation Matrix", "8"),
        ("    5.4 Selected Triangulated Elicitation Approach", "9"),
        ("    5.5 Methodological Justification", "10"),
        ("    5.6 Weighted Decision Matrix for Technique Selection", "10"),
        ("6.0 Requirements Collection Plan", "12"),
        ("    6.1 Operational Execution Strategy and Target Participants", "12"),
        ("    6.2 Proposed Sample Sizes and Stratification", "12"),
        ("    6.3 Information Capture and Traceability Protocol", "13"),
        ("    6.4 Detailed Question Battery for Elicitation", "13"),
        ("        6.4.1 Lecture Ingestion and Recording Habits", "13"),
        ("        6.4.2 Multilingual Speech and Banglish Code-Switching", "14"),
        ("        6.4.3 Presentation Slides and Slide-Matching Alignment", "14"),
        ("        6.4.4 AI-Generated Study Notes and Summarization Needs", "14"),
        ("        6.4.5 Search, Retrieval, and Review Workflows", "15"),
        ("        6.4.6 Exporting, Portability, and Formatting Preferences", "15"),
        ("        6.4.7 User Privacy, Intellectual Property, and Data Security", "15"),
        ("        6.4.8 Usability, Interface Accessibility, and Prototype Feedback", "15"),
        ("7.0 Requirement Classification Taxonomy", "16"),
        ("8.0 Requirements Validation and Prioritization Strategy", "17"),
        ("    8.1 Quality Criteria for Validation", "17"),
        ("    8.2 Collaborative Review and Inspection Mechanisms", "17"),
        ("    8.3 MoSCoW Prioritization Framework", "17"),
        ("9.0 Ethical Considerations, Intellectual Property, and Privacy", "18"),
        ("10.0 Risks and Limitations of the Elicitation Process", "19"),
        ("11.0 Expected Deliverables", "20"),
        ("12.0 Conclusion", "20")
    ]
    
    for title, pg in toc_items:
        p_toc = doc.add_paragraph()
        p_toc.paragraph_format.line_spacing = 1.15
        p_toc.paragraph_format.space_after = Pt(3)
        r_t = p_toc.add_run(title)
        r_t.font.name = 'Times New Roman'
        r_t.font.size = Pt(10.5)
        
        # Leader dots and page
        dots_count = max(5, 75 - len(title))
        r_d = p_toc.add_run(" " + "." * dots_count + " ")
        r_d.font.name = 'Times New Roman'
        r_d.font.size = Pt(9.5)
        r_d.font.color.rgb = RGBColor(100, 100, 100)
        
        r_p = p_toc.add_run(pg)
        r_p.font.name = 'Times New Roman'
        r_p.font.size = Pt(10.5)
        r_p.font.bold = True

    doc.add_page_break()

    # ==========================
    # SECTION 1.0 INTRODUCTION
    # ==========================
    add_heading_with_spacing(doc, "1.0 INTRODUCTION", level=1)
    
    add_heading_with_spacing(doc, "1.1 Purpose of Requirements Elicitation", level=2)
    add_paragraph(doc, 
        "Requirements elicitation constitutes the foundational phase of software requirements engineering, "
        "dedicated to seeking, discovering, capturing, and elaborating the authentic needs, operational constraints, "
        "and qualitative expectations of system stakeholders. In software engineering practice, errors or omissions "
        "introduced during requirements discovery propagate into architectural design and system coding, becoming "
        "exponentially more expensive and difficult to rectify in late lifecycle phases. The objective of this "
        "Requirements Elicitation Document is to define a disciplined, systematic, and methodologically sound "
        "framework for identifying and gathering the requirements of ClassMate AI — A Multilingual AI Lecture Assistant "
        "for Intelligent Lecture Analysis and Study Notes."
    )
    add_paragraph(doc,
        "Rather than presuming system features in isolation, this document details the selection criteria, "
        "comparative evaluation, and justification for candidate elicitation techniques, establishing an empirical "
        "collection protocol tailored to university academic environments. It defines structured question batteries, "
        "stakeholder engagement matrices, classification taxonomies, validation criteria, ethical guidelines, and risk "
        "mitigation pathways, thereby creating a reliable baseline for subsequent requirements analysis and system design."
    )

    add_heading_with_spacing(doc, "1.2 Importance for ClassMate AI", level=2)
    add_paragraph(doc,
        "ClassMate AI is not a conventional web portal or static content repository; it represents a specialized multi-modal "
        "educational software system operating at the intersection of automated speech recognition (ASR), computer vision "
        "for document and presentation slide parsing, and natural language processing (NLP) via large language models (LLMs). "
        "The project addresses a uniquely challenging socio-technical domain: higher education classroom environments where "
        "lectures are delivered in bilingual, diglossic, or code-switched dialects (specifically combining standard Bangla, "
        "English technical terminology, and colloquial 'Banglish' phonetics)."
    )
    add_paragraph(doc,
        "In this context, requirements elicitation is critically important for the following reasons:"
    )
    add_bullet(doc, " Higher education classrooms exhibit diverse instructional methodologies, variable audio acoustics, disparate slide design practices, and unstructured conversational cadences. Systematic elicitation is required to discover authentic student review behaviors rather than idealized assumptions.", "Understanding Natural User Workflows:")
    add_bullet(doc, " In many developing and bilingual educational systems (such as universities in Bangladesh), instruction rarely occurs in monolingual English or formal Bangla; instructors routinely switch languages within the same phrase. Elicitation must uncover the exact phonetic, grammatical, and cognitive patterns students rely on when interpreting code-switched transcripts.", "Uncovering Code-Switching and Multilingual Realities:")
    add_bullet(doc, " Presentation slides vary from text-dense academic outlines to diagrammatic, mathematical, or image-centric visuals. Elicitation establishes the criteria students use to associate spoken segments with specific slides, preventing disjointed or erroneous alignments.", "Defining Multi-Modal Synchronization Parameters:")
    add_bullet(doc, " Students possess varied note-taking preferences. While some demand concise executive bullet points, others require verbatim definitions, step-by-step mathematical derivations, or practical examples. Elicitation is necessary to discover the structural format and granular density required for actionable study notes.", "Balancing Summarization Fidelity with Granularity:")
    add_bullet(doc, " Because the project currently possesses an interactive eight-screen frontend React prototype, elicitation is essential to validate usability hypotheses, uncover workflow friction, identify missing navigational paths, and separate frontend interface prototypes from unimplemented backend infrastructure.", "Bridging Prototype Interfaces with Backend Feasibility:")

    # ==========================
    # SECTION 2.0 PROJECT OVERVIEW
    # ==========================
    add_heading_with_spacing(doc, "2.0 PROJECT OVERVIEW", level=1)

    add_heading_with_spacing(doc, "2.1 Problem Statement and Educational Context", level=2)
    add_paragraph(doc,
        "Modern university education relies heavily on oral lectures supported by digital presentation slides. However, "
        "undergraduate and graduate students encounter substantial cognitive friction during and after classroom sessions. "
        "Simultaneously listening to an instructor, processing conceptual explanations, reading visual slides, and taking "
        "written notes creates cognitive overload. When lectures are delivered in mixed linguistic registers—such as Bengali "
        "syntax interspersed with English technical nomenclature and colloquial Banglish phrasings—students frequently miss "
        "crucial definitions, mathematical nuances, or contextual examples."
    )
    add_paragraph(doc,
        "Following a lecture, students commonly face fragmented study resources. Audio or video recordings, when captured, "
        "exist as monolithic, unindexed media files spanning one to two hours. Reviewing such recordings requires tedious manual "
        "scrubbing to locate specific explanations. Furthermore, lecture slides are distributed separately as static PDF or "
        "PowerPoint files, completely disconnected from the corresponding verbal context. Existing commercial transcription "
        "tools are predominantly tuned for monolingual English corporate meetings and fail catastrophically when encountering "
        "South Asian academic code-switching, specialized technical vocabulary, or classroom acoustic reverberation."
    )

    add_heading_with_spacing(doc, "2.2 Intended User Community", level=2)
    add_paragraph(doc,
        "The primary intended user community for ClassMate AI comprises undergraduate and graduate university students "
        "enrolled in STEM and humanities courses where lectures involve multi-modal instructional materials. Secondary user "
        "classes include student class representatives (who coordinate lecture archives), students with auditory or learning "
        "disabilities requiring text-based accommodations, and academic course instructors who seek structured records of "
        "their classroom deliveries. The system is designed to be accessible through standard desktop and laptop web browsers, "
        "accommodating students with variable network bandwidth and diverse computing hardware."
    )

    add_heading_with_spacing(doc, "2.3 Project Objectives and Target Capabilities", level=2)
    add_paragraph(doc,
        "ClassMate AI aims to bridge the gap between spoken classroom lectures and structured study resources by providing "
        "an end-to-end web-based software platform. The principal target capabilities of the system encompass:"
    )
    add_bullet(doc, " Secure uploading of lecture audio (MP3, WAV, M4A) and video (MP4, MKV, WebM) alongside presentation slide files (PDF, PPTX).", "Multi-Modal Ingestion:")
    add_bullet(doc, " Asynchronous transcription supporting Bengali, English, and mixed-language (Banglish) code-switching with exact segment timestamps.", "Multilingual Speech-to-Text Pipeline:")
    add_bullet(doc, " Heuristic and visual-textual alignment linking spoken audio timestamps to specific presentation slide numbers.", "Slide-Transcript Temporal Synchronization:")
    add_bullet(doc, " Multi-tier text generation synthesizing lecture materials into executive summaries, key concepts, formal definitions, illustrative examples, and exam review points.", "AI-Assisted Study Note Synthesis:")
    add_bullet(doc, " Comprehensive search interface enabling full-text keyword and semantic queries across processed transcripts and generated notes.", "Archive Search and Knowledge Retrieval:")
    add_bullet(doc, " Client-side and server-side generation of standardized, print-ready PDF study guides for offline examination preparation.", "Print-Ready PDF Documentation Export:")
    add_bullet(doc, " Personal dashboard providing lecture status monitoring, file validation, storage quotas, and private study space isolation.", "Secure Academic Workspace:")

    add_heading_with_spacing(doc, "2.4 Prototype Baseline vs. Proposed Backend Architecture", level=2)
    add_paragraph(doc,
        "An essential distinction maintained throughout this requirements engineering process is the operational boundary "
        "between the existing user interface prototype and the planned backend infrastructure. The project currently possesses "
        "a functioning, high-fidelity React-based frontend prototype comprising eight core screens:"
    )
    add_bullet(doc, " Demonstrates user authentication forms, validation messages, and brand onboarding.", "1. Welcome / Login Screen:")
    add_bullet(doc, " Displays aggregated study statistics, recent lecture cards, quick action buttons, and status indicators.", "2. Student Dashboard:")
    add_bullet(doc, " Presents dual drag-and-drop dropzones for media and slide files, metadata fields (Course Title, Topic, Date), and language preference selection.", "3. Add / Upload Lecture Screen:")
    add_bullet(doc, " Visualizes multi-stage asynchronous processing stages (Upload -> Audio Extraction -> Speech Recognition -> Slide OCR -> Note Synthesis) with animated progress indicators.", "4. Lecture Processing Screen:")
    add_bullet(doc, " Provides a high-level summary dashboard displaying lecture metadata, processing duration, audio quality score, and direct navigation links to transcripts and notes.", "5. Lecture Analysis Overview Screen:")
    add_bullet(doc, " Features a split-view interactive interface displaying synchronized audio playback, time-stamped multilingual transcript segments, language confidence tags, and matched presentation slides.", "6. Multilingual Transcript + Slide Match Screen:")
    add_bullet(doc, " Presents organized study notes categorized into Overview, Key Concepts, Terminology & Definitions, Practical Examples, and Important Points, with interactive copy and download controls.", "7. AI-Generated Study Notes Screen:")
    add_bullet(doc, " Offers a unified search query bar, multi-attribute filtering (course, instructor, date, tag), and search result cards highlighting matching transcript snippets and note excerpts.", "8. Search & Review Lecture Screen:")
    add_paragraph(doc,
        "Crucially, the backend services—including PostgreSQL relational database schemas, object storage for large media, "
        "asynchronous Celery/Redis task queues, speech-to-text inference engines (e.g., Whisper-based multilingual models), "
        "and large language model orchestration pipelines—remain proposed architectural components. The elicitation process "
        "must therefore validate user interface assumptions against the realities of backend compute constraints, network bandwidth, "
        "and API latency."
    )
    add_paragraph(doc,
        "Note on External Integrations: Direct integration with institutional Learning Management Systems (LMS) such as "
        "Google Classroom or Moodle is recognized as a valuable potential future enhancement; however, in accordance with "
        "project boundaries, LMS integration is explicitly designated as an out-of-scope future capability for the current lifecycle."
    )

    # ==========================
    # SECTION 3.0 ELICITATION OBJECTIVES
    # ==========================
    add_heading_with_spacing(doc, "3.0 REQUIREMENTS ELICITATION OBJECTIVES", level=1)
    add_paragraph(doc,
        "To ensure that the requirements discovery process remains focused, rigorous, and academically defensible, the elicitation "
        "team established five primary operational objectives:"
    )
    add_bullet(doc, " Investigate current student practices regarding lecture recording, note-taking, translation of English slides into Bengali, and post-lecture exam preparation to identify acute cognitive and logistical bottlenecks.", "Objective 1: Understand Student Study Habits and Pain Points:")
    add_bullet(doc, " Determine the precise inputs, interactive controls, data outputs, and navigational flows required across media upload, transcript review, slide synchronization, and note generation.", "Objective 2: Identify and Elaborate Detailed Functional Requirements:")
    add_bullet(doc, " Establish verifiable benchmarks for transcription acceptable error rates, latency tolerances for long audio processing, responsive user interface render times, cross-browser compatibility, and data security.", "Objective 3: Establish Quality Expectations and Non-Functional Benchmarks:")
    add_bullet(doc, " Identify physical, architectural, and financial constraints, including maximum file upload sizes, supported audio/video codecs, server compute boundaries for local vs. cloud AI inference, and student device capabilities.", "Objective 4: Discover Technical Constraints and System Boundaries:")
    add_bullet(doc, " Resolve critical ambiguities surrounding bilingual speech segmentation, phonetic Banglish rendering standards, fallback behaviors for misaligned slides, and user permissions regarding shared lecture materials.", "Objective 5: Resolve Ambiguities and Mitigate Operational Risks:")

    # ==========================
    # SECTION 4.0 STAKEHOLDERS
    # ==========================
    add_heading_with_spacing(doc, "4.0 STAKEHOLDER IDENTIFICATION AND ANALYSIS", level=1)
    
    add_heading_with_spacing(doc, "4.1 Stakeholder Profiles and Organizational Roles", level=2)
    add_paragraph(doc,
        "Stakeholder identification is vital to ensure that all individuals and entities influenced by or exercising influence over "
        "ClassMate AI are systematically consulted. In an academic software project, stakeholders span direct end users, "
        "engineering personnel, academic evaluators, and potential future administrative custodians."
    )
    add_paragraph(doc,
        "The primary stakeholders are University Students, whose day-to-day study efficiency, comprehension of complex materials, "
        "and examination performance form the ultimate measure of system success. Secondary stakeholders include Student Class "
        "Representatives who bear the logistical burden of collecting, organizing, and distributing lecture recordings to peer groups. "
        "Course Lecturers represent indirect stakeholders whose instructional delivery constitutes the source media; their concerns "
        "revolve around intellectual property, recording consent, and academic integrity. The Project Development Team requires clear, "
        "unambiguous, and testable specifications to guide backend implementation. The Academic Supervisor and Evaluator ensures "
        "the project adheres to software engineering standards, academic rigor, and ethical research norms. Finally, Future LMS "
        "Administrators represent potential integration partners who prioritize authentication compatibility and network security."
    )

    add_heading_with_spacing(doc, "4.2 Stakeholder Matrix", level=2)
    add_paragraph(doc,
        "Table 4.1 summarizes the identified stakeholder groups, their organizational roles, their core expectations, and their "
        "degree of involvement throughout the elicitation lifecycle."
    )

    p_tbl41 = doc.add_paragraph()
    p_tbl41.paragraph_format.space_before = Pt(6)
    p_tbl41.paragraph_format.space_after = Pt(2)
    r_t41 = p_tbl41.add_run("Table 4.1: Stakeholder Identification and Analysis Matrix")
    r_t41.font.name = 'Times New Roman'
    r_t41.font.size = Pt(10)
    r_t41.font.bold = True

    tbl_s = doc.add_table(rows=7, cols=4)
    headers = ["Stakeholder Group", "Organizational Role", "Core Needs and Expectations", "Involvement in Elicitation"]
    for j, h in enumerate(headers):
        tbl_s.rows[0].cells[j].paragraphs[0].text = h

    data_s = [
        (
            "University Students\n(Primary End Users)",
            "Direct Consumers\n& Daily Users",
            "Accurate multilingual transcription (Bangla/English/Banglish); synchronized slides; clear, concise study notes; keyword search across past lectures; PDF export.",
            "Primary participants in semi-structured interviews, online surveys, and prototype walkthrough sessions."
        ),
        (
            "Student Class Representatives\n(Power Users)",
            "Lecture Archival\n& Distribution",
            "Efficient bulk upload of recordings; automated tagging by course and date; robust file format support; reliable sharing or export mechanisms.",
            "In-depth interviews regarding lecture file collection workflows, audio quality variations, and peer sharing habits."
        ),
        (
            "Academic Course Instructors\n(Indirect Stakeholders)",
            "Content Creators\n& Domain Experts",
            "Protection of intellectual property; assurance that AI summaries do not distort academic principles; transparency in recording consent.",
            "Consultative interviews focusing on classroom delivery styles, slide usage patterns, and intellectual property concerns."
        ),
        (
            "Project Development Team\n(Software Engineers)",
            "System Designers\n& Implementers",
            "Unambiguous functional and non-functional specifications; prioritized feature backlog; clearly bounded prototype vs. backend scope; technical feasibility.",
            "Active facilitators of elicitation; participants in internal architectural feasibility and brainstorming sessions."
        ),
        (
            "Academic Supervisor / Evaluator\n(Project Overseer)",
            "Academic Governance\n& Quality Assurance",
            "Adherence to formal software engineering methodologies; verifiable acceptance criteria; academic rigor; ethical compliance in data handling.",
            "Regular milestone review meetings, methodology approval, and formal deliverables inspection."
        ),
        (
            "Future LMS Administrators\n(Potential Future Stakeholder)",
            "Institutional IT\nInfrastructure Custodians",
            "Standardized API interfaces (e.g., LTI compliance); secure user authentication (OAuth2/SAML); data privacy compliance; bandwidth management.",
            "Document analysis of institutional LMS specifications; informal consultation regarding future interoperability."
        )
    ]

    for i, row in enumerate(data_s):
        for j, val in enumerate(row):
            tbl_s.rows[i+1].cells[j].paragraphs[0].text = val

    format_academic_table(tbl_s, col_widths=[1.5, 1.2, 2.4, 1.4])

    # ==========================
    # SECTION 5.0 ELICITATION APPROACH SELECTION
    # ==========================
    add_heading_with_spacing(doc, "5.0 REQUIREMENTS ELICITATION APPROACH SELECTION PROCESS", level=1)
    add_paragraph(doc,
        "Selecting an appropriate requirements elicitation approach is a critical software engineering decision that directly "
        "determines the quality, completeness, and validity of the captured specifications. An ad-hoc or unmethodical approach "
        "risks capturing superficial opinions, overlooking technical constraints, or designing interfaces divorced from user "
        "workflows. This section documents the structured decision-making framework utilized to evaluate, select, and justify "
        "the elicitation approach for ClassMate AI."
    )

    add_heading_with_spacing(doc, "5.1 Selection Criteria Definition", level=2)
    add_paragraph(doc,
        "To systematically evaluate candidate elicitation techniques, six objective selection criteria were formulated based on "
        "established requirements engineering principles and the unique characteristics of the ClassMate AI project:"
    )
    add_bullet(doc, " The degree to which a technique can probe nuanced cognitive study habits, post-lecture revision pain points, and specific challenges related to bilingual (Bangla/English/Banglish) comprehension.", "Criterion 1 (C1) — Suitability for Uncovering Student Study Needs:")
    add_bullet(doc, " The capacity of the technique to yield unambiguous, testable functional capabilities (e.g., exact upload limits, sync tolerances) and non-functional standards (e.g., processing latency, transcription confidence).", "Criterion 2 (C2) — Ability to Discover Functional and Non-Functional Requirements:")
    add_bullet(doc, " The feasibility of executing the technique within academic semester schedules, available developer working hours, and zero-dollar licensing/tooling budgets.", "Criterion 3 (C3) — Resource Efficiency (Time, Cost, and Logistics):")
    add_bullet(doc, " The logistical practicality of recruiting participants, distributing elicitation instruments, and capturing representative feedback across diverse academic disciplines.", "Criterion 4 (C4) — Ease of Feedback Collection and Participant Reach:")
    add_bullet(doc, " The technique's capability to leverage the existing eight-screen React prototype to elicit grounded, contextual user feedback on layout, navigation, and interaction design.", "Criterion 5 (C5) — Suitability for Evaluating Existing Frontend Prototype:")
    add_bullet(doc, " The effectiveness of the technique in exposing edge-case failures, unhandled exceptions, workflow dead-ends, confusing terminology, and missing architectural requirements.", "Criterion 6 (C6) — Ability to Identify Usability Issues, Edge Cases, and Missing Features:")

    add_heading_with_spacing(doc, "5.2 Candidate Elicitation Techniques Considered", level=2)
    add_paragraph(doc,
        "Six standard requirements elicitation techniques widely recognized in software engineering literature were identified as "
        "candidates for ClassMate AI: (1) Semi-Structured Interviews, (2) Questionnaires / Surveys, (3) Prototype Walkthroughs, "
        "(4) Document Analysis, (5) Direct Observation of Lecture-Review Practices, and (6) Brainstorming / Stakeholder Discussions."
    )

    add_heading_with_spacing(doc, "5.3 Comparative Evaluation Matrix", level=2)
    add_paragraph(doc,
        "Table 5.1 provides a comprehensive comparative analysis of the six candidate techniques, contrasting their primary purpose, "
        "operational advantages, inherent limitations, and specific suitability for the ClassMate AI project."
    )

    p_tbl51 = doc.add_paragraph()
    p_tbl51.paragraph_format.space_before = Pt(6)
    p_tbl51.paragraph_format.space_after = Pt(2)
    r_t51 = p_tbl51.add_run("Table 5.1: Comparative Matrix of Considered Elicitation Techniques")
    r_t51.font.name = 'Times New Roman'
    r_t51.font.size = Pt(10)
    r_t51.font.bold = True

    tbl_c = doc.add_table(rows=7, cols=5)
    headers_c = ["Elicitation Technique", "Primary Purpose", "Key Advantages", "Inherent Limitations", "Suitability for ClassMate AI"]
    for j, h in enumerate(headers_c):
        tbl_c.rows[0].cells[j].paragraphs[0].text = h

    data_c = [
        (
            "Semi-Structured Interviews",
            "Gather deep qualitative insights through conversational dialogue with flexible probing.",
            "Allows detailed exploration of personal study frustrations; captures linguistic nuances of Banglish speech; uncovers unstated user expectations.",
            "Time-intensive to conduct and transcribe; small participant sample size; potential interviewer bias.",
            "High. Essential for understanding student cognitive processes during bilingual lecture review and note synthesis."
        ),
        (
            "Questionnaires / Surveys",
            "Collect broad quantitative data from a statistically significant cross-section of students.",
            "Rapid data collection; wide demographic reach; easily quantifiable metrics on file formats, device types, and feature demand; anonymous responses.",
            "Inflexible; cannot probe unexpected answers; risk of superficial responses or low response rates; difficult to capture deep UI workflows.",
            "High. Vital for establishing statistical baselines regarding recording file sizes, formats, and feature prioritization."
        ),
        (
            "Prototype Walkthroughs",
            "Engage users in step-by-step interactive sessions using the 8-screen React prototype.",
            "Anchors discussions in concrete UI elements; exposes immediate layout and navigational flaws; bridges gap between conceptual desires and interface realities.",
            "Requires an operational prototype; users may mistake prototype for working backend; risk of focusing on visual aesthetics over backend rules.",
            "Very High. Highly applicable given the existing 8-screen frontend; critical for validating screen workflows and information density."
        ),
        (
            "Document Analysis",
            "Inspect existing system documents, academic literature, and technical standards.",
            "Zero cost; immediately accessible; establishes theoretical grounding in speech recognition, NLP summarization, and PDF generation standards.",
            "Static and retrospective; does not reflect current user behavior; cannot discover novel student preferences.",
            "Moderate-High. Indispensable for analyzing technical constraints (e.g., Whisper API capabilities, PDF specs) and prototype codebase."
        ),
        (
            "Direct Observation of Study Practices",
            "Observe students in real time as they record, listen to, and review lecture recordings.",
            "Captures authentic, unvarnished user behavior; reveals tacit habits students fail to report verbally in interviews.",
            "Extremely intrusive; highly time-consuming; artificial observer effect (Hawthorne effect); scheduling complexities during exam periods.",
            "Low-Moderate. Impractical for broad deployment within university semester limits; limited to informal observational notes."
        ),
        (
            "Brainstorming & Stakeholder Workshops",
            "Facilitate open, collaborative ideation sessions among developers, supervisors, and students.",
            "Generates creative architectural solutions; fosters cross-functional alignment; rapidly resolves scoping ambiguities.",
            "Dominant personalities can bias outcomes; risk of uncontrolled scope creep; lacks empirical data verification.",
            "Moderate. Highly valuable for internal developer-supervisor alignment on feasibility and architectural boundaries."
        )
    ]

    for i, row in enumerate(data_c):
        for j, val in enumerate(row):
            tbl_c.rows[i+1].cells[j].paragraphs[0].text = val

    format_academic_table(tbl_c, col_widths=[1.2, 1.3, 1.4, 1.3, 1.3])

    add_heading_with_spacing(doc, "5.4 Selected Triangulated Elicitation Approach", level=2)
    add_paragraph(doc,
        "Based on the comparative evaluation in Table 5.1, relying on any single elicitation technique introduces unacceptable "
        "methodological blind spots. Surveys yield breadth without depth; interviews provide depth without statistical validation; "
        "prototype walkthroughs validate interfaces but ignore architectural constraints; document analysis defines theoretical "
        "boundaries but ignores human factors. Therefore, a Triangulated Multi-Method Approach combining five complementary "
        "techniques is selected as the optimal methodology for ClassMate AI:"
    )
    add_bullet(doc, " Systematic inspection of existing system documentation, academic papers on South Asian code-switched ASR, and the current React frontend codebase to establish technical and architectural baselines.", "1. Document and Codebase Analysis:")
    add_bullet(doc, " One-on-one interactive demonstration sessions with representative students navigating the eight existing React screens to discover usability bottlenecks, misleading terminology, and missing screen elements.", "2. Interactive Prototype Walkthroughs:")
    add_bullet(doc, " In-depth qualitative interviews with 15–20 diverse university students to investigate study habits, language switching nuances, cognitive pain points, and expectations for AI-generated study notes.", "3. Semi-Structured Student Interviews:")
    add_bullet(doc, " Web-based questionnaire targeting 100–150 students across multiple academic faculties to gather broad statistical evidence on recording devices, media formats, storage habits, and feature priorities.", "4. Structured Quantitative Surveys:")
    add_bullet(doc, " Iterative technical review sessions between the student engineering team and the project supervisor to evaluate API feasibility, processing latency, storage boundaries, and compliance with academic standards.", "5. Technical Stakeholder Discussions:")

    add_heading_with_spacing(doc, "5.5 Methodological Justification", level=2)
    add_paragraph(doc,
        "The selected triangulated methodology is justified on four foundational software engineering principles:"
    )
    add_paragraph(doc,
        "1. Requirement Completeness through Methodological Triangulation: Triangulation cross-verifies findings from multiple "
        "independent angles. When survey data indicates that 85% of students struggle to correlate slides with audio recordings, "
        "semi-structured interviews uncover the underlying reason (lecturers spend variable time on slides without verbal cues), "
        "and prototype walkthroughs test the proposed split-view solution. This ensures requirements are comprehensive, well-grounded, "
        "and resilient to individual bias."
    )
    add_paragraph(doc,
        "2. Maximizing Prototype Investment: Because significant effort was invested in building the eight-screen React prototype, "
        "leveraging prototype walkthroughs directly grounds requirements in tangible user interactions. Rather than discussing abstract "
        "concepts like 'multi-modal alignment,' students interact directly with Screen 6 (Multilingual Transcript + Slide Match) and Screen 7 "
        "(AI Study Notes), immediately highlighting navigational friction or confusing visual cues."
    )
    add_paragraph(doc,
        "3. Managing AI Expectations and Technical Feasibility: Students frequently hold unrealistic expectations regarding artificial "
        "intelligence, expecting flawless speech transcription from noisy, muffled phone recordings and instant generation of textbook-quality "
        "notes. Coupling user elicitation with document analysis and technical stakeholder workshops ensures that user desires are immediately "
        "calibrated against the realities of ASR word error rates, LLM context window limits, and asynchronous processing delays."
    )
    add_paragraph(doc,
        "4. Resource and Schedule Efficiency: In an academic project constrained by semester milestones and zero budgets, this combined "
        "approach eliminates costly observational setups while maximizing qualitative and quantitative data capture within a realistic 3-to-4-week "
        "discovery window."
    )

    add_heading_with_spacing(doc, "5.6 Weighted Decision Matrix for Technique Selection", level=2)
    add_paragraph(doc,
        "To formally validate the decision process, a weighted multi-criteria decision matrix was constructed. Four plausible alternative "
        "elicitation strategies were evaluated across the six selection criteria defined in Section 5.1:"
    )
    add_bullet(doc, " Relies entirely on web surveys. Low cost and wide reach, but completely incapable of evaluating the prototype or exploring deep cognitive workflows.", "Alternative 1: Survey-Only Approach.")
    add_bullet(doc, " Uses the React prototype and informal chats. Strong on UI evaluation, but lacks broad statistical validation and structured technical boundary definition.", "Alternative 2: Prototype Walkthrough + Informal Discussions.")
    add_bullet(doc, " Combines qualitative interviews and quantitative surveys, but omits prototype testing and codebase analysis.", "Alternative 3: Interview + Survey Strategy (Without Prototype).")
    add_bullet(doc, " Integrates Document Analysis, Prototype Walkthroughs, Semi-Structured Interviews, Surveys, and Technical Stakeholder Discussions.", "Alternative 4: Proposed Triangulated Multi-Method Approach (Selected).")
    add_paragraph(doc,
        "The scoring scale is defined as: 1 = Very Poor / Ineffective, 2 = Fair / Substantial Limitations, 3 = Moderate / Acceptable, "
        "4 = Good / Effective, 5 = Excellent / Highly Effective. Criterion weights sum to exactly 1.00 (100%)."
    )

    p_tbl52 = doc.add_paragraph()
    p_tbl52.paragraph_format.space_before = Pt(6)
    p_tbl52.paragraph_format.space_after = Pt(2)
    r_t52 = p_tbl52.add_run("Table 5.2: Weighted Decision Matrix for Elicitation Approaches")
    r_t52.font.name = 'Times New Roman'
    r_t52.font.size = Pt(10)
    r_t52.font.bold = True

    tbl_dm = doc.add_table(rows=9, cols=6)
    headers_dm = [
        "Evaluation Criterion",
        "Weight",
        "Alt 1: Survey Only\n(Raw / Wtd)",
        "Alt 2: Walkthrough + Chat\n(Raw / Wtd)",
        "Alt 3: Interview + Survey\n(Raw / Wtd)",
        "Alt 4: Triangulated (Selected)\n(Raw / Wtd)"
    ]
    for j, h in enumerate(headers_dm):
        tbl_dm.rows[0].cells[j].paragraphs[0].text = h

    data_dm = [
        ("C1: Uncovering Student Study Needs", "0.20", "3 / 0.60", "3 / 0.60", "5 / 1.00", "5 / 1.00"),
        ("C2: Discovering Deep FR & NFR", "0.20", "2 / 0.40", "3 / 0.60", "4 / 0.80", "5 / 1.00"),
        ("C3: Resource & Schedule Efficiency", "0.15", "5 / 0.75", "4 / 0.60", "3 / 0.45", "4 / 0.60"),
        ("C4: Ease of Collection & Reach", "0.15", "5 / 0.75", "2 / 0.30", "4 / 0.60", "4 / 0.60"),
        ("C5: Prototype Evaluation Suitability", "0.15", "1 / 0.15", "5 / 0.75", "1 / 0.15", "5 / 0.75"),
        ("C6: Identifying Usability & Gaps", "0.15", "2 / 0.30", "4 / 0.60", "3 / 0.45", "5 / 0.75"),
        ("TOTAL WEIGHTED SCORE", "1.00", "2.95", "3.45", "3.45", "4.70"),
        ("METHODOLOGICAL RANKING", "-", "Rank 4 (Rejected)", "Rank 2 (Tie - Rejected)", "Rank 2 (Tie - Rejected)", "Rank 1 (Selected)")
    ]

    for i, row in enumerate(data_dm):
        for j, val in enumerate(row):
            tbl_dm.rows[i+1].cells[j].paragraphs[0].text = val

    format_academic_table(tbl_dm, col_widths=[1.8, 0.6, 1.0, 1.0, 1.0, 1.1])

    add_paragraph(doc,
        "Note on Table 5.2 Scoring: All scores and weighted calculations in Table 5.2 represent preliminary planning estimates "
        "formulated for academic methodology selection and do not represent post-hoc empirical research findings. Alternative 4 "
        "achieves the highest score (4.70 / 5.00), demonstrating a superior balance across user discovery, prototype evaluation, "
        "and technical boundary specification.",
        italic=True
    )

    # ==========================
    # SECTION 6.0 REQUIREMENTS COLLECTION PLAN
    # ==========================
    add_heading_with_spacing(doc, "6.0 REQUIREMENTS COLLECTION PLAN", level=1)
    
    add_heading_with_spacing(doc, "6.1 Operational Execution Strategy and Target Participants", level=2)
    add_paragraph(doc,
        "The requirements collection plan outlines the concrete execution roadmap for engaging participants and capturing data. "
        "Target participants comprise undergraduate and graduate university students across engineering, physical sciences, business, "
        "and humanities disciplines who attend regular lectures featuring bilingual instruction and presentation slide decks. Particular "
        "emphasis is placed on recruiting student class representatives, high-frequency note-takers, and students for whom English is a "
        "second language."
    )

    add_heading_with_spacing(doc, "6.2 Proposed Sample Sizes and Stratification", level=2)
    add_paragraph(doc,
        "To ensure methodological transparency, all participant counts stated herein represent proposed target sample sizes "
        "established for planning purposes, rather than completed empirical samples:"
    )
    add_bullet(doc, " Proposed target of 15 to 20 students stratified across early-year (1st/2nd year) and senior-year (3rd/4th year) undergraduate cohorts to capture varying levels of academic workload and note-taking maturity.", "Semi-Structured Interviews:")
    add_bullet(doc, " Proposed target of 100 to 150 student respondents distributed across at least three university departments to capture broad trends in device ownership, recording tools, and study preferences.", "Quantitative Questionnaire / Survey:")
    add_bullet(doc, " Proposed target of 8 to 12 students divided into paired walkthrough sessions lasting 45 minutes each.", "Interactive Prototype Walkthroughs:")
    add_bullet(doc, " Continuous engagement between the 3 core student development team members and the academic project supervisor across bi-weekly sprint reviews.", "Technical Stakeholder Reviews:")

    add_heading_with_spacing(doc, "6.3 Information Capture and Traceability Protocol", level=2)
    add_paragraph(doc,
        "Data collection integrity is maintained through standardized protocols: interview sessions are audio-recorded with explicit "
        "written consent and transcribed into anonymized text notes. Survey data is captured via structured web forms with mandatory field "
        "validation. Prototype walkthrough sessions utilize an observation checklist recording task completion times, hesitation points, and "
        "unsolicited verbal feedback. Every raw qualitative insight is tagged with a unique traceability code (e.g., INT-04, SRV-82, PW-02) "
        "before being abstracted into candidate requirements."
    )

    add_heading_with_spacing(doc, "6.4 Detailed Question Battery for Elicitation", level=2)
    add_paragraph(doc,
        "The following structured question battery has been developed to drive the semi-structured interviews, surveys, and prototype "
        "evaluations across eight critical functional and technical domains:"
    )

    # Subsection questions
    add_heading_with_spacing(doc, "6.4.1 Lecture Ingestion and Recording Habits", level=3)
    add_bullet(doc, "What hardware devices (smartphone, dedicated voice recorder, laptop microphone) do you currently use to record classroom lectures?", "Q1.1:")
    add_bullet(doc, "In what file formats (MP3, M4A, WAV, MP4) and typical durations (e.g., 45 mins, 90 mins, 3 hours) are your lecture recordings stored?", "Q1.2:")
    add_bullet(doc, "What is the average file size of your recorded media, and do you experience storage or bandwidth limitations when uploading them to cloud services?", "Q1.3:")
    add_bullet(doc, "How frequently do you record video versus audio-only, and does video add significant study value compared to audio synchronized with slides?", "Q1.4:")

    add_heading_with_spacing(doc, "6.4.2 Multilingual Speech and Banglish Code-Switching", level=3)
    add_bullet(doc, "How would you describe the linguistic delivery of your instructors? (e.g., Monolingual English, Monolingual Bangla, or Rapid Code-Switching between Bangla syntax and English terminology?)", "Q2.1:")
    add_bullet(doc, "When reviewing a lecture, do you prefer code-switched phrases to be transcribed phonetically in the English alphabet ('Banglish', e.g., 'Amra ekhon recursion dekhbo') or rendered in authentic Bengali script ('আমরা এখন recursion দেখব')?", "Q2.2:")
    add_bullet(doc, "How should the system handle specialized technical acronyms (e.g., CPU, API, SQL) or mathematical formulas spoken in conversational Bengali?", "Q2.3:")
    add_bullet(doc, "What level of transcription error or phonetic misspelling is tolerable before the transcript becomes distracting or unhelpful for your studies?", "Q2.4:")

    add_heading_with_spacing(doc, "6.4.3 Presentation Slides and Slide-Matching Alignment", level=3)
    add_bullet(doc, "In what digital format do instructors typically share lecture presentations (e.g., PDF, PowerPoint PPTX, scanned images, Google Slides)?", "Q3.1:")
    add_bullet(doc, "How closely do your instructors adhere to slide sequences during lectures? Do they skip slides, jump backwards, or spend 20 minutes discussing a single bullet point?", "Q3.2:")
    add_bullet(doc, "When reviewing a lecture transcript, how valuable is it to see the exact presentation slide displayed alongside the corresponding spoken audio segment?", "Q3.3:")
    add_bullet(doc, "If an instructor discusses topics not covered on any slide, how should the system visualize that spoken segment in the interface?", "Q3.4:")

    add_heading_with_spacing(doc, "6.4.4 AI-Generated Study Notes and Summarization Needs", level=3)
    add_bullet(doc, "What specific structural sections do you expect in an AI-generated study guide? (e.g., High-level executive summary, key concepts, formal definitions, code/math examples, potential exam questions?)", "Q4.1:")
    add_bullet(doc, "Do you prefer high-level concise summaries that save reading time, or detailed comprehensive notes that capture all spoken nuances?", "Q4.2:")
    add_bullet(doc, "How critical is it that AI-generated definitions and formulas cite the exact timestamp and slide number where the instructor discussed them?", "Q4.3:")
    add_bullet(doc, "Would you use an interactive feature that allows you to edit, augment, or highlight the AI-generated study notes directly in the browser?", "Q4.4:")

    add_heading_with_spacing(doc, "6.4.5 Search, Retrieval, and Review Workflows", level=3)
    add_bullet(doc, "When studying for an exam, how do you currently search across weeks of past lecture materials for a specific term or concept?", "Q5.1:")
    add_bullet(doc, "Would you benefit more from exact keyword matching (searching for the exact word 'polymorphism') or semantic concept searching (searching for 'object shapes' and finding polymorphism)?", "Q5.2:")
    add_bullet(doc, "When a search result is returned, do you expect to jump directly to the exact second in the audio recording where the word was spoken?", "Q5.3:")
    add_bullet(doc, "What metadata filters (e.g., Course Code, Instructor Name, Date Range, Examination Category) are essential for organizing your lecture library?", "Q5.4:")

    add_heading_with_spacing(doc, "6.4.6 Exporting, Portability, and Formatting Preferences", level=3)
    add_bullet(doc, "How often do you print physical study notes or read them offline on tablets/e-readers versus studying directly within a web browser?", "Q6.1:")
    add_bullet(doc, "What formatting elements are essential in an exported PDF study guide? (e.g., Clean monochrome styling, embedded slide thumbnails, timestamp citations, formal academic title headers?)", "Q6.2:")
    add_bullet(doc, "Do you require editable export formats (such as Microsoft Word .docx or Markdown) in addition to standardized PDF documents?", "Q6.3:")

    add_heading_with_spacing(doc, "6.4.7 User Privacy, Intellectual Property, and Data Security", level=3)
    add_bullet(doc, "Do your course instructors permit lecture audio/video recording, or do you have concerns regarding the unauthorized sharing of classroom recordings?", "Q7.1:")
    add_bullet(doc, "How important is it that your uploaded lectures and generated notes remain strictly private to your personal user account?", "Q7.2:")
    add_bullet(doc, "What assurances do you require regarding the storage and eventual deletion of your uploaded media files from server storage?", "Q7.3:")

    add_heading_with_spacing(doc, "6.4.8 Usability, Interface Accessibility, and Prototype Feedback", level=3)
    add_bullet(doc, "Reviewing Screen 3 (Add / Upload Lecture), is the dual drag-and-drop mechanism for media and slides intuitive and clear regarding file requirements?", "Q8.1:")
    add_bullet(doc, "On Screen 4 (Lecture Processing), does the visual breakdown of processing stages (Audio Extraction, ASR, OCR, Note Generation) provide sufficient feedback during long wait times?", "Q8.2:")
    add_bullet(doc, "On Screen 6 (Multilingual Transcript + Slide Match), does the split-screen layout feel balanced, or does one panel dominate your visual focus?", "Q8.3:")
    add_bullet(doc, "What essential buttons, navigation links, or data indicators appear to be missing from the eight prototype screens you reviewed?", "Q8.4:")

    # ==========================
    # SECTION 7.0 REQUIREMENT CLASSIFICATION
    # ==========================
    add_heading_with_spacing(doc, "7.0 REQUIREMENT CLASSIFICATION TAXONOMY", level=1)
    add_paragraph(doc,
        "To prevent ambiguity, structural disorganization, and conflicting priorities, all raw insights gathered through the elicitation "
        "battery are sorted into a standardized seven-tier software engineering classification taxonomy:"
    )
    add_bullet(doc, " Core operational features specifying what the system must execute. These include media upload validation, asynchronous speech-to-text generation, slide-to-segment temporal alignment, AI study note extraction, keyword/semantic search, and PDF generation.", "1. Functional Requirements (FR):")
    add_bullet(doc, " Explicit quality attributes and performance constraints defining how well the system must execute. Encompasses processing throughput, maximum latency thresholds, multilingual transcription fidelity, user interface responsiveness, platform portability, system reliability, and robust exception handling.", "2. Non-Functional Requirements (NFR):")
    add_bullet(doc, " Specific visual, navigational, and ergonomic constraints governing client interaction. Mapped directly to the eight existing React prototype screens, covering layout grids, accessibility standards, loading indicators, and responsive adaptations.", "3. User Interface Requirements (UIR):")
    add_bullet(doc, " Specifications governing data entity structures, relationships, field constraints, schema persistence, and storage lifecycles across users, lecture archives, raw media files, transcript segments, slide images, study notes, and search logs.", "4. Data Requirements (DR):")
    add_bullet(doc, " Protocols and integration standards governing system interaction with external environments, including client browser engines, server operating systems, RESTful API endpoints, external ASR/LLM inference services, and client-side PDF rendering libraries.", "5. External Interface Requirements (EIR):")
    add_bullet(doc, " Institutional and operational governance policies that dictate system behavior, such as mandatory user ownership of uploaded materials, automated rejection of invalid MIME types, explicit user confirmation for deletions, and transparent labeling of AI-generated content.", "6. Business Rules (BR):")
    add_bullet(doc, " Inflexible project boundaries including the existing React frontend implementation baseline, dependence on external AI API quotas, server storage constraints, and the explicit exclusion of LMS integration from the current scope.", "7. Constraints and Assumptions (CA):")

    # ==========================
    # SECTION 8.0 VALIDATION & PRIORITIZATION
    # ==========================
    add_heading_with_spacing(doc, "8.0 REQUIREMENTS VALIDATION AND PRIORITIZATION STRATEGY", level=1)
    
    add_heading_with_spacing(doc, "8.1 Quality Criteria for Validation", level=2)
    add_paragraph(doc,
        "Elicited requirements must be subjected to formal validation prior to architectural baselining. Every candidate requirement "
        "is evaluated against six rigorous quality criteria:"
    )
    add_bullet(doc, " The requirement accurately reflects authentic student study needs and domain constraints without distortion.", "1. Correctness:")
    add_bullet(doc, " The requirement fully specifies all necessary system behaviors, input conditions, operational states, and exception paths.", "2. Completeness:")
    add_bullet(doc, " The requirement contains no contradictory statements or conflicting constraints when evaluated against other functional or non-functional specifications.", "3. Consistency:")
    add_bullet(doc, " The requirement can be implemented within the boundaries of available technologies (React, Python, Whisper, LLMs), academic timelines, and compute budgets.", "4. Technical Feasibility:")
    add_bullet(doc, " The requirement is articulated with sufficient precision that an independent engineer can construct an objective, reproducible test case to prove compliance.", "5. Verifiability and Testability:")
    add_bullet(doc, " The requirement uses clear, unambiguous language ('The system shall...') devoid of vague qualifiers such as 'fast', 'user-friendly', or 'optimal'.", "6. Unambiguity and Clarity:")

    add_heading_with_spacing(doc, "8.2 Collaborative Review and Inspection Mechanisms", level=2)
    add_paragraph(doc,
        "Validation is executed through two formal inspection mechanisms: (1) Peer Walkthroughs, wherein the development team conducts "
        "line-by-line inspections of requirement statements alongside prototype screens, and (2) Stakeholder Verification Sessions, where "
        "draft specifications are reviewed with representative students and the academic supervisor to confirm intent and operational validity."
    )

    add_heading_with_spacing(doc, "8.3 MoSCoW Prioritization Framework", level=2)
    add_paragraph(doc,
        "To manage development scope and ensure timely delivery of core software capabilities within academic deadlines, requirements "
        "are prioritized using the industry-standard MoSCoW framework:"
    )
    add_bullet(doc, " Mandatory, non-negotiable core capabilities without which the system cannot function. (e.g., User authentication, media/slide upload, asynchronous ASR transcription, timestamp generation, basic study note generation, search, and PDF export).", "Must Have (M):")
    add_bullet(doc, " Highly important capabilities that significantly enhance system value but whose absence does not prevent core operation. (e.g., High-precision slide-to-transcript temporal alignment, advanced note filtering by definition/example, processing progress percentages).", "Should Have (S):")
    add_bullet(doc, " Desirable features that provide added convenience if time and computing resources permit. (e.g., In-browser study note editing, audio playback speed controls, dark/light theme toggling, interactive transcript search highlights).", "Could Have (C):")
    add_bullet(doc, " Explicitly excluded capabilities for the current development lifecycle, reserved for future architectural releases. (e.g., Direct Google Classroom / Moodle LMS sync, real-time live lecture streaming transcription, multi-speaker voice biometric identification).", "Won't Have (W):")

    # ==========================
    # SECTION 9.0 ETHICAL CONSIDERATIONS
    # ==========================
    add_heading_with_spacing(doc, "9.0 ETHICAL CONSIDERATIONS, INTELLECTUAL PROPERTY, AND PRIVACY", level=1)
    add_paragraph(doc,
        "The development and deployment of ClassMate AI introduce significant ethical, privacy, and intellectual property challenges "
        "that must be explicitly addressed during requirements engineering:"
    )
    add_bullet(doc, " Participation in interviews, surveys, and prototype walkthroughs must be entirely voluntary. Participants must be informed in writing regarding how their feedback will be utilized, and all published findings must be anonymized.", "1. Informed Consent in Research:")
    add_bullet(doc, " Classroom lectures, slide decks, and spoken explanations represent the proprietary intellectual property of academic institutions and course instructors. The system must incorporate clear terms of use stipulating that uploaded recordings are solely for personal academic review, prohibiting unauthorized commercial redistribution.", "2. Intellectual Property and Course Material Ownership:")
    add_bullet(doc, " Personal lecture recordings, voice biometrics, and academic notes represent sensitive personal data. The system must enforce strict tenant isolation, ensuring that one student cannot view, modify, or search another student's uploaded recordings without explicit authorization.", "3. Student Privacy and Multi-Tenant Isolation:")
    add_bullet(doc, " Large language models and automated speech recognition systems are susceptible to generative hallucinations, transcription errors, or omitted context. ClassMate AI must explicitly label all transcripts and notes as 'AI-Generated Content' and provide original audio timestamps so students can verify factual accuracy prior to academic examinations.", "4. AI Transparency and Academic Integrity:")

    # ==========================
    # SECTION 10.0 RISKS AND LIMITATIONS
    # ==========================
    add_heading_with_spacing(doc, "10.0 RISKS AND LIMITATIONS OF THE ELICITATION PROCESS", level=1)
    add_paragraph(doc,
        "A rigorous requirements engineering document must acknowledge the operational risks and methodological limitations "
        "inherent in its discovery process:"
    )
    add_bullet(doc, " University students experience heavy cyclical workloads (midterms, final exams, assignment deadlines). Participant fatigue or scheduling conflicts may delay interview completion. Mitigation: Use asynchronous web surveys and short, focused 25-minute interview sessions.", "Risk 1 — Participant Availability and Academic Bottlenecks:")
    add_bullet(doc, " Note-taking is an intensely personal cognitive activity; students hold radically divergent opinions regarding optimal note length and format. Mitigation: Employ the MoSCoW framework to prioritize configurable, multi-tier note structures (overview, definitions, examples) rather than enforcing a single rigid format.", "Risk 2 — Subjective and Conflicting User Preferences:")
    add_bullet(doc, " Participants frequently demand 100% transcription accuracy for rapid, noisy classroom speech. Current state-of-the-art ASR models still struggle with heavy reverberation and informal Banglish code-switching. Mitigation: Clearly communicate technical baselines during interviews and frame editable transcripts as an essential compensating requirement.", "Risk 3 — Unrealistic Expectations for Multilingual AI Accuracy:")
    add_bullet(doc, " When interacting with the eight high-fidelity React screens, participants may assume the backend services (ASR, database, AI APIs) are already fully operational, leading them to provide feedback on micro-visual aesthetics rather than missing architectural rules. Mitigation: Begin all prototype walkthroughs with a formal disclaimer delineating prototype interfaces from planned backend infrastructure.", "Risk 4 — Prototype Fidelity Bias:")

    # ==========================
    # SECTION 11.0 EXPECTED DELIVERABLES
    # ==========================
    add_heading_with_spacing(doc, "11.0 EXPECTED DELIVERABLES", level=1)
    add_paragraph(doc,
        "The successful execution of this requirements elicitation plan produces six concrete engineering deliverables that form the "
        "direct input to the Requirements Analysis Document and system architecture:"
    )
    add_bullet(doc, " Documented catalog of user classes, organizational roles, operational goals, and engagement records.", "1. Validated Stakeholder Register:")
    add_bullet(doc, " Anonymized qualitative interview transcripts, completed survey datasets, and structured prototype walkthrough observation logs.", "2. Consolidated Elicitation Datasets:")
    add_bullet(doc, " Complete, uniquely identified functional requirements (FR-001 through FR-046) with verifiable acceptance criteria.", "3. Comprehensive Functional Requirements Specification:")
    add_bullet(doc, " Quantifiable quality attributes across performance, security, usability, reliability, robustness, and multilingual support.", "4. Non-Functional Requirements Specification (NFR-001 through NFR-022):")
    add_bullet(doc, " Formal end-to-end operational use cases (UC-01 through UC-07) detailing preconditions, triggers, main success flows, and alternative exception paths.", "5. Detailed Use Case Specifications:")
    add_bullet(doc, " A comprehensive bidirectional traceability matrix linking elicited user needs to functional requirements, use cases, and verification test cases.", "6. Requirements Traceability Matrix and MoSCoW Baseline:")

    # ==========================
    # SECTION 12.0 CONCLUSION
    # ==========================
    add_heading_with_spacing(doc, "12.0 CONCLUSION", level=1)
    add_paragraph(doc,
        "This Requirements Elicitation Document establishes a rigorous, academically sound, and comprehensive framework for discovering, "
        "evaluating, and validating the software requirements of ClassMate AI — A Multilingual AI Lecture Assistant for Intelligent "
        "Lecture Analysis and Study Notes. By systematically analyzing the project's unique educational context, stakeholder landscape, and "
        "technical challenges surrounding bilingual (Bangla/English/Banglish) multi-modal learning, this document resolves the ambiguity "
        "inherent in AI-assisted educational software."
    )
    add_paragraph(doc,
        "Through a formally evaluated and justified Triangulated Multi-Method Approach—synthesizing Document Analysis, Interactive "
        "Prototype Walkthroughs of the eight existing React screens, Semi-Structured Interviews, Quantitative Surveys, and Technical "
        "Stakeholder Discussions—the elicitation strategy avoids the blind spots of single-technique methodologies. Supported by a detailed "
        "question battery, explicit validation criteria, MoSCoW prioritization, ethical privacy safeguards, and proactive risk mitigations, "
        "this document provides the definitive empirical and methodological foundation for the accompanying Requirements Analysis Document."
    )

    doc.save(target_docx_path)
    print(f"Successfully generated: {target_docx_path}")

if __name__ == "__main__":
    out_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    docx_file = os.path.join(out_dir, "ClassMate_AI_Requirements_Elicitation_Document.docx")
    build_elicitation_docx(docx_file)

