# Paperly

Paperly is a lightweight collaborative document editor built as a full-stack web application. It provides rich-text editing, file import, user-to-user sharing, and persistent document storage behind a friendly dashboard.

- **Frontend:** React 18 + Vite + TypeScript 6, Tailwind CSS v4, Redux Toolkit / RTK Query, TipTap (rich text), Lucide icons
- **Backend:** Django 4.2 + Django REST Framework, SimpleJWT authentication, SQLite (dev) / PostgreSQL (prod)
- **Deployment:** Render (single Web Service — Django serves the production SPA and static assets)

> This project was built for a software engineering assessment. See `SUBMISSION.md` for the submission summary and `docs/` for architecture and workflow notes.

---

## Features

- **Email-based authentication** with SimpleJWT access/refresh tokens. Registration sends a real verification code by email (SMTP, configurable via `.env`).
- **Rich-text editing** powered by TipTap (headings, bold/italic/underline, lists, code blocks, historical undo/redo).
- **Auto-save** editor with explicit save feedback.
- **Document management** — create, rename, and delete documents from the dashboard.
- **User-to-user sharing** — a document creator can grant **view** or **edit** permission to any registered user, and revoke access at any time.
- **File import** — upload `.txt`, `.md`, or `.docx` files (max 5 MB). Files are parsed in-memory into editor JSON and then discarded; nothing is stored permanently.
- **Avatar via Gravatar** based on the user's email.
- **Responsive dashboard** with permission-aware UI (editors see edit controls, viewers see a read-only editor).

## Core flows

```text
Register → email receives OTP → verify → login → dashboard
   → create/edit documents (auto-save)
   → share with other users (view/edit) or revoke
   → import .txt/.md/.docx to seed a document
```

## Repository layout

```text
.
├── backend/                 # Django REST API + built frontend hosting
│   ├── paperly/             # Django project (settings, urls)
│   ├── core/                # App: models, serializers, views, permissions, tests
│   │   ├── models.py        # User, Document, DocumentShare, EmailOTP
│   │   ├── views.py         # auth + document endpoints, SPA view
│   │   ├── permissions.py   # creator/share permission logic
│   │   ├── tests.py         # backend test suite
│   │   └── utils/file_parser.py  # .txt / .md / .docx → TipTap JSON
│   └── requirements.txt
└── client/                  # React + Vite frontend
    ├── src/features/...     # documents, auth, editor
    ├── src/pages/           # Login, Register, Dashboard, EditorPage
    └── src/app/             # Redux store, RTK Query API slices
```

## Prerequisites

- Python 3.10+
- Node.js 18+ and npm

## Setup — Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate   | macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed        # optional: seed demo users + documents
python manage.py runserver
```

The API is served at `http://localhost:8000/api/`.

### Seed data

The `seed` management command creates three users (password `password123`):

| Email             | Role    |
|-------------------|---------|
| owner@test.com    | creator |
| editor@test.com   | editor  |
| viewer@test.com   | viewer  |

It also creates two demo documents and a shared document so you can see view/edit behaviour immediately.

## Setup — Frontend

```bash
cd client
npm install
npm run dev
```

The Vite dev server runs at `http://localhost:5173` and proxies `/api` to `http://localhost:8000`.

## Tests

```bash
# Backend (Django test runner)
cd backend && python manage.py test core

# Frontend (Vitest + jsdom + Testing Library)
cd client && npm test
```

## Production build (served by Django)

```bash
cd client
npm run build        # outputs to client/dist with base /static/
cd ../backend
python manage.py collectstatic --noinput
python manage.py runserver
```

Open `http://localhost:8000/` — Django serves the built SPA and its `/static/*` assets via Whitenoise.

## Deployment

Deployment is configured for Render as a **single Web Service** where Django serves both the API and the built frontend. See `docs/ARCHITECTURE.md` for details and the required environment variables.

---

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — system design, data model, API endpoints
- [`docs/AI_WORKFLOW.md`](docs/AI_WORKFLOW.md) — how an AI assistant was used during development
- [`SUBMISSION.md`](SUBMISSION.md) — assessment submission summary
