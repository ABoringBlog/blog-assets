# A Boring Blog - static frontend assets

Dedicated distribution repository for the public frontend of https://aboringblog.life, intended for the WebCache CODE extended service. This repository is not a site mirror, image host, or general-purpose file store.

## Initial snapshot

- 21 existing, publicly served CSS/JavaScript files, byte-for-byte copies.
- 411797 bytes of production resources (not including licenses, metadata and probes).
- Original paths are preserved for relative imports. `asset-manifest.json` contains SHA-256 and Git blob identifiers.
- `tests/` contains harmless CSS, JavaScript and JSON test files.
- Proposed release tag: `1.0.0`.

## Usage and restrictions

This is an initial staging snapshot. WebCache review, domain whitelisting, actual resource URL verification, CORS/SRI tests and Mainland China performance tests must precede deployment. The website continues to use its existing resources. Module-based assets and gallery/player dependencies need browser integration testing before being enabled.

Only publish assets already served publicly by the website, and preserve upstream license notices. Do not include site templates, source repository configuration, posts, personal data, secrets, or unverified fonts. Ionicons and its icon dependency tree are deferred.

This repository does not grant a new blanket license to site-specific material. Third-party assets retain their original licenses; see the license files alongside the vendor assets and in `licenses/`.
