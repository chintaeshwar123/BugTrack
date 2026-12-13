# CodeZero Activity Report – BugTrack

## Project Overview

BugTrack is a full-stack IT issue and bug tracking system.

- AI Tool: CodeZero
- IDE: Visual Studio Code
- AI Provider: OpenRouter
- Date: 13 December 2026

## Activity 1: Backend Authentication Security

### Task
Review and improve the existing backend authentication security.

### Improvements Implemented
- Added password hashing using a pre-save hook.
- Added a comparePassword method.
- Improved login and registration logic.
- Enhanced authentication middleware.
- Reviewed existing JWT secret validation.
- Preserved existing authentication functionality.

### Files Modified
- backend/models/User.js
- backend/routes/auth.js
- backend/middleware/auth.js

### Verification
- Executed npm test.
- Tests passed: 5
- Tests failed: 0
- MongoDB connected successfully.
- Backend API started on port 5000.
- Frontend dashboard loaded successfully.

### Evidence

![CodeZero Completed Task](screenshots/codezero-task.png)

![Backend Test Results](screenshots/backend-tests.png)

## GitHub Integration

Authentication security improvements were committed and
successfully pushed to the main branch.

Commit: 02e69b4

## Security Precautions

- The .env file was not modified.
- Changes were limited to the three authentication files.
- Existing functionality was checked after implementation.

## Verification Limitations

A live login test against a user record with a missing
password hash was not performed.
## Activity 2: Issues API Security and Validation

### Date
13 December 2026

### Task
Review and improve the BugTrack Issues API using CodeZero.

### Improvements Implemented
- Enhanced issue input validation.
- Improved search by title and description.
- Added pagination and query parameter validation.
- Improved status and priority normalization.
- Strengthened reporter and assignee protection.

### Files Modified
- backend/models/Issue.js
- backend/routes/issues.js

### Verification Results
- Backend tests passed: 5
- Backend tests failed: 0
- Application functionality manually checked.
- 72 lines added and 5 lines removed.
- Changes merged into main and pushed to GitHub.

### Evidence
![Issues API Tests](screenshots/issues-hardening-tests.png)

### Verification Limitations
Existing automated tests passed. Dedicated tests for all
new API behaviors have not been independently confirmed.