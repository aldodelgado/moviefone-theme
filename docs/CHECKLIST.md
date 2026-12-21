# Readiness

Milestones are available as source on GitHub. For a verified release, require passing CI, an annotated tag, a verified release package and a successful smoke test of the public download. See [compatibility](COMPATIBILITY.md) for the distinction between structural checks and use in a browser.

| Requirement | Deliverable | Verification |
| --- | --- | --- |
| Inspect upstream and existing repository | SELECTORS.md, THIRD_PARTY.md, clean main history | Source inspected. Installed versions unknown |
| Design before styling | BRAND.md, six concept JPGs, editable brand and department art, storefront | Concepts visually reviewed. Assets parsed and dimensions checked |
| Safe installation | INSTALL.md, CUSTOMIZATION.md, TROUBLESHOOTING.md | CSS and archive checks local. Browser rehearsal pending |
| Test and release process | tests/, scripts/release*.sh, GitHub workflow | Offline units, lint and CI package build passed. [Runtime checks](https://github.com/aldodelgado/moviefone-theme/actions/workflows/verify.yml) pending |
| Live rollout | INSTALL.md | No live change authorized or made |
| 0.1.0 Visual foundation | Brand kit, modules 00–03, setup guides and isolated lab | Local structure and package checks. Browser acceptance pending |
