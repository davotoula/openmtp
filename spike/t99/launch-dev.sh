#!/bin/zsh
# usage: launch-dev.sh <label> [cdp-port]
# Starts the dev app from $T99_ROOT with an isolated HOME and user-data-dir.
# GOMTPFS_FORCE_IMAGECAPTURE, KALAM_SPIKE_PUMP and KALAM_SPIKE_PUMP_MS pass through
# from this shell. Go snapshots the environment at exec, so they must be set here.
# Needs the renderer dev server already running (see README, "Before the sitting").
source ${0:A:h}/env.sh
LABEL=$1; PORT=${2:-9334}
P=$T99_WORK/runs/$LABEL; mkdir -p $P/home $P/ud
# An empty user-data-dir waits on a DevTools-extension download; seed it.
[ -d $P/ud/extensions ] || cp -R "$HOME/Library/Application Support/Electron/extensions" $P/ud/ 2>/dev/null
cd $T99_ROOT
HOME=$P/home START_HOT=1 NODE_ENV=development NODE_OPTIONS=--no-experimental-detect-module \
  $T99_ROOT/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron -r @babel/register ./app/main.dev.js \
  --remote-debugging-port=$PORT --user-data-dir=$P/ud > $P/stdout.log 2>&1 &
echo $! > $P/pid
echo "launched $LABEL pid $(cat $P/pid) port $PORT  logs: $P/home/Library/Application Support/com.davotoula.openmtp-resume/logs"
