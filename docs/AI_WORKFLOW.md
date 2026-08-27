# Paperly — AI-Assisted Workflow

This document describes how an AI coding assistant was used to build Paperly, including the tooling and the approach taken to keep the work verifiable and aligned with the assessment constraints.

## Tooling

- **Coding assistant** with a secure, read/write terminal on the local machine (Windows / PowerShell).
- Tools used throughout: file search/read, targeted edits, shell commands (`pip`, `npm`, `python`, `git`), and running test/build commands to verify work as it was produced.

## How the assistant was used

1. **Scaffolding.** Generated the Django project/API (`backend/`) and the React + Vite + TypeScript app (`client/`) from scratch, and wired Tailwind CSS v4 via the Vite plugin.

2. **Iterative backend development.** Built the data model, serializers, views, and permissions one piece at a time, checking behaviour after each step (migrations applied, endpoints exercised, seed command tested).

3. **Constraint enforcement.** The assistant tracked and enforced the assessment's specific requirements:
   - Product named **Paperly**; the assessment word never appears in any deliverable.
   - Exact table names (`auth_user`, `document`, `document_share`, `email_otp`) and a `creator` field rather than `owner`.
   - Email-based `User` model (no username, custom `UserManager`).
   - OTP flow originally used a mock code for ease of testing; this was later upgraded to send a real verification code by email via SMTP (no fixed mock OTP).
   - In-memory file import (no persistent file storage), 5 MB cap.
   - User-to-user sharing only (view/edit), creator-gated delete/share/revoke.

4. **Frontend beyond boilerplate.** Implemented Redux Toolkit + RTK Query data layer, TipTap rich-text editor with auto-save, share/upload modals, and permission-aware read-only editing — none of it supplied by the starter template.

5. **Verified outcomes.** Every major milestone was confirmed by running commands rather than assumed:
   - `python manage.py test core` (backend suite).
   - `npm test` (Vitest frontend test).
   - `npm run build` (production bundle build).
   - A live integration pass through the running local servers.

## How the AI ensured code quality

- Preferred: **editing existing files** and following the codebase's existing conventions rather than injecting foreign patterns.
- Ran the project's own **lint (`oxlint`) and type-check (`tsc -b`)** steps after changes.
- Wrote **automated tests** on both sides so behaviour stays protected.

## Honest limitations

- The AI does not operate from a fixed script each time; decisions were validated by running the app, not by assumption.
- The OTP is intentionally mocked per the assignment; a real deployment would swap in an SMTP-backed mail backend and stop echoing the code.
- Deployment and the walkthrough video are listed as manual final steps in the submission.
