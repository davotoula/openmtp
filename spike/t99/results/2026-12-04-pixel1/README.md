# t99 device sitting, 2026-12-04: raw results

Pixel 1 (sailfish), Android 10, on macOS 27.2.1 (arm64), Electron 45.5.0, go1.27.4. Spike kernel
built from this branch at 49cbef6 (`kalam-seg5.dylib` sha1 `09d25d18…`). The analysis is in the
round 4 report on bead openmtp-t99. Serial numbers are redacted. Absolute paths point at the
session's `$TMPDIR/t99-sitting`, which does not survive a reboot.

| File                                            | What it is                                                                                                                           |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `matrix.js`, `q7q8.js`                          | The scripts, loaded in the app renderer over CDP through `../../harness/harness.js`                                                  |
| `matrix-proxy.json`, `matrix-libusb.json`       | Q5 operation matrix, forced ImageCaptureCore and libusb                                                                              |
| `tp-proxy.json`, `tp-libusb.json`               | Q6 1 GiB throughput, three runs each way (`speed` is not the dialog value; use `wallMs`)                                             |
| `q7q8-proxy.json`, `q7q8-libusb.json`           | Q7 listings during a transfer, Q8 warm re-Initialize latency                                                                         |
| `plugwatch-baseline.log`                        | Plug/unplug events with the interface owner and daemons, all day                                                                     |
| `dbg-forced.log`, `dbg-auto.log`                | Q10 `kalam_debug_report-seg5` before the RunMainLoop fix                                                                             |
| `dbg-forced-fixed.log`                          | Q10 after the fix (a66881d)                                                                                                          |
| `dbg-cold-proxy-*.log`, `dbg-cold-libusb-*.log` | Q8 cold connect, three runs per transport                                                                                            |
| `sample-nopump-excerpt.txt`                     | Q3 unpumped forced proxy: header and the kalam worker thread                                                                         |
| `sample-pkg-tcc-excerpt.txt`                    | Q4 packaged build while the Removable Disk prompt was up: header and the kalam worker thread                                         |
| `race483-trials.txt`                            | Option (e): daemon SIGTERM/SIGKILL polls and the five kill-then-Initialize trials (copied from tool output; see its provenance note) |

The user's dialog readings (hand transfers, Image Capture and Photos, the TCC prompt) are
screenshots in the session and are quoted in the round 4 report; they are not kept here.
