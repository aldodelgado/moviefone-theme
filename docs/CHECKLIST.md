# Readiness

Milestones are available as source on GitHub. For a verified release, require passing CI, an annotated tag, a verified release package and a successful smoke test of the public download. See [compatibility](COMPATIBILITY.md) for the distinction between structural checks and use in a browser.

| Requirement | Deliverable | Verification |
| --- | --- | --- |
| Inspect upstream and existing repository | SELECTORS.md, THIRD_PARTY.md, clean main history | Source inspected. Installed versions unknown |
| Design before styling | BRAND.md, six concept JPGs, editable brand and department art, storefront | Concepts visually reviewed. Assets parsed and dimensions checked |
| Safe installation | INSTALL.md, CUSTOMIZATION.md, TROUBLESHOOTING.md | 0.1.0 installation and recovery rehearsed in Chromium. Later releases pending |
| Test and release process | tests/, scripts/release*.sh, GitHub workflow | Offline units, lint and CI package build passed. [Browser results](COMPATIBILITY.md#first-browser-comparison) block publication |
| Deployment | INSTALL.md | Preserve the previous stylesheet and optional assets before replacing a build. Keep private server records outside the repository |
| 0.1.0 Visual foundation | Brand kit, modules 00–03, setup guides and isolated lab | Local structure and package checks. [Chromium installation lifecycle passed](https://github.com/aldodelgado/moviefone-theme/actions/runs/50775125761) on both paths. Visual review pending |
| 0.2.0 Membership and aisles | Modules 04–05, login disclaimer, splash and primary image workflow | Local structure and package checks. Browser acceptance pending |
| 0.3.0 Library and cassette sleeves | Modules 06–07 using both card builders without replacing native media artwork | Local structure and package checks. Browser acceptance pending |
| 0.4.0 Details, playback and guide | Modules 08–11 and a guard against targeting video, caption or timeline geometry | Local structure and package checks. Browser acceptance pending |
| 0.5.0 Responsive Web and accessibility | Modules 12–14, TV focus and motion preferences | Local structure and package checks. Browser acceptance pending |
| 1.0.0-rc.1 Acceptance candidate | Proposed public contract, release procedure, compatibility matrix and [real Web captures](BRAND.md#moviefone-in-jellyfin-web) | Package checks passed. Visual checks failed. Upgrade rehearsal awaits a published 0.5.x |
| 1.0.0-rc.2 Aisle navigation | [Shorter login, shelf alignment, navigation and browser tests](releases/1.0.0-rc.2.md) | [Installation and recovery](https://github.com/aldodelgado/moviefone-theme/actions/runs/50786450785) passed on both mounts with the source predecessor. Browser acceptance open |

The [rc.3 review build](releases/1.0.0-rc.3.md) adds cassette sleeves and detail styling. Verify the extra rc.2 rollback step on both paths, check the new detail captures and resolve outstanding browser failures before release.

## Source snapshots

These commits record the first implementation of each milestone. Subsequent test and documentation fixes live on the branches. The source archives include development files. For an installation package and verified checksums, wait for a [published release](https://github.com/aldodelgado/moviefone-theme/releases). No release tag or installation download has been issued for any row.

| Version | Commit | Stylesheet | Source archive |
| --- | --- | --- | --- |
| 0.1.0 | [df4b14d](https://github.com/aldodelgado/moviefone-theme/commit/df4b14d747f707d5881504620274619d42e273da) | [CSS](https://github.com/aldodelgado/moviefone-theme/blob/df4b14d747f707d5881504620274619d42e273da/dist/moviefone.css) | [Source ZIP](https://github.com/aldodelgado/moviefone-theme/archive/df4b14d747f707d5881504620274619d42e273da.zip) |
| 0.2.0 | [2dc1bf0](https://github.com/aldodelgado/moviefone-theme/commit/2dc1bf0f67ef6451488aa351e01abab1557bbfa8) | [CSS](https://github.com/aldodelgado/moviefone-theme/blob/2dc1bf0f67ef6451488aa351e01abab1557bbfa8/dist/moviefone.css) | [Source ZIP](https://github.com/aldodelgado/moviefone-theme/archive/2dc1bf0f67ef6451488aa351e01abab1557bbfa8.zip) |
| 0.3.0 | [3b1e85b](https://github.com/aldodelgado/moviefone-theme/commit/3b1e85b6da9104451619a9fee802dd517e6627ea) | [CSS](https://github.com/aldodelgado/moviefone-theme/blob/3b1e85b6da9104451619a9fee802dd517e6627ea/dist/moviefone.css) | [Source ZIP](https://github.com/aldodelgado/moviefone-theme/archive/3b1e85b6da9104451619a9fee802dd517e6627ea.zip) |
| 0.4.0 | [4d9297f](https://github.com/aldodelgado/moviefone-theme/commit/4d9297f163d8da70a2abfdf75b566f4b5836ae77) | [CSS](https://github.com/aldodelgado/moviefone-theme/blob/4d9297f163d8da70a2abfdf75b566f4b5836ae77/dist/moviefone.css) | [Source ZIP](https://github.com/aldodelgado/moviefone-theme/archive/4d9297f163d8da70a2abfdf75b566f4b5836ae77.zip) |
| 0.5.0 | [1c02b29](https://github.com/aldodelgado/moviefone-theme/commit/1c02b290b485941fd9cced6b7371a6cb3e3dc42e) | [CSS](https://github.com/aldodelgado/moviefone-theme/blob/1c02b290b485941fd9cced6b7371a6cb3e3dc42e/dist/moviefone.css) | [Source ZIP](https://github.com/aldodelgado/moviefone-theme/archive/1c02b290b485941fd9cced6b7371a6cb3e3dc42e.zip) |
| 1.0.0-rc.1 | [85a0895](https://github.com/aldodelgado/moviefone-theme/commit/85a0895f8ce8b9c85685fd329bc04316eba861f5) | [CSS](https://github.com/aldodelgado/moviefone-theme/blob/85a0895f8ce8b9c85685fd329bc04316eba861f5/dist/moviefone.css) | [Source ZIP](https://github.com/aldodelgado/moviefone-theme/archive/85a0895f8ce8b9c85685fd329bc04316eba861f5.zip) |
| 1.0.0-rc.2 | [9ad9ec0](https://github.com/aldodelgado/moviefone-theme/commit/9ad9ec0c7a0ba1c8c71c3d0aafbe31881c978dcb) | [CSS](https://github.com/aldodelgado/moviefone-theme/blob/9ad9ec0c7a0ba1c8c71c3d0aafbe31881c978dcb/dist/moviefone.css) | [Source ZIP](https://github.com/aldodelgado/moviefone-theme/archive/9ad9ec0c7a0ba1c8c71c3d0aafbe31881c978dcb.zip) |
| 1.0.0 | Awaiting acceptance | — | — |
