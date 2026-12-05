
#!/usr/bin/env bash
set -Eeuo pipefail

# ==========================================
# APOLLO - Linux Dependency Installer
# ==========================================

PROJECT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
VENV_DIR="$PROJECT_DIR/.venv"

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

# ==========================================
# Install system dependencies
# ==========================================

info "Installing system dependencies..."

case "$DISTRO" in
    arch)
        sudo pacman -Sy --needed --noconfirm \
            python python-pip nodejs npm git curl
        ;;
    debian)
        sudo apt-get update
        sudo apt-get install -y \
            python3 python3-pip python3-venv \
            nodejs npm git curl
        ;;
    fedora)
        sudo dnf install -y \
            python3 python3-pip nodejs npm git curl
        ;;
esac

# ==========================================
# Verify versions
# ==========================================

command -v python3 >/dev/null || error "Python 3 missing."
command -v node >/dev/null || error "Node.js missing."
command -v npm >/dev/null || error "npm missing."

info "Python: $(python3 --version)"
info "Node: $(node --version)"
info "npm: $(npm --version)"

# ==========================================
# Install Ollama
# ==========================================

if ! command -v ollama >/dev/null 2>&1; then
    info "Installing Ollama..."
    curl -fsSL https://ollama.com/install.sh | sh
else
    info "Ollama is already installed."
fi

# ==========================================
# Start Ollama service
# ==========================================

if command -v systemctl >/dev/null 2>&1; then
    if systemctl list-unit-files ollama.service --no-legend 2>/dev/null | grep -q ollama; then
        info "Enabling Ollama service..."
        sudo systemctl enable --now ollama
    else
        warn "Ollama systemd service was not found."
    fi
else
    warn "systemd not detected. Start Ollama manually with: ollama serve"
fi

# ==========================================
# Create Python virtual environment
# ==========================================

info "Creating APOLLO virtual environment..."

if [[ ! -d "$VENV_DIR" ]]; then
    python3 -m venv "$VENV_DIR"
else
    info "Existing virtual environment found; preserving it."
fi

source "$VENV_DIR/bin/activate"

info "Updating pip..."
python -m pip install --upgrade pip

# ==========================================
# Install backend Python packages
# ==========================================

if [[ -f "$PROJECT_DIR/backend/requirements.txt" ]]; then
    info "Installing backend Python packages..."
    python -m pip install -r "$PROJECT_DIR/backend/requirements.txt"
else
    warn "backend/requirements.txt not found. Skipping Python packages."
fi

deactivate

# ==========================================
# Install frontend packages
# ==========================================

if [[ -f "$PROJECT_DIR/frontend/package.json" ]]; then
    info "Installing frontend npm packages..."
    cd "$PROJECT_DIR/frontend"

    if [[ -f package-lock.json ]]; then
        npm ci
    else
        npm install
    fi
else
    warn "frontend/package.json not found. Skipping frontend packages."
fi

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
# Finish
# ==========================================

echo
echo "=========================================="
info "APOLLO dependency installation complete!"
echo "=========================================="

echo
echo "Project: $PROJECT_DIR"
echo "Python environment: $VENV_DIR"
echo
echo "To activate the environment:"
echo "source \"$VENV_DIR/bin/activate\""
echo
echo "To start Ollama manually:"
echo "ollama serve"
echo
echo "Next: configure the APOLLO application launcher."
