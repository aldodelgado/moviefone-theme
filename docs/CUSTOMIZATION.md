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
