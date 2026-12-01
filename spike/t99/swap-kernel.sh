#!/bin/zsh
# usage: swap-kernel.sh master|spike
# Swaps the seg5 kernel files in $T99_ROOT/build/mac/bin/arm64 (the set macOS >=26 loads).
# master: saves the current (spike) files to $T99_WORK/bins/spike once, then writes
#         master's committed files. spike: restores the saved set (if none was saved,
#         rebuild with ffi/kalam/native/scripts/build-arm-seg5.mjs). Never commit these.
source ${0:A:h}/env.sh
B=$T99_ROOT/build/mac/bin/arm64; F=(kalam-seg5.dylib kalam-seg5.h kalam_debug_report-seg5 libusb-seg5.dylib)
case $1 in
  master)
    if [ ! -d $T99_WORK/bins/spike ]; then mkdir -p $T99_WORK/bins/spike; for f in $F; do cp $B/$f $T99_WORK/bins/spike/; done; fi
    for f in $F; do git -C $T99_ROOT show master:build/mac/bin/arm64/$f > $B/$f; done
    chmod +x $B/kalam_debug_report-seg5 ;;
  spike)
    [ -d $T99_WORK/bins/spike ] || { echo "no saved spike set; run build-arm-seg5.mjs"; exit 1; }
    for f in $F; do cp $T99_WORK/bins/spike/$f $B/; done ;;
  *) echo "usage: $0 master|spike"; exit 2 ;;
esac
go version -m $B/kalam-seg5.dylib | grep -E "go-mtpfs|=>" ; otool -L $B/kalam-seg5.dylib | grep -c ImageCaptureCore | sed 's/^/ImageCaptureCore links: /'
