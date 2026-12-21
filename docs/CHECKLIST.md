# Readiness

Milestones are available as source on GitHub. For a verified release, require passing CI, an annotated tag, a verified release package and a successful smoke test of the public download. See [compatibility](COMPATIBILITY.md) for the distinction between structural checks and use in a browser.

| Requirement | Deliverable | Verification |
| --- | --- | --- |
| Inspect upstream and existing repository | SELECTORS.md, THIRD_PARTY.md, clean main history | Source inspected. Installed versions unknown |
| Design before styling | BRAND.md, six concept JPGs, editable brand and department art, storefront | Concepts visually reviewed. Assets parsed and dimensions checked |
| Safe installation | INSTALL.md, CUSTOMIZATION.md, TROUBLESHOOTING.md | 0.1.0 installation and recovery rehearsed in Chromium. Later releases pending |
| Test and release process | tests/, scripts/release*.sh, GitHub workflow | Offline units, lint and CI package build passed. [Runtime checks](https://github.com/aldodelgado/moviefone-theme/actions/workflows/verify.yml) pending |
| Live rollout | INSTALL.md | No live change authorized or made |
| 0.1.0 Visual foundation | Brand kit, modules 00–03, setup guides and isolated lab | Local structure and package checks. [Chromium installation lifecycle passed](https://github.com/aldodelgado/moviefone-theme/actions/runs/50775125761) on both paths. Visual review pending |
| 0.2.0 Membership and aisles | Modules 04–05, login disclaimer, splash and primary image workflow | Local structure and package checks. Browser acceptance pending |
| 0.3.0 Library and cassette sleeves | Modules 06–07 using both card builders without replacing native media artwork | Local structure and package checks. Browser acceptance pending |
| 0.4.0 Details, playback and guide | Modules 08–11 and a guard against targeting video, caption or timeline geometry | Local structure and package checks. Browser acceptance pending |
| 0.5.0 Responsive Web and accessibility | Modules 12–14, TV focus and motion preferences | Local structure and package checks. Browser acceptance pending |
| 1.0.0-rc.1 Acceptance candidate | Proposed public contract, release procedure, compatibility matrix and verified offline packaging | Local structure and package checks. Browser acceptance pending |
