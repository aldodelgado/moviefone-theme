# Rights and references

Aldo Delgado licenses original code and documentation under [MIT](LICENSE). Original graphics under assets/ and concept artwork under docs/concepts/ including the illustrations embedded in CSS are offered under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) to the extent rights exist. Credit “Moviefone theme artwork by Aldo Delgado”, link to the [project](https://github.com/aldodelgado/moviefone-theme) and license and indicate changes. The storefront and fictional film stills use AI-generated imagery. The wordmark, telephone symbol and aisle designs were drawn for this project. No third-party logo, font file, actual viewing history or personal capture is distributed. No endorsement, affiliation or trademark license is implied.

The images under docs/previews/ document the theme running in Jellyfin Web. Jellyfin's interface and third-party elements shown in the screenshots retain their respective rights. The project's licenses cover only its original contributions.

The two AI-generated poster sheets in `tests/fixture/` are original fictional artwork offered under the same CC BY 4.0 terms. They are for browser testing and stay outside the theme package.

## References reviewed

- [Jellyfin Web v12.4](https://github.com/jellyfin/jellyfin-web/tree/v12.4) (GPL-2.0) for DOM names, palette channels and application boundaries. [Purple Haze](https://github.com/jellyfin/jellyfin-web/tree/v12.4/src/themes/purplehaze) informed the separation of bright progress, surface and focus colors. No upstream implementation or bundle is included.
- [Jellyfish](https://github.com/n00bcodr/Jellyfish) for modular palettes and legacy layout considerations. Its recommended extensions can add independent features. This theme does not require or bundle them.
- [Scyfin](https://github.com/loof2736/scyfin) for version-specific compatibility guidance and backdrops. [Theme Guide](https://github.com/tedhinklater/JellyfinThemeGuide) for inspecting elements and previewing personal CSS. These are design references only. No permission to redistribute their files is assumed or required.
- [Jellyfin CSS](https://jellyfin.org/docs/general/clients/css-customization/) and [server settings](https://jellyfin.org/docs/general/server/settings/) describe upstream behavior. CSS-specific issues belong here. Reproduce suspected upstream bugs without customizations first.

Playwright, its browsers, pixelmatch, pngjs, FFmpeg, Docker and Jellyfin are separately installed development tools. Their licenses remain with each distribution. No third-party runtime dependencies ship with the theme.
