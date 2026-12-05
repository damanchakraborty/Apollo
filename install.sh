
#!/usr/bin/env bash
set -Eeuo pipefail

# ==========================================
# APOLLO - Linux Dependency Installer
# ==========================================

PROJECT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
VENV_DIR="$PROJECT_DIR/.venv"
FRONTEND_DIR="$PROJECT_DIR/frontend"
BACKEND_DIR="$PROJECT_DIR/backend"

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

info() {
    echo -e "${GREEN}[APOLLO]${NC} $1"
}

warn() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

error() {
    echo -e "${RED}[ERROR]${NC} $1"
    exit 1
}

trap 'error "Installation failed at line $LINENO. Check the output above."' ERR

# ==========================================
# Initial checks
# ==========================================

if [[ $EUID -eq 0 ]]; then
    error "Run this installer as a normal user, not root."
fi

command -v sudo >/dev/null 2>&1 || error "sudo is required."

# ==========================================
# Detect distribution
# ==========================================

if command -v pacman >/dev/null 2>&1; then
    DISTRO="arch"
elif command -v apt-get >/dev/null 2>&1; then
    DISTRO="debian"
elif command -v dnf >/dev/null 2>&1; then
    DISTRO="fedora"
else
    error "Unsupported Linux distribution."
fi

info "Detected distribution: $DISTRO"
info "Project directory: $PROJECT_DIR"

# ==========================================
# System package synchronization
# ==========================================

info "Checking and synchronizing system packages..."

case "$DISTRO" in
    arch)
        warn "Arch Linux requires full system upgrades."
        warn "This may update packages beyond APOLLO dependencies."
        sudo pacman -Syu --needed \
            python python-pip nodejs npm git curl
        ;;

    debian)
        sudo apt-get update
        sudo apt-get upgrade -y
        sudo apt-get install -y \
            python3 python3-pip python3-venv \
            nodejs npm git curl
        ;;

    fedora)
        sudo dnf upgrade --refresh -y
        sudo dnf install -y \
            python3 python3-pip nodejs npm git curl
        ;;
esac

# ==========================================
# Runtime verification
# ==========================================

info "Checking installed runtimes..."

command -v python3 >/dev/null 2>&1 || error "Python 3 missing."
command -v node >/dev/null 2>&1 || error "Node.js missing."
command -v npm >/dev/null 2>&1 || error "npm missing."

# Verify Python actually starts.
python3 --version || error "Python is installed but cannot execute."

# Verify Node actually starts.
node --version || error "Node.js is installed but cannot execute."

# Verify npm actually starts.
npm --version || error "npm is installed but cannot execute."

# Check shared library dependencies on Arch.
if [[ "$DISTRO" == "arch" ]] && command -v ldd >/dev/null 2>&1; then
    NODE_BIN="$(readlink -f "$(command -v node)")"
    PYTHON_BIN="$(readlink -f "$(command -v python3)")"

    info "Checking Node.js shared libraries..."

    NODE_MISSING="$(ldd "$NODE_BIN" 2>/dev/null | grep 'not found' || true)"

    if [[ -n "$NODE_MISSING" ]]; then
        echo "$NODE_MISSING"
        error "Node.js has missing shared libraries. Repair your system packages first."
    fi

    info "Checking Python shared libraries..."

    PYTHON_MISSING="$(ldd "$PYTHON_BIN" 2>/dev/null | grep 'not found' || true)"

    if [[ -n "$PYTHON_MISSING" ]]; then
        echo "$PYTHON_MISSING"
        error "Python has missing shared libraries. Repair your system packages first."
    fi
fi

info "Python: $(python3 --version)"
info "Node: $(node --version)"
info "npm: $(npm --version)"

# ==========================================
# Check project structure
# ==========================================

[[ -d "$BACKEND_DIR" ]] || error "backend directory not found."
[[ -d "$FRONTEND_DIR" ]] || error "frontend directory not found."

[[ -f "$FRONTEND_DIR/package.json" ]] || error "frontend/package.json not found."
[[ -f "$BACKEND_DIR/requirements.txt" ]] || warn "backend/requirements.txt not found."

# ==========================================
# Install Ollama
# ==========================================

if ! command -v ollama >/dev/null 2>&1; then
    info "Installing Ollama..."
    curl -fsSL https://ollama.com/install.sh | sh
else
    info "Ollama is already installed."
fi

command -v ollama >/dev/null 2>&1 || error "Ollama installation failed."

info "Ollama: $(ollama --version 2>/dev/null || echo installed)"

# ==========================================
# Start Ollama service
# ==========================================

if command -v systemctl >/dev/null 2>&1; then
    if systemctl list-unit-files ollama.service --no-legend 2>/dev/null | grep -q ollama; then
        info "Enabling Ollama service..."
        sudo systemctl enable --now ollama
    else
        warn "Ollama systemd service was not found."
        warn "You may need to start Ollama manually using: ollama serve"
    fi
else
    warn "systemd not detected. Start Ollama manually with: ollama serve"
fi

# ==========================================
# Python virtual environment
# ==========================================

info "Checking APOLLO Python environment..."

RECREATE_VENV=0

if [[ -d "$VENV_DIR" ]]; then
    if [[ ! -x "$VENV_DIR/bin/python" ]]; then
        warn "Existing virtual environment is incomplete."
        RECREATE_VENV=1
    elif ! "$VENV_DIR/bin/python" --version >/dev/null 2>&1; then
        warn "Existing virtual environment cannot execute Python."
        RECREATE_VENV=1
    fi
fi

if [[ "$RECREATE_VENV" -eq 1 ]]; then
    warn "Recreating broken virtual environment."
    rm -rf "$VENV_DIR"
fi

if [[ ! -d "$VENV_DIR" ]]; then
    info "Creating Python virtual environment..."
    python3 -m venv "$VENV_DIR"
else
    info "Existing virtual environment is working; preserving it."
fi

source "$VENV_DIR/bin/activate"

python --version || error "Virtual environment Python failed."

info "Updating pip..."
python -m pip install --upgrade pip

# ==========================================
# Backend dependencies
# ==========================================

if [[ -f "$BACKEND_DIR/requirements.txt" ]]; then
    info "Installing backend Python packages..."
    python -m pip install -r "$BACKEND_DIR/requirements.txt"
    python -m pip check || error "Python dependency conflicts detected."
else
    warn "Skipping Python dependencies."
fi

deactivate

# ==========================================
# Frontend dependencies
# ==========================================

info "Checking frontend dependencies..."

cd "$FRONTEND_DIR"

if [[ -f package-lock.json ]]; then
    info "Installing locked npm dependencies..."
    npm ci
else
    warn "No package-lock.json found. Using npm install."
    npm install
fi

# Verify npm dependency tree.
npm ls --depth=0 || error "Frontend dependency verification failed."

# ==========================================
# Frontend production build
# ==========================================

info "Building APOLLO frontend..."

npm run build || error "Frontend production build failed."

cd "$PROJECT_DIR"

# ==========================================
# Check LLaVA model
# ==========================================

if command -v ollama >/dev/null 2>&1; then
    if ollama list 2>/dev/null | grep -q 'llava:latest'; then
        info "llava:latest is already installed."
    else
        echo
        read -r -p "Download llava:latest now? (y/N): " DOWNLOAD_MODEL

        if [[ "$DOWNLOAD_MODEL" =~ ^[Yy]$ ]]; then
            ollama pull llava:latest
        else
            warn "You can download it later using: ollama pull llava:latest"
        fi
    fi
fi

# ==========================================
# Final verification
# ==========================================

info "Running final checks..."

python3 --version
node --version
npm --version
ollama --version

echo
echo "=========================================="
info "APOLLO dependency installation complete!"
echo "=========================================="

echo
echo "Project: $PROJECT_DIR"
echo "Python environment: $VENV_DIR"
echo "Frontend build: $FRONTEND_DIR/dist"
echo
echo "To start the backend:"
echo "cd \"$BACKEND_DIR\""
echo "source \"$VENV_DIR/bin/activate\""
echo "uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"
echo
echo "To start the frontend:"
echo "cd \"$FRONTEND_DIR\""
echo "npm run dev -- --host 127.0.0.1"
echo
echo "To start Ollama manually:"
echo "ollama serve"
