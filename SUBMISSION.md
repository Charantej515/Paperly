# Paperly — Assessment Submission

This document summarises what was built for the software engineering assessment and how to review it.

> Product name: **Paperly** (the assessment title word is handled purely as context and does not appear in any deliverable).

## What was built

A full-stack, collaborative document editor:

- **Rich-text editor** (TipTap) with headings, bold/italic/underline, lists, code blocks, undo/redo, and **auto-save**.
- **Email-based sign-up** with a real verification code emailed to the user (SMTP via `.env`) and JWT session management (access + rotating refresh tokens).
- **Document dashboard** to create, rename, and delete documents.
- **User-to-user sharing** — grant **view** or **edit** to registered users and revoke access anytime; the UI adapts to the user's permission (viewers get a read-only editor).
- **File import** — `.txt`, `.md`, `.docx` (max 5 MB) parsed in-memory to editor JSON, never stored to disk.
- **Avatars** via Gravatar, **responses/responsive** permission-aware UI throughout.

## Stack

| Layer     | Technology |
|-----------|------------|
| Frontend  | React 18, Vite, TypeScript, Tailwind CSS v4, Redux Toolkit / RTQ Query, TipTap, Lucide |
| Backend   | Django 4.2, Django REST Framework, SimpleJWT, Whitenoise |
| Database  | SQLite (dev) / PostgreSQL (prod) |
| Deploy    | Render (single Web Service) |

## Reviewing the code

- `backend/` — Django API, models, serializers, views, permissions, tests.
- `client/` — React frontend, editor, data layer, tests.
- `docs/ARCHITECTURE.md` — system design and API reference.
- `docs/AI_WORKFLOW.md` — how an AI assistant was used to build it.
- `README.md` — setup, tests, and run instructions.

## Seed users

Run `python manage.py seed` (password for all: `password123`):

| Email             | Role    |
|-------------------|---------|
| owner@test.com    | creator |
| editor@test.com   | editor  |
| viewer@test.com   | viewer  |

Demo documents are created so sharing (view/edit) behaviour is immediately visible.

## Automated tests

- **Backend:** `python manage.py test core` (authentication, CRUD, permissions, sharing, file parsing).
- **Frontend:** `npm test` in `client/` (Vitest — validates the documents list query flow).

## Final manual steps (not yet complete)

- [ ] Deploy to Render and verify the live URL.
- [ ] Record a 3–5 minute walkthrough video and capture the unlisted link in `VIDEO_URL.txt`.
