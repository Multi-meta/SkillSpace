# Devlog

## Day 1: Server setup and authentication

- Added the Express API skeleton and `/api/health` endpoint.
- Added student registration, password hashing, and login with 15-minute access tokens.
- Added the API service to Docker Compose alongside the existing MongoDB service.

## Day 2: Refresh tokens and role-based access

- Added a `RefreshToken` model that stores SHA-256 hashes, expiry dates, revocation state, and replacement references. Expired records use a MongoDB TTL index.
- Added token helpers for 15-minute access JWTs and random 7-day refresh tokens.
- Updated login to set an HTTP-only `refreshToken` cookie. Added refresh rotation and reuse detection, logout, and `GET /api/auth/me`.
- Added `protect`, `optionalAuth`, and `allowRoles` middleware, plus temporary admin-only and student-only test routes.
- Added an environment-driven admin seed script (`npm run seed:admin`) and admin variables to `.env.example`.
- Verified admin/student route access and refresh/logout behavior in Postman. JavaScript syntax checks passed.
- Committed and pushed as `67c6ae5` (`Add refresh token auth and RBAC`).
- Follow-up: student profile fields remain optional at registration; make them required to match the project requirements.

## Day 3: Content structure and catalog APIs

- Added Branch, Course, and Lesson models with validation and the requested indexes.
- Added admin branch, course, and lesson management routes, including course publishing checks for lessons and paid-course previews.
- Added public branch, course search/filter, course detail, and branch hub endpoints. Public course details expose video URLs only for preview lessons.
- Added the student profile update endpoint with branch, year, and goal validation.
- Manually verified the Day 3 API flows in Postman, including admin/student permissions, course price rules, paid-course preview publishing, public video URL filtering, draft visibility, branch hub grouping, and profile validation.
- Day 3 API implementation was committed as `b2ed2cb` (`Add Day 3 content APIs`) and merged into `main`.

## Day 4: Test series, tests, questions, and CSV import

- Added TestSeries, Test, and Question Mongoose models with validation for categories, access, prices in paise, options, and test settings.
- Added admin-only test series CRUD and publish/unpublish endpoints, test CRUD, and question CRUD supporting one or multiple questions.
- Added public test series filtering and detail endpoints. Public details return test summaries and question counts without question text, options, explanations, or answers.
- Added CSV question import with Multer memory storage and a 1 MB limit, using `csv-parse`; added the six-row sample CSV with one deliberately invalid correct-answer value.
- Manually checked the admin content flow, student write permissions, CSV import and invalid-row reporting, paid-series preview publishing rule, public details, and the no-file-on-disk behavior in Postman. A filesystem search under `server` found no uploaded `questions.csv`.
- Published the manual-check GATE series and confirmed its public detail response contains test summaries and counts without question data.
- Manual test data note: repeated POST requests created duplicate test records, and the sample CSV was imported twice, leaving 10 imported questions on one test. The preview test exists but currently has 0 questions; add sample questions before treating it as a usable student sample test.

## Day 5: Access engine and enrollments

- Added the Pass and Enrollment models, including paise pricing, rule-based coverage, expiry, and a unique student/item enrollment index.
- Added a centralized access service for admin, free content, direct enrollments, Pass coverage, preview lessons, and preview tests.
- Added admin Pass CRUD and public Pass listing, details, coverage summaries, and Pass discovery for courses and test series.
- Added free enrollment, student enrollment listing, item access lookup, and course lesson access responses that omit video URLs for locked lessons.
- Ran the access test suite and manually checked the Day 5 flows in Postman and MongoDB Compass, including guest/student lesson visibility, repeat free enrollment, access lookup, Pass coverage and expiry, and Pass discovery.

## Day 6: Razorpay test payments

- Added the Payment model and Razorpay SDK configuration. The server requires a test Key ID (`rzp_test_`) and reads credentials from environment variables; `.env.example` documents the Key ID, Key Secret, and optional webhook secret.
- Added student-only order creation for published paid courses, test series, and Passes. The order amount comes from the database in paise, and students who already have access are rejected.
- Added payment signature verification using HMAC SHA-256 and `crypto.timingSafeEqual`. Successful verification marks the payment paid and creates an idempotent paid enrollment; Pass enrollments expire after the configured validity period.
- Added `GET /api/payments/my` and a local Razorpay Checkout test page at `docs/razorpay-test.html`.
- Manually completed course and Pass test-mode payment flows, checked successful and repeated verification, invalid-signature rejection, Pass expiry and covered-item access, and confirmed the real credentials remain in the ignored, untracked `server/.env` file.
- Fixed the verify route signature validator to accept 64-character SHA-256 hex signatures, and updated payment history item lookup to resolve the lowercase API item types to the registered Mongoose models.

## Day 7: Webhooks, admin sales, and user management

- Added `POST /api/payments/webhook` before JSON body parsing. It validates the raw-body HMAC SHA-256 signature using `RAZORPAY_WEBHOOK_SECRET`, processes captured/paid events through the idempotent payment service, and marks created payments failed for `payment.failed` events.
- Hardened payment completion so webhook retries can recover enrollment creation if an earlier attempt stopped after payment was marked paid. Paid payments are audited.
- Added admin payment listing with status/date filters and pagination, sales statistics (revenue in paise, paid payment count, users by branch, enrollment counts, active Pass enrollments, and top-selling items), paginated/searchable user listing, and a block/unblock endpoint.
- Added the AuditLog model/helper and audit events for content publish/unpublish, Pass creation/changes, user block/unblock, and paid payments.
- Updated auth middleware to check the current user status in MongoDB on protected requests, so blocking a user also rejects already-issued access tokens. Blocked users are not treated as authenticated by optional-auth routes.
- Added `scripts/signWebhook.js` for generating a local test signature. Configured a local-only webhook secret in the ignored `server/.env` and created `server/webhook.json` for the manual `payment.captured` Postman check; no Razorpay Dashboard webhook was configured.
- Manually verified valid webhook enrollment without calling `/verify`, duplicate webhook delivery, bad-signature rejection, blocked-user login/API behavior, admin stats, and audit log entries in MongoDB Compass. JavaScript syntax checks passed.

## Day 8: Timed test attempts and scoring

- Added the Attempt model with unique student/test/attempt-number and test/score indexes, shuffled question order, saved answers, timer fields, result counts, and tab-switch count.
- Added student endpoints to view test metadata, start or resume an attempt, save/update/clear an answer, submit idempotently, and view an attempt. The server sets start/end times, applies a five-second submit grace period, performs lazy expiry, and calculates the score from saved answers.
- Added a pure scoring service and Jest cases for all-correct, negative marking, unanswered, and mixed results (12 correct, 5 wrong, 3 unanswered scores 43).
- Kept correct options and explanations out of active attempts. Finished results are visible to the attempt owner, admins, and the recorded test creator; a different student is denied. New tests record their creator when created through the admin API.
- Manually exercised the attempt flow in Postman and verified student/admin/different-student result access. All 14 Jest tests passed.

## Day 9: Leaderboards, progress, analytics, and mistake notebook

- Added a 15-second in-memory leaderboard cache and a test leaderboard that keeps each student's best finished attempt, orders by score and time, returns the top 20 without email addresses, and includes the requesting student's rank and score.
- Added admin test analytics for finished attempt counts and score statistics, plus per-question accuracy using answer unwind and question lookup.
- Added the Progress model and student endpoints to mark accessible lessons complete, read course completion percentage, and save the last lesson.
- Added student topic analytics across finished attempts and a MistakeNote model/service with paginated filtering and reviewed-status updates.
- Manually exercised attempts with two student accounts and checked leaderboard results, admin analytics, course progress, and topic analytics in Postman. The mistakes endpoint returned an empty list despite wrong answers; mistake recording needs a fresh-attempt check before marking that flow verified.

## Day 10: Roadmap, company tracks, and content seeding

- Added `GET /api/roadmap` with optional authentication, student profile defaults, branch/year/goal filtering, ordered Foundation, Skills, Placement prep, and GATE/PSU phases, access-based labels, and course progress percentages.
- Added company track endpoints for distinct company tags and their published courses and test series.
- Added an idempotent JSON content seed script for branches, passes, courses/lessons, and test series/tests/questions, plus sample seed files and `seed:content` / `seed:reset` npm scripts. Reset targets content collections only.
- Updated optional authentication to load student profile values. Fixed free roadmap items to show `Start now` and corrected the roadmap phase test for skills tags.
- Ran the Jest suite: all 18 tests across 3 suites passed. Manually checked a roadmap response using student profile defaults; it returned the expected Year 2 ECE reason and the expected free/paid labels.

## Day 11: Sample branches, passes, courses, and quizzes

- Added eight ordered branch records with live and coming-soon statuses, short icon keys, and clearly sample/demo descriptions. Added the Placement Pass, GATE Advanced Pass, and PSU Pass with the requested paise prices, 365-day validity, and access rules.
- Added six free ECE academic courses and four paid ECE placement/PSU courses, with lessons, preview flags, sample descriptions, and a BHEL company tag used for demo filtering. Lesson video links use one shared open-licensed demo video URL.
- Added a paid ECE GATE series with two 10-question tests and a free preview test, a CSE GATE series with two 10-question tests, and three free 10-question academic quiz series. Questions have four options, answer indexes, explanations, and topic tags.
- Updated the content seed script to accept course seed files containing either one course object or an array of course objects. Updated the existing sample CSE course to reference the new `cse` branch slug.
- Seeded the local MongoDB database successfully. Confirmed the branch, pass, ECE course, and test-series listings through the API in Postman.

## Day 12: React frontend, authentication, and onboarding

- Created the Vite React client with Tailwind CSS, React Router, Axios, and a responsive SkillSpace landing page inspired by the supplied UI reference.
- Added the Axios client with credentialed requests, in-memory access-token handling, refresh and request retry, and logout handling when refresh fails.
- Added the auth context for registration, login, logout, profile updates, session restoration, and loading state. Connected it to the existing authentication and profile API routes.
- Added the navbar, protected role-based routes, loader, API error display, login and registration forms, onboarding form, and Not Found / Unauthorized pages. Branches, Roadmap, Passes, My Learning, and Admin pages are placeholders.
- Fixed a missing `BookOpen` import that caused a blank home page and prevented duplicate refresh calls during startup in React Strict Mode.
- Confirmed the client production build succeeds and manually verified that the home page loads and the login session persists after refresh.

## Day 13: Browsing experience and test-taking UI

- Added the home catalog sections for branch hubs, free academics, placement prep, GATE, and published Passes. Added branch directory search and live/coming-soon filters, branch hub category tabs and year filtering, course detail pages, and test-series list/detail pages.
- Added shared branch, course, series, price, badge, tabs, and pagination components. Added a persistent Test Series link to desktop and mobile navigation.
- Connected course preview playback and free enrollment to the access-aware lessons and enrollment APIs. Paid course and series pages show pass coverage and keep locked lesson videos hidden.
- Connected test rows to the existing attempt API. Students can start/resume an attempt, answer and navigate questions, see the server-timed countdown, submit, and view score totals. Active questions do not expose correct answers.
- Updated the public branch hub response with course descriptions and year ranges, and included test IDs in public test-series details for starting attempts.
- Made simultaneous test-start requests idempotently resume the in-progress attempt, avoiding a duplicate-key error during React Strict Mode development startup.
- Confirmed the client production build succeeds and manually checked the branch directory, course and series pages, test attempt flow, and UI navigation in Chrome.

## Day 14: Checkout, learning pages, and access-aware catalogs

- Added the client Razorpay checkout flow for paid courses, test series, and Passes. The flow creates orders through the API, loads Razorpay Checkout once, verifies successful payments on the server, and reports popup dismissal and payment failures.
- Added the Passes page with database-backed price, validity, coverage summaries, and active expiry dates. Added My Learning tabs for courses, test series, and Passes, with course progress and Pass expiry information.
- Added the course player with server-filtered lesson access, preview playback, YouTube embeds and HTML5 video, lesson completion, saved last lesson, and progress display. Connected course and series Unlock buttons to checkout.
- Updated course cards to show Paid or Access granted based on the access API. Updated branch hubs to render branch-assigned courses only; categories without courses show Coming soon instead of common-level courses from other branches.
- Checked the local MongoDB data and access decision for the student account used during payment verification. The account has one paid course enrollment; the server allows that course and denies access to the other paid courses. No Pass enrollment was present.
- Manually verified test-mode course and Pass checkout, payment popup dismissal, branch filtering, access labels, and the learning flow in the client. The progress API returns completion counts and last lesson but not completed lesson IDs, so previously completed lesson checkmarks cannot be restored after a reload.

## Day 15: Personal roadmap, company tracks, and student profile

- Replaced the roadmap placeholder with a personalized roadmap page backed by the Day 10 API. Students can use their saved branch, year, and goal or adjust the selectors; guests can preview a roadmap. Phases show access labels, course progress, next-step links, and Pass suggestions.
- Added company track directory and detail pages, showing published courses and test series for each company tag.
- Added the student dashboard and profile editor. Students can update their branch, year, and goal through `PATCH /api/me/profile`, then use those saved preferences on the roadmap. Added roadmap calls to action and navigation links.
- Improved Pass details to list the specific published courses and test series covered by each Pass, with links from both the Pass catalog and My Learning.
- Added test attempt history to My Learning, including individual attempt scores and a highest-score indicator. Active Pass-covered test series are also listed in My Learning. Updated the test-taking flow to support five total attempts while preserving each attempt record and score.
- Added student, teacher, and admin login selection with server-side role verification against the Users collection. Registration remains student-only. Added password visibility toggles to login and registration forms.
- Fixed a conflicting MongoDB update in mistake-note recording that could return an error after a test score had already been saved. Mistake-note failures no longer fail test submission.
- Confirmed the client production build succeeds and the existing server Jest suite passes (18 tests across 3 suites). Manually checked the roadmap, profile update, Pass coverage, checkout access, test attempt history, and reattempt scoring flows.
