---
name: store-compliance-audit
description: Perform read-only store compliance verification across Apple App Store (2.1, 3.1.1, 5.4, 5.1.1(v)), Google Play Data Safety/AAB, and Microsoft Store MSIX.
---

# 3-Store Compliance Audit

## Checklist
1. **Apple App Store (iOS / iPadOS / MAS)**:
   - **Guideline 2.1**: Demo account credentials provided and active whenever login/registration exists.
   - **Guideline 3.1.1**: No clickable external purchase/checkout links in iOS or `XCONNECT_APPLE_IAP_ENABLED=true` builds.
   - **Guideline 5.4**: System VPN uses `NEPacketTunnelProvider` with accurate privacy disclosure.
   - **Guideline 5.1.1(v)**: Account deletion reachable inside Settings with clear confirmation.
2. **Google Play**:
   - Foreground `VpnService` disclosure and Data Safety parity.
   - Signed `.aab` with matching `versionName` and incremented `versionCode`.
3. **Microsoft Store**:
   - Partner Center publisher identity, 4-part MSIX version (`X.Y.BUILD.0`), and signed Wintun driver.
