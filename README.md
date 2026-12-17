<div align="center">

# ☀️ APOLLO

### Your AI. Your machine. Your rules.

A self-hosted AI assistant powered by [Ollama](https://ollama.com), with a clean web interface, persistent conversations, image input, and searchable long-term memory.

<br />

![Python](https://img.shields.io/badge/Python-FastAPI-3776AB?style=for-the-badge&logo=python&logoColor=white)
![Frontend](https://img.shields.io/badge/Frontend-React%20%2B%20TypeScript-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Inference](https://img.shields.io/badge/AI-Ollama-black?style=for-the-badge)
![Storage](https://img.shields.io/badge/Storage-SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white)

</div>

---

## ✨ What is APOLLO?

APOLLO is a locally hosted personal AI assistant. It connects a browser-based chat interface to models running on your own machine through Ollama. Your conversations and saved memories are stored locally, giving you control over your assistant and its data.

## 🚀 Features

- **Local AI chat** — chat with models served by your own Ollama instance.
- **Image attachments** — include images in messages (PNG, JPEG, WebP, and GIF; up to 8 images per message).
- **Conversation history** — conversations are saved in SQLite and can be searched, renamed, and deleted.
- **Long-term memory** — create, edit, search, and delete memories; relevant memories can be retrieved and added to chat context.
- **Model management** — browse installed and running models, inspect model information, pull new models, and unload or delete models.
- **System overview** — check backend and Ollama connectivity from the interface.
- **LAN access** — the launcher can make the interface available to other devices on your local network.

## 🧱 Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Lucide React |
| Backend | Python, FastAPI, Uvicorn, HTTPX |
| Model runtime | Ollama |
| Persistent storage | SQLite |

## 🗂️ Project structure

```text
Apollo-main/
├── apollo.sh                 # Starts the backend and frontend
├── install.sh                # Linux dependency installer
├── backend/
│   ├── app/
│   │   ├── main.py           # FastAPI application and API routes
│   │   ├── database.py       # SQLite database setup and access
│   │   └── providers/
│   │       ├── base.py
│   │       └── ollama.py     # Ollama integration
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── App.tsx
    │   ├── App.css
    │   └── ...
    └── package.json
```

## ⚙️ Getting started

### Requirements

- Linux (the bundled installer supports Arch, Debian/Ubuntu-based, and Fedora-based systems)
- Python 3, Node.js, and npm
- [Ollama](https://ollama.com/download)

### 1. Clone the repository

```bash
git clone <[YOUR_REPOSITORY_URL](https://github.com/damanchakraborty/Apollo.git)>
cd Apollo
```

### 2. Install dependencies

The installer checks the system requirements, installs Ollama if it is missing, creates a Python virtual environment, installs backend and frontend dependencies, and builds the frontend.

```bash
chmod +x install.sh apollo.sh
./install.sh
```

> **Note:** The installer uses your system package manager and may synchronize or upgrade system packages. Review `install.sh` before running it if you do not want it to make system-level changes.

### 3. Start APOLLO

```bash
./apollo.sh
```

When the services are ready, open:

- **Web interface:** http://127.0.0.1:5174/
- **Backend API:** http://127.0.0.1:8000/
- **Interactive API docs:** http://127.0.0.1:8000/docs

The launcher starts the backend and Vite frontend, prints their status and log locations, and attempts to open the web interface.

### 4. Choose a model

APOLLO uses Ollama for model inference. The default model configured by the backend is `llava:latest`. If you did not download it during installation, you can pull it with:

```bash
ollama pull llava:latest
```

Make sure Ollama is running. To start it manually:

```bash
ollama serve
```

You can then select an installed model in APOLLO's chat interface or manage models from the **Models** page.

## 🔧 Configuration

The backend supports these environment variables:

| Variable | Default | Description |
|---|---|---|
| `APOLLO_OLLAMA_URL` | `http://127.0.0.1:11434` | Base URL of the Ollama server |
| `APOLLO_DEFAULT_MODEL` | `llava:latest` | Default model name |
| `APOLLO_DATA_DIR` | `~/.local/share/apollo` | Directory for application data, including the SQLite database and image attachments |
| `APOLLO_DEBUG_CHAT` | `false` | Enables the backend's chat debug flag |

For example, to use an Ollama server at a different address:

```bash
APOLLO_OLLAMA_URL=http://192.168.1.50:11434 ./apollo.sh
```

## 🛠️ Development

If you prefer to run the services separately, first install the dependencies with `./install.sh`.

**Backend** (terminal 1):

```bash
cd backend
source ../.venv/bin/activate
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

**Frontend** (terminal 2):

```bash
cd frontend
npm run dev -- --host 127.0.0.1 --port 5174
```

Useful frontend commands:

```bash
npm run build    # Type-check and create a production build
npm run lint     # Run Oxlint
npm run preview  # Preview the production build
```

## 🔐 Data & network notes

- APOLLO stores its application data under `~/.local/share/apollo` by default. Set `APOLLO_DATA_DIR` to use another location.
- The launcher binds the services to `0.0.0.0` so devices on your LAN can reach them. Only run it on a trusted network and use appropriate firewall controls. The current project does not implement user authentication, so do not expose it directly to the public internet.
- Your model runtime is Ollama; available models and hardware requirements depend on the model you choose.

## 🗺️ How it fits together

```mermaid
flowchart TD
    A[Browser / React UI] <-->|HTTP API| B[FastAPI backend]
    B <-->|Model requests| C[Ollama]
    B <--> D[(SQLite database)]
    B <--> E[(Local image storage)]
    C --> F[Locally hosted model]
```

## 🤝 Contributing

Contributions, bug reports, and ideas are welcome. If you are opening an issue, include the steps to reproduce the problem, relevant logs, and your environment details. Avoid posting private conversation data or other sensitive information.

## 📄 License

No license file was included in this repository snapshot. Until a license is added, all rights remain with the copyright holder; please do not assume the project is open source or reuse it under an unstated license.

---

<div align="center">

**APOLLO — intelligence, on your terms.**

</div>
