#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$ROOT"

BACKEND_HOST="${BACKEND_HOST:-127.0.0.1}"
BACKEND_PORT="${BACKEND_PORT:-5000}"
FRONTEND_HOST="${FRONTEND_HOST:-127.0.0.1}"
FRONTEND_PORT="${FRONTEND_PORT:-5173}"

find_python() {
  if [ -n "${PYTHON:-}" ]; then
    echo "$PYTHON"
  elif [ -x "$ROOT/.venv/bin/python" ]; then
    echo "$ROOT/.venv/bin/python"
  elif command -v python3 >/dev/null 2>&1; then
    echo "[setup] 创建 Python 虚拟环境 $ROOT/.venv ..." >&2
    python3 -m venv "$ROOT/.venv"
    echo "$ROOT/.venv/bin/python"
  else
    echo "未找到 Python（请安装 python3，或设置 PYTHON 指定解释器；也可手动执行 python3 -m venv .venv）" >&2
    exit 1
  fi
}

PYTHON_BIN="$(find_python)"
if ! "$PYTHON_BIN" -c 'import flask' >/dev/null 2>&1; then
  echo "[setup] 安装后端依赖 Flask 到 $PYTHON_BIN ..."
  "$PYTHON_BIN" -m pip install --quiet -r "$ROOT/backend/requirements.txt"
fi

ALGO_MANAGER="$ROOT/third_party/pureccl/.pureccl/bin/algo_manager"
if [ ! -x "$ALGO_MANAGER" ] || \
   [ -n "$(find "$ROOT/third_party/pureccl/src" -type f -newer "$ALGO_MANAGER" -print -quit)" ]; then
  echo "[setup] 构建 algo_manager..."
  mkdir -p "$ROOT/third_party/pureccl/.pureccl/bin"
  (
    cd "$ROOT/third_party/pureccl"
    g++ -std=c++17 -Wall -Wextra \
      src/main.cpp src/AlgorithmVersionManager.cpp src/AlgorithmUtils.cpp \
      src/DockerSandbox.cpp src/SqliteMetadataStore.cpp \
      -lsqlite3 -o .pureccl/bin/algo_manager
  )
fi

if [ ! -x "$ROOT/third_party/cclflowschecker/build/cclflows-check" ]; then
  echo "[setup] 构建 cclflows-check..."
  mkdir -p "$ROOT/third_party/cclflowschecker/build"
  (
    cd "$ROOT/third_party/cclflowschecker"
    g++ -std=c++17 -O2 -Wall -Wextra \
      src/main.cpp src/io.cpp src/checker.cpp \
      src/semantic_checkers/semantic_allreduce.cpp \
      src/semantic_checkers/semantic_allgather.cpp \
      src/semantic_checkers/semantic_reducescatter.cpp \
      -o build/cclflows-check
  )
fi

cleanup() {
  trap - EXIT INT TERM
  [ -n "${BACK_PID:-}" ] && kill "$BACK_PID" 2>/dev/null || true
  [ -n "${FRONT_PID:-}" ] && kill "$FRONT_PID" 2>/dev/null || true
  wait 2>/dev/null || true
}
trap cleanup EXIT INT TERM

(
  cd "$ROOT/backend"
  HOST="$BACKEND_HOST" PORT="$BACKEND_PORT" DEBUG=0 "$PYTHON_BIN" -m app.run
) &
BACK_PID=$!

"$PYTHON_BIN" -m http.server "$FRONTEND_PORT" \
  --bind "$FRONTEND_HOST" --directory "$SCRIPT_DIR" &
FRONT_PID=$!

API_URL="http://${BACKEND_HOST}:${BACKEND_PORT}"
FRONTEND_URL="http://${FRONTEND_HOST}:${FRONTEND_PORT}/?api=${API_URL}"
echo "极简前端: $FRONTEND_URL"
echo "后端 API: $API_URL"
echo "按 Ctrl+C 停止前后端"

wait -n "$BACK_PID" "$FRONT_PID"
