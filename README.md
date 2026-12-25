# OpenMTP-resume

A fork of OpenMTP, the Android file transfer app for macOS. I started it to resume interrupted
transfers. Since then it has moved to a current Electron, signed builds and no tracking.

## Purpose of fork: resuming file transfers

It happens quite often that a large file transfer is interrupted. This can be due to the phone
overheating, an unreliable phone disk, a loose cable, etc.

This fork asks what to do with anything that is already on the destination:

- Folders: merge or skip
- Files of the same size: replace or skip
- Files of a different size: replace or skip
- "Apply to all" is remembered separately for each of the three

To resume, copy the same files again and answer:

1. Existing folders: **Merge**, apply to all
2. Existing files of the same size: **Skip**, apply to all
3. Existing files of a different size: **Replace** (this is usually the file that was cut off)

## What else is different from upstream

Transfers:

- Less overhead per file. Files without a conflict go to the device in one batch, and progress
  arrives by callback instead of a poll every 500 ms.
- The progress dialog shows the estimated time left and one average speed.
- A summary after each transfer. Failed files are counted as failed (not as a success).
- Shift-click selects a range of files. Command-click for single files works as before.

Security:

- Electron 45 instead of 18, for current Chromium and V8 security fixes.
- An app window cannot be sent to another page. Web links open in your browser.
- Dependencies are kept current with Dependabot.

Privacy:

- No analytics and no crash reporting.
- The one routine network call is the update check on GitHub, and you can turn that off.

Platform:

- Apple Silicon only, macOS 13 or newer. There is no Intel build.
- Kalam mode only. Legacy MTP mode went with the Intel-only `mtp-cli` binary.
- Builds are signed with a Developer ID, notarized by Apple and update themselves from this
  repo's releases.

Fixes:

- Opening `~/Pictures` no longer crashes the window.
- Pulling the cable in the middle of a transfer no longer leaves a black window.

Housekeeping:

- Upstream's donation buttons and share prompts are removed.
- Bug reports go to [this repo's Issues](https://github.com/davotoula/openmtp/issues).

## Installing this fork

Download the DMG from the [latest release](https://github.com/davotoula/openmtp/releases/latest),
open it and drag **OpenMTP-resume** into `/Applications`.

From **v3.3.0-resume-v1.5** onwards, builds are signed with a Developer ID and notarized by
Apple. On first launch macOS shows its standard _"OpenMTP-resume" is an app downloaded from
the Internet. Are you sure you want to open it?_ prompt — click **Open**. It can appear
behind other windows; until it is answered the app looks like it is hanging. After that,
macOS asks once for access to folders such as Documents and Downloads.

Requires macOS 13 or newer on Apple Silicon (arm64).

### Updates

From **v3.3.1-resume-v2.1** onwards the app checks GitHub for a newer release shortly after
launch, downloads it in the background and asks to install it. To stop it, turn off
**Settings → Updates → Automatically check for updates**. Releases up to v1.5 cannot update
themselves: download v2.1 or later once by hand. On a standard (non-admin) macOS account,
installing an update asks for an administrator's name and password, because only
administrators can replace apps in `/Applications`; admin accounts are not asked.

### Older releases (v1.4 and earlier)

Those builds were only ad-hoc signed, so macOS blocks them on first launch. Move the app to
`/Applications` (not `Downloads`), then open it once via
**System Settings → Privacy & Security → "OpenMTP-resume was blocked" → Open Anyway**,
or run:

```sh
xattr -dr com.apple.quarantine /Applications/OpenMTP-resume.app
```

If the app hangs on launch or the icon just bounces, it is still quarantined: repeat the step
above. Better still, install v1.5 or later.

# OpenMTP | Android File Transfer for macOS

_The rest of this README describes upstream OpenMTP, which this fork is based on, and may not match this fork._

- Author: [Ganesh Rathinavel](https://www.linkedin.com/in/ganeshrvel 'Ganesh Rathinavel')
- Author's Website: [ganeshrvel.com](https://www.ganeshrvel.com 'ganeshrvel.com')
- License: [MIT](https://github.com/ganeshrvel/openmtp/blob/master/LICENSE 'MIT')
- System Requirements (this fork): macOS 13 or newer on Apple Silicon.
- Repo URL: [https://github.com/davotoula/openmtp](https://github.com/davotoula/openmtp 'https://github.com/davotoula/openmtp')

## Introduction

### Advanced Android File Transfer Application for macOS.

Transferring files between macOS and Android or any other MTP devices has always been a nightmare. There are a few File Transfer MTP apps that are available online but most of them are either too expensive or come with bad UI/UX. The official "Android File Transfer" app for macOS from Google comes with bugs, innumerable limitations, some of which include - not being able to transfer files larger than 4GB, frequent disconnections, and being unable to rename the folders or files on the Android/MTP devices. Most of the other apps available online use either WiFi or ADB protocol to transfer the files, which is an extremely time-consuming process.

Countless searches to find an app to solve these problems and failing to find one made me restless. So, I took the leap and decided to create an app for us that could help us have a smooth and hassle-free file transfer process from macOS to Android/MTP devices. Created with the objective of giving back to the community, we can all use this app for free in this lifetime.

### Thank you 🎉

OpenMTP has crossed **1.4 million downloads**, from users in **180+ countries**, and the repo has picked up **7.4K+ stars** along the way. It is the **#1 open-source MTP app for Mac**, and it stays free, open-source and ad-free.

| Milestone                     | Value        |
| ----------------------------- | ------------ |
| Downloads                     | 1.4 million+ |
| Countries                     | 180+         |
| GitHub stars                  | 7.4K+        |
| Open-source MTP app for macOS | #1           |

Thank you for using it, reporting issues and testing devices I don't own. 🎉

The next generation of OpenMTP is in active development and coming soon. It's a major upgrade with new features and big improvements to stability and performance. Stay tuned, and thanks for all the support!

### Features

- Safe, Transparent and Open-Source
- Plug and Play via USB. No hassles, easy and instant connection.
- Select between Internal Memory and SD Card
- Transfer multiple files which are larger than 4GB
- Dark mode
- Drag-and-drop support
- Split pane views for both Local Computer and Android device
- Choose between Grid and List view.
- Use Keyboard Shortcuts to navigate through your files.
- No collection of personally identifiable information.

### System Requirements and Support

- To support macOS version below Big Sur the Kalam Kernel needs to be compiled on an older macOS machine every time there is an update, which is practically very difficult
- Only the latest 3 versions of macOS will receive the `Kalam` Kernel updates, which include new device support, fixes, and stability improvements. macOS Big Sur (11.0) or above will receive the above-mentioned updates
- We have now officially retired the support for `Kalam` Kernel on macOS 10.13 (OS X High Sierra) and lower. Only the "Legacy" MTP mode will continue working on these outdated machines.
- We will continue releasing the updates for both `Intel` and `ARM64` machines

### Screengrabs

![OpenMTP File Explorer](blobs/images/file-explorer-bluebg.jpg 'OpenMTP File Explorer')

![OpenMTP File Transfer](blobs/images/file-transfer-bluebg.jpg 'OpenMTP File Transfer')

### Keyboard Shortcuts

| Command                                           | Keyboard Shortcut                                                            |
| ------------------------------------------------- | ---------------------------------------------------------------------------- |
| Delete                                            | <kbd>backspace</kbd>                                                         |
| New Folder                                        | <kbd>command (⌘)</kbd>+<kbd>n</kbd>                                          |
| Copy                                              | <kbd>command (⌘)</kbd>+<kbd>c</kbd>                                          |
| Copy to Queue                                     | <kbd>command (⌘)</kbd>+<kbd>shift</kbd>+<kbd>c</kbd>                         |
| Paste                                             | <kbd>command (⌘)</kbd>+<kbd>v</kbd>                                          |
| Refresh                                           | <kbd>command (⌘)</kbd> +<kbd>r</kbd>                                         |
| Folder Up                                         | <kbd>command (⌘)</kbd>+<kbd>b</kbd>                                          |
| Select All                                        | <kbd>command (⌘)</kbd>+<kbd>a</kbd>                                          |
| Rename                                            | <kbd>command (⌘)</kbd>+<kbd>d</kbd>                                          |
| Switch Tab                                        | <kbd>command(⌘)</kbd>+<kbd>1</kbd>                                           |
| Open                                              | <kbd>enter</kbd>                                                             |
| Navigate Left                                     | <kbd>left</kbd>                                                              |
| Navigate Right                                    | <kbd>right</kbd>                                                             |
| Navigate Up                                       | <kbd>up</kbd>                                                                |
| Navigate Down                                     | <kbd>down</kbd>                                                              |
| Select Multiple Items Forward **(in Grid View)**  | <kbd>shift</kbd>+<kbd>left</kbd>                                             |
| Select Multiple Items Backward **(in Grid View)** | <kbd>shift</kbd>+<kbd>right</kbd>                                            |
| Select Multiple Items Forward **(in List View)**  | <kbd>shift</kbd>+<kbd>up</kbd>                                               |
| Select Multiple Items Backward **(in List View)** | <kbd>shift</kbd>+<kbd>down</kbd>                                             |
| Select Multiple Items **(with mouse)**            | <kbd>command (⌘)</kbd>+<kbd>click</kbd> or <kbd>shift</kbd>+<kbd>click</kbd> |

### Kalam Kernel

OpenMTP 3.0 features a new MTP kernel and it was written from scratch. It promises a file copy speed of 20 to 30 MB/s on low and mid-range devices and 100 to 120 MB/s on higher end devices. The all-new and powerful MTP kernel is named after [Dr. A. P. J. Abdul Kalam](https://en.wikipedia.org/wiki/A._P._J._Abdul_Kalam 'Dr. A. P. J. Abdul Kalam')

Do check out the Go package which I've written to build Kalam Kernel: [github.com/ganeshrvel/go-mtpx](https://github.com/ganeshrvel/go-mtpx 'https://github.com/ganeshrvel/go-mtpx'). Feel free to raise PRs.

## Development

Building from source, packaging, publishing and debugging are documented in [DEVELOPMENT.md](DEVELOPMENT.md 'DEVELOPMENT.md').

### Troubleshooting

#### OpenMTP doesn't launch or doesn't work on my Mac

- Check your macOS version first: OpenMTP requires macOS 10.14 (Mojave) or higher
- Still stuck? See the [troubleshooting guide](https://github.com/ganeshrvel/openmtp/issues/276 'Troubleshooting guide')

### More open-source projects from the author

- [npm: electron-root-path](https://github.com/ganeshrvel/npm-electron-root-path 'Get the root path of an Electron Application')
- [Electron React Redux Advanced Boilerplate](https://github.com/ganeshrvel/electron-react-redux-advanced-boilerplate 'Electron React Redux advanced boilerplate')
- [Tutorial Series by Ganesh Rathinavel](https://github.com/ganeshrvel/tutorial-series-ganesh-rathinavel 'Tutorial Series by Ganesh Rathinavel')

### Credits

- Special thanks to [CodeMagic](http://codemagic.io/ 'Codemagic - CI/CD') and [Kevin Suhajda](https://www.linkedin.com/in/kevinsuhajda 'Kevin Suhajda') for sponsoring their CI/CD VMs, thus making the app releases more streamlined and much easier now. 🎊🎊 Do check out their [products](https://codemagic.io/integrations 'Codemagic - integrations') section for more.

- Special shoutout to [@CodyJung](https://github.com/CodyJung 'CodyJung') for adding the [Fujifilm](https://github.com/ganeshrvel/go-mtpfs/pull/2) and [Garmin](https://github.com/ganeshrvel/go-mtpfs/pull/1) device support. 🔥🔥

- Thanks to Ms [Ayushi Bothra](https://www.linkedin.com/in/ayushi-bothra-3103/ 'Ayushi Bothra') for contributing to the documentation and pages.

- App logo was contributed by [Shubhendu Mitra](https://www.linkedin.com/in/shubhendum/ 'Shubhendu Mitra - LinkedIn'). Make sure to check out more of his work on [Behance](https://www.behance.net/soponhara 'Shubhendu Mitra - Behance').

- Thanks to [Vladimir Menshakov](https://github.com/whoozle 'Vladimir Menshakov') for [android-file-transfer-linux](https://github.com/whoozle/android-file-transfer-linux 'android-file-transfer-linux') (the legacy MTP Kernel)

- Shoutout to [@yennsarah](https://github.com/yennsarah 'yennsarah'), [@h0tk3y](https://github.com/h0tk3y), [@riginoommen](https://github.com/riginoommen 'riginoommen'), [@AjithKumarvm](https://github.com/AjithKumarvm 'AjithKumarvm'), [@kiranshaji555](https://github.com/kiranshaji555), Dick Cowan, Kjell Dankert, Thorolf E.R. Weißhuhn and to all other community members who helped me test the application.

- This app was built upon [https://github.com/ganeshrvel/electron-react-redux-advanced-boilerplate](https://github.com/ganeshrvel/electron-react-redux-advanced-boilerplate 'https://github.com/ganeshrvel/electron-react-redux-advanced-boilerplate'), which is a heavily modified fork of [https://github.com/electron-react-boilerplate/electron-react-boilerplate](https://github.com/electron-react-boilerplate/electron-react-boilerplate 'https://github.com/electron-react-boilerplate/electron-react-boilerplate').

- The icons used in the app were made by [flaticon](https://www.flaticon.com), [good-ware](https://www.flaticon.com/authors/good-ware) and [kiranshastry](https://www.flaticon.com/authors/kiranshastry) which are licensed under [CC 3.0 BY](https://creativecommons.org/licenses/by/3.0/ 'Creative Commons BY 3.0').

- The "no image found" icon was made by [Phonlaphat Thongsriphong](https://www.iconfinder.com/phatpc 'Phonlaphat Thongsriphong').

### Contribute

If you are interested in fixing issues and contributing directly to the code base, please see the [guidelines](CONTRIBUTING.md 'guidelines').

### License

OpenMTP | Android File Transfer for macOS is released under the [MIT License](https://github.com/ganeshrvel/openmtp/blob/master/LICENSE 'MIT License').

Copyright © 2018-Present Ganesh Rathinavel
