# Bazaarak Staff Android release size

**Version 1.0.0, version code 2** · `com.realmaziar.bazaarak.staff` · Built locally from `72eb01e`

Staff dropped from **104,882,797 bytes (100.024 MiB)** to **33,336,642 bytes (31.792 MiB or 33.337 MB)**. The exact saving is **71,546,155 bytes (68.232 MiB, 68.215%)**. The result is 5,285,373 bytes smaller than the original customer production APK.

**Device compatibility.** This APK requires an Android device with `arm64-v8a` support. Version 1 also contained 32-bit ARM, x86 and x86-64. The `local-apk` and `preview` profiles select ARM64. Development and production app bundles retain the default architecture set.

## What occupied the APK

All values below are actual bytes in the signed files. Each ZIP entry contributes its compressed size. The residual includes headers, directory records, signing blocks and padding. Positive savings indicate a reduction. MB uses 1,000,000 bytes and MiB uses 1,048,576 bytes.

| Component | Customer production | Staff code 1 | Staff code 2 | Staff savings |
|---|---:|---:|---:|---:|
| arm64-v8a | 26,730,736 | 24,825,392 | 24,825,392 | 0 |
| armeabi-v7a | 0 | 17,213,336 | 0 | 17,213,336 |
| x86 | 0 | 26,271,436 | 0 | 26,271,436 |
| x86_64 | 0 | 26,461,376 | 0 | 26,461,376 |
| DEX | 2,959,595 | 3,120,896 | 2,921,993 | 198,903 |
| Hermes bundle | 4,067,408 | 3,115,632 | 3,115,628 | 4 |
| Fonts | 0 | 74,710 | 74,710 | 0 |
| Staff artwork | 0 | 1,421,656 | 965,766 | 455,890 |
| Other resources | 4,312,118 | 1,202,238 | 914,504 | 287,734 |
| Other files | 163,850 | 163,023 | 162,794 | 229 |
| ZIP, alignment and signing overhead | 388,308 | 1,013,102 | 355,855 | 657,247 |
| Total | 38,622,015 | 104,882,797 | 33,336,642 | 71,546,155 |

The three additional ABI folders alone used **69,946,148 bytes**. Each carried its own native libraries, including React Native, Hermes, Expo, Reanimated and Worklets. The original customer release and both Staff versions store native libraries uncompressed. The customer release also includes Google sign-in and Nitro modules absent from Staff. The comparison uses `Bazarak-app/bazaarak-production.apk` (36.833 MiB). The separate `bazaarak-production-i18n.apk` also uses ARM64 only and measures 38,670,215 bytes. Customer artwork is included under other resources.

## Changes and verification

- At customer commit `cccca65`, the customer app specifies ARM64, R8 and resource shrinking in `app.json` and its generated Gradle properties. Staff code 1 used the SDK 58 four-ABI default. Its build log already contained `minifyReleaseWithR8`. The template default for resource shrinking was false. Code 2 sets both optimizations explicitly with the SDK-compatible `expo-build-properties` plugin. The release properties also confirm Hermes and non-legacy native packaging.
- All 27 ARM64 shared libraries are byte-identical to version code 1, including animation and gesture dependencies. The number of APK entries under `res/` fell from 1,007 to 738. The build plugin and its semver dependency are build tools. No runtime library was removed. The DEX and resource deltas are measured net changes, with no separate savings attributed to R8.
- Both IRANYekanX TTF files match their original source bytes. No WOFF or WOFF2 copy is in either Staff APK. The 1774 × 887 staff image was converted to lossless WebP. The packaged artwork saves 455,890 bytes with identical decoded RGB pixels.
- Lint, TypeScript, 78 unit tests, 20 Expo Doctor checks and the intercepted browser suite passed. Of 25 pre-change and post-change browser screenshots, 24 matched exactly. Only the loading spinner differed. No physical device testing, backend mutation, push or deployment was performed.
- Local EAS used the existing Staff key and the previously checked local cache for Google location dependencies. Android signature verification, signer comparison against code 1 and the permanent key, 16 KiB ZIP alignment, release metadata and the packaged Hermes bundle were checked. No keystore or credentials file appeared in the APK. The manifest references the packaged English and Persian locale configuration.

## Artifact identity

| File | SHA-256 |
|---|---|
| `bazaarak-production.apk` | `33b080cb035c9ecd57cbe91f7d116962e6f1d9c5a0df8c25f7586aa440d2b8b2` |
| `Bazaarak-Staff-1.0.0.apk` | `e25e16259d0b05fbea8aea2e308a29e20cf2a8e327fc75cd18e7f40604a1e3fe` |
| `Bazaarak-Staff-1.0.0-2-arm64-v8a.apk` | `d808bf0b87dcb4b37ac9c205a77e50ce0c9ca434684e80030baddb4bfb3f1109` |

Staff signing certificate SHA-256 is `c04acfeca477fae24900b74ebdc555a8c2184c6db424e8fd6d7ccfc69048d0d9`.
