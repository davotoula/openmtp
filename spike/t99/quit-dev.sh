#!/bin/zsh
# usage: quit-dev.sh <label> [cdp-port]
# Quits a dev app via @electron/remote over CDP. Dev Electron ignores SIGTERM; never
# SIGKILL it (stale Singleton* locks stall the next launch). If it threw during load
# and has no CDP, SIGINT works.
source ${0:A:h}/env.sh
LABEL=$1; PORT=${2:-9334}; P=$T99_WORK/runs/$LABEL
node $KIT_DIR/harness/cdp.mjs $PORT "(setTimeout(() => require('@electron/remote').app.quit(), 50), 'quitting')"
for i in {1..30}; do kill -0 $(cat $P/pid) 2>/dev/null || { echo "exited"; break; }; sleep 1; done
kill -0 $(cat $P/pid) 2>/dev/null && echo "STILL RUNNING pid $(cat $P/pid)"
# zsh: with nullglob and no match, a bare `ls` would list the cwd; check the array instead.
setopt nullglob; locks=($P/ud/Singleton*)
if (( $#locks )); then print -l "STALE SINGLETON LOCKS:" $locks; else echo "no Singleton locks"; fi
