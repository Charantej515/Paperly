# Paperly — Architecture

This document describes the system design, data model, authentication flow, and API surface of Paperly.

## Overview

Paperly is a single-page application backed by a REST API, deployed as one Render Web Service where Django serves both the JSON API and the compiled frontend.

```
Browser (React SPA)
        │
        │  fetch (RTK Query)        served by Django in prod
        ▼
Django REST Framework  ── JWT auth ──►  SimpleJWT
        │
        ├── SQLite (dev) / PostgreSQL (prod)
        ├── Whitenoise (static + built frontend)
        └── SMTP mail backend (OTP delivered by email)
```

- **Dev mode:** Vite dev server on `:5173` proxies `/api/*` → Django on `:8000`.
- **Production mode:** Django serves `client/dist/index.html` at `/` and its `/static/*` assets via Whitenoise.

## Stack

| Layer     | Technology |
|-----------|------------|
| Frontend  | React 18, Vite, TypeScript, Tailwind CSS v4, Redux Toolkit + RTK Query, TipTap, Lucide |
| Backend   | Django 4.2, Django REST Framework, SimpleJWT, django-cors-headers, Whitenoise |
| Database  | SQLite (dev), PostgreSQL (prod, via `dj-database-url`) |
| Parsing   | `python-docx` (.docx), hand-written markdown parser + built-in `markdown` (.md), plain text (.txt) |

## Data model

All models live in `backend/core/models.py`.

### User (`auth_user`)
Custom user based on Django's `AbstractUser`.
- `email` — unique, the login identifier (`USERNAME_FIELD`).
- `username = None` — username removed.
- `first_name`, `last_name` — free text + full display name derived from these.
- Custom `UserManager` (`_create_user`, `create_user`, `create_superuser`) so no username is ever required.
- **Important:** users are NOT created until their registration OTP is verified. `is_active` flips to `True` on successful verification.

### Document (`document`)
The collaborative document.
- `title` (CharField, default `Untitled`)
- `content` (JSONField) — stored as **TipTap JSON** so it round-trips directly into the editor.
- `creator` (FK → `User`) — the sole owner. Only the creator can **delete**, **share**, and **revoke**.
- `created_at`, `updated_at` (auto); default ordering by `-updated_at`.

### DocumentShare (`document_share`)
A many-to-many join between `User` and `Document` carrying a permission level.
- `permission` — `view` or `edit`.
- `unique_together = [document, user]` — one share row per user/document.

### EmailOTP (`email_otp`)
One-time passcode for registration.
- `email`, `code`, `purpose`, `expires_at`, `used`.

## Authentication

1. **Register** — `POST /api/auth/register/` with `email`, `first_name`, `last_name`. If the email is free, a random OTP is generated, saved, and emailed to the user via SMTP.
2. **Verify OTP** — `POST /api/auth/verify-otp/` with `email`, `code`. On success the user is created/activated and **JWT access + refresh tokens** are returned.
3. **Login** — `POST /api/auth/login/` (SimpleJWT `TokenObtainPairView`) with `email` + `password`.
4. **Refresh** — `POST /api/auth/refresh/` (SimpleJWT `TokenRefreshView`, rotates refresh tokens).

Access tokens live 60 minutes; refresh tokens 7 days. The frontend stores tokens in `localStorage` via a small `tokenStore` helper and attaches `Authorization: Bearer <access>` to every request. A base-query wrapper automatically refreshes on a 401.

## Access control (`core/permissions.py`)

- Any authenticated user can **list** and **create** documents.
- A `Document` is visible in a user's list if they are the **creator** **or** have a **share** on it.
- **Detail/update/edit/upload** require the `IsCreatorOrShared` permission:
  - creator → full access,
  - share with `edit` → can edit / upload,
  - share with `view` → read-only.
- **Delete / share / revoke** are additionally restricted at the view layer to the **creator only**.

## API endpoints

Base path: `/api/`

| Method | Path | Description |
|--------|------|-------------|
| POST | `/auth/register/` | Request a registration OTP (returns demo OTP). |
| POST | `/auth/verify-otp/` | Verify OTP → activates user, returns JWTs. |
| POST | `/auth/login/` | Email + password → JWTs. |
| POST | `/auth/refresh/` | Refresh an access token. |
| GET | `/auth/me/` | Current user profile. |
| GET | `/users/search/?q=` | Search registered users by email/name for sharing. |
| GET | `/documents/` | List documents the user can access. |
| POST | `/documents/` | Create a document. |
| GET | `/documents/{id}/` | Retrieve a document (with shares). |
| PATCH/PUT | `/documents/{id}/` | Update title/content. |
| DELETE | `/documents/{id}/` | Delete (creator only). |
| POST | `/documents/{id}/share/` | Grant access to a user (creator). |
| POST | `/documents/{id}/revoke/` | Revoke a user's access (creator). |
| POST | `/documents/{id}/upload/` | Import `.txt` / `.md` / `.docx` (max 5 MB). |

## File import

`backend/core/utils/file_parser.py` converts uploaded files into TipTap JSON entirely **in memory**:
- `.txt` → paragraphs.
- `.md` → headings, bold/italic, lists, code blocks, links (hand-written parser) using the `markdown` AST where practical.
- `.docx` → parsed with `python-docx` into paragraphs and basic inline styles.

Files are never persisted; only the resulting editor JSON is saved to the `Document.content`. A HTML-escape/whitelist guard prevents script injection from imported content.

## Frontend structure (`client/src`)

- `app/store.ts` — Redux store.
- `app/api.ts` — `fetchBaseQuery` (absolute base URL from `window.location.origin`) plus a 401-refresh wrapper and a `tokenStore` helper.
- `features/documents/documentsApi.ts` — RTK Query slice for documents CRUD, share, revoke, upload.
- `features/auth/authApi.ts` — plain fetch-based auth (register, verify OTP, login).
- `pages/` — `Login`, `Register`, `Dashboard`, `EditorPage`.
- `features/editor/` — TipTap editor + toolbar with auto-save and permission-aware read-only mode.

## Testing

- **Backend:** `python manage.py test core` — 11 tests covering auth, document CRUD, permissions, sharing, and file parsing.
- **Frontend:** Vitest + jsdom + Testing Library validates the RTK Query `getDocuments` flow (endpoint URL + bearer header + data shape). Run with `npm test` in `client/`.

## Production hosting (Render)

Single Web Service running:

```bash
python manage.py migrate --noinput && python manage.py collectstatic --noinput && gunicorn paperly.wsgi:application
```

Required environment variables:

| Variable | Purpose |
|----------|---------|
| `SECRET_KEY` | Django secret (set to a random value). |
| `DEBUG` | `False` in production. |
| `ALLOWED_HOSTS` | e.g. `paperly-xxxx.onrender.com` |
| `DATABASE_URL` | PostgreSQL connection string (Render Postgres). |

Because the frontend is built with `vite build --base=/static/` and collected into Django's static files, the whole app runs on a single origin with no separate static host.
