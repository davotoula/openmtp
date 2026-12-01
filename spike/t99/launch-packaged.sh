#!/bin/zsh
# usage: launch-packaged.sh <label> [cdp-port] [path/to/OpenMTP-resume.app]
# Launches through `open`, so launchd (not this shell) is the TCC-responsible process.
# Quit with: node harness/browser-close.mjs <port>
source ${0:A:h}/env.sh
LABEL=$1; PORT=${2:-9340}; A=${3:-$T99_ROOT/dist/mac-arm64/OpenMTP-resume.app}
P=$T99_WORK/runs/$LABEL; mkdir -p $P/home $P/ud
ENVS=(--env HOME=$P/home)
[ -n "$GOMTPFS_FORCE_IMAGECAPTURE" ] && ENVS+=(--env GOMTPFS_FORCE_IMAGECAPTURE=$GOMTPFS_FORCE_IMAGECAPTURE)
[ -n "$KALAM_SPIKE_PUMP" ] && ENVS+=(--env KALAM_SPIKE_PUMP=$KALAM_SPIKE_PUMP)
open -n $ENVS -o $P/stdout.log --stderr $P/stderr.log "$A" --args --remote-debugging-port=$PORT "--remote-allow-origins=*" --user-data-dir=$P/ud
echo "launched packaged $LABEL port $PORT"
