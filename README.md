# APOLLO

A self-hosted personal AI platform powered by Ollama.

## Accounts and private workspaces

APOLLO supports open account registration. Create an account from the sign-in screen using a username (3–32 characters: letters, numbers, `.`, `_`, or `-`) and a password of at least 8 characters.

Each account has:
- A unique user ID and independent sign-in session.
- Private conversations and message attachments.
- Independent long-term memories.
- Per-user preferences, including the selected model.

Passwords are stored as salted PBKDF2-HMAC-SHA256 hashes. API requests require a bearer session token; signing out revokes the current session. Account data is scoped by the authenticated user on the backend.

### Existing installations

The database upgrade is automatic and non-destructive. Existing conversations, memories, and settings without an owner are assigned to the first account registered after upgrading. Later accounts start with their own empty workspace. Back up `~/.local/share/apollo/apollo.db` before upgrading as a precaution.

### Local security note

APOLLO is designed for a trusted, self-hosted environment. Use HTTPS and restrict network access if exposing it beyond your own machine. Browser session tokens are stored locally by the frontend; protect access to the browser profile and host.

## Development

Backend:

```bash
cd backend
python -m pip install -r requirements.txt
uvicorn app.main:app --reload
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

The backend uses SQLite at `~/.local/share/apollo/apollo.db` by default. Set `APOLLO_DATA_DIR` to change the persistent data directory. Ollama defaults to `http://127.0.0.1:11434`; configure it with `APOLLO_OLLAMA_URL`.
