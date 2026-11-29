# Build, Packaging & Auto-Update Release Guide

## Local Development

```bash
npm install
npm run electron-dev
```

## Local Production Packaging

Build React and package installers locally (without publishing to GitHub):

```bash
npm run build:win      # Windows NSIS (.exe) -> dist/
npm run build:linux    # Linux AppImage -> dist/
npm run dist-all       # Windows NSIS (.exe) + Linux AppImage -> dist/
```

## GitHub Releases Auto-Updater

CableSoft v3 uses `electron-updater` (`electron/updater.js`) to check GitHub Releases for new versions:
- Automatically checks 5 seconds after startup in installed builds.
- Users can also click the **version badge (`v3.0.0`)** in the top navigation bar to check manually.
- Shows a live update banner with **Download Update**, download progress bar, and **Restart & Install**.
- User SQLite databases live in Electron's `userData` directory and are **preserved across updates**; any new schema columns are migrated automatically on startup.

### One-Time Repository Setup

In `package.json`, set your GitHub owner and repository name under `build.publish`:

```json
"publish": [
  {
    "provider": "github",
    "owner": "YOUR_GITHUB_USERNAME",
    "repo": "cablesoftv3",
    "releaseType": "release"
  }
]
```

### Publishing a New Release (GitHub Actions)

Two separate GitHub Actions workflows build and publish automatically when a version tag (`v*`) is pushed (or manually via **Run workflow**):

- `.github/workflows/release-windows.yml` — runs `npm run release:win` (**Windows NSIS `.exe` + `latest.yml` + `.blockmap`**)
- `.github/workflows/release-linux.yml` — runs `npm run release:linux` (**Linux `AppImage` + `latest-linux.yml`**)

```bash
# 1. Bump "version" in package.json (e.g., 3.0.0 -> 3.0.1)
# 2. Commit your changes
git add .
git commit -m "Release v3.0.1"

# 3. Tag and push to trigger GitHub Actions
git tag v3.0.1
git push origin main --tags
```
