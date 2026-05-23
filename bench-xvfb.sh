#!/usr/bin/env bash
# bench-xvfb.sh — Spin up N Xvfb instances and measure CPU/memory impact
# Usage: ./bench-xvfb.sh [count] [display_start]
# Defaults: 10 instances starting at :10

set -euo pipefail

COUNT=${1:-40}
DISP_START=${2:-10}
SCREEN="1920x1080x24"
PIDS=()
DISPLAYS=()

hr() { printf '%0.s─' {1..60}; echo; }

sample_system() {
    local label="$1"
    echo "[$label]"
    echo -n "  CPU (1s avg):    "
    # %idle from mpstat, subtract from 100
    mpstat 1 1 2>/dev/null | awk '/Average/ {printf "%.1f%% used\n", 100-$NF}' || \
        top -bn2 | awk '/^%Cpu/ {print 100-$8"% used"}' | tail -1
    echo -n "  RAM used:        "
    free -h | awk '/^Mem/ {print $3 " / " $2}'
    echo -n "  Xvfb processes:  "
    pgrep -c Xvfb 2>/dev/null || echo 0
    echo -n "  /tmp/.X*-lock:   "
    ls /tmp/.X*-lock 2>/dev/null | wc -l || echo 0
}

hr
echo "Xvfb Pool Benchmark"
echo "  Instances to spawn : $COUNT"
echo "  Display range      : :$DISP_START – :$((DISP_START + COUNT - 1))"
echo "  Resolution         : $SCREEN"
hr

echo ""
sample_system "BASELINE (before)"
echo ""

echo "Spawning $COUNT Xvfb instances..."
SPAWN_START=$(date +%s%3N)

for i in $(seq 0 $((COUNT - 1))); do
    DISP=":$((DISP_START + i))"
    Xvfb "$DISP" -screen 0 "$SCREEN" -ac +extension GLX +render -noreset &
    PIDS+=($!)
    DISPLAYS+=("$DISP")
    echo "  Started Xvfb $DISP (PID $!)"
done

SPAWN_END=$(date +%s%3N)
echo ""
echo "  All $COUNT instances launched in $((SPAWN_END - SPAWN_START))ms"
echo "  Waiting 3s for processes to settle..."
sleep 3

echo ""
sample_system "LOADED ($COUNT instances running)"

# Per-process memory breakdown
echo ""
echo "[Per-process memory (RSS)]"
printf "  %-10s %-8s %-10s %s\n" "PID" "DISP" "RSS(MB)" "VIRT(MB)"
hr
TOTAL_RSS=0
for idx in "${!PIDS[@]}"; do
    PID=${PIDS[$idx]}
    DISP=${DISPLAYS[$idx]}
    if kill -0 "$PID" 2>/dev/null; then
        RSS=$(ps -o rss= -p "$PID" 2>/dev/null | tr -d ' ')
        VSIZ=$(ps -o vsz= -p "$PID" 2>/dev/null | tr -d ' ')
        RSS_MB=$(echo "scale=1; $RSS/1024" | bc)
        VSIZ_MB=$(echo "scale=1; $VSIZ/1024" | bc)
        printf "  %-10s %-8s %-10s %s\n" "$PID" "$DISP" "${RSS_MB}" "${VSIZ_MB}"
        TOTAL_RSS=$((TOTAL_RSS + RSS))
    else
        printf "  %-10s %-8s DIED\n" "$PID" "$DISP"
    fi
done
hr
TOTAL_MB=$(echo "scale=1; $TOTAL_RSS/1024" | bc)
echo "  Total RSS across $COUNT instances: ${TOTAL_MB} MB"
echo ""

# CPU burn — run something on each display for 10s
echo "Simulating load: running 'xdpyinfo' on each display..."
LOAD_START=$(date +%s%3N)
for DISP in "${DISPLAYS[@]}"; do
    DISPLAY="$DISP" xdpyinfo > /dev/null 2>&1 && echo "  $DISP OK" || echo "  $DISP FAIL"
done
LOAD_END=$(date +%s%3N)
echo "  Completed in $((LOAD_END - LOAD_START))ms"
echo ""

sleep 1
sample_system "AFTER LOAD"

# Teardown
echo ""
echo "Tearing down all $COUNT instances..."
KILL_START=$(date +%s%3N)
for PID in "${PIDS[@]}"; do
    kill "$PID" 2>/dev/null && echo "  Killed PID $PID" || echo "  PID $PID already gone"
done
wait "${PIDS[@]}" 2>/dev/null || true
KILL_END=$(date +%s%3N)
echo "  Teardown complete in $((KILL_END - KILL_START))ms"

sleep 2
echo ""
sample_system "RECOVERY (after teardown)"

hr
echo "Done."
