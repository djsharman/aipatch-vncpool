#!/usr/bin/env bash
# vnc-desktop.sh — Spin up a single Xvfb + fluxbox desktop and attach x11vnc
# VNC will be available on localhost:5920 (display :20)
# Stop with Ctrl+C

set -euo pipefail

DISPLAY_NUM=20
DISPLAY=":${DISPLAY_NUM}"
VNC_PORT=$((5900 + DISPLAY_NUM))
RESOLUTION="1920x1080x24"

cleanup() {
    echo ""
    echo "Shutting down..."
    [ -n "${X11VNC_PID:-}" ]  && kill "$X11VNC_PID"  2>/dev/null || true
    [ -n "${WM_PID:-}" ]      && kill "$WM_PID"       2>/dev/null || true
    [ -n "${TERM_PID:-}" ]    && kill "$TERM_PID"     2>/dev/null || true
    [ -n "${XVFB_PID:-}" ]   && kill "$XVFB_PID"     2>/dev/null || true
    echo "Done."
}
trap cleanup EXIT INT TERM

echo "Starting Xvfb on ${DISPLAY} (${RESOLUTION})..."
Xvfb "$DISPLAY" -screen 0 "$RESOLUTION" -ac +extension GLX +render -noreset 2>/dev/null &
XVFB_PID=$!
sleep 0.5

echo "Starting fluxbox window manager..."
DISPLAY="$DISPLAY" fluxbox 2>/dev/null &
WM_PID=$!
sleep 0.5

echo "Opening terminal..."
DISPLAY="$DISPLAY" gnome-terminal -- bash 2>/dev/null &
TERM_PID=$!
sleep 0.3

echo "Starting x11vnc on port ${VNC_PORT} (no password)..."
DISPLAY="$DISPLAY" x11vnc \
    -display "$DISPLAY" \
    -rfbport "$VNC_PORT" \
    -nopw \
    -forever \
    -shared \
    -quiet \
    2>/dev/null &
X11VNC_PID=$!
sleep 0.5

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Desktop ready!"
echo "  VNC:      localhost:${VNC_PORT}"
echo "  Display:  ${DISPLAY}"
echo "  WM:       fluxbox"
echo ""
echo "  Connect with any VNC client:"
echo "  e.g. vncviewer localhost:${VNC_PORT}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "Press Ctrl+C to stop."

wait "$X11VNC_PID"
