#!/bin/zsh
# Builds probe.dylib next to this script (gitignored). minos 26.0 matches the seg5 range.
DIR=${0:A:h}
clang -dynamiclib -fobjc-arc -mmacosx-version-min=26.0 \
  -framework Foundation -framework ImageCaptureCore -framework CoreFoundation \
  -o $DIR/probe.dylib $DIR/probe.m && echo "built $DIR/probe.dylib"
