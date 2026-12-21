# Install and recover

Use a disposable server first. These steps target Web 12.4 and require runtime verification. The project has no dependency on a plugin, shared web directory or modification to Jellyfin. CSS only affects the Web client, including clients that actually render it.

1. Privately save both CSS fields, all current imports, existing splash and its enabled state, login disclaimer, theme, layout, per-device opt-out setting and original primary images. If an asset cannot be exported, keep the original file or an independently restorable configuration backup before replacing it. Do not store these in Git.
2. On an isolated user, select Dark under Settings → Display. Disable server-provided CSS before testing personal CSS. Remove other local imports such as Jellyfish after saving them. Paste the **complete contents** of moviefone.css in Custom CSS, save and reload. Personal preferences are per user and browser. No CSS file upload, script or build is required.
3. Inspect Home, library, details, playback, captions, Live TV, search and settings. Check keyboard focus and touch. Clear the preview, restore the inherited server CSS switch, then exercise the server-wide path only on an authorized instance.
4. Dashboard → Branding → Custom CSS applies to viewers including signed-out login. Replace existing theme CSS and save. Existing sessions can retain the previous branding for a minute. Wait 60 seconds and reload before checking them. Confirm login from a fresh private window, verify two accounts and test the administration path without the theme. Keep a working admin window until recovery checks pass.
5. For optional brand art, enable the splash and upload assets/backgrounds/storefront.jpg. It is public before login. Use Dashboard → Libraries → menu → Edit Images → Primary for the matching PNG under assets/libraries when available. Some clients or special sections generate their own tiles. Skip entries with no image editor. Shared images may appear in native applications independently of CSS.

Use the following optional Login Disclaimer text if the existing message is not needed. Preserve required notices.

> Hello, and welcome to Moviefone!
>
> Your favorite movies are just a click away.
>
> No late fees. No rewind required.

## Pick a published version

Only after the corresponding release exists, set V to its exact numeric version. Use a new directory. This example requires curl and shasum.

```sh
V=0.1.0
base="https://github.com/aldodelgado/moviefone-theme/releases/download/v$V"
mkdir "moviefone-$V" && cd "moviefone-$V" || exit 1
for f in moviefone.css "moviefone-theme-$V.zip" SHA256SUMS; do
  curl -fL "$base/$f" -o "$f" || exit 1
done
shasum -a 256 -c SHA256SUMS && unzip -p "moviefone-theme-$V.zip" moviefone.css | cmp - moviefone.css
```

Read the matching release notes first. Paste the verified CSS and keep local overrides at the end. For upgrades and downgrades, replace the previous stylesheet in full, match artwork and optional asset paths to the chosen version, clear stale copies and repeat the checks. Never stack two theme versions.

## Remove or roll back

Restore the saved server CSS, splash and switch, disclaimer and all replaced primary images. Remove uploads where no image existed. Restore local settings and original CSS on each affected user/browser. Clear any self-hosted URL overrides before retiring their assets. Reload and compare with original captures. For stock Dark leave both CSS fields blank and disable unrelated extensions on the lab. If sign-in fails, use an existing admin session or the Web dashboard in a clean browser to restore branding. If needed use your private Jellyfin configuration backup following the upstream recovery procedure. A CSS rollback does not require a Jellyfin database downgrade.
