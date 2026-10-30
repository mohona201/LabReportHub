"""
Master data definitions for ClassMate AI Requirements Analysis Document.
Contains all 46 Functional Requirements, 22 Non-Functional Requirements,
7 Detailed Use Cases, Data Dictionary, MoSCoW Prioritization, RTM, and Test Cases.
"""

fr_data = [
    # Cat 1: Auth (1-4)
    ("FR-001", "The system shall allow users to log in securely using email and password credentials.", "Must Have", "Screen 1 / User Security", "Valid credentials redirect to dashboard within 2 seconds; invalid inputs display an inline error message."),
    ("FR-002", "The system shall validate password strength during registration and reject passwords under 8 characters.", "Must Have", "Data Protection", "System displays real-time validation rules and prevents submission if criteria are unmet."),
    ("FR-003", "The system shall maintain secure user sessions using encrypted authentication tokens.", "Must Have", "Session Integrity", "Authenticated routes remain accessible across browser refreshes until explicit logout or 24-hour expiration."),
    ("FR-004", "The system shall provide a secure logout mechanism that invalidates the active session token.", "Must Have", "Security Compliance", "Logout revokes the session token, clears local storage, and redirects the user to Screen 1."),
    
    # Cat 2: Dashboard (5-8)
    ("FR-005", "The system shall display a student dashboard showing summary metrics (total lectures, hours analyzed, notes generated).", "Must Have", "Screen 2 / Progress Overview", "Dashboard renders accurate numerical aggregates queried from the user's personal lecture store."),
    ("FR-006", "The system shall present a chronological list of recent lectures with title, course code, date, and processing status.", "Must Have", "Screen 2 / Lecture Access", "Lectures appear in reverse chronological order with distinct visual status badges (Completed, Processing, Failed)."),
    ("FR-007", "The system shall provide prominent action buttons on the dashboard to upload a new lecture or search archives.", "Must Have", "Screen 2 / Navigation", "Clicking 'Upload New Lecture' navigates directly to Screen 3; clicking search focuses the search interface."),
    ("FR-008", "The system shall permit users to delete a processed lecture from the dashboard upon explicit confirmation.", "Should Have", "Storage Management", "Clicking delete prompts a confirmation dialog; confirming removes the lecture and frees user quota."),

    # Cat 3: Audio/Video Upload (9-12)
    ("FR-009", "The system shall allow users to upload lecture audio recordings in MP3, WAV, and M4A formats via drag-and-drop or file picker.", "Must Have", "Screen 3 / Media Ingestion", "File input accepts audio/mpeg, audio/wav, audio/x-m4a; displays filename, file size, and upload progress."),
    ("FR-010", "The system shall allow users to upload lecture video recordings in MP4, MKV, and WebM formats.", "Must Have", "Screen 3 / Video Ingestion", "File input accepts video/mp4, video/webm, video/x-matroska; displays file details and progress bar."),
    ("FR-011", "The system shall enforce a configurable maximum upload size limit (e.g., 500 MB for video, 100 MB for audio).", "Must Have", "System Constraints", "Files exceeding the maximum threshold are immediately rejected with an informative error message."),
    ("FR-012", "The system shall extract the audio track from uploaded video files prior to speech transcription processing.", "Must Have", "Processing Efficiency", "Backend FFmpeg pipeline extracts 16kHz mono audio from video containers within 60s for 1-hour media."),

    # Cat 4: Slide Upload (13-15)
    ("FR-013", "The system shall allow users to upload presentation slide decks in PDF format.", "Must Have", "Screen 3 / Slide Ingestion", "PDF file is accepted, validated for structural integrity, and stored with unique association to the lecture record."),
    ("FR-014", "The system shall allow users to upload presentation slides in Microsoft PowerPoint (PPTX) format.", "Should Have", "User Convenience", "PPTX files are converted to standardized PDF format on the backend for page-by-page rendering."),
    ("FR-015", "The system shall parse uploaded presentation decks into individual slide images with sequential slide numbers.", "Must Have", "Screen 6 / Slide Matching", "Each slide page is converted into a high-resolution PNG/WebP image stored with 1-based index numbering."),

    # Cat 5: Validation & Status (16-19)
    ("FR-016", "The system shall validate all uploaded file formats, MIME types, and file integrity before initiating processing.", "Must Have", "Security & Reliability", "Corrupted or spoofed files are rejected with explicit feedback explaining the invalid format."),
    ("FR-017", "The system shall require users to supply metadata including Course Name, Lecture Topic, and Date on upload.", "Must Have", "Screen 3 / Archive Metadata", "Form prevents submission with missing required fields; applies default date if unspecified."),
    ("FR-018", "The system shall display real-time or polled processing status across five discrete stages on Screen 4.", "Must Have", "Screen 4 / Transparency", "Visual stages (Upload, Audio Extraction, Speech Recognition, Slide OCR, Note Synthesis) update sequentially."),
    ("FR-019", "The system shall capture processing errors, update the lecture status to 'Failed', and display actionable error messages.", "Must Have", "Fault Tolerance", "Failed processing triggers an explanatory card on Screen 4 with a 'Retry Processing' button."),

    # Cat 6: Multilingual ASR (20-23)
    ("FR-020", "The system shall transcribe lecture audio speech delivered in standard Bangla into Bengali text script.", "Must Have", "Multilingual Core Need", "Bengali speech segments are transcribed with recognizable grammatical accuracy and appropriate punctuation."),
    ("FR-021", "The system shall transcribe lecture audio speech delivered in standard English into English text script.", "Must Have", "Multilingual Core Need", "English speech segments are transcribed with standard English orthography and technical terminology."),
    ("FR-022", "The system shall transcribe code-switched speech (Banglish) where instructors alternate between Bengali and English.", "Must Have", "Domain Reality / Screen 6", "Mixed phrases preserve English technical terms within Bengali sentence syntax without phonetic collapse."),
    ("FR-023", "The system shall assign a language confidence tag (Bangla, English, Mixed) to each transcribed segment.", "Should Have", "Screen 6 / Review Aid", "Transcript UI displays a subtle language badge indicating the primary language detected for that segment."),

    # Cat 7: Timestamps (24-26)
    ("FR-024", "The system shall associate exact start and end timestamps (MM:SS format) with every transcribed speech segment.", "Must Have", "Screen 6 / Navigation", "Every transcript segment displays a clickable timestamp corresponding to the exact audio position."),
    ("FR-025", "The system shall synchronize audio playback with the active transcript segment in the user interface.", "Must Have", "Screen 6 / Interactive Audio", "Clicking a transcript segment seeks the audio player to that timestamp; playing audio highlights current text."),
    ("FR-026", "The system shall permit users to manually adjust playback speed (0.75x, 1.0x, 1.25x, 1.5x, 2.0x).", "Could Have", "Screen 6 / Study Pace", "Audio player supports variable playback rates without acoustic pitch distortion."),

    # Cat 8: Slide Matching (27-30)
    ("FR-027", "The system shall align transcript time segments with corresponding presentation slide numbers based on temporal heuristics.", "Must Have", "Screen 6 / Core Multi-Modal", "Each transcript block references the most likely active slide number based on timeline distribution."),
    ("FR-028", "The system shall display the matched presentation slide image alongside the transcript in a synchronized split view.", "Must Have", "Screen 6 / Visual Context", "Selecting a transcript segment updates the adjacent slide viewer to display the corresponding slide page."),
    ("FR-029", "The system shall allow users to manually reassign or override a slide match if automated alignment is inaccurate.", "Should Have", "User Verification", "User can click 'Change Slide' and select the correct slide thumbnail from an interactive carousel."),
    ("FR-030", "The system shall provide fallback visual labeling when an audio segment cannot be matched to any slide.", "Must Have", "Edge Case Robustness", "Displays a clean 'General Lecture Discussion / No Slide Reference' placeholder card in the slide pane."),

    # Cat 9: Content Analysis (31-33)
    ("FR-031", "The system shall analyze the full lecture transcript and slide content to extract key themes and structural topic boundaries.", "Must Have", "Screen 5 / Synthesis", "Screen 5 displays a synthesized lecture overview, key topics list, and detected lecture duration."),
    ("FR-032", "The system shall calculate an overall audio quality score and transcription confidence rating for each lecture.", "Should Have", "Screen 5 / Quality Metric", "Displays an objective quality rating (e.g., 'Good - 88% Confidence') with notes on background noise."),
    ("FR-033", "The system shall extract lecture duration, word count, and slide count as summary statistics on Screen 5.", "Must Have", "Screen 5 / Metadata Summary", "Metrics render accurately in summary stat cards with appropriate unit labels (minutes, words, slides)."),

    # Cat 10: Study Note Synthesis (34-37)
    ("FR-034", "The system shall generate a high-level executive summary condensing the lecture into 3 to 5 coherent paragraphs.", "Must Have", "Screen 7 / Rapid Review", "Executive summary captures the main thesis, core arguments, and final conclusions of the lecture."),
    ("FR-035", "The system shall extract and list core conceptual principles under a dedicated 'Key Concepts' section.", "Must Have", "Screen 7 / Concept Mastery", "Key concepts are formatted as distinct cards with bold conceptual headers and concise explanatory text."),
    ("FR-036", "The system shall compile formal academic definitions for technical terms introduced during the lecture.", "Must Have", "Screen 7 / Exam Prep", "Definitions section lists terms alphabetically with formal definitions and cited timestamp origins."),
    ("FR-037", "The system shall extract illustrative examples, case studies, and practical code/math snippets discussed in class.", "Must Have", "Screen 7 / Applied Learning", "Examples section details instructor scenarios, step-by-step problem walkthroughs, and code examples."),

    # Cat 11: Note Viewing & Editing (38-40)
    ("FR-038", "The system shall present generated study notes in categorized, collapsible tabs on Screen 7.", "Must Have", "Screen 7 / Ergonomics", "Tabs for Overview, Key Concepts, Definitions, Examples, and Exam Points allow quick section switching."),
    ("FR-039", "The system shall provide a one-click copy button to copy formatted study notes to the operating system clipboard.", "Must Have", "Screen 7 / Portability", "Clicking 'Copy Notes' copies clean Markdown-formatted text and triggers a visual confirmation toast."),
    ("FR-040", "The system shall allow users to edit note text directly in the browser and save updated study notes.", "Could Have", "User Customization", "Inline rich-text editor allows modifying bullet points, adding custom reflections, and saving state."),

    # Cat 12: Search & Retrieval (41-43)
    ("FR-041", "The system shall allow users to perform full-text keyword searches across all stored lecture transcripts and study notes.", "Must Have", "Screen 8 / Search", "Search input executes indexed query; returns matching records with highlighted keyword snippets."),
    ("FR-042", "The system shall support multi-attribute filtering by Course Code, Date Range, and Instructor Name.", "Must Have", "Screen 8 / Organization", "Sidebar filters dynamically narrow the result list; active filter chips can be dismissed individually."),
    ("FR-043", "The system shall permit users to click any search result snippet to navigate directly to the matching timestamp in Screen 6.", "Should Have", "Screen 8 / Direct Nav", "Clicking a transcript snippet opens Screen 6, loads the media, and jumps to the exact second."),

    # Cat 13: PDF Export (44-45)
    ("FR-044", "The system shall generate a standardized, print-ready PDF study guide from the active lecture study notes.", "Must Have", "Screen 7 / Offline Study", "PDF includes lecture title, metadata, executive summary, key concepts, definitions, and slide citations."),
    ("FR-045", "The system shall format exported PDFs with standard academic typography, clean margins, and page numbering.", "Must Have", "Print Standards", "PDF renders in A4 portrait layout with Times New Roman / Arial font, black text, and no clipping."),

    # Cat 14: Storage & Security (46)
    ("FR-046", "The system shall enforce strict data isolation ensuring students can only access, view, or search their own lectures.", "Must Have", "Data Privacy & Tenant Isolation", "Database queries and storage access enforce user-id scoping; unauthorized access attempts return HTTP 403.")
]

nfr_data = [
    # 1. Performance (1-3)
    ("NFR-001", "Performance: UI Latency", "Client-side page navigation, view switching, and tab rendering shall execute within 500 milliseconds under standard broadband conditions.", "Must Have", "Measured browser rendering performance using Chrome DevTools across all 8 prototype screens shows TTI < 1.0s."),
    ("NFR-002", "Performance: Ingestion Throughput", "The asynchronous processing pipeline shall complete audio extraction and ASR transcription in less than 50% of the total lecture runtime (e.g., < 30 mins for 60 min audio).", "Should Have", "Benchmarked execution logs on representative GPU compute instances confirm pipeline completion within target ratio."),
    ("NFR-003", "Performance: Search Response", "Full-text keyword queries executed on Screen 8 shall return matching results and highlighted snippets within 1.5 seconds for archives up to 50 lectures.", "Must Have", "Database query execution plan demonstrates indexed B-tree or GIN search response under 1500 ms."),

    # 2. Security (4-6)
    ("NFR-004", "Security: Data Transmission", "All network traffic between client browsers and backend APIs shall be encrypted in transit using Transport Layer Security (TLS 1.3 / HTTPS).", "Must Have", "Automated SSL Labs audit reports Grade A TLS configuration; plain HTTP connections are automatically redirected."),
    ("NFR-005", "Security: Authentication Storage", "User passwords shall be hashed using salted bcrypt (work factor >= 12) or Argon2 prior to database persistence; plain text passwords shall never be logged.", "Must Have", "Database inspection confirms only salted cryptographic hashes are stored; password fields are omitted from server logs."),
    ("NFR-006", "Security: Access Authorization", "The system shall enforce role-based access control (RBAC) and row-level security (RLS) preventing cross-account data access.", "Must Have", "Automated penetration tests attempting cross-user ID parameter tampering receive HTTP 403 Forbidden."),

    # 3. Reliability (7-9)
    ("NFR-007", "Reliability: High Availability", "The web application interface shall achieve 99.0% operational availability during academic semester instructional weeks.", "Should Have", "Uptime monitoring logs verify less than 7.2 hours of unscheduled downtime per month."),
    ("NFR-008", "Reliability: Crash Recovery", "Network interruptions during file upload or processing shall preserve existing database states without orphaned media files.", "Must Have", "Simulated connection drop during upload triggers graceful client-side retry; failed jobs clean up partial disk files."),
    ("NFR-009", "Reliability: Data Backup", "Relational database records and metadata shall undergo automated daily cryptographic snapshot backups.", "Should Have", "Automated disaster recovery test proves complete database restoration from snapshot within 30 minutes."),

    # 4. Usability (10-12)
    ("NFR-010", "Usability: Intuitive Navigation", "A first-time student user shall be able to upload a lecture and navigate to generated notes without external instruction within 3 minutes.", "Must Have", "Usability walkthrough testing with 8 student participants achieves > 85% unassisted task completion rate."),
    ("NFR-011", "Usability: Visual Accessibility", "The user interface shall adhere to WCAG 2.1 Level AA color contrast ratios (minimum 4.5:1 for normal text, 3:1 for large headers).", "Must Have", "Automated Axe-core accessibility audit confirms zero high-severity color contrast or missing label violations."),
    ("NFR-012", "Usability: Responsive Layout", "The user interface shall render adaptively across desktop and laptop display resolutions from 1280x720 up to 2560x1440 without content clipping.", "Must Have", "Visual regression testing verifies proper responsive wrapping and no horizontal scrollbars on desktop viewports."),

    # 5. Maintainability (13-14)
    ("NFR-013", "Maintainability: Code Modularity", "The software architecture shall enforce strict separation of concerns between presentation (React), API routing, and AI processing microservices.", "Must Have", "Codebase review verifies modular directory architecture, typed API contracts, and independent component isolation."),
    ("NFR-014", "Maintainability: Documentation", "All backend API endpoints and frontend components shall include comprehensive code docstrings and OpenAPI 3.0 specifications.", "Should Have", "Swagger / OpenAPI UI documentation renders complete schema definitions and sample requests for all endpoints."),

    # 6. Portability (15-16)
    ("NFR-015", "Portability: Browser Independence", "The web client shall function identically on modern versions of Google Chrome, Mozilla Firefox, Microsoft Edge, and Apple Safari.", "Must Have", "Cross-browser test suite executes without script errors or broken CSS layouts across the 4 major browser engines."),
    ("NFR-016", "Portability: Containerized Deployment", "All backend microservices, workers, and database dependencies shall be fully containerized using Docker and Docker Compose.", "Must Have", "A fresh developer workstation executes 'docker compose up' and launches the full operational stack within 10 minutes."),

    # 7. Compatibility (17-18)
    ("NFR-017", "Compatibility: Document Standards", "Exported PDF study notes shall strictly comply with the ISO 32000-1 (PDF 1.7) standard for universal desktop and mobile reader support.", "Must Have", "Exported PDFs open without corruption warnings across Adobe Acrobat, Apple Preview, and PDF.js."),
    ("NFR-018", "Compatibility: Audio Codecs", "The media processing pipeline shall support universal audio containers including AAC, MP3, Vorbis, and PCM WAV.", "Must Have", "Automated ingestion test validates successful decoding of test audio samples encoded in the 4 target codecs."),

    # 8. Robustness (19-20)
    ("NFR-019", "Robustness: Input Sanitization", "The system shall sanitize all user input fields (Course Title, Topic, Search Queries) against Cross-Site Scripting (XSS) and SQL Injection.", "Must Have", "Security test suite injecting SQL payloads (e.g., ' OR '1'='1) and script tags confirms complete neutral encoding."),
    ("NFR-020", "Robustness: Corrupted File Handling", "Uploaded files containing corrupted headers, truncated bitstreams, or zero byte length shall be rejected without server crashes.", "Must Have", "Uploading truncated media samples produces clean HTTP 422 Unprocessable Entity with zero unhandled exceptions."),

    # 9. Multilingual Quality (21)
    ("NFR-021", "Multilingual Support: Script Fidelity", "The system shall render authentic Bengali Unicode characters (U+0980 to U+09FF) and English Latin characters without glyph rendering errors.", "Must Have", "Visual inspection of rendered code-switched transcripts confirms proper conjunct ligatures and punctuation."),

    # 10. Testability (22)
    ("NFR-022", "Testability: Automated Verification", "Core business logic, file validation routines, and data transformation utilities shall achieve a minimum of 80% automated unit test code coverage.", "Must Have", "Running pytest / Jest test runner reports > 80% line coverage across core utility and processing modules.")
]

use_cases = [
    {
        "id": "UC-01",
        "name": "User Authentication and Session Initialization",
        "actor": "University Student",
        "desc": "The student accesses the web application, provides valid credentials, and establishes an authenticated session.",
        "pre": "Student possesses a registered account; web browser has network connectivity to the application server.",
        "trigger": "Student navigates to the application URL and views Screen 1 (Welcome / Login).",
        "main": [
            "1. Student enters registered email address and password into the login form on Screen 1.",
            "2. Student clicks the 'Sign In' button.",
            "3. System validates input formats (valid email regex, non-empty password).",
            "4. System securely transmits credentials over TLS to the backend authentication endpoint.",
            "5. Backend validates credentials against cryptographic password hashes in the database.",
            "6. System generates an encrypted JWT session token and returns it to the client.",
            "7. Client stores the token securely in session storage and redirects user to Screen 2 (Student Dashboard)."
        ],
        "alt": [
            "3a. Invalid email format: System displays inline error 'Please enter a valid academic email' and halts submission.",
            "5a. Incorrect credentials: System increments failed attempt counter, displays 'Invalid email or password', and halts.",
            "5b. Account locked: System displays 'Account temporarily locked due to repeated failed attempts. Please retry later.'"
        ],
        "post": "Student is authenticated; personal dashboard (Screen 2) is displayed with customized user data.",
        "fr": "FR-001, FR-002, FR-003, FR-004"
    },
    {
        "id": "UC-02",
        "name": "Upload Lecture Media and Course Materials",
        "actor": "University Student",
        "desc": "The student uploads a classroom recording (audio or video) and accompanying presentation slides (PDF/PPTX) with course metadata.",
        "pre": "Student is authenticated; student has access to media recording and slide deck.",
        "trigger": "Student clicks 'Upload New Lecture' from Screen 2 or navigates directly to Screen 3.",
        "main": [
            "1. System displays Screen 3 (Add / Upload Lecture) with dual dropzones and metadata fields.",
            "2. Student drags and drops or browses to select an audio/video file (e.g., MP4/MP3).",
            "3. System validates file extension, MIME type, and size against quota thresholds.",
            "4. Student drags and drops or browses to select presentation slides (PDF/PPTX).",
            "5. System validates slide format and structural readability.",
            "6. Student enters Course Code (e.g., CSE-311), Lecture Topic (e.g., Recursion Trees), and Date.",
            "7. Student selects language processing preference ('Multilingual Bangla/English').",
            "8. Student clicks 'Start Processing' button.",
            "9. System uploads files via multipart request to secure object storage, creates a database record, and navigates to Screen 4."
        ],
        "alt": [
            "3a. Unsupported media format: System displays 'Invalid format. Supported: MP3, WAV, M4A, MP4, MKV, WebM.'",
            "3b. File exceeds size quota: System displays 'File exceeds maximum upload limit (500 MB). Please compress media.'",
            "6a. Missing required metadata: System highlights empty fields and disables submit button until filled."
        ],
        "post": "Media and slide files are securely stored; asynchronous job is queued; Screen 4 displays initial processing state.",
        "fr": "FR-009, FR-010, FR-011, FR-013, FR-014, FR-016, FR-017"
    },
    {
        "id": "UC-03",
        "name": "Process Lecture Media and Generate Multilingual Transcript",
        "actor": "ClassMate AI System (Automated Background Worker)",
        "desc": "System extracts audio from media, runs ASR inference, segments speech, and attaches exact timestamps.",
        "pre": "Lecture record created in database; files uploaded to object storage; background worker active.",
        "trigger": "Job dispatcher picks up pending lecture processing task from the message queue.",
        "main": [
            "1. Worker updates lecture status in database to 'Processing' (Stage 1: Media Extraction).",
            "2. System extracts audio stream into 16kHz mono WAV format using FFmpeg utility.",
            "3. System dispatches audio to multilingual ASR inference engine (Stage 2: Speech Recognition).",
            "4. ASR engine segments audio into time intervals, detecting spoken speech in Bangla, English, and code-switched Banglish.",
            "5. System generates text transcript segments with start and end timestamps (MM:SS) and language confidence tags.",
            "6. System persists transcript segments into the relational database with foreign key linking to the lecture record.",
            "7. System advances processing pipeline status to Slide Matching stage."
        ],
        "alt": [
            "2a. Audio extraction failure: System logs error, updates lecture status to 'Failed: Audio Extraction Error', and alerts user.",
            "4a. Silence or severe acoustic distortion: ASR engine generates warning flag 'Low Audio Fidelity' and processes legible segments."
        ],
        "post": "Complete time-stamped multilingual transcript is stored in database; lecture advances to slide alignment.",
        "fr": "FR-012, FR-018, FR-020, FR-021, FR-022, FR-023, FR-024"
    },
    {
        "id": "UC-04",
        "name": "Match Transcript Segments with Slides",
        "actor": "ClassMate AI System (Automated Worker) & Student (Reviewer)",
        "desc": "System aligns transcribed spoken intervals with presentation slide numbers and allows student manual verification.",
        "pre": "Transcript segments generated (UC-03); slide deck parsed into individual page images.",
        "trigger": "ASR processing completes; slide alignment worker initiates.",
        "main": [
            "1. System renders presentation slide pages into high-resolution images stored with sequential index numbers.",
            "2. System applies temporal distribution and keyword heuristic algorithms to match transcript timestamps to slide pages.",
            "3. System links each transcript segment record to the primary matching slide image ID.",
            "4. Student opens Screen 6 (Multilingual Transcript + Slide Match).",
            "5. System presents split view: synchronized audio/transcript on left, matched slide image on right.",
            "6. Student clicks on a transcript segment; audio seeks to timestamp and slide viewer displays corresponding slide.",
            "7. If alignment is incorrect, student clicks 'Change Slide' and selects the correct slide thumbnail to override."
        ],
        "alt": [
            "2a. No slides uploaded: System assigns default 'No Slide Attached' placeholder to all segments.",
            "2b. Unmatched spoken segment: System assigns 'General Discussion / Off-Slide Discussion' tag."
        ],
        "post": "Transcript-to-slide alignments are finalized and stored; user can interactively review synchronized media.",
        "fr": "FR-015, FR-025, FR-027, FR-028, FR-029, FR-030"
    },
    {
        "id": "UC-05",
        "name": "Analyze Lecture and Generate Study Notes",
        "actor": "ClassMate AI System (Automated Worker) & Student",
        "desc": "System utilizes large language models to analyze the transcript and synthesize structured study notes.",
        "pre": "Transcript generation and slide matching complete; lecture status is 'Analyzing'.",
        "trigger": "Processing orchestrator invokes AI Note Generation pipeline.",
        "main": [
            "1. System constructs structured prompt incorporating full transcript, timestamps, and slide references.",
            "2. System queries LLM inference engine requesting structured JSON output conforming to academic note schema.",
            "3. System parses response into five distinct categories: Overview, Key Concepts, Definitions, Examples, and Exam Points.",
            "4. System stores structured study notes in database and updates lecture status to 'Completed'.",
            "5. Student navigates to Screen 7 (AI-Generated Study Notes).",
            "6. System renders organized note cards with category tabs, bullet points, and citation tags.",
            "7. Student reviews notes, copies formatted Markdown to clipboard, or edits note text."
        ],
        "alt": [
            "2a. LLM API timeout: System retries request with exponential backoff up to 3 times before setting status to 'Failed'.",
            "3a. JSON parsing error: System runs fallback sanitizer to extract raw markdown sections without losing content."
        ],
        "post": "High-fidelity study notes are persisted and available for interactive viewing, copying, and PDF export.",
        "fr": "FR-031, FR-032, FR-033, FR-034, FR-035, FR-036, FR-037, FR-038, FR-039, FR-040"
    },
    {
        "id": "UC-06",
        "name": "Search and Review Stored Lectures",
        "actor": "University Student",
        "desc": "Student searches historical lecture library using keywords and filters to find specific explanations and notes.",
        "pre": "Student is authenticated; at least one processed lecture exists in user archive.",
        "trigger": "Student clicks 'Search & Review' on dashboard or navigates to Screen 8.",
        "main": [
            "1. System displays Screen 8 (Search & Review Lecture) with global search query bar and filter controls.",
            "2. Student types search query (e.g., 'Dynamic Programming memoization') and presses Enter.",
            "3. System queries relational database using full-text indexing across transcript text, note definitions, and metadata.",
            "4. System displays result cards displaying course name, date, matching sentence snippets, and highlighted terms.",
            "5. Student applies filter by Course Code ('CSE-207') to narrow results.",
            "6. Student clicks on a matching transcript snippet.",
            "7. System navigates user to Screen 6, pre-loads the lecture, and seeks audio player to the exact second."
        ],
        "alt": [
            "3a. No results found: System displays 'No matching lectures or concepts found. Try broader keywords or adjust filters.'",
            "5a. Clear filters: Student clicks 'Reset Filters'; system restores full search result list."
        ],
        "post": "Student successfully locates specific instructional segment and jumps directly to relevant study context.",
        "fr": "FR-007, FR-041, FR-042, FR-043"
    },
    {
        "id": "UC-07",
        "name": "Export Study Notes to PDF",
        "actor": "University Student",
        "desc": "Student exports structured study notes for a selected lecture into a standardized, print-ready PDF document.",
        "pre": "Lecture study notes are generated (UC-05); student is viewing Screen 7.",
        "trigger": "Student clicks 'Download PDF' button on Screen 7.",
        "main": [
            "1. Student reviews notes on Screen 7 and clicks 'Download PDF'.",
            "2. System compiles lecture metadata, executive summary, key concepts, definitions, and examples.",
            "3. System renders clean academic A4 portrait document layout conforming to ISO PDF standards.",
            "4. System generates PDF binary stream with embedded fonts, formal title header, page numbers, and table grids.",
            "5. Browser triggers standard download dialog, saving 'ClassMateAI_[Course]_[Topic]_StudyGuide.pdf'.",
            "6. Student opens downloaded document in local PDF reader for offline study or physical printing."
        ],
        "alt": [
            "2a. Incomplete notes: If note generation is in progress, export button is disabled with tooltip 'Notes processing...'.",
            "4a. Rendering failure: System displays toast error 'PDF generation failed. Please try copying notes to clipboard.'"
        ],
        "post": "Clean, portable, print-ready PDF file is saved to student's local file system.",
        "fr": "FR-044, FR-045"
    }
]

data_dict = [
    (
        "User",
        "Represents a registered university student account.",
        "user_id (UUID, PK), email (VARCHAR, Unique), password_hash (VARCHAR), full_name (VARCHAR), created_at (TIMESTAMP)",
        "One-to-Many with Lecture; One-to-Many with Search_Query",
        "Critical: Passwords hashed with bcrypt; access strictly isolated per user."
    ),
    (
        "Lecture",
        "Represents a distinct recorded lecture session uploaded by a student.",
        "lecture_id (UUID, PK), user_id (UUID, FK), course_code (VARCHAR), topic_title (VARCHAR), lecture_date (DATE), processing_status (ENUM), duration_seconds (INT), audio_quality_score (FLOAT)",
        "Many-to-One with User; One-to-Many with Uploaded_File, Slide, Transcript_Segment; One-to-One with Study_Note",
        "Private: Course materials owned exclusively by uploading student."
    ),
    (
        "Uploaded_File",
        "Tracks physical media recordings and slide documents stored in object storage.",
        "file_id (UUID, PK), lecture_id (UUID, FK), file_type (ENUM: Audio, Video, Slide), file_path (VARCHAR), original_filename (VARCHAR), file_size_bytes (BIGINT), mime_type (VARCHAR)",
        "Many-to-One with Lecture",
        "Secure Storage: Presigned URLs; unauthorized direct access blocked."
    ),
    (
        "Slide",
        "Stores rendered presentation slide pages and OCR text.",
        "slide_id (UUID, PK), lecture_id (UUID, FK), slide_number (INT), image_path (VARCHAR), extracted_text (TEXT)",
        "Many-to-One with Lecture; One-to-Many with Transcript_Segment",
        "Internal: Stored as compressed web images for rapid client rendering."
    ),
    (
        "Transcript_Segment",
        "Represents a discrete time-stamped speech segment.",
        "segment_id (UUID, PK), lecture_id (UUID, FK), slide_id (UUID, FK, Nullable), start_time_ms (INT), end_time_ms (INT), transcript_text (TEXT), detected_language (ENUM: BN, EN, MIXED), confidence_score (FLOAT)",
        "Many-to-One with Lecture; Many-to-One with Slide",
        "Full-text indexed; contains code-switched Bengali and English strings."
    ),
    (
        "Study_Note",
        "Contains structured AI-synthesized educational notes.",
        "note_id (UUID, PK), lecture_id (UUID, FK, Unique), overview_summary (TEXT), key_concepts (JSONB), definitions (JSONB), practical_examples (JSONB), exam_points (JSONB), updated_at (TIMESTAMP)",
        "One-to-One with Lecture",
        "Transparently labeled as AI-generated; supports Markdown formatting."
    ),
    (
        "Search_Query",
        "Logs user search activity for history and quick re-filtering.",
        "query_id (UUID, PK), user_id (UUID, FK), query_string (VARCHAR), filter_criteria (JSONB), executed_at (TIMESTAMP)",
        "Many-to-One with User",
        "Private: Used solely to enhance personal search convenience on Screen 8."
    )
]

moscow_data = [
    ("Must Have (M)", "FR-001 to FR-007, FR-009 to FR-013, FR-015 to FR-022, FR-024, FR-025, FR-027, FR-028, FR-030, FR-031, FR-033 to FR-039, FR-041, FR-042, FR-044 to FR-046;\nNFR-001, NFR-003 to NFR-006, NFR-008, NFR-010 to NFR-013, NFR-015 to NFR-022", "Mandatory core functionality required for end-to-end operation: secure authentication, media upload, multilingual ASR, slide sync, note synthesis, search, and PDF export."),
    ("Should Have (S)", "FR-008, FR-014, FR-023, FR-029, FR-032, FR-043;\nNFR-002, NFR-007, NFR-009, NFR-014", "Important capabilities that significantly elevate user experience: lecture deletion, PPTX conversion, language confidence tags, slide override, audio score, and jump-to-timestamp search."),
    ("Could Have (C)", "FR-026, FR-040", "Desirable convenience features implemented if schedule permits: variable audio playback speed and in-browser study note editing."),
    ("Won't Have (W)", "Google Classroom / Moodle LMS Sync; Real-time live lecture streaming transcription; Multi-speaker voice biometric identification; Automated quiz grading.", "Explicitly excluded from the current academic project lifecycle to protect delivery timelines and manage technical complexity.")
]

rtm_data = [
    ("FR-001", "UC-01 (Login)", "Secure personal access to private study workspace", "Functional Test (TC-01)"),
    ("FR-002", "UC-01 (Login)", "Protection against weak password vulnerabilities", "Input Validation Test"),
    ("FR-003", "UC-01 (Login)", "Seamless navigation across views without session loss", "Session Security Test"),
    ("FR-004", "UC-01 (Login)", "Ability to securely terminate active session on public computers", "Security Audit"),
    ("FR-005", "UC-01 / UC-02", "Visual overview of academic revision volume and progress", "UI Inspection Test"),
    ("FR-006", "UC-01 / UC-02", "Chronological access to historical lecture archives", "Database Query Test"),
    ("FR-007", "UC-02 / UC-06", "Rapid one-click navigation to upload and search workflows", "UI Usability Test"),
    ("FR-008", "UC-01 (Dashboard)", "Storage management and removing obsolete course lectures", "Functional CRUD Test"),
    ("FR-009", "UC-02 (Upload)", "Ingestion of classroom voice audio recordings", "File Validation Test (TC-02)"),
    ("FR-010", "UC-02 (Upload)", "Ingestion of recorded classroom video files", "File Validation Test (TC-02)"),
    ("FR-011", "UC-02 (Upload)", "Prevention of server disk exhaustion and bandwidth lag", "Boundary Stress Test"),
    ("FR-012", "UC-03 (ASR)", "Audio track isolation for speech recognition", "Backend Pipeline Test"),
    ("FR-013", "UC-02 (Upload)", "Ingestion of presentation slides in PDF format", "Document Parser Test"),
    ("FR-014", "UC-02 (Upload)", "Ingestion of presentation slides in PowerPoint PPTX format", "Conversion Pipeline Test"),
    ("FR-015", "UC-04 (Slide Sync)", "Visual rendering of slides for split-screen study review", "Visual Rendering Test"),
    ("FR-016", "UC-02 (Upload)", "Protection against malformed or malicious file uploads", "Security Input Test"),
    ("FR-017", "UC-02 (Upload)", "Consistent academic tagging by course, topic, and date", "Form Validation Test"),
    ("FR-018", "UC-03 / UC-04", "Visibility into background processing status and wait times", "Status Polling Test (TC-03)"),
    ("FR-019", "UC-03 / UC-05", "Clear error notifications and ability to retry failed jobs", "Fault Injection Test"),
    ("FR-020", "UC-03 (ASR)", "Accurate transcription of lectures delivered in Bengali", "Speech Evaluation Test (TC-04)"),
    ("FR-021", "UC-03 (ASR)", "Accurate transcription of lectures delivered in English", "Speech Evaluation Test (TC-04)"),
    ("FR-022", "UC-03 (ASR)", "Accurate capture of code-switched Banglish speech", "Speech Evaluation Test (TC-04)"),
    ("FR-023", "UC-03 (ASR)", "Language identification tags for bilingual review aid", "Metadata Inspection"),
    ("FR-024", "UC-03 (ASR)", "Precise time references for locating specific explanations", "Timestamp Integrity Test"),
    ("FR-025", "UC-04 (Sync Review)", "Synchronized audio scrub and transcript segment jumping", "Interactive Player Test (TC-05)"),
    ("FR-026", "UC-04 (Sync Review)", "Adjustable audio speed for personalized study pacing", "UI Media Test"),
    ("FR-027", "UC-04 (Slide Sync)", "Automated alignment of verbal explanations with visual slides", "Alignment Algorithm Test"),
    ("FR-028", "UC-04 (Slide Sync)", "Split-screen simultaneous view of transcript and slides", "Split-View UI Test (TC-05)"),
    ("FR-029", "UC-04 (Slide Sync)", "User control to correct automated alignment errors", "Interactive Override Test"),
    ("FR-030", "UC-04 (Slide Sync)", "Graceful fallback when instructor speaks off-slide", "Edge Case UI Test"),
    ("FR-031", "UC-05 (Note Gen)", "High-level understanding of lecture structure and themes", "LLM Output Inspection"),
    ("FR-032", "UC-05 (Overview)", "Awareness of audio quality impact on transcript reliability", "Metric Calculation Test"),
    ("FR-033", "UC-05 (Overview)", "Statistical metrics on lecture duration and slide count", "Metric Display Test"),
    ("FR-034", "UC-05 (Note Gen)", "Rapid pre-exam reading through concise executive summaries", "Content Quality Audit (TC-06)"),
    ("FR-035", "UC-05 (Note Gen)", "Mastery of foundational academic principles and theories", "Content Quality Audit (TC-06)"),
    ("FR-036", "UC-05 (Note Gen)", "Clear terminology definitions for examination memorization", "Content Quality Audit (TC-06)"),
    ("FR-037", "UC-05 (Note Gen)", "Concrete practical examples and code snippets", "Content Quality Audit (TC-06)"),
    ("FR-038", "UC-05 (Notes UI)", "Ergonomic categorized study note browsing on Screen 7", "UI Usability Test"),
    ("FR-039", "UC-05 (Notes UI)", "Fast one-click clipboard copying for external note-taking apps", "Clipboard API Test"),
    ("FR-040", "UC-05 (Notes UI)", "In-browser note editing and personalization", "Rich Text Editor Test"),
    ("FR-041", "UC-06 (Search)", "Fast keyword retrieval across weeks of past lectures", "Full-Text Search Test (TC-07)"),
    ("FR-042", "UC-06 (Search)", "Multi-attribute filtering by course code and date range", "Filter Query Test (TC-07)"),
    ("FR-043", "UC-06 (Search)", "Direct jump from search result to exact audio timestamp", "Deep-Linking Test"),
    ("FR-044", "UC-07 (PDF Export)", "Standardized offline study guides for printing and reading", "PDF Generation Test (TC-08)"),
    ("FR-045", "UC-07 (PDF Export)", "Clean academic document layout, margins, and typography", "Visual Inspection Test (TC-08)"),
    ("FR-046", "UC-01 to UC-07", "Absolute protection of student recordings and privacy", "Security Isolation Test")
]

test_cases = [
    (
        "TC-01",
        "User Authentication & Session Initialization",
        "FR-001, FR-003\nNFR-005",
        "Registered user account exists: 'student@university.edu' / 'SecurePass123!'.",
        "Navigate to Screen 1. Input valid credentials. Click 'Sign In'.",
        "HTTP 200 returned; encrypted session token stored; user redirected to Screen 2 within 1.5s."
    ),
    (
        "TC-02",
        "Media Upload Validation & Boundary Enforcement",
        "FR-009, FR-011\nNFR-020",
        "Student authenticated and on Screen 3.",
        "Attempt upload of a 650 MB video file (exceeding 500 MB ceiling) and an invalid .exe file.",
        "Both files immediately rejected client-side; explicit red error dialogs displayed; zero backend upload."
    ),
    (
        "TC-03",
        "Asynchronous Pipeline Execution & Status Streaming",
        "FR-018, FR-019\nNFR-002",
        "Valid 15-minute lecture audio and 20-slide PDF submitted on Screen 3.",
        "Monitor progress indicator on Screen 4 through all 5 sequential stages.",
        "Stages 1 to 5 transition sequentially from 'In Progress' to 'Completed'; total processing completes in < 8 mins."
    ),
    (
        "TC-04",
        "Multilingual & Banglish Transcription Evaluation",
        "FR-020, FR-021\nFR-022, NFR-021",
        "Lecture audio containing rapid code-switching (e.g., 'Amra ekhon binary search er time complexity dekhbo').",
        "Process audio; inspect generated transcript segments on Screen 6.",
        "Speech transcribed accurately with English technical terms preserved; valid Bengali Unicode rendered."
    ),
    (
        "TC-05",
        "Interactive Audio-Transcript-Slide Synchronization",
        "FR-025, FR-028\nNFR-001",
        "Lecture processed; student viewing Screen 6.",
        "Click transcript segment at timestamp 04:32. Observe audio player and slide viewer.",
        "Audio player seeks immediately to 04:32; starts playback; slide viewer displays corresponding Slide 5."
    ),
    (
        "TC-06",
        "AI Study Note Structure and Content Validation",
        "FR-034, FR-035\nFR-036, FR-037",
        "Lecture processing completed; student navigates to Screen 7.",
        "Inspect generated notes under all five category tabs.",
        "Executive Overview (3 paragraphs), Key Concepts (5 cards), Definitions (with timestamps), and Examples present."
    ),
    (
        "TC-07",
        "Full-Text Keyword and Attribute Filtered Search",
        "FR-041, FR-042\nNFR-003",
        "Multiple processed lectures exist; student navigates to Screen 8.",
        "Enter query 'Recursion'. Apply filter Course Code = 'CSE-207'.",
        "Matching result cards returned in < 1.0s; 'Recursion' highlighted in snippet; clicking snippet deep-links to Screen 6."
    ),
    (
        "TC-08",
        "Standardized Print-Ready PDF Study Guide Export",
        "FR-044, FR-045\nNFR-017",
        "Study notes open on Screen 7.",
        "Click 'Download PDF' button.",
        "A4 portrait PDF downloaded; opens cleanly in Adobe Acrobat with formal title, margins, and page numbers."
    )
]

