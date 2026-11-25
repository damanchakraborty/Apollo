
#!/bin/sh

# APOLLO launcher — shell independent

PROJECT="$HOME/Projects/APOLLO"
DATA="$HOME/.local/share/apollo"
BACKEND="$PROJECT/backend"
FRONTEND="$PROJECT/frontend"

BACKEND_PORT=8000
FRONTEND_PORT=5174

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

start_backend() {
    echo "Starting APOLLO backend..."
    stop_port "$BACKEND_PORT"

    cd "$BACKEND" || exit 1

    nohup "$PROJECT/.venv/bin/python" -m uvicorn \
        app.main:app \
        --host 127.0.0.1 \
        --port "$BACKEND_PORT" \
        > "$DATA/logs/backend.log" 2>&1 &

    echo $! > "$DATA/pids/backend.pid"
}

start_frontend() {
    echo "Starting APOLLO frontend..."
    stop_port "$FRONTEND_PORT"

    cd "$FRONTEND" || exit 1

    nohup npm run dev -- \
        --host 127.0.0.1 \
        --port "$FRONTEND_PORT" \
        > "$DATA/logs/frontend.log" 2>&1 &

    echo $! > "$DATA/pids/frontend.pid"
}

start_backend
start_frontend

echo "Waiting for APOLLO services..."

i=0
until curl -fsS "http://127.0.0.1:$BACKEND_PORT/" >/dev/null 2>&1 ||
      [ "$i" -ge 30 ]; do
    sleep 1
    i=$((i + 1))
done

i=0
until curl -fsS "http://127.0.0.1:$FRONTEND_PORT/" >/dev/null 2>&1 ||
      [ "$i" -ge 30 ]; do
    sleep 1
    i=$((i + 1))
done

echo "Opening APOLLO in your browser..."

if command -v xdg-open >/dev/null 2>&1; then
    xdg-open "http://127.0.0.1:$FRONTEND_PORT/" >/dev/null 2>&1 &
    xdg-open "http://127.0.0.1:$BACKEND_PORT/docs" >/dev/null 2>&1 &
else
    echo "Open http://127.0.0.1:$FRONTEND_PORT/"
    echo "API docs: http://127.0.0.1:$BACKEND_PORT/docs"
fi

echo "APOLLO launched."
