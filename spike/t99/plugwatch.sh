#!/bin/zsh
# usage: plugwatch.sh <cdp port>  — emits one line per attach/detach with owner, daemons, and app state 15 s after attach
source ${0:A:h}/env.sh
PORT=$1; prev=""
owner() { ioreg -r -c IOUSBHostInterface -l -w0 | awk '/"bInterfaceClass" = 6/{p=1} /"UsbExclusiveOwner"/{o=$0} /\+-o/{ if(p&&o) print o; p=0; o=""} END{if(p&&o)print o}' | sed 's/.*= //' | tr '\n' ' '; }
present() { ioreg -r -c IOUSBHostInterface -l -w0 | grep -cE '"bInterfaceClass" = 6'; }
while true; do
  n=$(present)
  if [ "$n" != "$prev" ]; then
    ts=$(date +%H:%M:%S)
    if [ "$n" -gt 0 ]; then
      echo "$ts ATTACH ptp-ifaces=$n owner=[$(owner)] daemons=[$(pgrep -l 'ptpcamerad|mscamerad|PTPCamera' | tr '\n' ' ')]"
      sleep 15
      st=$(node $KIT_DIR/harness/cdp.mjs $PORT "(() => { const t = document.body.innerText; return /busy or not connected/.test(t) ? 'NOT-CONNECTED' : (t.match(/Phone - [^\n]*|Android[^\n]{0,60}item[^\n]*/)?.[0] ?? 'CONNECTED?') })()" 2>&1 | tr -d '"' | head -1)
      echo "$(date +%H:%M:%S) +15s owner=[$(owner)] daemons=[$(pgrep -l 'ptpcamerad|mscamerad|PTPCamera' | tr '\n' ' ')] app=$st"
    else
      echo "$ts DETACH"
    fi
    prev=$n
  fi
  sleep 1
done
