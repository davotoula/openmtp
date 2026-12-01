# t99 sitting kit: go-mtpfs#7 (ImageCaptureCore transport) device testing

Throwaway spike tooling for openmtp-t99. It lives on `spike/t99-imagecapture` only and never
goes to master. The round-1 report on the bead (`bd show openmtp-t99`) has the context, the
questions (Q1–Q11) and what was already verified without a phone. This kit is for the device
sitting the user postponed on 2026-12-01.

Every path is relative to the kit's location. Scripts source `env.sh`, which sets:

- `T99_ROOT`: the spike worktree. Defaults to the checkout this kit is in.
- `T99_WORK`: scratch space for profiles, logs and the saved kernel set. Defaults to
  `$TMPDIR/t99-sitting`, outside the repo, because ESLint walks up into the repo config
  (openmtp-bbq).

Use a worktree outside the main repo tree with its own `yarn install`. The build scripts
write to `<checkout>/build/mac/bin` and `<checkout>/tmp/libusb_cache`, so run them from the
worktree, and keep the main checkout's `git status` clean.

## Contents

| Path                                      | What it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `launch-dev.sh <label> [port]`            | Dev app from `$T99_ROOT` with an isolated HOME and `--user-data-dir`, plus CDP on `port` (default 9334). Passes through `GOMTPFS_FORCE_IMAGECAPTURE`, `KALAM_SPIKE_PUMP`, `KALAM_SPIKE_PUMP_MS`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `quit-dev.sh <label> [port]`              | Quits the dev app through `@electron/remote` over CDP. Never SIGKILL a dev Electron                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `launch-packaged.sh <label> [port] [app]` | Starts the packaged app through `open`, so launchd and not the shell is TCC-responsible. Quit it with `node harness/browser-close.mjs <port>`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `swap-kernel.sh master\|spike`            | Swaps the four seg5 kernel files in `build/mac/bin/arm64`. See "Kernel sets" below. Never commit these files                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `plugwatch.sh <port>`                     | One line per attach/detach: PTP-interface count, `UsbExclusiveOwner`, daemon pids, and the app's state over CDP 15 s after attach. The `owner()` ioreg parsing has **not** been run against a real phone yet. If it prints nothing, use `ioreg -r -c IOUSBHostInterface -l -w0 \| grep -E 'bInterfaceClass\|UsbExclusiveOwner'`                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `harness/harness.js`                      | Loaded inside the app's renderer over CDP. `koffi.load` of the app's own kernel path returns the same dlopen handle, so it shares the app's Go runtime, its open device and the renderer's run-loop pump. Exports `call(name, args)`, `walk(storageId, path)`, `transfer('download'\|'upload', {storageId, sources, destination})`. Each returns timings plus kalam's JSON. `transfer` also returns `lastProgress.speed`, the number the dialog shows as "Average speed (native layer)". **Write guard:** `MakeDirectory`, `DeleteFile`, `RenameFile` and upload destinations are refused, before any FFI call, unless they are inside `/OpenMTP-t99-test/`. Creating that folder itself is allowed. The result is then `{ refused: "<reason>" }` |
| `harness/cdp.mjs <port> '<expr>'`         | Evaluates an expression (awaits promises) in the app's page target and prints the JSON result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `harness/browser-close.mjs <port>`        | Quits a packaged app (CDP `Browser.close`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `probe/`                                  | No-phone probe: does a koffi worker's `dispatch_async(main_queue)` run in each Electron host, and does `ICDeviceBrowser` enumerate? Build with `probe/build.sh`, which runs `clang -dynamiclib -fobjc-arc -mmacosx-version-min=26.0 -framework Foundation -framework ImageCaptureCore -framework CoreFoundation -o probe.dylib probe.m`. Run from the worktree root with `node_modules/.bin/electron spike/t99/probe --user-data-dir=$T99_WORK/probe-ud`. The entry file is `probe-main.js`, set in `package.json`, because the repo's `.gitignore` ignores every `main.js`. It prints six `RESULT` lines: main, renderer hidden/visible/pumped, utilityProcess plain/pumped                                                                      |
| `probe/tether.m`                          | `dlsym` probe for `ICEnumerationPrioritizeTethering` (Q8). Build with `clang -fobjc-arc -framework Foundation -framework ImageCaptureCore -o probe/tether probe/tether.m`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `probe/envprobe/`                         | Shows that Go c-shared sees only the exec-time environment. Build and run instructions are in `t.js`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

Expected probe result on macOS 27.2.1 / Electron 45.5.0, as measured 2026-12-01: only `main`,
`renderer(pump)` and `utilityProcess+pump` show `mainQueueFromWorker: 1`.

## Kernel sets

- **master**: `swap-kernel.sh master` writes the seg5 files committed on `master` (`git show master:build/mac/bin/arm64/<file>`). The dylib has no ImageCaptureCore link.
- **spike**: the output of `ffi/kalam/native/scripts/build-arm-seg5.mjs` run in this worktree on this branch. The first `swap-kernel.sh master` copies it to `$T99_WORK/bins/spike`, but only if the dylib in `build/` links ImageCaptureCore, so master's files are never saved as "spike". `swap-kernel.sh spike` copies that set back.
- `$TMPDIR` does not survive a reboot. If the saved set is gone, rebuild it from the branch, which also leaves `build/` holding the spike kernel:
  `cd <worktree> && node_modules/.bin/zx ffi/kalam/native/scripts/build-arm-seg5.mjs`
- Reference hashes (2026-12-01, go1.27.4, macOS 27.2.1 SDK): master `kalam-seg5.dylib` shasum `2496cb2708c7800f9265447749665a5cc3ae2525`; spike build `09d25d18bbbbaa1c9b949793824f260d977d1f9d`. A rebuild on another toolchain or SDK will hash differently. Check it with `go version -m` (the `=> github.com/jameshilliard/go-mtpfs … 19ba0d9e46ad` line) and `otool -L` (ImageCaptureCore) instead.

## Before the sitting (about 10 minutes, no phone)

1. `cd <worktree> && yarn install` (once). If `node_modules/electron/dist` is missing, run `node -e "require('electron')"`.
2. Build the spike kernel: `node_modules/.bin/zx ffi/kalam/native/scripts/build-arm-seg5.mjs`. Check that `otool -L build/mac/bin/arm64/kalam-seg5.dylib` lists ImageCaptureCore and that `otool -l … | grep -A4 LC_BUILD_VERSION` shows `minos 26.0`.
3. Start the renderer dev server **without** `START_HOT`; with it set, webpack spawns its own Electron on the shared profile:
   `NODE_ENV=development NODE_OPTIONS="--openssl-legacy-provider --require @babel/register" node_modules/.bin/webpack serve --disable-interpret --config webpack/config.renderer.dev.babel.js`
4. For the packaged step (4 below), use `yarn build-no-verify && node_modules/.bin/electron-builder --config electron-builder-config.js build --mac --publish never`. With no CSC\_\* variables this produces an ad-hoc signed build in `dist/mac-arm64/`.

The phone stays unlocked and in File transfer mode throughout. The proxy refuses a device that
does not advertise MTP. All writes and deletes stay inside `/OpenMTP-t99-test/` on the phone. `harness.js` enforces this (see Contents). Driving the app's UI by hand is not guarded.

## The user's checklist (one sitting, 30–40 minutes)

The session runs every launch and command, and calls out each step. The user does only what is listed here.

1. **Set up the phone.** In Developer options, set _Default USB configuration_ to **File transfer**, so a replug stays in MTP mode. Unlock the phone, plug it in, and tell the session the phone model and Android version.
2. **Baseline on the master kernel** (Q1). The session runs `swap-kernel.sh master`, then `launch-dev.sh baseline` and `plugwatch.sh 9334`. On cue, unplug and replug **5 times**, each time waiting about 20 s after plugging in and unlocking the phone if it asks.
3. **Make Apple own the interface** (Q1). The session opens Image Capture.app. Say what it shows, and whether any prompt appears on the Mac or the phone. The session refreshes OpenMTP and records the failure and the log lines.
4. **Spike kernel, proxy forced** (Q3, Q5–Q8, Q10). The session runs `swap-kernel.sh spike`, then:

   - **Unpumped hang:** `GOMTPFS_FORCE_IMAGECAPTURE=1 KALAM_SPIKE_PUMP=0 launch-dev.sh nopump`, then `sample <renderer pid>`.
   - **Pumped:** `GOMTPFS_FORCE_IMAGECAPTURE=1 launch-dev.sh proxy`, then list the root and a deep folder, run the operation matrix through the harness, run the 1 GiB throughput tests (three runs per direction), and run `kalam_debug_report-seg5` forced.
   - The libusb column repeats the matrix without the env var.

   The user does by hand:

   - one drag-and-drop transfer each way per transport, reading out the dialog's "Average speed (native layer)"
   - unplug mid-transfer and replug, on cue
   - press refresh during a transfer (Q7)
   - open Image Capture and Photos while the session is open, and say what they show (Q8)
   - quit with the device connected

5. **Packaged ad-hoc build** (Q4). The session runs `GOMTPFS_FORCE_IMAGECAPTURE=1 launch-packaged.sh pkg` with the phone connected. Say whether any macOS dialog appears and what it says. The session cannot see dialogs or take screenshots. A blocked prompt shows in `sample <renderer pid>`.
6. **Optional, Developer ID build** (Q4). The user runs `yarn package-mac` in the worktree (needs `.env`) and launches it the same way. The session does not sign or notarize.

Free space needed: about 3 GiB on the phone and on the Mac. Afterwards, the session puts the
seg5 files back (`git checkout -- build/mac/bin/arm64`), quits every app it started, and checks
that no `Singleton*` lock is left in any `ud/`.

## Known limits

- There is no transfer cancel in OpenMTP or kalam. "Cancel mid-transfer" means quitting mid-transfer.
- `kalam_debug_report` has no run loop, so forced, it is expected to block for 120 s. The minimal fix is the PR CLI's own: `runtime.LockOSThread()` in `init` and `mtp.RunMainLoop(run)`. Commit it only after the hang has been shown.
