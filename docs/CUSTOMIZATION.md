# Customize

Append overrides after the theme. Set the RGB channels as space-separated values whenever changing a channel-backed color. Check derived contrast on your target display.

```css
html:root {
  --mf-primary: #ff65af;
  --jf-palette-primary-mainChannel: 255 101 175;
  --mf-radius-medium: .5rem;
  --mf-motion: 0ms;
}
```

The copyable stylesheet is complete by itself. The only external asset URLs are ones you explicitly choose. Optional static hosting uses your own trusted server, immutable version directories, correct MIME types and a same-origin HTTPS path that includes any application prefix. Do not rewrite Jellyfin responses. Clients fetch these resources themselves. Ensure the policy permits these images and font sources without relaxing security headers. Use built-in branding uploads where possible. Blocked images fall back to the native labels and dark surfaces.

For example, copy wordmark.svg and storefront.jpg to the indicated directory on your own static service. Adjust the prefix and version. The storefront override is used from 0.2 onward.

```css
html:root {
  --mf-wordmark: url("/jellyfin/themes/moviefone/0.2.0/wordmark.svg");
  --mf-storefront: url("/jellyfin/themes/moviefone/0.2.0/storefront.jpg");
}
```

For an optional licensed heading font place your own WOFF2 and its license in the versioned asset directory. Add a local @font-face with font-display set to swap and a system fallback. Never change the icon classes. No remote font service is needed.

```css
@font-face {
  font-family: "Local Display";
  src: url("/jellyfin/themes/moviefone/0.2.0/display.woff2") format("woff2");
  font-display: swap;
}
html:root { --mf-heading: "Local Display", var(--mf-font); }
```

Use `--mf-browse-font` to customize the Home shelf headings, the Movies page title, and card labels on both pages. The default stack starts with Liberation Sans and Arial.

## Public interface proposed for 1.0

The archive contains moviefone.css at root, assets/brand/{icon,wordmark,flat}.svg, assets/backgrounds/storefront.jpg and assets/libraries/{collections,movies,tv-shows,live-tv}.{png,svg}. Source checkout builds dist/moviefone.css. The public output names are moviefone.css, moviefone-theme-X.Y.Z.zip and SHA256SUMS. Copyable CSS embeds the decorative SVGs. Built-in uploads configure backgrounds separately.

All names in the table use the --mf- prefix. The version string is read-only. Use the values in src/00-variables.css as defaults for your version.

| Suffix | Value |
| --- | --- |
| background, surface, panel, text, text-muted, ink | CSS colors |
| primary, secondary, accent, gold | CSS colors for action, focus, decoration and rating |
| font, heading, browse-font, mono | Complete family stacks |
| radius-small, radius-medium, radius-large, space | Nonnegative lengths |
| motion | Time, overridden under reduced motion and TV |
| border, focus, glow | Border color, outline shorthand and box shadow |
| stripe, aisle-mark, wordmark, icon, storefront | CSS images or none. The aisle mark is the group of three slashes beside Home headings. Storefront defaults to none so the uploaded splash can show |

A future breaking change to these names, files or override behavior requires a major version after 1.0. Upstream --jf- variables, individual internal CSS selectors and image positions remain version-dependent. Keep the matching primary, secondary, text, paper and background RGB channels in sync with custom values. Do not override an accessibility preference when choosing a custom animation duration.
