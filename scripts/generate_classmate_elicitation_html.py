"""
Generate clean, academic print-ready HTML for ClassMate AI Requirements Elicitation Document.
"""

import os

html_content = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Requirements Elicitation Document for ClassMate AI</title>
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
    margin-bottom: 4pt;
    font-size: 10.5pt;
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
    font-size: 9.5pt;
    page-break-inside: avoid;
  }
  th, td {
    border: 1px solid #000;
    padding: 5pt 6pt;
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
  .note {
    font-style: italic;
    font-size: 9.5pt;
    margin-top: 3pt;
    margin-bottom: 8pt;
  }
</style>
</head>
<body>

<!-- TITLE PAGE -->
<div class="title-page">
  <div class="inst">[Institution / University Name]</div>
  <div class="dept">[Department of Computer Science and Engineering]<br>[Course Name / Code: Software Engineering / Requirements Engineering]</div>

  <div class="doc-title">REQUIREMENTS ELICITATION DOCUMENT</div>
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

<!-- TABLE OF CONTENTS -->
<div class="page-break"></div>
<h1>TABLE OF CONTENTS</h1>
<div class="toc-row"><span class="toc-title">1.0 Introduction</span><span class="toc-dots"></span><span class="toc-page">3</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">1.1 Purpose of Requirements Elicitation</span><span class="toc-dots"></span><span class="toc-page">3</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">1.2 Importance for ClassMate AI</span><span class="toc-dots"></span><span class="toc-page">3</span></div>
<div class="toc-row"><span class="toc-title">2.0 Project Overview</span><span class="toc-dots"></span><span class="toc-page">3</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">2.1 Problem Statement and Educational Context</span><span class="toc-dots"></span><span class="toc-page">3</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">2.2 Intended User Community</span><span class="toc-dots"></span><span class="toc-page">4</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">2.3 Project Objectives and Target Capabilities</span><span class="toc-dots"></span><span class="toc-page">4</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">2.4 Prototype Baseline vs. Proposed Backend Architecture</span><span class="toc-dots"></span><span class="toc-page">4</span></div>
<div class="toc-row"><span class="toc-title">3.0 Requirements Elicitation Objectives</span><span class="toc-dots"></span><span class="toc-page">5</span></div>
<div class="toc-row"><span class="toc-title">4.0 Stakeholder Identification and Analysis</span><span class="toc-dots"></span><span class="toc-page">5</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">4.1 Stakeholder Profiles and Organizational Roles</span><span class="toc-dots"></span><span class="toc-page">5</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">4.2 Stakeholder Matrix (Table 4.1)</span><span class="toc-dots"></span><span class="toc-page">6</span></div>
<div class="toc-row"><span class="toc-title">5.0 Requirements Elicitation Approach Selection Process</span><span class="toc-dots"></span><span class="toc-page">7</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">5.1 Selection Criteria Definition</span><span class="toc-dots"></span><span class="toc-page">7</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">5.2 Candidate Elicitation Techniques Considered</span><span class="toc-dots"></span><span class="toc-page">7</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">5.3 Comparative Evaluation Matrix (Table 5.1)</span><span class="toc-dots"></span><span class="toc-page">8</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">5.4 Selected Triangulated Elicitation Approach</span><span class="toc-dots"></span><span class="toc-page">9</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">5.5 Methodological Justification</span><span class="toc-dots"></span><span class="toc-page">10</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">5.6 Weighted Decision Matrix for Technique Selection (Table 5.2)</span><span class="toc-dots"></span><span class="toc-page">10</span></div>
<div class="toc-row"><span class="toc-title">6.0 Requirements Collection Plan</span><span class="toc-dots"></span><span class="toc-page">12</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">6.1 Operational Execution Strategy and Target Participants</span><span class="toc-dots"></span><span class="toc-page">12</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">6.2 Proposed Sample Sizes and Stratification</span><span class="toc-dots"></span><span class="toc-page">12</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">6.3 Information Capture and Traceability Protocol</span><span class="toc-dots"></span><span class="toc-page">13</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">6.4 Detailed Question Battery for Elicitation</span><span class="toc-dots"></span><span class="toc-page">13</span></div>
<div class="toc-row"><span class="toc-title">7.0 Requirement Classification Taxonomy</span><span class="toc-dots"></span><span class="toc-page">16</span></div>
<div class="toc-row"><span class="toc-title">8.0 Requirements Validation and Prioritization Strategy</span><span class="toc-dots"></span><span class="toc-page">17</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">8.1 Quality Criteria for Validation</span><span class="toc-dots"></span><span class="toc-page">17</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">8.2 Collaborative Review and Inspection Mechanisms</span><span class="toc-dots"></span><span class="toc-page">17</span></div>
<div class="toc-row" style="padding-left: 15pt;"><span class="toc-title">8.3 MoSCoW Prioritization Framework</span><span class="toc-dots"></span><span class="toc-page">17</span></div>
<div class="toc-row"><span class="toc-title">9.0 Ethical Considerations, Intellectual Property, and Privacy</span><span class="toc-dots"></span><span class="toc-page">18</span></div>
<div class="toc-row"><span class="toc-title">10.0 Risks and Limitations of the Elicitation Process</span><span class="toc-dots"></span><span class="toc-page">19</span></div>
<div class="toc-row"><span class="toc-title">11.0 Expected Deliverables</span><span class="toc-dots"></span><span class="toc-page">20</span></div>
<div class="toc-row"><span class="toc-title">12.0 Conclusion</span><span class="toc-dots"></span><span class="toc-page">20</span></div>

<!-- SECTION 1.0 -->
<div class="page-break"></div>
<h1>1.0 INTRODUCTION</h1>
<h2>1.1 Purpose of Requirements Elicitation</h2>
<p>
Requirements elicitation constitutes the foundational phase of software requirements engineering, dedicated to seeking, discovering, capturing, and elaborating the authentic needs, operational constraints, and qualitative expectations of system stakeholders. In software engineering practice, errors or omissions introduced during requirements discovery propagate into architectural design and system coding, becoming exponentially more expensive and difficult to rectify in late lifecycle phases. The objective of this Requirements Elicitation Document is to define a disciplined, systematic, and methodologically sound framework for identifying and gathering the requirements of ClassMate AI — A Multilingual AI Lecture Assistant for Intelligent Lecture Analysis and Study Notes.
</p>
<p>
Rather than presuming system features in isolation, this document details the selection criteria, comparative evaluation, and justification for candidate elicitation techniques, establishing an empirical collection protocol tailored to university academic environments. It defines structured question batteries, stakeholder engagement matrices, classification taxonomies, validation criteria, ethical guidelines, and risk mitigation pathways, thereby creating a reliable baseline for subsequent requirements analysis and system design.
</p>

<h2>1.2 Importance for ClassMate AI</h2>
<p>
ClassMate AI is not a conventional web portal or static content repository; it represents a specialized multi-modal educational software system operating at the intersection of automated speech recognition (ASR), computer vision for document and presentation slide parsing, and natural language processing (NLP) via large language models (LLMs). The project addresses a uniquely challenging socio-technical domain: higher education classroom environments where lectures are delivered in bilingual, diglossic, or code-switched dialects (specifically combining standard Bangla, English technical terminology, and colloquial 'Banglish' phonetics).
</p>
<p>In this context, requirements elicitation is critically important for the following reasons:</p>
<ul>
  <li><strong>Understanding Natural User Workflows:</strong> Higher education classrooms exhibit diverse instructional methodologies, variable audio acoustics, disparate slide design practices, and unstructured conversational cadences. Systematic elicitation is required to discover authentic student review behaviors rather than idealized assumptions.</li>
  <li><strong>Uncovering Code-Switching and Multilingual Realities:</strong> In many developing and bilingual educational systems (such as universities in Bangladesh), instruction rarely occurs in monolingual English or formal Bangla; instructors routinely switch languages within the same phrase. Elicitation must uncover the exact phonetic, grammatical, and cognitive patterns students rely on when interpreting code-switched transcripts.</li>
  <li><strong>Defining Multi-Modal Synchronization Parameters:</strong> Presentation slides vary from text-dense academic outlines to diagrammatic, mathematical, or image-centric visuals. Elicitation establishes the criteria students use to associate spoken segments with specific slides, preventing disjointed or erroneous alignments.</li>
  <li><strong>Balancing Summarization Fidelity with Granularity:</strong> Students possess varied note-taking preferences. While some demand concise executive bullet points, others require verbatim definitions, step-by-step mathematical derivations, or practical examples. Elicitation is necessary to discover the structural format and granular density required for actionable study notes.</li>
  <li><strong>Bridging Prototype Interfaces with Backend Feasibility:</strong> Because the project currently possesses an interactive eight-screen frontend React prototype, elicitation is essential to validate usability hypotheses, uncover workflow friction, identify missing navigational paths, and separate frontend interface prototypes from unimplemented backend infrastructure.</li>
</ul>

<!-- SECTION 2.0 -->
<h1>2.0 PROJECT OVERVIEW</h1>
<h2>2.1 Problem Statement and Educational Context</h2>
<p>
Modern university education relies heavily on oral lectures supported by digital presentation slides. However, undergraduate and graduate students encounter substantial cognitive friction during and after classroom sessions. Simultaneously listening to an instructor, processing conceptual explanations, reading visual slides, and taking written notes creates cognitive overload. When lectures are delivered in mixed linguistic registers—such as Bengali syntax interspersed with English technical nomenclature and colloquial Banglish phrasings—students frequently miss crucial definitions, mathematical nuances, or contextual examples.
</p>
<p>
Following a lecture, students commonly face fragmented study resources. Audio or video recordings, when captured, exist as monolithic, unindexed media files spanning one to two hours. Reviewing such recordings requires tedious manual scrubbing to locate specific explanations. Furthermore, lecture slides are distributed separately as static PDF or PowerPoint files, completely disconnected from the corresponding verbal context. Existing commercial transcription tools are predominantly tuned for monolingual English corporate meetings and fail catastrophically when encountering South Asian academic code-switching, specialized technical vocabulary, or classroom acoustic reverberation.
</p>

<h2>2.2 Intended User Community</h2>
<p>
The primary intended user community for ClassMate AI comprises undergraduate and graduate university students enrolled in STEM and humanities courses where lectures involve multi-modal instructional materials. Secondary user classes include student class representatives (who coordinate lecture archives), students with auditory or learning disabilities requiring text-based accommodations, and academic course instructors who seek structured records of their classroom deliveries. The system is designed to be accessible through standard desktop and laptop web browsers, accommodating students with variable network bandwidth and diverse computing hardware.
</p>

<h2>2.3 Project Objectives and Target Capabilities</h2>
<p>
ClassMate AI aims to bridge the gap between spoken classroom lectures and structured study resources by providing an end-to-end web-based software platform. The principal target capabilities of the system encompass:
</p>
<ul>
  <li><strong>Multi-Modal Ingestion:</strong> Secure uploading of lecture audio (MP3, WAV, M4A) and video (MP4, MKV, WebM) alongside presentation slide files (PDF, PPTX).</li>
  <li><strong>Multilingual Speech-to-Text Pipeline:</strong> Asynchronous transcription supporting Bengali, English, and mixed-language (Banglish) code-switching with exact segment timestamps.</li>
  <li><strong>Slide-Transcript Temporal Synchronization:</strong> Heuristic and visual-textual alignment linking spoken audio timestamps to specific presentation slide numbers.</li>
  <li><strong>AI-Assisted Study Note Synthesis:</strong> Multi-tier text generation synthesizing lecture materials into executive summaries, key concepts, formal definitions, illustrative examples, and exam review points.</li>
  <li><strong>Archive Search and Knowledge Retrieval:</strong> Comprehensive search interface enabling full-text keyword and semantic queries across processed transcripts and generated notes.</li>
  <li><strong>Print-Ready PDF Documentation Export:</strong> Client-side and server-side generation of standardized, print-ready PDF study guides for offline examination preparation.</li>
  <li><strong>Secure Academic Workspace:</strong> Personal dashboard providing lecture status monitoring, file validation, storage quotas, and private study space isolation.</li>
</ul>

<h2>2.4 Prototype Baseline vs. Proposed Backend Architecture</h2>
<p>
An essential distinction maintained throughout this requirements engineering process is the operational boundary between the existing user interface prototype and the planned backend infrastructure. The project currently possesses a functioning, high-fidelity React-based frontend prototype comprising eight core screens:
</p>
<ol>
  <li><strong>Welcome / Login Screen:</strong> Demonstrates user authentication forms, validation messages, and brand onboarding.</li>
  <li><strong>Student Dashboard:</strong> Displays aggregated study statistics, recent lecture cards, quick action buttons, and status indicators.</li>
  <li><strong>Add / Upload Lecture Screen:</strong> Presents dual drag-and-drop dropzones for media and slide files, metadata fields (Course Title, Topic, Date), and language preference selection.</li>
  <li><strong>Lecture Processing Screen:</strong> Visualizes multi-stage asynchronous processing stages (Upload -> Audio Extraction -> Speech Recognition -> Slide OCR -> Note Synthesis) with animated progress indicators.</li>
  <li><strong>Lecture Analysis Overview Screen:</strong> Provides a high-level summary dashboard displaying lecture metadata, processing duration, audio quality score, and direct navigation links to transcripts and notes.</li>
  <li><strong>Multilingual Transcript + Slide Match Screen:</strong> Features a split-view interactive interface displaying synchronized audio playback, time-stamped multilingual transcript segments, language confidence tags, and matched presentation slides.</li>
  <li><strong>AI-Generated Study Notes Screen:</strong> Presents organized study notes categorized into Overview, Key Concepts, Terminology & Definitions, Practical Examples, and Important Points, with interactive copy and download controls.</li>
  <li><strong>Search & Review Lecture Screen:</strong> Offers a unified search query bar, multi-attribute filtering (course, instructor, date, tag), and search result cards highlighting matching transcript snippets and note excerpts.</li>
</ol>
<p>
Crucially, the backend services—including PostgreSQL relational database schemas, object storage for large media, asynchronous Celery/Redis task queues, speech-to-text inference engines (e.g., Whisper-based multilingual models), and large language model orchestration pipelines—remain proposed architectural components. The elicitation process must therefore validate user interface assumptions against the realities of backend compute constraints, network bandwidth, and API latency.
</p>
<p>
<em>Note on External Integrations:</em> Direct integration with institutional Learning Management Systems (LMS) such as Google Classroom or Moodle is recognized as a valuable potential future enhancement; however, in accordance with project boundaries, LMS integration is explicitly designated as an out-of-scope future capability for the current lifecycle.
</p>

<!-- SECTION 3.0 -->
<h1>3.0 REQUIREMENTS ELICITATION OBJECTIVES</h1>
<p>
To ensure that the requirements discovery process remains focused, rigorous, and academically defensible, the elicitation team established five primary operational objectives:
</p>
<ul>
  <li><strong>Objective 1: Understand Student Study Habits and Pain Points:</strong> Investigate current student practices regarding lecture recording, note-taking, translation of English slides into Bengali, and post-lecture exam preparation to identify acute cognitive and logistical bottlenecks.</li>
  <li><strong>Objective 2: Identify and Elaborate Detailed Functional Requirements:</strong> Determine the precise inputs, interactive controls, data outputs, and navigational flows required across media upload, transcript review, slide synchronization, and note generation.</li>
  <li><strong>Objective 3: Establish Quality Expectations and Non-Functional Benchmarks:</strong> Establish verifiable benchmarks for transcription acceptable error rates, latency tolerances for long audio processing, responsive user interface render times, cross-browser compatibility, and data security.</li>
  <li><strong>Objective 4: Discover Technical Constraints and System Boundaries:</strong> Identify physical, architectural, and financial constraints, including maximum file upload sizes, supported audio/video codecs, server compute boundaries for local vs. cloud AI inference, and student device capabilities.</li>
  <li><strong>Objective 5: Resolve Ambiguities and Mitigate Operational Risks:</strong> Resolve critical ambiguities surrounding bilingual speech segmentation, phonetic Banglish rendering standards, fallback behaviors for misaligned slides, and user permissions regarding shared lecture materials.</li>
</ul>

<!-- SECTION 4.0 -->
<div class="page-break"></div>
<h1>4.0 STAKEHOLDER IDENTIFICATION AND ANALYSIS</h1>
<h2>4.1 Stakeholder Profiles and Organizational Roles</h2>
<p>
Stakeholder identification is vital to ensure that all individuals and entities influenced by or exercising influence over ClassMate AI are systematically consulted. In an academic software project, stakeholders span direct end users, engineering personnel, academic evaluators, and potential future administrative custodians.
</p>
<p>
The primary stakeholders are University Students, whose day-to-day study efficiency, comprehension of complex materials, and examination performance form the ultimate measure of system success. Secondary stakeholders include Student Class Representatives who bear the logistical burden of collecting, organizing, and distributing lecture recordings to peer groups. Course Lecturers represent indirect stakeholders whose instructional delivery constitutes the source media; their concerns revolve around intellectual property, recording consent, and academic integrity. The Project Development Team requires clear, unambiguous, and testable specifications to guide backend implementation. The Academic Supervisor and Evaluator ensures the project adheres to software engineering standards, academic rigor, and ethical research norms. Finally, Future LMS Administrators represent potential integration partners who prioritize authentication compatibility and network security.
</p>

<h2>4.2 Stakeholder Matrix</h2>
<p class="table-caption">Table 4.1: Stakeholder Identification and Analysis Matrix</p>
<table>
  <thead>
    <tr>
      <th style="width: 22%;">Stakeholder Group</th>
      <th style="width: 18%;">Organizational Role</th>
      <th style="width: 38%;">Core Needs and Expectations</th>
      <th style="width: 22%;">Involvement in Elicitation</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>University Students</strong><br>(Primary End Users)</td>
      <td>Direct Consumers & Daily Users</td>
      <td>Accurate multilingual transcription (Bangla/English/Banglish); synchronized slides; clear, concise study notes; keyword search across past lectures; PDF export.</td>
      <td>Primary participants in semi-structured interviews, online surveys, and prototype walkthrough sessions.</td>
    </tr>
    <tr>
      <td><strong>Student Class Representatives</strong><br>(Power Users)</td>
      <td>Lecture Archival & Distribution</td>
      <td>Efficient bulk upload of recordings; automated tagging by course and date; robust file format support; reliable sharing or export mechanisms.</td>
      <td>In-depth interviews regarding lecture file collection workflows, audio quality variations, and peer sharing habits.</td>
    </tr>
    <tr>
      <td><strong>Academic Course Instructors</strong><br>(Indirect Stakeholders)</td>
      <td>Content Creators & Domain Experts</td>
      <td>Protection of intellectual property; assurance that AI summaries do not distort academic principles; transparency in recording consent.</td>
      <td>Consultative interviews focusing on classroom delivery styles, slide usage patterns, and intellectual property concerns.</td>
    </tr>
    <tr>
      <td><strong>Project Development Team</strong><br>(Software Engineers)</td>
      <td>System Designers & Implementers</td>
      <td>Unambiguous functional and non-functional specifications; prioritized feature backlog; clearly bounded prototype vs. backend scope; technical feasibility.</td>
      <td>Active facilitators of elicitation; participants in internal architectural feasibility and brainstorming sessions.</td>
    </tr>
    <tr>
      <td><strong>Academic Supervisor / Evaluator</strong><br>(Project Overseer)</td>
      <td>Academic Governance & Quality Assurance</td>
      <td>Adherence to formal software engineering methodologies; verifiable acceptance criteria; academic rigor; ethical compliance in data handling.</td>
      <td>Regular milestone review meetings, methodology approval, and formal deliverables inspection.</td>
    </tr>
    <tr>
      <td><strong>Future LMS Administrators</strong><br>(Potential Future Stakeholder)</td>
      <td>Institutional IT Infrastructure Custodians</td>
      <td>Standardized API interfaces (e.g., LTI compliance); secure user authentication (OAuth2/SAML); data privacy compliance; bandwidth management.</td>
      <td>Document analysis of institutional LMS specifications; informal consultation regarding future interoperability.</td>
    </tr>
  </tbody>
</table>

<!-- SECTION 5.0 -->
<div class="page-break"></div>
<h1>5.0 REQUIREMENTS ELICITATION APPROACH SELECTION PROCESS</h1>
<p>
Selecting an appropriate requirements elicitation approach is a critical software engineering decision that directly determines the quality, completeness, and validity of the captured specifications. An ad-hoc or unmethodical approach risks capturing superficial opinions, overlooking technical constraints, or designing interfaces divorced from user workflows. This section documents the structured decision-making framework utilized to evaluate, select, and justify the elicitation approach for ClassMate AI.
</p>

<h2>5.1 Selection Criteria Definition</h2>
<p>
To systematically evaluate candidate elicitation techniques, six objective selection criteria were formulated based on established requirements engineering principles and the unique characteristics of the ClassMate AI project:
</p>
<ul>
  <li><strong>Criterion 1 (C1) — Suitability for Uncovering Student Study Needs:</strong> The degree to which a technique can probe nuanced cognitive study habits, post-lecture revision pain points, and specific challenges related to bilingual (Bangla/English/Banglish) comprehension.</li>
  <li><strong>Criterion 2 (C2) — Ability to Discover Functional and Non-Functional Requirements:</strong> The capacity of the technique to yield unambiguous, testable functional capabilities (e.g., exact upload limits, sync tolerances) and non-functional standards (e.g., processing latency, transcription confidence).</li>
  <li><strong>Criterion 3 (C3) — Resource Efficiency (Time, Cost, and Logistics):</strong> The feasibility of executing the technique within academic semester schedules, available developer working hours, and zero-dollar licensing/tooling budgets.</li>
  <li><strong>Criterion 4 (C4) — Ease of Feedback Collection and Participant Reach:</strong> The logistical practicality of recruiting participants, distributing elicitation instruments, and capturing representative feedback across diverse academic disciplines.</li>
  <li><strong>Criterion 5 (C5) — Suitability for Evaluating Existing Frontend Prototype:</strong> The technique's capability to leverage the existing eight-screen React prototype to elicit grounded, contextual user feedback on layout, navigation, and interaction design.</li>
  <li><strong>Criterion 6 (C6) — Ability to Identify Usability Issues, Edge Cases, and Missing Features:</strong> The effectiveness of the technique in exposing edge-case failures, unhandled exceptions, workflow dead-ends, confusing terminology, and missing architectural requirements.</li>
</ul>

<h2>5.2 Candidate Elicitation Techniques Considered</h2>
<p>
Six standard requirements elicitation techniques widely recognized in software engineering literature were identified as candidates for ClassMate AI: (1) Semi-Structured Interviews, (2) Questionnaires / Surveys, (3) Prototype Walkthroughs, (4) Document Analysis, (5) Direct Observation of Lecture-Review Practices, and (6) Brainstorming / Stakeholder Discussions.
</p>

<h2>5.3 Comparative Evaluation Matrix</h2>
<p class="table-caption">Table 5.1: Comparative Matrix of Considered Elicitation Techniques</p>
<table>
  <thead>
    <tr>
      <th style="width: 18%;">Elicitation Technique</th>
      <th style="width: 20%;">Primary Purpose</th>
      <th style="width: 22%;">Key Advantages</th>
      <th style="width: 22%;">Inherent Limitations</th>
      <th style="width: 18%;">Suitability for ClassMate AI</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Semi-Structured Interviews</strong></td>
      <td>Gather deep qualitative insights through conversational dialogue with flexible probing.</td>
      <td>Allows detailed exploration of personal study frustrations; captures linguistic nuances of Banglish speech; uncovers unstated user expectations.</td>
      <td>Time-intensive to conduct and transcribe; small participant sample size; potential interviewer bias.</td>
      <td><strong>High.</strong> Essential for understanding student cognitive processes during bilingual lecture review and note synthesis.</td>
    </tr>
    <tr>
      <td><strong>Questionnaires / Surveys</strong></td>
      <td>Collect broad quantitative data from a statistically significant cross-section of students.</td>
      <td>Rapid data collection; wide demographic reach; easily quantifiable metrics on file formats, device types, and feature demand; anonymous responses.</td>
      <td>Inflexible; cannot probe unexpected answers; risk of superficial responses or low response rates; difficult to capture deep UI workflows.</td>
      <td><strong>High.</strong> Vital for establishing statistical baselines regarding recording file sizes, formats, and feature prioritization.</td>
    </tr>
    <tr>
      <td><strong>Prototype Walkthroughs</strong></td>
      <td>Engage users in step-by-step interactive sessions using the 8-screen React prototype.</td>
      <td>Anchors discussions in concrete UI elements; exposes immediate layout and navigational flaws; bridges gap between conceptual desires and interface realities.</td>
      <td>Requires an operational prototype; users may mistake prototype for working backend; risk of focusing on visual aesthetics over backend rules.</td>
      <td><strong>Very High.</strong> Highly applicable given the existing 8-screen frontend; critical for validating screen workflows and information density.</td>
    </tr>
    <tr>
      <td><strong>Document Analysis</strong></td>
      <td>Inspect existing system documents, academic literature, and technical standards.</td>
      <td>Zero cost; immediately accessible; establishes theoretical grounding in speech recognition, NLP summarization, and PDF generation standards.</td>
      <td>Static and retrospective; does not reflect current user behavior; cannot discover novel student preferences.</td>
      <td><strong>Moderate-High.</strong> Indispensable for analyzing technical constraints (e.g., Whisper API capabilities, PDF specs) and prototype codebase.</td>
    </tr>
    <tr>
      <td><strong>Direct Observation of Study Practices</strong></td>
      <td>Observe students in real time as they record, listen to, and review lecture recordings.</td>
      <td>Captures authentic, unvarnished user behavior; reveals tacit habits students fail to report verbally in interviews.</td>
      <td>Extremely intrusive; highly time-consuming; artificial observer effect (Hawthorne effect); scheduling complexities during exam periods.</td>
      <td><strong>Low-Moderate.</strong> Impractical for broad deployment within university semester limits; limited to informal observational notes.</td>
    </tr>
    <tr>
      <td><strong>Brainstorming & Stakeholder Workshops</strong></td>
      <td>Facilitate open, collaborative ideation sessions among developers, supervisors, and students.</td>
      <td>Generates creative architectural solutions; fosters cross-functional alignment; rapidly resolves scoping ambiguities.</td>
      <td>Dominant personalities can bias outcomes; risk of uncontrolled scope creep; lacks empirical data verification.</td>
      <td><strong>Moderate.</strong> Highly valuable for internal developer-supervisor alignment on feasibility and architectural boundaries.</td>
    </tr>
  </tbody>
</table>

<h2>5.4 Selected Triangulated Elicitation Approach</h2>
<p>
Based on the comparative evaluation in Table 5.1, relying on any single elicitation technique introduces unacceptable methodological blind spots. Surveys yield breadth without depth; interviews provide depth without statistical validation; prototype walkthroughs validate interfaces but ignore architectural constraints; document analysis defines theoretical boundaries but ignores human factors. Therefore, a <strong>Triangulated Multi-Method Approach</strong> combining five complementary techniques is selected as the optimal methodology for ClassMate AI:
</p>
<ol>
  <li><strong>Document and Codebase Analysis:</strong> Systematic inspection of existing system documentation, academic papers on South Asian code-switched ASR, and the current React frontend codebase to establish technical and architectural baselines.</li>
  <li><strong>Interactive Prototype Walkthroughs:</strong> One-on-one interactive demonstration sessions with representative students navigating the eight existing React screens to discover usability bottlenecks, misleading terminology, and missing screen elements.</li>
  <li><strong>Semi-Structured Student Interviews:</strong> In-depth qualitative interviews with 15–20 diverse university students to investigate study habits, language switching nuances, cognitive pain points, and expectations for AI-generated study notes.</li>
  <li><strong>Structured Quantitative Surveys:</strong> Web-based questionnaire targeting 100–150 students across multiple academic faculties to gather broad statistical evidence on recording devices, media formats, storage habits, and feature priorities.</li>
  <li><strong>Technical Stakeholder Discussions:</strong> Iterative technical review sessions between the student engineering team and the project supervisor to evaluate API feasibility, processing latency, storage boundaries, and compliance with academic standards.</li>
</ol>

<h2>5.5 Methodological Justification</h2>
<p>The selected triangulated methodology is justified on four foundational software engineering principles:</p>
<p>
<strong>1. Requirement Completeness through Methodological Triangulation:</strong> Triangulation cross-verifies findings from multiple independent angles. When survey data indicates that 85% of students struggle to correlate slides with audio recordings, semi-structured interviews uncover the underlying reason (lecturers spend variable time on slides without verbal cues), and prototype walkthroughs test the proposed split-view solution. This ensures requirements are comprehensive, well-grounded, and resilient to individual bias.
</p>
<p>
<strong>2. Maximizing Prototype Investment:</strong> Because significant effort was invested in building the eight-screen React prototype, leveraging prototype walkthroughs directly grounds requirements in tangible user interactions. Rather than discussing abstract concepts like 'multi-modal alignment,' students interact directly with Screen 6 (Multilingual Transcript + Slide Match) and Screen 7 (AI Study Notes), immediately highlighting navigational friction or confusing visual cues.
</p>
<p>
<strong>3. Managing AI Expectations and Technical Feasibility:</strong> Students frequently hold unrealistic expectations regarding artificial intelligence, expecting flawless speech transcription from noisy, muffled phone recordings and instant generation of textbook-quality notes. Coupling user elicitation with document analysis and technical stakeholder workshops ensures that user desires are immediately calibrated against the realities of ASR word error rates, LLM context window limits, and asynchronous processing delays.
</p>
<p>
<strong>4. Resource and Schedule Efficiency:</strong> In an academic project constrained by semester milestones and zero budgets, this combined approach eliminates costly observational setups while maximizing qualitative and quantitative data capture within a realistic 3-to-4-week discovery window.
</p>

<h2>5.6 Weighted Decision Matrix for Technique Selection</h2>
<p>
To formally validate the decision process, a weighted multi-criteria decision matrix was constructed. Four plausible alternative elicitation strategies were evaluated across the six selection criteria defined in Section 5.1:
</p>
<p>
The scoring scale is defined as: 1 = Very Poor / Ineffective, 2 = Fair / Substantial Limitations, 3 = Moderate / Acceptable, 4 = Good / Effective, 5 = Excellent / Highly Effective. Criterion weights sum to exactly 1.00 (100%).
</p>

<p class="table-caption">Table 5.2: Weighted Decision Matrix for Elicitation Approaches</p>
<table>
  <thead>
    <tr>
      <th style="width: 28%;">Evaluation Criterion</th>
      <th style="width: 10%;">Weight</th>
      <th style="width: 15%;">Alt 1: Survey Only<br>(Raw / Wtd)</th>
      <th style="width: 15%;">Alt 2: Walkthrough + Chat<br>(Raw / Wtd)</th>
      <th style="width: 15%;">Alt 3: Interview + Survey<br>(Raw / Wtd)</th>
      <th style="width: 17%;">Alt 4: Triangulated (Selected)<br>(Raw / Wtd)</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>C1: Uncovering Student Study Needs</td>
      <td>0.20</td>
      <td>3 / 0.60</td>
      <td>3 / 0.60</td>
      <td>5 / 1.00</td>
      <td>5 / 1.00</td>
    </tr>
    <tr>
      <td>C2: Discovering Deep FR & NFR</td>
      <td>0.20</td>
      <td>2 / 0.40</td>
      <td>3 / 0.60</td>
      <td>4 / 0.80</td>
      <td>5 / 1.00</td>
    </tr>
    <tr>
      <td>C3: Resource & Schedule Efficiency</td>
      <td>0.15</td>
      <td>5 / 0.75</td>
      <td>4 / 0.60</td>
      <td>3 / 0.45</td>
      <td>4 / 0.60</td>
    </tr>
    <tr>
      <td>C4: Ease of Collection & Reach</td>
      <td>0.15</td>
      <td>5 / 0.75</td>
      <td>2 / 0.30</td>
      <td>4 / 0.60</td>
      <td>4 / 0.60</td>
    </tr>
    <tr>
      <td>C5: Prototype Evaluation Suitability</td>
      <td>0.15</td>
      <td>1 / 0.15</td>
      <td>5 / 0.75</td>
      <td>1 / 0.15</td>
      <td>5 / 0.75</td>
    </tr>
    <tr>
      <td>C6: Identifying Usability & Gaps</td>
      <td>0.15</td>
      <td>2 / 0.30</td>
      <td>4 / 0.60</td>
      <td>3 / 0.45</td>
      <td>5 / 0.75</td>
    </tr>
    <tr style="font-weight: bold; background-color: #f7f7f7;">
      <td>TOTAL WEIGHTED SCORE</td>
      <td>1.00</td>
      <td>2.95</td>
      <td>3.45</td>
      <td>3.45</td>
      <td>4.70</td>
    </tr>
    <tr style="font-weight: bold;">
      <td>METHODOLOGICAL RANKING</td>
      <td>-</td>
      <td>Rank 4 (Rejected)</td>
      <td>Rank 2 (Tie - Rejected)</td>
      <td>Rank 2 (Tie - Rejected)</td>
      <td>Rank 1 (Selected)</td>
    </tr>
  </tbody>
</table>
<p class="note">
Note: The scores and weighted totals in Table 5.2 represent preliminary planning estimates formulated for academic methodology selection and do not represent post-hoc empirical research findings.
</p>

<!-- SECTION 6.0 -->
<div class="page-break"></div>
<h1>6.0 REQUIREMENTS COLLECTION PLAN</h1>
<h2>6.1 Operational Execution Strategy and Target Participants</h2>
<p>
The requirements collection plan outlines the concrete execution roadmap for engaging participants and capturing data. Target participants comprise undergraduate and graduate university students across engineering, physical sciences, business, and humanities disciplines who attend regular lectures featuring bilingual instruction and presentation slide decks. Particular emphasis is placed on recruiting student class representatives, high-frequency note-takers, and students for whom English is a second language.
</p>

<h2>6.2 Proposed Sample Sizes and Stratification</h2>
<p>
To ensure methodological transparency, all participant counts stated herein represent proposed target sample sizes established for planning purposes, rather than completed empirical samples:
</p>
<ul>
  <li><strong>Semi-Structured Interviews:</strong> Proposed target of 15 to 20 students stratified across early-year (1st/2nd year) and senior-year (3rd/4th year) undergraduate cohorts to capture varying levels of academic workload and note-taking maturity.</li>
  <li><strong>Quantitative Questionnaire / Survey:</strong> Proposed target of 100 to 150 student respondents distributed across at least three university departments to capture broad trends in device ownership, recording tools, and study preferences.</li>
  <li><strong>Interactive Prototype Walkthroughs:</strong> Proposed target of 8 to 12 students divided into paired walkthrough sessions lasting 45 minutes each.</li>
  <li><strong>Technical Stakeholder Reviews:</strong> Continuous engagement between the 3 core student development team members and the academic project supervisor across bi-weekly sprint reviews.</li>
</ul>

<h2>6.3 Information Capture and Traceability Protocol</h2>
<p>
Data collection integrity is maintained through standardized protocols: interview sessions are audio-recorded with explicit written consent and transcribed into anonymized text notes. Survey data is captured via structured web forms with mandatory field validation. Prototype walkthrough sessions utilize an observation checklist recording task completion times, hesitation points, and unsolicited verbal feedback. Every raw qualitative insight is tagged with a unique traceability code (e.g., INT-04, SRV-82, PW-02) before being abstracted into candidate requirements.
</p>

<h2>6.4 Detailed Question Battery for Elicitation</h2>
<p>The following structured question battery drives the elicitation activities across eight technical domains:</p>

<h3>6.4.1 Lecture Ingestion and Recording Habits</h3>
<ul>
  <li><strong>Q1.1:</strong> What hardware devices (smartphone, dedicated voice recorder, laptop microphone) do you currently use to record classroom lectures?</li>
  <li><strong>Q1.2:</strong> In what file formats (MP3, M4A, WAV, MP4) and typical durations (e.g., 45 mins, 90 mins, 3 hours) are your lecture recordings stored?</li>
  <li><strong>Q1.3:</strong> What is the average file size of your recorded media, and do you experience storage or bandwidth limitations when uploading them to cloud services?</li>
  <li><strong>Q1.4:</strong> How frequently do you record video versus audio-only, and does video add significant study value compared to audio synchronized with slides?</li>
</ul>

<h3>6.4.2 Multilingual Speech and Banglish Code-Switching</h3>
<ul>
  <li><strong>Q2.1:</strong> How would you describe the linguistic delivery of your instructors? (e.g., Monolingual English, Monolingual Bangla, or Rapid Code-Switching between Bangla syntax and English terminology?)</li>
  <li><strong>Q2.2:</strong> When reviewing a lecture, do you prefer code-switched phrases to be transcribed phonetically in the English alphabet ('Banglish', e.g., 'Amra ekhon recursion dekhbo') or rendered in authentic Bengali script ('আমরা এখন recursion দেখব')?</li>
  <li><strong>Q2.3:</strong> How should the system handle specialized technical acronyms (e.g., CPU, API, SQL) or mathematical formulas spoken in conversational Bengali?</li>
  <li><strong>Q2.4:</strong> What level of transcription error or phonetic misspelling is tolerable before the transcript becomes distracting or unhelpful for your studies?</li>
</ul>

<h3>6.4.3 Presentation Slides and Slide-Matching Alignment</h3>
<ul>
  <li><strong>Q3.1:</strong> In what digital format do instructors typically share lecture presentations (e.g., PDF, PowerPoint PPTX, scanned images, Google Slides)?</li>
  <li><strong>Q3.2:</strong> How closely do your instructors adhere to slide sequences during lectures? Do they skip slides, jump backwards, or spend 20 minutes discussing a single bullet point?</li>
  <li><strong>Q3.3:</strong> When reviewing a lecture transcript, how valuable is it to see the exact presentation slide displayed alongside the corresponding spoken audio segment?</li>
  <li><strong>Q3.4:</strong> If an instructor discusses topics not covered on any slide, how should the system visualize that spoken segment in the interface?</li>
</ul>

<h3>6.4.4 AI-Generated Study Notes and Summarization Needs</h3>
<ul>
  <li><strong>Q4.1:</strong> What specific structural sections do you expect in an AI-generated study guide? (e.g., High-level executive summary, key concepts, formal definitions, code/math examples, potential exam questions?)</li>
  <li><strong>Q4.2:</strong> Do you prefer high-level concise summaries that save reading time, or detailed comprehensive notes that capture all spoken nuances?</li>
  <li><strong>Q4.3:</strong> How critical is it that AI-generated definitions and formulas cite the exact timestamp and slide number where the instructor discussed them?</li>
  <li><strong>Q4.4:</strong> Would you use an interactive feature that allows you to edit, augment, or highlight the AI-generated study notes directly in the browser?</li>
</ul>

<h3>6.4.5 Search, Retrieval, and Review Workflows</h3>
<ul>
  <li><strong>Q5.1:</strong> When studying for an exam, how do you currently search across weeks of past lecture materials for a specific term or concept?</li>
  <li><strong>Q5.2:</strong> Would you benefit more from exact keyword matching (searching for the exact word 'polymorphism') or semantic concept searching (searching for 'object shapes' and finding polymorphism)?</li>
  <li><strong>Q5.3:</strong> When a search result is returned, do you expect to jump directly to the exact second in the audio recording where the word was spoken?</li>
  <li><strong>Q5.4:</strong> What metadata filters (e.g., Course Code, Instructor Name, Date Range, Examination Category) are essential for organizing your lecture library?</li>
</ul>

<h3>6.4.6 Exporting, Portability, and Formatting Preferences</h3>
<ul>
  <li><strong>Q6.1:</strong> How often do you print physical study notes or read them offline on tablets/e-readers versus studying directly within a web browser?</li>
  <li><strong>Q6.2:</strong> What formatting elements are essential in an exported PDF study guide? (e.g., Clean monochrome styling, embedded slide thumbnails, timestamp citations, formal academic title headers?)</li>
  <li><strong>Q6.3:</strong> Do you require editable export formats (such as Microsoft Word .docx or Markdown) in addition to standardized PDF documents?</li>
</ul>

<h3>6.4.7 User Privacy, Intellectual Property, and Data Security</h3>
<ul>
  <li><strong>Q7.1:</strong> Do your course instructors permit lecture audio/video recording, or do you have concerns regarding the unauthorized sharing of classroom recordings?</li>
  <li><strong>Q7.2:</strong> How important is it that your uploaded lectures and generated notes remain strictly private to your personal user account?</li>
  <li><strong>Q7.3:</strong> What assurances do you require regarding the storage and eventual deletion of your uploaded media files from server storage?</li>
</ul>

<h3>6.4.8 Usability, Interface Accessibility, and Prototype Feedback</h3>
<ul>
  <li><strong>Q8.1:</strong> Reviewing Screen 3 (Add / Upload Lecture), is the dual drag-and-drop mechanism for media and slides intuitive and clear regarding file requirements?</li>
  <li><strong>Q8.2:</strong> On Screen 4 (Lecture Processing), does the visual breakdown of processing stages (Audio Extraction, ASR, OCR, Note Generation) provide sufficient feedback during long wait times?</li>
  <li><strong>Q8.3:</strong> On Screen 6 (Multilingual Transcript + Slide Match), does the split-screen layout feel balanced, or does one panel dominate your visual focus?</li>
  <li><strong>Q8.4:</strong> What essential buttons, navigation links, or data indicators appear to be missing from the eight prototype screens you reviewed?</li>
</ul>

<!-- SECTION 7.0 -->
<div class="page-break"></div>
<h1>7.0 REQUIREMENT CLASSIFICATION TAXONOMY</h1>
<p>
To prevent ambiguity, structural disorganization, and conflicting priorities, all raw insights gathered through the elicitation battery are sorted into a standardized seven-tier software engineering classification taxonomy:
</p>
<ol>
  <li><strong>Functional Requirements (FR):</strong> Core operational features specifying what the system must execute. These include media upload validation, asynchronous speech-to-text generation, slide-to-segment temporal alignment, AI study note extraction, keyword/semantic search, and PDF generation.</li>
  <li><strong>Non-Functional Requirements (NFR):</strong> Explicit quality attributes and performance constraints defining how well the system must execute. Encompasses processing throughput, maximum latency thresholds, multilingual transcription fidelity, user interface responsiveness, platform portability, system reliability, and robust exception handling.</li>
  <li><strong>User Interface Requirements (UIR):</strong> Specific visual, navigational, and ergonomic constraints governing client interaction. Mapped directly to the eight existing React prototype screens, covering layout grids, accessibility standards, loading indicators, and responsive adaptations.</li>
  <li><strong>Data Requirements (DR):</strong> Specifications governing data entity structures, relationships, field constraints, schema persistence, and storage lifecycles across users, lecture archives, raw media files, transcript segments, slide images, study notes, and search logs.</li>
  <li><strong>External Interface Requirements (EIR):</strong> Protocols and integration standards governing system interaction with external environments, including client browser engines, server operating systems, RESTful API endpoints, external ASR/LLM inference services, and client-side PDF rendering libraries.</li>
  <li><strong>Business Rules (BR):</strong> Institutional and operational governance policies that dictate system behavior, such as mandatory user ownership of uploaded materials, automated rejection of invalid MIME types, explicit user confirmation for deletions, and transparent labeling of AI-generated content.</li>
  <li><strong>Constraints and Assumptions (CA):</strong> Inflexible project boundaries including the existing React frontend implementation baseline, dependence on external AI API quotas, server storage constraints, and the explicit exclusion of LMS integration from the current scope.</li>
</ol>

<!-- SECTION 8.0 -->
<h1>8.0 REQUIREMENTS VALIDATION AND PRIORITIZATION STRATEGY</h1>
<h2>8.1 Quality Criteria for Validation</h2>
<p>
Elicited requirements must be subjected to formal validation prior to architectural baselining. Every candidate requirement is evaluated against six rigorous quality criteria:
</p>
<ul>
  <li><strong>1. Correctness:</strong> The requirement accurately reflects authentic student study needs and domain constraints without distortion.</li>
  <li><strong>2. Completeness:</strong> The requirement fully specifies all necessary system behaviors, input conditions, operational states, and exception paths.</li>
  <li><strong>3. Consistency:</strong> The requirement contains no contradictory statements or conflicting constraints when evaluated against other functional or non-functional specifications.</li>
  <li><strong>4. Technical Feasibility:</strong> The requirement can be implemented within the boundaries of available technologies (React, Python, Whisper, LLMs), academic timelines, and compute budgets.</li>
  <li><strong>5. Verifiability and Testability:</strong> The requirement is articulated with sufficient precision that an independent engineer can construct an objective, reproducible test case to prove compliance.</li>
  <li><strong>6. Unambiguity and Clarity:</strong> The requirement uses clear, unambiguous language ('The system shall...') devoid of vague qualifiers such as 'fast', 'user-friendly', or 'optimal'.</li>
</ul>

<h2>8.2 Collaborative Review and Inspection Mechanisms</h2>
<p>
Validation is executed through two formal inspection mechanisms: (1) Peer Walkthroughs, wherein the development team conducts line-by-line inspections of requirement statements alongside prototype screens, and (2) Stakeholder Verification Sessions, where draft specifications are reviewed with representative students and the academic supervisor to confirm intent and operational validity.
</p>

<h2>8.3 MoSCoW Prioritization Framework</h2>
<p>
To manage development scope and ensure timely delivery of core software capabilities within academic deadlines, requirements are prioritized using the industry-standard MoSCoW framework:
</p>
<ul>
  <li><strong>Must Have (M):</strong> Mandatory, non-negotiable core capabilities without which the system cannot function. (e.g., User authentication, media/slide upload, asynchronous ASR transcription, timestamp generation, basic study note generation, search, and PDF export).</li>
  <li><strong>Should Have (S):</strong> Highly important capabilities that significantly enhance system value but whose absence does not prevent core operation. (e.g., High-precision slide-to-transcript temporal alignment, advanced note filtering by definition/example, processing progress percentages).</li>
  <li><strong>Could Have (C):</strong> Desirable features that provide added convenience if time and computing resources permit. (e.g., In-browser study note editing, audio playback speed controls, dark/light theme toggling, interactive transcript search highlights).</li>
  <li><strong>Won't Have (W):</strong> Explicitly excluded capabilities for the current development lifecycle, reserved for future architectural releases. (e.g., Direct Google Classroom / Moodle LMS sync, real-time live lecture streaming transcription, multi-speaker voice biometric identification).</li>
</ul>

<!-- SECTION 9.0 -->
<div class="page-break"></div>
<h1>9.0 ETHICAL CONSIDERATIONS, INTELLECTUAL PROPERTY, AND PRIVACY</h1>
<p>
The development and deployment of ClassMate AI introduce significant ethical, privacy, and intellectual property challenges that must be explicitly addressed during requirements engineering:
</p>
<ul>
  <li><strong>1. Informed Consent in Research:</strong> Participation in interviews, surveys, and prototype walkthroughs must be entirely voluntary. Participants must be informed in writing regarding how their feedback will be utilized, and all published findings must be anonymized.</li>
  <li><strong>2. Intellectual Property and Course Material Ownership:</strong> Classroom lectures, slide decks, and spoken explanations represent the proprietary intellectual property of academic institutions and course instructors. The system must incorporate clear terms of use stipulating that uploaded recordings are solely for personal academic review, prohibiting unauthorized commercial redistribution.</li>
  <li><strong>3. Student Privacy and Multi-Tenant Isolation:</strong> Personal lecture recordings, voice biometrics, and academic notes represent sensitive personal data. The system must enforce strict tenant isolation, ensuring that one student cannot view, modify, or search another student's uploaded recordings without explicit authorization.</li>
  <li><strong>4. AI Transparency and Academic Integrity:</strong> Large language models and automated speech recognition systems are susceptible to generative hallucinations, transcription errors, or omitted context. ClassMate AI must explicitly label all transcripts and notes as 'AI-Generated Content' and provide original audio timestamps so students can verify factual accuracy prior to academic examinations.</li>
</ul>

<!-- SECTION 10.0 -->
<h1>10.0 RISKS AND LIMITATIONS OF THE ELICITATION PROCESS</h1>
<p>
A rigorous requirements engineering document must acknowledge the operational risks and methodological limitations inherent in its discovery process:
</p>
<ul>
  <li><strong>Risk 1 — Participant Availability and Academic Bottlenecks:</strong> University students experience heavy cyclical workloads (midterms, final exams, assignment deadlines). Participant fatigue or scheduling conflicts may delay interview completion. <em>Mitigation:</em> Use asynchronous web surveys and short, focused 25-minute interview sessions.</li>
  <li><strong>Risk 2 — Subjective and Conflicting User Preferences:</strong> Note-taking is an intensely personal cognitive activity; students hold radically divergent opinions regarding optimal note length and format. <em>Mitigation:</em> Employ the MoSCoW framework to prioritize configurable, multi-tier note structures (overview, definitions, examples) rather than enforcing a single rigid format.</li>
  <li><strong>Risk 3 — Unrealistic Expectations for Multilingual AI Accuracy:</strong> Participants frequently demand 100% transcription accuracy for rapid, noisy classroom speech. Current state-of-the-art ASR models still struggle with heavy reverberation and informal Banglish code-switching. <em>Mitigation:</em> Clearly communicate technical baselines during interviews and frame editable transcripts as an essential compensating requirement.</li>
  <li><strong>Risk 4 — Prototype Fidelity Bias:</strong> When interacting with the eight high-fidelity React screens, participants may assume the backend services (ASR, database, AI APIs) are already fully operational, leading them to provide feedback on micro-visual aesthetics rather than missing architectural rules. <em>Mitigation:</em> Begin all prototype walkthroughs with a formal disclaimer delineating prototype interfaces from planned backend infrastructure.</li>
</ul>

<!-- SECTION 11.0 -->
<h1>11.0 EXPECTED DELIVERABLES</h1>
<p>
The successful execution of this requirements elicitation plan produces six concrete engineering deliverables that form the direct input to the Requirements Analysis Document and system architecture:
</p>
<ol>
  <li><strong>Validated Stakeholder Register:</strong> Documented catalog of user classes, organizational roles, operational goals, and engagement records.</li>
  <li><strong>Consolidated Elicitation Datasets:</strong> Anonymized qualitative interview transcripts, completed survey datasets, and structured prototype walkthrough observation logs.</li>
  <li><strong>Comprehensive Functional Requirements Specification:</strong> Complete, uniquely identified functional requirements (FR-001 through FR-046) with verifiable acceptance criteria.</li>
  <li><strong>Non-Functional Requirements Specification (NFR-001 through NFR-022):</strong> Quantifiable quality attributes across performance, security, usability, reliability, robustness, and multilingual support.</li>
  <li><strong>Detailed Use Case Specifications:</strong> Formal end-to-end operational use cases (UC-01 through UC-07) detailing preconditions, triggers, main success flows, and alternative exception paths.</li>
  <li><strong>Requirements Traceability Matrix and MoSCoW Baseline:</strong> A comprehensive bidirectional traceability matrix linking elicited user needs to functional requirements, use cases, and verification test cases.</li>
</ol>

<!-- SECTION 12.0 -->
<h1>12.0 CONCLUSION</h1>
<p>
This Requirements Elicitation Document establishes a rigorous, academically sound, and comprehensive framework for discovering, evaluating, and validating the software requirements of ClassMate AI — A Multilingual AI Lecture Assistant for Intelligent Lecture Analysis and Study Notes. By systematically analyzing the project's unique educational context, stakeholder landscape, and technical challenges surrounding bilingual (Bangla/English/Banglish) multi-modal learning, this document resolves the ambiguity inherent in AI-assisted educational software.
</p>
<p>
Through a formally evaluated and justified Triangulated Multi-Method Approach—synthesizing Document Analysis, Interactive Prototype Walkthroughs of the eight existing React screens, Semi-Structured Interviews, Quantitative Surveys, and Technical Stakeholder Discussions—the elicitation strategy avoids the blind spots of single-technique methodologies. Supported by a detailed question battery, explicit validation criteria, MoSCoW prioritization, ethical privacy safeguards, and proactive risk mitigations, this document provides the definitive empirical and methodological foundation for the accompanying Requirements Analysis Document.
</p>

</body>
</html>
"""

def generate_html(target_path):
    os.makedirs(os.path.dirname(target_path), exist_ok=True)
    with open(target_path, 'w', encoding='utf-8') as f:
        f.write(html_content)
    print(f"Generated HTML: {target_path}")

if __name__ == "__main__":
    out_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "documentation"))
    html_file = os.path.join(out_dir, "ClassMate_AI_Requirements_Elicitation_print.html")
    generate_html(html_file)

