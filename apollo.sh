
#!/bin/sh

# APOLLO launcher — shell independent


PROJECT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
DATA="$HOME/.local/share/apollo"
BACKEND="$PROJECT/backend"
FRONTEND="$PROJECT/frontend"

BACKEND_PORT=8000
FRONTEND_PORT=5174

HOST="0.0.0.0"
LOCAL_HOST="127.0.0.1"

mkdir -p "$DATA/logs" "$DATA/pids"

stop_port() {
    PORT="$1"
    PIDS=$(lsof -ti "tcp:$PORT" 2>/dev/null)

    if [ -n "$PIDS" ]; then
        echo "$PIDS" | while read -r PID; do
            kill "$PID" 2>/dev/null || true
        done
        sleep 2
    fi
}

get_lan_ip() {
    IP=""

    # Preferred method on Linux
    if command -v ip >/dev/null 2>&1; then
        IP=$(ip -4 route get 1.1.1.1 2>/dev/null |
            awk '{
                for (i = 1; i <= NF; i++) {
                    if ($i == "src") {
                        print $(i + 1)
                        exit
                    }
                }
            }')
    fi

    # Fallback
    if [ -z "$IP" ] && command -v hostname >/dev/null 2>&1; then
        IP=$(hostname -I 2>/dev/null | awk '{print $1}')
    fi

    echo "$IP"
}

start_backend() {
    echo "Starting APOLLO backend..."
    stop_port "$BACKEND_PORT"

    cd "$BACKEND" || exit 1

    nohup "$PROJECT/.venv/bin/python" -m uvicorn \
        app.main:app \
        --host "$HOST" \
        --port "$BACKEND_PORT" \
        > "$DATA/logs/backend.log" 2>&1 &

    echo $! > "$DATA/pids/backend.pid"
}

start_frontend() {
    echo "Starting APOLLO frontend..."
    stop_port "$FRONTEND_PORT"

    cd "$FRONTEND" || exit 1

    nohup npm run dev -- \
        --host "$HOST" \
        --port "$FRONTEND_PORT" \
        > "$DATA/logs/frontend.log" 2>&1 &

    echo $! > "$DATA/pids/frontend.pid"
}

start_backend
start_frontend

echo ""
echo "Waiting for APOLLO services..."

i=0
until curl -fsS "http://$LOCAL_HOST:$BACKEND_PORT/docs" >/dev/null 2>&1 ||
      [ "$i" -ge 30 ]; do
    sleep 1
    i=$((i + 1))
done

BACKEND_OK=0
if curl -fsS "http://$LOCAL_HOST:$BACKEND_PORT/docs" >/dev/null 2>&1; then
    BACKEND_OK=1
fi

i=0
until curl -fsS "http://$LOCAL_HOST:$FRONTEND_PORT/" >/dev/null 2>&1 ||
      [ "$i" -ge 30 ]; do
    sleep 1
    i=$((i + 1))
done

FRONTEND_OK=0
if curl -fsS "http://$LOCAL_HOST:$FRONTEND_PORT/" >/dev/null 2>&1; then
    FRONTEND_OK=1
fi

LAN_IP=$(get_lan_ip)

echo ""
echo "========================================"
echo "             APOLLO STATUS"
echo "========================================"

if [ "$BACKEND_OK" -eq 1 ]; then
    echo "[OK] Backend running"
else
    echo "[ERROR] Backend failed to start"
    echo "Check: $DATA/logs/backend.log"
fi

if [ "$FRONTEND_OK" -eq 1 ]; then
    echo "[OK] Frontend running"
else
    echo "[ERROR] Frontend failed to start"
    echo "Check: $DATA/logs/frontend.log"
fi

echo ""
echo "LOCAL ACCESS"
echo "Frontend:  http://127.0.0.1:$FRONTEND_PORT/"
echo "Backend:   http://127.0.0.1:$BACKEND_PORT/"
echo "API docs:  http://127.0.0.1:$BACKEND_PORT/docs"

echo ""
echo "PHONE / LAN ACCESS"

if [ -n "$LAN_IP" ]; then
    echo "Frontend:  http://$LAN_IP:$FRONTEND_PORT/"
    echo "Backend:   http://$LAN_IP:$BACKEND_PORT/"
    echo "API docs:  http://$LAN_IP:$BACKEND_PORT/docs"
    echo ""
    echo "Connect your phone to the same Wi-Fi network."
else
    echo "Could not detect your LAN IP."
    echo "Check your network connection."
fi

echo ""
echo "Logs:"
echo "Backend:  $DATA/logs/backend.log"
echo "Frontend: $DATA/logs/frontend.log"

echo "========================================"

echo ""
echo "Opening APOLLO locally..."

if command -v xdg-open >/dev/null 2>&1; then
    if [ "$FRONTEND_OK" -eq 1 ]; then
        xdg-open "http://127.0.0.1:$FRONTEND_PORT/" >/dev/null 2>&1 &
    fi
else
    echo "Open http://127.0.0.1:$FRONTEND_PORT/"
fi

echo ""
echo "APOLLO launcher finished."
