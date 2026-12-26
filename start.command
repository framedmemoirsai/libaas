#!/bin/zsh -il
# Double-click to run Libaas on this Mac. Close the window (or Ctrl+C) to stop it.
cd "${0:A:h}" || exit 1

if ! command -v npm >/dev/null 2>&1; then
  echo "Node.js is not installed. Opening nodejs.org: install the LTS version, then double-click this file again."
  open "https://nodejs.org/en/download"
  exit 1
fi
if ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 20 ? 0 : 1)'; then
  echo "Node.js $(node -v) is too old. Install the LTS version from nodejs.org, then try again."
  exit 1
fi

if [[ ! -f .env.local ]]; then
  cp .env.example .env.local
  echo "Created .env.local. Add your ANTHROPIC_API_KEY there to turn on AI tagging and styling."
fi

if [[ ! -d node_modules || package-lock.json -nt node_modules/.package-lock.json ]]; then
  echo "Installing packages (first run only)..."
  npm ci --no-audit --no-fund || { echo "Install failed. Copy the error above to Claude."; exit 1; }
  touch node_modules/.package-lock.json
fi

port=3000
while lsof -nP -iTCP:$port -sTCP:LISTEN >/dev/null 2>&1; do port=$((port + 1)); done
url="http://localhost:$port"
( for i in {1..60}; do curl -s -o /dev/null "$url" && { open "$url"; break; }; sleep 1; done ) &

echo "Starting Libaas at $url"
npm run dev -- -p $port
