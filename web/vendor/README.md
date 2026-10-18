# Browser dependencies

`fflate.js` is the unmodified browser ES module from the MIT-licensed
[fflate 0.8.2](https://www.npmjs.com/package/fflate/v/0.8.2) package.
Its original license is retained in [fflate.LICENSE](fflate.LICENSE).
The package is pinned in [package.json](../../package.json), with its registry
integrity recorded in [package-lock.json](../../package-lock.json).

Refresh with:

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run vendor:fflate
```

Node/npm are needed only to refresh the vendored dependency, not to run the
game or produce a backup. Runtime ZIP processing happens in the browser; no
CDN script or server-side archive processing is used.

The vendoring script verifies the expected package version/license and copies
the official files without rewriting them. The archive adapter must still
validate the application's schema, paths, sizes and content hashes.
