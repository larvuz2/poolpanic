#!/usr/bin/env bash
# Sets up an Ubuntu machine (22.04 or 24.04, x86_64) to keep building Pool Panic: everything the previous environment
# had. Run it as root (or with sudo). It is safe to run again: steps that are already done are skipped.
#
#   sudo bash docs/handoff/setup-ubuntu.sh .        # from the repo's root: the machine and the repo's own npm packages
#   sudo bash setup-ubuntu.sh                       # the machine only (tools, browsers, Blender)
#
# SKIP_BLENDER=1 leaves Blender out (about 350 MB; only needed for character and venue work in tools/blender and tools/venues).
# SKIP_BROWSERS=1 leaves Playwright's Chromium out (only needed for screenshots and running the game headless).
set -euo pipefail
REPO="${1:-}"
export DEBIAN_FRONTEND=noninteractive
PLAYWRIGHT_VERSION="${PLAYWRIGHT_VERSION:-1.63.0}" # the version the previous environment had
say() { printf '\n==> %s\n' "$*"; }

say "System packages"
apt-get update -qq
apt-get install -y --no-install-recommends \
  ca-certificates curl gnupg git git-lfs xz-utils zip unzip build-essential \
  python3 python3-pip python3-venv python3-numpy python3-scipy python3-pil \
  ffmpeg imagemagick xvfb xauth \
  libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libgtk-3-0 libgbm1 libxss1 libxkbcommon0 libdrm2 >/dev/null
# (the last line: what Electron needs to open the desktop app under a virtual screen, `xvfb-run`)
# libasound has a different name on 24.04
apt-get install -y --no-install-recommends libasound2t64 >/dev/null 2>&1 || apt-get install -y --no-install-recommends libasound2 >/dev/null
git lfs install --system >/dev/null 2>&1 || true

say "Node.js 22"
if ! command -v node >/dev/null 2>&1 || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null
  apt-get install -y nodejs >/dev/null
fi
node --version

say "GitHub CLI (pull requests, merges, Actions logs, the tester builds' release)"
if ! command -v gh >/dev/null 2>&1; then
  install -d -m 0755 /etc/apt/keyrings
  curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg -o /etc/apt/keyrings/githubcli-archive-keyring.gpg
  chmod go+r /etc/apt/keyrings/githubcli-archive-keyring.gpg
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" \
    >/etc/apt/sources.list.d/github-cli.list
  apt-get update -qq && apt-get install -y gh >/dev/null
fi
gh --version | head -1

if [ "${SKIP_BROWSERS:-0}" != 1 ]; then
  say "Playwright $PLAYWRIGHT_VERSION and its Chromium (screenshots, running the game with software WebGL)"
  npm install -g "playwright@$PLAYWRIGHT_VERSION" >/dev/null
  npx -y "playwright@$PLAYWRIGHT_VERSION" install --with-deps chromium >/dev/null
  echo "Global packages are at $(npm root -g): scripts that require('playwright') need NODE_PATH=$(npm root -g)"
fi

if [ "${SKIP_BLENDER:-0}" != 1 ]; then
  say "Blender 4.5 (headless)"
  if command -v blender >/dev/null 2>&1 && blender --background --version >/dev/null 2>&1; then
    blender --background --version | head -1
  elif [ -n "$REPO" ] && [ -f "$REPO/tools/blender/setup.sh" ]; then
    bash "$REPO/tools/blender/setup.sh"
  else
    # (the same as the repo's tools/blender/setup.sh, for a machine set up before the repo is there)
    VERSION="${BLENDER_VERSION:-4.5.14}"
    apt-get install -y --no-install-recommends libegl1 libgl1 libxkbcommon0 libxi6 libxrender1 libsm6 \
      libxxf86vm1 libxfixes3 libgomp1 libegl-mesa0 libgl1-mesa-dri libgbm1 >/dev/null
    mkdir -p /opt/blender && cd /opt/blender
    curl -fsS -O "https://download.blender.org/release/Blender${VERSION%.*}/blender-${VERSION}-linux-x64.tar.xz"
    tar xf "blender-${VERSION}-linux-x64.tar.xz" && rm "blender-${VERSION}-linux-x64.tar.xz"
    ln -sfn "/opt/blender/blender-${VERSION}-linux-x64/blender" /usr/local/bin/blender
    blender --background --version | head -1
    cd - >/dev/null
  fi
fi

if [ -n "$REPO" ]; then
  say "The repo's npm packages ($REPO)"
  (cd "$REPO" && npm ci --no-audit --no-fund)
  (cd "$REPO/desktop" && npm ci --no-audit --no-fund)
fi

say "Done"
cat <<'EOF'
Next:
  - Secrets, as environment variables (never in a file the repo tracks):
      ANTHROPIC_API_KEY   the Claude Agent SDK
      GH_TOKEN            a GitHub token that can push to larvuz2/poolpanic (or run `gh auth login`)
      FAL_KEY             fal.ai: Meshy, GPT Image, Nano Banana, ElevenLabs sound (tools/sfx/make.mjs and asset work)
  - In the repo:  npm test   (every check, about a minute and a half)
                  npm start  (the game at http://localhost:8000)
EOF
