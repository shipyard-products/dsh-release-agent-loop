---
name: fastforge-5platform
description: Execute hybrid local-Mac and remote-Linux/Windows Fastforge packaging and SHA256 ledger collection across macOS, iOS, Android, Windows, and Linux.
---

# Fastforge 5-Platform Hybrid Build & Packaging

## Node Topology
- `local-macos`: `fastforge package --platform macos --target dmg,pkg,zip` & `fastforge package --platform ios --target ipa`
- `remote-linux`: `fastforge package --platform linux --target appimage,deb,rpm` & `fastforge package --platform android --target apk,aab`
- `remote-windows`: `fastforge package --platform windows --target exe,msix,zip`

## Guardrails
1. Verify `pubspec.yaml` (`version: X.Y.Z+N`) matches native configs (`make sync-macos-config`, `android/app/build.gradle`, `windows/runner/Runner.rc`, `linux/CMakeLists.txt`, `ios/Runner/Info.plist`) before packaging.
2. Inject signing secrets via environment / Keychain / Vault only.
3. Record every produced artifact with its exact 64-character lowercase SHA256 digest via `release_update_platform`.
