#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$SCRIPT_DIR"
cd "$ROOT"

BACKEND_HOST="${BACKEND_HOST:-127.0.0.1}"
BACKEND_PORT="${BACKEND_PORT:-5000}"
FRONTEND_HOST="${FRONTEND_HOST:-127.0.0.1}"
FRONTEND_PORT="${FRONTEND_PORT:-5173}"
FRONTEND_DIR="$ROOT/frontend"

CONDA_ENV_NAME="${PURECCL_CONDA_ENV:-pure_ccl_service}"

find_conda_python() {
  local root candidate
  if [ -n "${CONDA_PREFIX:-}" ] && [ "$(basename "$CONDA_PREFIX")" = "$CONDA_ENV_NAME" ] \
     && [ -x "$CONDA_PREFIX/bin/python" ]; then
    echo "$CONDA_PREFIX/bin/python"
    return 0
  fi
  for root in \
    "${CONDA_EXE:+$(dirname "$(dirname "$CONDA_EXE")")}" \
    "$HOME/miniconda3" \
    "$HOME/anaconda3" \
    "$HOME/miniforge3" \
    "/opt/conda"; do
    [ -n "$root" ] || continue
    candidate="$root/envs/$CONDA_ENV_NAME/bin/python"
    if [ -x "$candidate" ]; then
      echo "$candidate"
      return 0
    fi
  done
  return 1
}

find_python() {
  if [ -n "${PYTHON:-}" ]; then
    echo "$PYTHON"
  elif CONDA_PYTHON="$(find_conda_python)"; then
    echo "$CONDA_PYTHON"
  elif [ -x "$ROOT/.venv/bin/python" ]; then
    echo "$ROOT/.venv/bin/python"
  elif command -v python3 >/dev/null 2>&1; then
    echo python3
  elif command -v python >/dev/null 2>&1; then
    echo python
  else
    echo "未找到 Python（可设置 PYTHON 指定解释器，或创建 conda 环境：conda env create -f environment.yml）" >&2
    exit 1
  fi
}

find_npm() {
  if [ -n "${NPM:-}" ]; then
    echo "$NPM"
  elif command -v npm >/dev/null 2>&1; then
    command -v npm
  else
    echo "未找到 npm。请先安装 Node.js（Vite 7 需要 Node ^20.19 或 >=22.12）。" >&2
    exit 1
  fi
}

PYTHON_BIN="$(find_python)"
NPM_BIN="$(find_npm)"
if ! command -v node >/dev/null 2>&1; then
  echo "未找到 node。请先安装 Node.js（Vite 7 需要 Node ^20.19 或 >=22.12），并确保 node/npm 在当前 PATH 中。" >&2
  exit 1
fi

port_in_use() {
  "$PYTHON_BIN" - "$1" "$2" <<'PY'
import socket
import sys

host, port = sys.argv[1], int(sys.argv[2])
sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
try:
    sock.bind((host, port))
except OSError:
    sys.exit(0)  # 端口被占用
finally:
    sock.close()
sys.exit(1)  # 端口可用
PY
}

port_owner() {
  local port="$1"
  if command -v ss >/dev/null 2>&1; then
    ss -ltnp 2>/dev/null | awk -v p=":$port" '$4 ~ p"$" {print $NF; exit}'
  elif command -v lsof >/dev/null 2>&1; then
    lsof -iTCP:"$port" -sTCP:LISTEN 2>/dev/null | awk 'NR==2 {print $1 " pid=" $2}'
  fi
}

check_port() {
  local label="$1" host="$2" port="$3" env_hint="$4"
  if port_in_use "$host" "$port"; then
    local owner
    owner="$(port_owner "$port")"
    echo "[错误] ${label}端口 ${host}:${port} 已被占用${owner:+（$owner）}。" >&2
    echo "       请先停止占用该端口的进程，或换端口启动：" >&2
    echo "       ${env_hint} ./start.sh" >&2
    exit 1
  fi
}

check_port "后端" "$BACKEND_HOST" "$BACKEND_PORT" "BACKEND_PORT=5001"
check_port "前端" "$FRONTEND_HOST" "$FRONTEND_PORT" "FRONTEND_PORT=5174"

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
      src/mem_conflict_checkers/mem_conflict_helpers.cpp \
      src/mem_conflict_checkers/mem_conflict_checker.cpp \
      src/mem_conflict_checkers/mem_conflict_checker_bitset_closure.cpp \
      src/mem_conflict_checkers/mem_conflict_checker_dependency_closure.cpp \
      src/semantic_checkers/semantic_checker.cpp \
      src/semantic_checkers/semantic_helpers.cpp \
      src/semantic_checkers/semantic_allreduce.cpp \
      src/semantic_checkers/semantic_allgather.cpp \
      src/semantic_checkers/semantic_reducescatter.cpp \
      -o build/cclflows-check
  )
fi

if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
  echo "[setup] 安装前端依赖（frontend/）..."
  (
    cd "$FRONTEND_DIR"
    if [ -f package-lock.json ]; then
      "$NPM_BIN" ci --no-audit --no-fund
    else
      "$NPM_BIN" install --no-audit --no-fund
    fi
  )
fi

kill_tree() {
  local pid="${1:-}"
  [ -z "$pid" ] && return 0
  local child
  for child in $(pgrep -P "$pid" 2>/dev/null || true); do
    kill_tree "$child"
  done
  kill "$pid" 2>/dev/null || true
}

cleanup() {
  trap - EXIT INT TERM
  kill_tree "${FRONT_PID:-}"
  kill_tree "${BACK_PID:-}"
  wait 2>/dev/null || true
}
trap cleanup EXIT INT TERM

(
  cd "$ROOT/backend"
  HOST="$BACKEND_HOST" PORT="$BACKEND_PORT" DEBUG=0 "$PYTHON_BIN" -m app.run
) &
BACK_PID=$!

(
  cd "$FRONTEND_DIR"
  exec "$NPM_BIN" run dev -- --host "$FRONTEND_HOST" --port "$FRONTEND_PORT" --strictPort
) &
FRONT_PID=$!

API_URL="http://${BACKEND_HOST}:${BACKEND_PORT}"
FRONTEND_URL="http://${FRONTEND_HOST}:${FRONTEND_PORT}/?api=${API_URL}"
echo "前端: $FRONTEND_URL"
echo "后端 API: $API_URL"
echo "按 Ctrl+C 停止前后端"

wait -n "$BACK_PID" "$FRONT_PID"
