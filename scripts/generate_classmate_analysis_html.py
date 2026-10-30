"""
Generate clean, academic print-ready HTML for ClassMate AI Requirements Analysis Document.
"""

import os
import sys

# Import the data from generate_classmate_analysis.py by inspecting its tables or defining cleanly
from classmate_analysis_data import fr_data, nfr_data, use_cases, data_dict, moscow_data, rtm_data, test_cases

html_head = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Requirements Analysis Document for ClassMate AI</title>
<style>
  @page {
    size: A4 portrait;
    margin: 20mm 18mm 20mm 18mm;
  }
  body {
    font-family: 'Times New Roman', Times, serif;
    font-size: 11pt;
    line-height: 1.25;
    color: #000;
    background: #fff;
    margin: 0;
    padding: 0;
  }
  .page-break {
    page-break-before: always;
  }
  h1 {
    font-size: 15pt;
    font-weight: bold;
    text-transform: uppercase;
    margin-top: 18pt;
    margin-bottom: 8pt;
    page-break-after: avoid;
    border-bottom: 1px solid #000;
    padding-bottom: 3pt;
  }
  h2 {
    font-size: 13pt;
    font-weight: bold;
    margin-top: 14pt;
    margin-bottom: 6pt;
    page-break-after: avoid;
  }
  h3 {
    font-size: 11.5pt;
    font-weight: bold;
    margin-top: 10pt;
    margin-bottom: 4pt;
    page-break-after: avoid;
  }
  p {
    margin-top: 0;
    margin-bottom: 6pt;
    text-align: justify;
    text-justify: inter-word;
  }
  ul, ol {
    margin-top: 2pt;
    margin-bottom: 6pt;
    padding-left: 20pt;
  }
  li {
    margin-bottom: 3pt;
    text-align: justify;
  }
  .title-page {
    text-align: center;
    padding-top: 50pt;
    padding-bottom: 30pt;
    page-break-after: always;
  }
  .title-page .inst {
    font-size: 13pt;
    font-weight: bold;
    margin-bottom: 4pt;
  }
  .title-page .dept {
    font-size: 11pt;
    margin-bottom: 40pt;
  }
  .title-page .doc-title {
    font-size: 18pt;
    font-weight: bold;
    letter-spacing: 0.5px;
    margin-bottom: 12pt;
  }
  .title-page .project-name {
    font-size: 14pt;
    font-weight: bold;
    margin-bottom: 8pt;
  }
  .title-page .project-sub {
    font-size: 12pt;
    font-style: italic;
    margin-bottom: 70pt;
  }
  .title-page .meta-block {
    font-size: 11pt;
    line-height: 1.5;
    margin-bottom: 50pt;
  }
  .toc-row {
    display: flex;
    justify-content: space-between;
    margin-bottom: 3pt;
    font-size: 10pt;
  }
  .toc-title {
    background: #fff;
    padding-right: 5pt;
  }
  .toc-dots {
    flex-grow: 1;
    border-bottom: 1px dotted #666;
    margin: 0 5pt 3pt 5pt;
  }
  .toc-page {
    background: #fff;
    padding-left: 5pt;
    font-weight: bold;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 8pt;
    margin-bottom: 10pt;
    font-size: 9pt;
    page-break-inside: auto;
  }
  tr {
    page-break-inside: avoid;
    page-break-after: auto;
  }
  th, td {
    border: 1px solid #000;
    padding: 4.5pt 5.5pt;
    vertical-align: top;
    text-align: left;
  }
  th {
    font-weight: bold;
    background-color: #f7f7f7;
  }
  .table-caption {
    font-weight: bold;
    font-size: 10pt;
    margin-top: 10pt;
    margin-bottom: 3pt;
  }
  pre {
    background: #fbfbfb;
    border: 1px solid #333;
    padding: 8pt;
    font-family: 'Courier New', monospace;
    font-size: 8.5pt;
    line-height: 1.15;
    overflow-x: auto;
    page-break-inside: avoid;
    margin-top: 6pt;
    margin-bottom: 8pt;
  }
  .note {
    font-style: italic;
    font-size: 9.5pt;
    margin-top: 3pt;
    margin-bottom: 8pt;
  }
</style>
</head>
<body>
"""

def generate_analysis_html(target_path):
    parts = [html_head]

    # Title Page
    parts.append("""
<div class="title-page">
  <div class="inst">[Institution / University Name]</div>
  <div class="dept">[Department of Computer Science and Engineering]<br>[Course Name / Code: Software Engineering / Requirements Engineering]</div>

  <div class="doc-title">REQUIREMENTS ANALYSIS DOCUMENT</div>
  <div class="project-name">Project: ClassMate AI</div>
  <div class="project-sub">A Multilingual AI Lecture Assistant for Intelligent Lecture Analysis and Study Notes</div>

  <div class="meta-block">
    <strong>Prepared By:</strong><br>
    [Student Name(s) and ID(s)]<br><br>
    <strong>Supervised By:</strong><br>
    [Supervisor Name and Designation]<br>
    [Department of Computer Science and Engineering]<br><br>
    <strong>Submission Date:</strong> [Submission Date: October 2026]<br>
    <strong>Document Version:</strong> 1.0 (Academic Requirements Engineering Submission)
  </div>
</div>
""")

    # Table of Contents
    parts.append("""
<div class="page-break"></div>
<h1>TABLE OF CONTENTS</h1>
<div class="toc-row"><span class="toc-title">1.0 Introduction</span><span class="toc-dots"></span><span class="toc-page">3</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">1.1 Document Purpose</span><span class="toc-dots"></span><span class="toc-page">3</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">1.2 Relationship to Requirements Elicitation Document</span><span class="toc-dots"></span><span class="toc-page">3</span></div>
<div class="toc-row"><span class="toc-title">2.0 System Overview</span><span class="toc-dots"></span><span class="toc-page">3</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">2.1 System Description and Core Mission</span><span class="toc-dots"></span><span class="toc-page">3</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">2.2 Educational Need and Value Proposition</span><span class="toc-dots"></span><span class="toc-page">4</span></div>
<div class="toc-row"><span class="toc-title">3.0 Scope of the System</span><span class="toc-dots"></span><span class="toc-page">4</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">3.1 Current Planned Scope</span><span class="toc-dots"></span><span class="toc-page">4</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">3.2 Scope of Existing Frontend Prototype</span><span class="toc-dots"></span><span class="toc-page">5</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">3.3 Proposed Backend and Infrastructure Scope</span><span class="toc-dots"></span><span class="toc-page">5</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">3.4 Out-of-Scope Capabilities and Future Enhancements</span><span class="toc-dots"></span><span class="toc-page">5</span></div>
<div class="toc-row"><span class="toc-title">4.0 Stakeholders and User Classes</span><span class="toc-dots"></span><span class="toc-page">6</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">4.1 Primary User: University Students</span><span class="toc-dots"></span><span class="toc-page">6</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">4.2 Specialized User Profiles and Operational Needs</span><span class="toc-dots"></span><span class="toc-page">6</span></div>
<div class="toc-row"><span class="toc-title">5.0 Functional Requirements Specification (FR-001 to FR-046)</span><span class="toc-dots"></span><span class="toc-page">7</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">5.1 Functional Requirements Taxonomy</span><span class="toc-dots"></span><span class="toc-page">7</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">5.2 Master Functional Requirements Table (Table 5.1)</span><span class="toc-dots"></span><span class="toc-page">7</span></div>
<div class="toc-row"><span class="toc-title">6.0 Non-Functional Requirements Specification (NFR-001 to NFR-022)</span><span class="toc-dots"></span><span class="toc-page">15</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">6.1 Quality Attributes and Standards</span><span class="toc-dots"></span><span class="toc-page">15</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">6.2 Master Non-Functional Requirements Table (Table 6.1)</span><span class="toc-dots"></span><span class="toc-page">15</span></div>
<div class="toc-row"><span class="toc-title">7.0 Use Case Analysis (UC-01 to UC-07)</span><span class="toc-dots"></span><span class="toc-page">19</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">7.1 UC-01: User Login and Session Initialization</span><span class="toc-dots"></span><span class="toc-page">19</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">7.2 UC-02: Upload Lecture Media and Course Materials</span><span class="toc-dots"></span><span class="toc-page">20</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">7.3 UC-03: Process Lecture Media and Generate Multilingual Transcript</span><span class="toc-dots"></span><span class="toc-page">21</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">7.4 UC-04: Match Transcript Segments with Slides</span><span class="toc-dots"></span><span class="toc-page">22</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">7.5 UC-05: Analyze Lecture and Generate Study Notes</span><span class="toc-dots"></span><span class="toc-page">23</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">7.6 UC-06: Search and Review Stored Lectures</span><span class="toc-dots"></span><span class="toc-page">24</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">7.7 UC-07: Export Study Notes to PDF</span><span class="toc-dots"></span><span class="toc-page">25</span></div>
<div class="toc-row"><span class="toc-title">8.0 System Models and Architectural Diagrams</span><span class="toc-dots"></span><span class="toc-page">26</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">8.1 Use Case Model (Figure 8.1)</span><span class="toc-dots"></span><span class="toc-page">26</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">8.2 End-to-End System Workflow Pipeline (Figure 8.2)</span><span class="toc-dots"></span><span class="toc-page">27</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">8.3 Level 0 System Context Diagram (Figure 8.3)</span><span class="toc-dots"></span><span class="toc-page">28</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">8.4 Conceptual Data Model (Figure 8.4)</span><span class="toc-dots"></span><span class="toc-page">29</span></div>
<div class="toc-row"><span class="toc-title">9.0 Data Requirements and Data Dictionary</span><span class="toc-dots"></span><span class="toc-page">30</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">9.1 Entity Definitions and Data Dictionary (Table 9.1)</span><span class="toc-dots"></span><span class="toc-page">30</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">9.2 Data Lifecycle and Privacy Constraints</span><span class="toc-dots"></span><span class="toc-page">32</span></div>
<div class="toc-row"><span class="toc-title">10.0 External Interface Requirements</span><span class="toc-dots"></span><span class="toc-page">32</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">10.1 User Interface Prototype Walkthrough (Screens 1 to 8)</span><span class="toc-dots"></span><span class="toc-page">32</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">10.2 Hardware and Device Interfaces</span><span class="toc-dots"></span><span class="toc-page">34</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">10.3 Software Interfaces</span><span class="toc-dots"></span><span class="toc-page">34</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">10.4 Communications Interfaces</span><span class="toc-dots"></span><span class="toc-page">35</span></div>
<div class="toc-row"><span class="toc-title">11.0 Business Rules</span><span class="toc-dots"></span><span class="toc-page">35</span></div>
<div class="toc-row"><span class="toc-title">12.0 Technical and Environmental Constraints</span><span class="toc-dots"></span><span class="toc-page">36</span></div>
<div class="toc-row"><span class="toc-title">13.0 Engineering Assumptions and Dependencies</span><span class="toc-dots"></span><span class="toc-page">37</span></div>
<div class="toc-row"><span class="toc-title">14.0 Requirements Prioritization (MoSCoW Summary)</span><span class="toc-dots"></span><span class="toc-page">38</span></div>
<div class="toc-row"><span class="toc-title">15.0 Requirements Traceability Matrix (RTM)</span><span class="toc-dots"></span><span class="toc-page">39</span></div>
<div class="toc-row"><span class="toc-title">16.0 Acceptance and Verification Strategy</span><span class="toc-dots"></span><span class="toc-page">43</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">16.1 Verification Methodology</span><span class="toc-dots"></span><span class="toc-page">43</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">16.2 Sample Verification Test Cases (TC-01 to TC-08)</span><span class="toc-dots"></span><span class="toc-page">43</span></div>
<div class="toc-row"><span class="toc-title">17.0 Open Issues and Implementation Risks</span><span class="toc-dots"></span><span class="toc-page">46</span></div>
<div class="toc-row"><span class="toc-title">18.0 Conclusion</span><span class="toc-dots"></span><span class="toc-page">47</span></div>
""")

    # Section 1.0 to 4.0
    parts.append("""
<div class="page-break"></div>
<h1>1.0 INTRODUCTION</h1>
<h2>1.1 Document Purpose</h2>
<p>
This Requirements Analysis Document presents a comprehensive, formal, and testable specification of the software requirements and system behavior for ClassMate AI — A Multilingual AI Lecture Assistant for Intelligent Lecture Analysis and Study Notes. The primary purpose of this document is to bridge the conceptual needs discovered during requirements elicitation with the formal architectural, data, and functional specifications necessary for system implementation and verification. It establishes the definitive contract between end users (university students and instructors) and the software engineering team, delineating system boundaries, operational use cases, quality standards, and verifiable acceptance criteria.
</p>
<h2>1.2 Relationship to Requirements Elicitation Document</h2>
<p>
This document directly succeeds and operationalizes the findings of the companion Requirements Elicitation Document for ClassMate AI. While the elicitation document justified the multi-method discovery strategy (incorporating prototype walkthroughs, stakeholder interviews, surveys, and technical workshops), this analysis document formalizes the raw user insights into unambiguous functional requirements (FR-001 through FR-046), quantifiable non-functional constraints (NFR-001 through NFR-022), detailed use cases (UC-01 through UC-07), system models, and a complete bidirectional requirements traceability matrix.
</p>

<h1>2.0 SYSTEM OVERVIEW</h1>
<h2>2.1 System Description and Core Mission</h2>
<p>
ClassMate AI is a specialized web-based academic productivity platform engineered to resolve the severe cognitive and logistical challenges students encounter when reviewing oral classroom lectures. The system ingests multi-modal lecture materials—specifically audio or video recordings paired with digital presentation slide decks (PDF/PPTX)—and executes an automated, asynchronous processing pipeline. This pipeline extracts speech audio, generates time-synchronized transcripts supporting multilingual and code-switched dialogue (Bengali, English, and conversational Banglish), aligns spoken time intervals with corresponding visual slides, and utilizes large language models to synthesize structured, high-retention study notes. Students interact with the platform through a unified web interface to monitor processing status, review synchronized audio-transcript-slide streams, search across historical archives, and export clean, print-ready PDF study guides.
</p>
<h2>2.2 Educational Need and Value Proposition</h2>
<p>
Modern university instruction across South Asia and bilingual academic institutions relies extensively on hybrid oral delivery. Instructors routinely switch between English technical nomenclature and Bengali grammatical structures, creating complex code-switched speech patterns that conventional monolingual speech-to-text systems fail to transcribe accurately. Furthermore, students are forced to manually reconcile hour-long audio recordings with detached slide decks, leading to cognitive fragmentation and inefficient exam preparation. ClassMate AI transforms monolithic, unindexed classroom recordings into structured, searchable, and interconnected knowledge assets. By providing slide-aligned timestamps, verified definitions, illustrative examples, and offline PDF exports, the system democratizes academic comprehension and reduces revision overhead for students of diverse linguistic backgrounds.
</p>

<h1>3.0 SCOPE OF THE SYSTEM</h1>
<p>To establish rigorous engineering accountability and prevent scope creep, system capabilities are explicitly partitioned across four operational dimensions:</p>
<h2>3.1 Current Planned Scope</h2>
<ul>
  <li><strong>Authentication & Workspace:</strong> User authentication, secure session handling, and personal workspace isolation.</li>
  <li><strong>Multi-Modal Ingestion:</strong> Client-side validation and multipart upload of lecture audio/video files and presentation slides.</li>
  <li><strong>Processing Orchestration:</strong> Asynchronous job dispatching, progress tracking across processing stages, and failure notification.</li>
  <li><strong>Multilingual ASR:</strong> Multi-dialect speech recognition supporting Bengali, English, and code-switched Banglish with millisecond timestamps.</li>
  <li><strong>Slide Alignment:</strong> Temporal and visual-textual alignment associating transcript intervals with individual presentation slides.</li>
  <li><strong>Study Note Synthesis:</strong> AI-powered extraction of comprehensive summaries, core concepts, formal definitions, and practical examples.</li>
  <li><strong>Search & Retrieval:</strong> Full-text keyword and metadata searching across processed lecture transcripts and note archives.</li>
  <li><strong>PDF Documentation Export:</strong> Standardized academic PDF generation for offline study guide distribution.</li>
</ul>

<h2>3.2 Scope of Existing Frontend Prototype</h2>
<p>
The project currently features a functioning, interactive eight-screen React prototype that establishes the visual hierarchy, navigational structure, and user interaction patterns. The eight screens encompass: (1) Welcome / Login, (2) Student Dashboard, (3) Add / Upload Lecture, (4) Lecture Processing, (5) Lecture Analysis Overview, (6) Multilingual Transcript + Slide Match, (7) AI-Generated Study Notes, and (8) Search & Review Lecture. These screens demonstrate the intended user experience but operate with simulated local state; they do not possess live backend connections.
</p>

<h2>3.3 Proposed Backend and Infrastructure Scope</h2>
<p>
The backend services represent proposed engineering requirements to be constructed during subsequent implementation phases. These include: relational PostgreSQL database schemas for persistence; Amazon S3 or Supabase Storage compatible object stores for heavy media files; Redis-backed Celery job queues for asynchronous audio extraction and transcoding (via FFmpeg); containerized Whisper-based ASR inference microservices; and an orchestrated LLM synthesis pipeline utilizing structured JSON prompting.
</p>

<h2>3.4 Out-of-Scope Capabilities and Future Enhancements</h2>
<p>
The following capabilities are explicitly declared out-of-scope for the current project release and are reserved for future academic cycles: direct integration with third-party Learning Management Systems (e.g., Google Classroom, Moodle, Canvas API); real-time live lecture streaming and live-captioning; multi-speaker voice biometric diarization (distinguishing student questions from instructor delivery); and automated quiz generation with grading integration.
</p>

<h1>4.0 STAKEHOLDERS AND USER CLASSES</h1>
<h2>4.1 Primary User: University Students</h2>
<p>
The primary user class consists of university students enrolled in undergraduate and graduate degree programs. These users possess standard digital literacy, access the web primarily via personal laptops and desktop computers (with occasional mobile browsing), and face acute time constraints during mid-semester and final examination periods. Their primary operational goals are rapid lecture comprehension, locating specific instructor explanations without listening to hours of recordings, and generating clean revision materials.
</p>
<h2>4.2 Specialized User Profiles and Operational Needs</h2>
<ul>
  <li><strong>1. Student Class Representatives (Power Users):</strong> Responsible for capturing high-quality classroom audio/video on behalf of their cohort, uploading materials promptly, and generating standardized study guides for class distribution. Needs: Bulk upload capabilities, fast processing, and high-fidelity PDF exports.</li>
  <li><strong>2. Multilingual & ESL Learners:</strong> Students who struggle with English technical jargon or rapid instructor code-switching. Needs: Accurate Bengali script and Banglish transcription, clear vocabulary definitions, and split-screen visual slide synchronization.</li>
  <li><strong>3. Auditory Accommodation Learners:</strong> Students who cannot effectively rely on oral lectures and require structured text transcripts and visual slide alignment for equitable learning. Needs: High-contrast typography, keyboard navigation, and accurate text representations.</li>
</ul>
<p>
Secondary stakeholders include Academic Course Instructors (who require assurances regarding intellectual property and recording confidentiality) and System Administrators (who oversee compute quotas, server storage, and API budget allocations).
</p>
""")

    # Section 5.0 Functional Requirements
    parts.append("""
<div class="page-break"></div>
<h1>5.0 FUNCTIONAL REQUIREMENTS SPECIFICATION (FR-001 TO FR-046)</h1>
<h2>5.1 Functional Requirements Taxonomy</h2>
<p>
The functional requirements define the mandatory behavioral capabilities that ClassMate AI must execute. Each requirement is assigned a permanent, unique identifier (FR-001 through FR-046) and categorized across fourteen functional domains. All statements use standard 'The system shall...' syntax and incorporate verifiable acceptance criteria.
</p>
<h2>5.2 Master Functional Requirements Table</h2>
<p class="table-caption">Table 5.1: Master Functional Requirements Specification (FR-001 to FR-046)</p>
<table>
  <thead>
    <tr>
      <th style="width: 10%;">Req ID</th>
      <th style="width: 32%;">Requirement Description</th>
      <th style="width: 12%;">Priority</th>
      <th style="width: 18%;">Source / Rationale</th>
      <th style="width: 28%;">Acceptance Criteria</th>
    </tr>
  </thead>
  <tbody>
""")
    for r in fr_data:
        parts.append(f"""    <tr>
      <td><strong>{r[0]}</strong></td>
      <td>{r[1]}</td>
      <td>{r[2]}</td>
      <td>{r[3]}</td>
      <td>{r[4]}</td>
    </tr>
""")
    parts.append("""  </tbody>
</table>
""")

    # Section 6.0 Non-Functional Requirements
    parts.append("""
<div class="page-break"></div>
<h1>6.0 NON-FUNCTIONAL REQUIREMENTS SPECIFICATION (NFR-001 TO NFR-022)</h1>
<h2>6.1 Quality Attributes and Standards</h2>
<p>
Non-functional requirements specify the operational quality standards, performance ceilings, architectural safeguards, and usability criteria that govern ClassMate AI. Each requirement is assigned a unique identifier (NFR-001 through NFR-022) and mapped across ten standard software quality dimensions. In accordance with academic engineering standards, unrealistic promises are strictly rejected in favor of empirical, verifiable benchmarks.
</p>
<h2>6.2 Master Non-Functional Requirements Table</h2>
<p class="table-caption">Table 6.1: Master Non-Functional Requirements Specification (NFR-001 to NFR-022)</p>
<table>
  <thead>
    <tr>
      <th style="width: 11%;">NFR ID</th>
      <th style="width: 19%;">Quality Dimension</th>
      <th style="width: 32%;">Requirement Description</th>
      <th style="width: 12%;">Priority</th>
      <th style="width: 26%;">Verification Standard</th>
    </tr>
  </thead>
  <tbody>
""")
    for r in nfr_data:
        parts.append(f"""    <tr>
      <td><strong>{r[0]}</strong></td>
      <td>{r[1]}</td>
      <td>{r[2]}</td>
      <td>{r[3]}</td>
      <td>{r[4]}</td>
    </tr>
""")
    parts.append("""  </tbody>
</table>
""")

    # Section 7.0 Use Case Analysis
    parts.append("""
<div class="page-break"></div>
<h1>7.0 USE CASE ANALYSIS (UC-01 TO UC-07)</h1>
<p>
Use case analysis establishes the operational behavior of ClassMate AI by modeling user-system interactions. Seven primary use cases encompassing the complete student workflow are formalized below in structured academic tabular specifications.
</p>
""")
    for uc in use_cases:
        parts.append(f"""
<h2>{uc['id']}: {uc['name']}</h2>
<p><strong>Description:</strong> {uc['desc']}</p>
<p><strong>Primary Actor:</strong> {uc['actor']}</p>
<p><strong>Preconditions:</strong> {uc['pre']}</p>
<p><strong>Trigger:</strong> {uc['trigger']}</p>
<p><strong>Main Success Scenario:</strong></p>
<ul>
""")
        for s in uc['main']:
            parts.append(f"  <li>{s}</li>\n")
        parts.append("""</ul>
<p><strong>Alternative Flows and Exception Handlers:</strong></p>
<ul>
""")
        for s in uc['alt']:
            parts.append(f"  <li>{s}</li>\n")
        parts.append(f"""</ul>
<p><strong>Postconditions:</strong> {uc['post']}</p>
<p><strong>Related Functional Requirements:</strong> {uc['fr']}</p>
""")

    # Section 8.0 System Models
    parts.append("""
<div class="page-break"></div>
<h1>8.0 SYSTEM MODELS AND ARCHITECTURAL DIAGRAMS</h1>
<p>
System models provide rigorous visual abstractions of the ClassMate AI operational architecture, behavioral workflows, and data structures. In compliance with formal academic engineering standards, diagrams are presented using clean, structured typographic models designed for clarity and print reproducibility.
</p>

<h2>8.1 Use Case Model</h2>
<p>Figure 8.1 models the structural relationships between the primary actor (University Student), supporting external AI services, and the seven core system use cases.</p>
<pre>
+-----------------------------------------------------------------------------------------+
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
|            v &lt;&lt;invokes asynchronous pipeline&gt;&gt;                                          |
|       +-------------------------------------------------------------------------+       |
|       | UC-03: Process Lecture & Generate Multilingual ASR Transcript           |       |
|       +-------------------------------------------------------------------------+       |
|            |                                                    |                       |
|            v &lt;&lt;includes&gt;&gt;                                       v &lt;&lt;includes&gt;&gt;          |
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
|            v &lt;&lt;optional&gt;&gt;                                                               |
|       +-------------------------------------------------------------------------+       |
|       | UC-07: Export Formatted Study Notes to Standardized Print-Ready PDF     |       |
|       +-------------------------------------------------------------------------+       |
+-----------------------------------------------------------------------------------------+
       ^                                                                ^
       |                                                                |
+------------------+                                            +------------------+
|    &lt;&lt;Actor&gt;&gt;     |                                            |    &lt;&lt;Service&gt;&gt;   |
|     STUDENT      |                                            |  EXTERNAL ASR /  |
|  (Primary User)  |                                            |     LLM APIs     |
+------------------+                                            +------------------+
Figure 8.1: Formal Use Case Model Diagram for ClassMate AI
</pre>

<h2>8.2 End-to-End System Workflow Pipeline</h2>
<p>Figure 8.2 illustrates the end-to-end operational pipeline from initial media ingestion through speech recognition, multi-modal slide synchronization, natural language summarization, and final student consumption.</p>
<pre>
[Client: Screen 3]          [Worker: Ingestion]          [Engine: ASR]           [Worker: Sync & LLM]        [Client: Screens 6 & 7]
  Student Uploads               Audio Extraction           Speech Recognition      Slide OCR & LLM Analysis     Student Review & Export
+-----------------+           +------------------+       +------------------+    +-----------------------+    +-----------------------+
|  Dropzone 1:    |           |                  |       |                  |    |                       |    |                       |
|  Audio / Video  | --------&gt; |  FFmpeg extracts | ----&gt; | Whisper Engine   | -&gt; | OCR extracts text     | -&gt; | Screen 6:             |
|  (MP3/MP4/WAV)  |           |  16kHz mono WAV  |       | generates Bangla |    | from slides;          |    | Split Transcript      |
|                 |           |  audio stream    |       | /English/Banglish|    | heuristic aligns time |    | & Slide Match View    |
|  Dropzone 2:    |           +------------------+       | segments + time  |    | intervals to slides   |    +-----------------------+
|  Slide Deck     |                                      +------------------+    +-----------------------+                |
|  (PDF / PPTX)   |                                                |                         |                            v
|                 |                                                |                         v                +-----------------------+
|  Metadata:      |                                                |             +-----------------------+    | Screen 7:             |
|  Course, Topic, |                                                +-----------&gt; | LLM Synthesizes Notes:| -&gt; | Categorized Notes     |
|  Language Pref  |                                                              | Overview, Concepts,   |    | (Overview, Concepts,  |
+-----------------+                                                              | Definitions, Examples |    | Definitions, Examples)|
                                                                                 +-----------------------+    +-----------------------+
                                                                                                                          |
                                                                                                                          v
                                                                                                              +-----------------------+
                                                                                                              | Screen 7 Export:      |
                                                                                                              | Print-Ready PDF Guide |
                                                                                                              +-----------------------+
Figure 8.2: End-to-End Asynchronous Data Processing Pipeline Workflow
</pre>

<h2>8.3 Level 0 System Context Diagram</h2>
<p>Figure 8.3 models the Level 0 data flow context diagram, defining system boundaries and data interactions between external entities and ClassMate AI.</p>
<pre>
                                  +------------------------------------+
                                  |     Object Media Store / Disk      |
                                  |   (Encrypted Audio, Video, Slides) |
                                  +------------------------------------+
                                           ^                  |
                          Raw Media Upload |                  | Read Extracted Audio
                                           |                  v
+------------------+              +------------------------------------+              +-------------------+
|                  |  Credentials |                                    |  Audio Feed  |                   |
|                  | -----------&gt; |                                    | -----------&gt; | Multilingual ASR  |
|                  |  Media/Slide |                                    | &lt;----------- | Inference Service |
|                  | -----------&gt; |                                    |  Transcripts |                   |
|     STUDENT      |              |            CLASSMATE AI            |              +-------------------+
|  (Primary User)  |  Notes / PDF |         PROCESSING SYSTEM          |
|                  | &lt;----------- |                                    |  Transcript  +-------------------+
|                  |  Search Hits |                                    | -----------&gt; |                   |
|                  | &lt;----------- |                                    | &lt;----------- |  LLM Note Engine  |
+------------------+              +------------------------------------+  JSON Notes  |    (AI Service)   |
                                           ^                  |                       +-------------------+
                          Persist Metadata |                  | Query Records
                                           |                  v
                                  +------------------------------------+
                                  |      Relational Database Store     |
                                  | (Users, Transcripts, Notes, Slugs) |
                                  +------------------------------------+
Figure 8.3: Level 0 Context Diagram (DFD Level 0) for ClassMate AI
</pre>

<h2>8.4 Conceptual Data Model (Entity-Relationship)</h2>
<p>Figure 8.4 illustrates the conceptual entity-relationship model, highlighting multi-tenant isolation, 1-to-many parent-child associations, and temporal segment-to-slide linkages.</p>
<pre>
+-----------------------+          1:N          +-----------------------+
|         USER          | --------------------&gt; |        LECTURE        |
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
        |         SLIDE         | &lt;---  |  TRANSCRIPT_SEGMENT   |  |      STUDY_NOTE       |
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
Figure 8.4: Conceptual Entity-Relationship Data Model Diagram
</pre>
""")

    # Section 9.0 Data Requirements
    parts.append("""
<div class="page-break"></div>
<h1>9.0 DATA REQUIREMENTS AND DATA DICTIONARY</h1>
<h2>9.1 Entity Definitions and Data Dictionary</h2>
<p class="table-caption">Table 9.1: Data Dictionary and Entity Relationship Specification</p>
<table>
  <thead>
    <tr>
      <th style="width: 14%;">Entity Name</th>
      <th style="width: 18%;">Description</th>
      <th style="width: 32%;">Core Attributes & Types</th>
      <th style="width: 18%;">Structural Relationships</th>
      <th style="width: 18%;">Privacy / Integrity Rules</th>
    </tr>
  </thead>
  <tbody>
""")
    for r in data_dict:
        parts.append(f"""    <tr>
      <td><strong>{r[0]}</strong></td>
      <td>{r[1]}</td>
      <td><code>{r[2]}</code></td>
      <td>{r[3]}</td>
      <td>{r[4]}</td>
    </tr>
""")
    parts.append("""  </tbody>
</table>

<h2>9.2 Data Lifecycle and Privacy Constraints</h2>
<p>
Referential integrity is maintained through foreign key constraints with ON DELETE CASCADE applied to lecture child entities (Uploaded_File, Slide, Transcript_Segment, Study_Note). When a student confirms deletion of a lecture from the dashboard, all associated transcript segments, slide images, notes, and raw media files are permanently expunged from the database and object storage, ensuring total compliance with data privacy mandates.
</p>
""")

    # Section 10.0 External Interfaces & Prototype Walkthrough
    parts.append("""
<div class="page-break"></div>
<h1>10.0 EXTERNAL INTERFACE REQUIREMENTS</h1>
<h2>10.1 User Interface Prototype Walkthrough (Screens 1 to 8)</h2>
<p>The ClassMate AI user experience is established by eight high-fidelity React frontend screens:</p>
<ul>
  <li><strong>Screen 1: Welcome / Login Screen:</strong> Serves as the initial entry portal. Features clean branding, email and password input fields, real-time client-side form validation, password visibility toggling, and 'Sign In' / 'Register' action buttons.</li>
  <li><strong>Screen 2: Student Dashboard:</strong> The central workspace hub. Renders summary statistics (Total Lectures, Hours Processed, Notes Created), recent lecture cards with visual status badges ('Completed', 'Processing', 'Failed'), and primary navigation buttons ('Upload New Lecture', 'Search Archives').</li>
  <li><strong>Screen 3: Add / Upload Lecture Screen:</strong> Ingestion portal. Features dual drag-and-drop dropzones: one for audio/video media (MP3/MP4/WAV) and one for slide decks (PDF/PPTX). Includes metadata inputs for Course Code, Topic Title, Date, and language selection ('Multilingual Bangla/English').</li>
  <li><strong>Screen 4: Lecture Processing Screen:</strong> Live operational monitor. Displays five animated sequential progress stages: (1) Uploading Files, (2) Audio Extraction, (3) Multilingual Speech Recognition, (4) Slide OCR & Alignment, and (5) AI Study Note Generation, with error recovery prompts.</li>
  <li><strong>Screen 5: Lecture Analysis Overview Screen:</strong> Post-processing executive dashboard. Displays high-level lecture metrics: overall topic summary, detected duration, word count, audio fidelity score, and direct navigation links to the transcript viewer (Screen 6) and study notes (Screen 7).</li>
  <li><strong>Screen 6: Multilingual Transcript + Slide Match Screen:</strong> Core multi-modal workspace. Features a balanced split-view layout. The left pane provides an interactive HTML5 audio player and scrollable time-stamped transcript segments with language confidence badges. The right pane displays the synchronized presentation slide image with manual override controls.</li>
  <li><strong>Screen 7: AI-Generated Study Notes Screen:</strong> Educational synthesis portal. Organizes notes into five tabbed categories: (1) Executive Overview, (2) Key Concepts, (3) Terminology & Definitions, (4) Practical Examples, and (5) Exam Points. Features 'Copy to Clipboard' and 'Download PDF' buttons.</li>
  <li><strong>Screen 8: Search & Review Lecture Screen:</strong> Archive retrieval interface. Provides a prominent keyword search query bar, multi-attribute filter sidebar (Course Code, Date Range, Tag), and result cards displaying matching lecture titles and highlighted transcript/note excerpts.</li>
</ul>

<h2>10.2 Hardware and Device Interfaces</h2>
<p>
<strong>Client Hardware:</strong> Optimized for standard personal computers, laptops, and tablets. Minimum client requirements comprise a dual-core 1.8 GHz processor, 4 GB of RAM, a 1280x720 display, and standard audio playback hardware. <strong>Server Hardware:</strong> Processing workers require multi-core x86_64 CPU architectures (minimum 4 cores, 16 GB RAM) with GPU acceleration (e.g., NVIDIA T4 / A10G) recommended for low-latency Whisper and FFmpeg execution.
</p>

<h2>10.3 Software Interfaces</h2>
<p>
<strong>Client Software:</strong> Fully compatible with any modern ECMAScript 2022+ compliant web browser (Chrome 100+, Firefox 98+, Safari 15+, Edge 100+). <strong>Server Software:</strong> Containerized Python 3.11+ runtime, Node.js v20+ for React SSR/bundling, PostgreSQL 15+ database engine, Redis 7+ for task queues, and FFmpeg 6.0+ for media transcoding.
</p>

<h2>10.4 Communications Interfaces</h2>
<p>
All client-server communications occur over HTTPS utilizing TLS 1.3 encryption on standard TCP port 443. Data exchange utilizes RESTful JSON payloads for CRUD operations and Server-Sent Events (SSE) or WebSockets for real-time progress streaming on Screen 4.
</p>

<h1>11.0 BUSINESS RULES</h1>
<ul>
  <li><strong>BR-01: Tenant and User Isolation:</strong> A student user may only view, process, search, or export lecture materials associated with their own authenticated account. Cross-tenant data leakage is strictly prohibited.</li>
  <li><strong>BR-02: Strict File Validation and Rejection:</strong> Any uploaded file that fails format validation, exceeds size quotas (500 MB video, 100 MB audio), or fails cryptographic integrity checks must be immediately rejected with an explicit client notification.</li>
  <li><strong>BR-03: Material Retention and Deletion Confirmation:</strong> Uploaded lecture media, slide images, and generated notes shall remain in the user's private library indefinitely until the user explicitly requests deletion, which requires positive dialog confirmation.</li>
  <li><strong>BR-04: AI Transparency and User Review:</strong> All summaries, concepts, definitions, and transcripts produced by machine learning pipelines must be explicitly labeled as 'AI-Generated Content' to maintain academic integrity and encourage student critical review.</li>
  <li><strong>BR-05: Slide Synchronization Dependency:</strong> Automated slide-to-transcript temporal alignment shall only execute if a valid slide presentation file (PDF/PPTX) is supplied; in the absence of slides, the system must provide clean fallback discussion placeholders.</li>
  <li><strong>BR-06: Export Availability Condition:</strong> PDF export functionality shall remain disabled until study note synthesis has completed successfully and valid content is persisted in the database.</li>
</ul>

<h1>12.0 TECHNICAL AND ENVIRONMENTAL CONSTRAINTS</h1>
<ul>
  <li><strong>1. React Frontend Prototype Baseline:</strong> The existing eight-screen React component hierarchy, visual layout tokens, and navigation routes form the mandatory baseline for client-side development.</li>
  <li><strong>2. Unimplemented Backend Infrastructure:</strong> The backend database schemas, asynchronous Celery workers, and API controllers are currently unimplemented and must be developed from architectural specifications.</li>
  <li><strong>3. AI Model API Dependency:</strong> The system relies heavily on third-party speech recognition (Whisper) and language processing (LLM) APIs, subjecting processing latency and operational costs to external quota limits.</li>
  <li><strong>4. Linguistic Complexity of Code-Switching:</strong> Speech delivered in conversational Banglish exhibits extreme phonetic variability and non-standardized spellings, constraining transcription accuracy compared to formal monolingual English.</li>
  <li><strong>5. File Size and Bandwidth Quotas:</strong> Server disk space and student upload network bandwidth necessitate strict file size ceilings (500 MB video, 100 MB audio, 50 MB slides).</li>
  <li><strong>6. Exclusion of External LMS Integration:</strong> Direct synchronization with Google Classroom, Canvas, or Moodle is explicitly excluded from the current release scope.</li>
</ul>

<h1>13.0 ENGINEERING ASSUMPTIONS AND DEPENDENCIES</h1>
<p>
<strong>Assumptions:</strong> (1) Students have obtained verbal or institutional permission from course lecturers to record classroom audio/video for personal study. (2) Uploaded recordings possess sufficient acoustic clarity that speech is intelligible to human listeners. (3) Presentation slide decks correspond chronologically to the lecture recording. (4) Student devices possess modern web browsers with active Internet connections.
</p>
<p>
<strong>Dependencies:</strong> (1) Availability of FFmpeg media processing binaries on server worker nodes. (2) Stable cloud or local hosting infrastructure for PostgreSQL and Redis. (3) Continuous availability and API quota allocations for Whisper speech recognition and LLM inference endpoints. (4) System fonts supporting Bengali Unicode script rendering during PDF compilation.
</p>
""")

    # Section 14.0 MoSCoW Prioritization
    parts.append("""
<div class="page-break"></div>
<h1>14.0 REQUIREMENTS PRIORITIZATION (MOSCOW SUMMARY)</h1>
<p>Table 14.1 summarizes the allocation of all 46 functional requirements and 22 non-functional requirements across the MoSCoW framework.</p>
<p class="table-caption">Table 14.1: MoSCoW Prioritization Summary Table</p>
<table>
  <thead>
    <tr>
      <th style="width: 20%;">MoSCoW Category</th>
      <th style="width: 35%;">Allocated Requirement IDs</th>
      <th style="width: 45%;">Engineering Justification</th>
    </tr>
  </thead>
  <tbody>
""")
    for r in moscow_data:
        parts.append(f"""    <tr>
      <td><strong>{r[0]}</strong></td>
      <td>{r[1].replace(chr(10), '<br>')}</td>
      <td>{r[2]}</td>
    </tr>
""")
    parts.append("""  </tbody>
</table>
""")

    # Section 15.0 RTM
    parts.append("""
<div class="page-break"></div>
<h1>15.0 REQUIREMENTS TRACEABILITY MATRIX (RTM)</h1>
<p>The Requirements Traceability Matrix (Table 15.1) establishes complete bidirectional mapping between elicited user needs, operational use cases, functional requirement IDs (FR-001 to FR-046), and verification methods.</p>
<p class="table-caption">Table 15.1: Requirements Traceability Matrix (FR-001 to FR-046)</p>
<table>
  <thead>
    <tr>
      <th style="width: 11%;">Req ID</th>
      <th style="width: 24%;">Primary Use Case</th>
      <th style="width: 42%;">Target User / Stakeholder Need</th>
      <th style="width: 23%;">Verification Method</th>
    </tr>
  </thead>
  <tbody>
""")
    for r in rtm_data:
        parts.append(f"""    <tr>
      <td><strong>{r[0]}</strong></td>
      <td>{r[1]}</td>
      <td>{r[2]}</td>
      <td>{r[3]}</td>
    </tr>
""")
    parts.append("""  </tbody>
</table>
""")

    # Section 16.0 Verification Strategy
    parts.append("""
<div class="page-break"></div>
<h1>16.0 ACCEPTANCE AND VERIFICATION STRATEGY</h1>
<h2>16.1 Verification Methodology</h2>
<p>
Requirements verification ensures that the implemented software complies with every specified functional and non-functional criterion. The verification methodology integrates unit testing (Pytest/Jest), API integration testing, automated end-to-end browser walkthroughs, security vulnerability scanning, and bilingual speech transcription benchmark evaluations.
</p>
<h2>16.2 Sample Verification Test Cases (TC-01 to TC-08)</h2>
<p class="table-caption">Table 16.1: Formal Sample Verification Test Cases (TC-01 to TC-08)</p>
<table>
  <thead>
    <tr>
      <th style="width: 8%;">Test ID</th>
      <th style="width: 18%;">Test Category</th>
      <th style="width: 15%;">Target Reqs</th>
      <th style="width: 18%;">Preconditions</th>
      <th style="width: 20%;">Test Input / Action</th>
      <th style="width: 21%;">Expected Verifiable Outcome</th>
    </tr>
  </thead>
  <tbody>
""")
    for r in test_cases:
        parts.append(f"""    <tr>
      <td><strong>{r[0]}</strong></td>
      <td>{r[1]}</td>
      <td>{r[2].replace(chr(10), '<br>')}</td>
      <td>{r[3]}</td>
      <td>{r[4]}</td>
      <td>{r[5]}</td>
    </tr>
""")
    parts.append("""  </tbody>
</table>
""")

    # Section 17.0 Open Issues & 18.0 Conclusion
    parts.append("""
<div class="page-break"></div>
<h1>17.0 OPEN ISSUES AND IMPLEMENTATION RISKS</h1>
<p>Prior to finalizing backend implementation, five architectural decisions and technical open issues must be formally resolved:</p>
<ul>
  <li><strong>1. Self-Hosted vs. Cloud ASR Engine Trade-off:</strong> Evaluating whether local self-hosted Whisper microservices or managed cloud APIs (e.g., OpenAI Whisper API / Groq) best balance transcription latency, Banglish accuracy, and recurring operating costs.</li>
  <li><strong>2. Banglish Orthographic Normalization Policy:</strong> Establishing whether colloquial Banglish phrases should be standardized into authentic Bengali Unicode script ('আমরা এখন...') or maintained in English phonetic transliteration ('Amra ekhon...').</li>
  <li><strong>3. Media Storage Lifecycle and Quota Tiering:</strong> Finalizing per-student storage allocation quotas (e.g., 5 GB default) and automated archival policies for raw video files following note synthesis.</li>
  <li><strong>4. Client-Side vs. Server-Side PDF Compilation:</strong> Determining whether client-side (e.g., jsPDF/html2pdf) or server-side (e.g., Puppeteer/WeasyPrint) rendering provides the most consistent, reproducible PDF document formatting.</li>
  <li><strong>5. Institutional Single Sign-On (SSO) Integration:</strong> Selecting between native email/password authentication or integrating institutional Single Sign-On (Google Workspace / Microsoft 365 OAuth2).</li>
</ul>

<h1>18.0 CONCLUSION</h1>
<p>
This Requirements Analysis Document delivers a complete, formal, and academically rigorous specification for ClassMate AI — A Multilingual AI Lecture Assistant for Intelligent Lecture Analysis and Study Notes. By bridging user needs elicited through empirical discovery with formal software engineering specifications, this document establishes a verifiable foundation for system architecture, database design, backend implementation, and quality verification.
</p>
<p>
Encompassing 46 uniquely identified functional requirements, 22 quantifiable non-functional constraints, seven detailed operational use cases, clean architectural diagrams, a complete data dictionary, business rules, MoSCoW priorities, and a bidirectional traceability matrix, this document eliminates ambiguity and guarantees engineering accountability. Supported by concrete sample acceptance test cases and proactive risk analysis, ClassMate AI is fully specified to transform multi-modal classroom lectures into structured, searchable, and accessible educational assets.
</p>

</body>
</html>
""")

    full_html = "".join(parts)
    os.makedirs(os.path.dirname(target_path), exist_ok=True)
    with open(target_path, 'w', encoding='utf-8') as f:
        f.write(full_html)
    print(f"Generated Analysis HTML: {target_path}")

if __name__ == "__main__":
    out_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "documentation"))
    html_file = os.path.join(out_dir, "ClassMate_AI_Requirements_Analysis_print.html")
    generate_analysis_html(html_file)
