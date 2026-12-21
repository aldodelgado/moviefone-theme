# Troubleshooting

- Still seeing the old theme after a server change? [Web 12.4 caches queries for a minute](https://github.com/jellyfin/jellyfin-web/blob/v12.4/src/utils/query/queryClient.ts). Try a fresh private window, then wait at least 60 seconds and reload the original window. Test removal the same way.
- Missing colors? Inspect the root computed --mf-version. Check both fields, local opt-out, personal CSS, and the selected Dark theme. Remove prior imports and test in a clean browser. Refresh with Command Shift R on macOS or Ctrl Shift R on Linux. If needed clear that site's cache after saving local preferences.
- Missing sign? Check Network and the console for Content Security Policy errors, wrong base paths, incorrect MIME types and stale files. Prefer server-managed uploads and remove optional URLs. Keep the site's security policy intact.
- Login differs? Server branding is necessary before authentication. The dashboard uses independent styling. Some native clients only share artwork.
- Unexpected controls or badges? Test without third-party extensions and compare stock with identical data and viewport. CSS cannot add missing metadata or repair a plugin.
- To report a theme issue include sanitized steps, theme, exact server and Web versions, layout, stock comparison, browser version, scale, viewport and cropped fixture screenshots. Never post cookies, credentials, server URLs, viewing history, console dumps or private artwork. Upstream does not support issues caused by custom CSS.
