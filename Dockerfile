# Stage 1: build backend
FROM node:22-alpine AS backend-build
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json* ./
RUN npm ci
COPY backend/ ./
RUN npm run build

# Stage 2: compile uinput-helper (needs glibc — use bookworm-slim)
FROM node:22-bookworm-slim AS native-build
RUN apt-get update && apt-get install -y --no-install-recommends gcc libc6-dev \
    && rm -rf /var/lib/apt/lists/*
COPY backend/native/ /tmp/native/
RUN gcc -O2 -Wall -I/tmp/native -o /tmp/uinput-helper /tmp/native/uinput-helper.c /tmp/native/uinput-events.c /tmp/native/uinput-device.c /tmp/native/uinput-commands.c

# Stage 3: runtime
FROM node:22-bookworm-slim AS runtime

# Install display stack + apps
# Xorg+dummy replaces Xvfb — provides real input device support via evdev,
# which is required for Flutter/native apps that ignore synthetic X11 events.
RUN apt-get update && apt-get install -y --no-install-recommends \
    xserver-xorg-video-dummy \
    xserver-xorg-input-evdev \
    xvfb \
    x11vnc \
    novnc \
    imagemagick \
    fluxbox \
    feh \
    xdotool \
    wmctrl \
    xclip \
    terminator \
    dbus-x11 \
    chromium \
    chromium-sandbox \
    libgtk-3-0 \
    libepoxy0 \
    curl \
    gnupg \
    pulseaudio \
    pulseaudio-utils \
    tesseract-ocr \
    && rm -rf /var/lib/apt/lists/*

# uinput-helper — creates per-display virtual input devices
COPY --from=native-build /tmp/uinput-helper /usr/local/bin/uinput-helper

# Install Brave browser from official apt repo
RUN curl -fsSLo /usr/share/keyrings/brave-browser-archive-keyring.gpg \
      https://brave-browser-apt-release.s3.brave.com/brave-browser-archive-keyring.gpg && \
    echo "deb [signed-by=/usr/share/keyrings/brave-browser-archive-keyring.gpg] https://brave-browser-apt-release.s3.brave.com/ stable main" \
      > /etc/apt/sources.list.d/brave-browser-release.list && \
    apt-get update && apt-get install -y --no-install-recommends brave-browser && \
    rm -rf /var/lib/apt/lists/*

# Non-root user for VNC desktop sessions — no sudo, no special privileges
RUN useradd -m -u 1001 -s /bin/bash vncuser && \
    mkdir -p /home/vncuser/.fluxbox /usr/share/vncpool
COPY fluxbox-menu /home/vncuser/.fluxbox/menu
COPY fluxbox-init /home/vncuser/.fluxbox/init
COPY fluxbox-style /home/vncuser/.fluxbox/vncpool-style
COPY fluxbox-startup /home/vncuser/.fluxbox/startup.sh
RUN chmod +x /home/vncuser/.fluxbox/startup.sh

# Copy pre-rendered icon and generate desktop wallpaper at build time
COPY icon.png /usr/share/vncpool/icon.png
RUN convert -size 1920x1080 \
      gradient:'#08081a-#0f0f28' \
      \( -size 1920x1080 radial-gradient:'#1e1040-#08081a' \) \
      -compose Screen -composite \
      \( -size 1920x1080 xc:none \
         -fill none -stroke '#16103a' -strokewidth 1 \
         -draw "line 0,360 1920,360" -draw "line 0,720 1920,720" \
         -draw "line 640,0 640,1080" -draw "line 1280,0 1280,1080" \
         -draw "line 960,0 960,1080" -draw "line 0,540 1920,540" \
      \) -compose Over -composite \
      \( -size 1920x1080 xc:none \
         -fill '#3730a3' -draw "circle 960,500 960,200" \
         -blur 0x130 \
      \) -compose Screen -composite \
      \( /usr/share/vncpool/icon.png -resize 248x248 \) \
      -gravity Center -geometry +0-115 -compose Over -composite \
      -gravity Center \
      -font DejaVu-Sans-Bold -pointsize 82 \
      -fill '#1a0a3e' -annotate +3+73 'vncPool' \
      -fill '#a78bfa' -annotate +0+70 'vncPool' \
      -font DejaVu-Sans -pointsize 31 \
      -fill '#5b4d8a' -annotate +0+123 'Virtual Desktop Pool' \
      /usr/share/vncpool/wallpaper.png

RUN chown -R vncuser:vncuser /home/vncuser/.fluxbox

WORKDIR /app

# Backend runtime deps only (placed where node resolves them from backend/dist/index.js)
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json* ./
RUN npm ci --omit=dev
WORKDIR /app

# Preserve the directory structure that index.ts expects:
#   backend/dist/index.js  →  __dirname = /app/backend/dist
#   projectRoot = join(__dirname, '..', '..') = /app
#   frontendDist = join(projectRoot, 'frontend', 'dist') = /app/frontend/dist
COPY --from=backend-build /app/backend/dist ./backend/dist
# frontend/dist is bind-mounted at runtime: ./frontend/dist:/app/frontend/dist:ro

# TLS certs are mounted at runtime — not baked in
# ENV defaults (overridden by docker-compose)
ENV NODE_ENV=production \
    PORT=7201 \
    DATABASE_URL=postgresql://vncpool:vncpool@vncpool-db:5432/vncpool \
    TTL_MINUTES=30 \
    SWEEPER_INTERVAL_SECONDS=60 \
    MAX_CONCURRENT=100 \
    XVFB_RESOLUTION=1920x1080x24 \
    DISPLAY_START=1000

CMD ["node", "backend/dist/index.js"]
