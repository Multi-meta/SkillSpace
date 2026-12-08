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
