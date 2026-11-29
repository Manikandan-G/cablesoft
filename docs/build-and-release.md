# Build, GitHub & Release Guide

Complete reference for initializing Git/GitHub, running local Windows/Linux builds, tagging releases, triggering GitHub Actions, and verifying in-app auto-updates for **CableSoft v3**.

---

## 1. Initial Repository Setup (First Time Only)

If setting up a fresh local copy or new GitHub repository:

```powershell
# 1. Initialize Git and set your identity
git init
git config user.name "Manikandan-G"
git config user.email "your-email@example.com"

# 2. Connect to GitHub
git remote add origin https://github.com/Manikandan-G/cablesoft.git

# 3. Stage and make the initial commit
git add .
git commit -m "Initial commit"
git push -u origin master
```

### Required GitHub Repository Settings
1. **Public Repository**: Keep the release repository **Public** so `electron-updater` on customer PCs can read `latest.yml` without a GitHub token.
2. **Actions Permissions**: Go to **GitHub → Settings → Actions → General**:
   - **Actions permissions**: Select **Allow all actions and reusable workflows**.
   - **Workflow permissions**: Select **Read and write permissions** (required so `GITHUB_TOKEN` can publish releases and upload installers).
3. **`package.json` Publish Target**: Verify `build.publish` in `package.json` matches your repo:
   ```json
   "publish": [
     {
       "provider": "github",
       "owner": "Manikandan-G",
       "repo": "cablesoft",
       "releaseType": "release"
     }
   ]
   ```

---

## 2. Everyday Git Workflow

```powershell
# Check modified files
git status

# Stage all changes and commit
git add .
git commit -m "Describe your change"

# Push to master
git push origin master
```

---

## 3. Exact Release Order (Step-by-Step Checklist)

CableSoft uses two dedicated GitHub Actions workflows:
- `.github/workflows/release-windows.yml` — builds & publishes **Windows NSIS `.exe`** + `.blockmap` + `latest.yml`
- `.github/workflows/release-linux.yml` — builds & publishes **Linux `AppImage`** + `latest-linux.yml`

Always perform these steps **in this exact order** when cutting a new release (example: `3.0.1` → `3.0.2`):

### Step 1 — Verify Your Local Build Passes
```powershell
npm run build
```
Confirm `Compiled successfully.` with 0 errors and 0 warnings before tagging.

### Step 2 — Bump `"version"` in `package.json`
Open `package.json` and update `"version"` (e.g., `"3.0.1"` → `"3.0.2"`).  
*(This must match the Git tag number `v3.0.2` — `electron-updater` compares semver versions against `latest.yml`.)*

### Step 3 — Commit All Changes to `master`
```powershell
git status
git add .
git commit -m "Release v3.0.2"
```

### Step 4 — Push `master` to GitHub
```powershell
git push origin master
```

### Step 5 — Create the Version Tag Locally
```powershell
git tag v3.0.2
```
*(Optional annotated tag with release notes: `git tag -a v3.0.2 -m "Release v3.0.2"`)*

### Step 6 — Push the Tag to Trigger GitHub Actions
```powershell
git push origin v3.0.2
```
*(Or push both `master` and all tags together in one command: `git push origin master --tags`.)*

### Step 7 — Monitor & Confirm the Release
```powershell
# Check workflow status via GitHub CLI
gh run list --limit 5

# Or watch the active build live
gh run watch
```
Once both **Build and Release Windows (.exe)** and **Build and Release Linux (AppImage)** turn green:
1. Open **GitHub → Releases** and confirm **`v3.0.2`** is **Published** (not Draft).
2. Confirm the release assets include:
   - `CableSoft-Setup-3.0.2.exe`, `CableSoft-Setup-3.0.2.exe.blockmap`, `latest.yml`
   - `CableSoft-3.0.2.AppImage`, `latest-linux.yml`

---

## 4. Re-Tagging / Fixing a Failed Release

If a workflow fails and you need to push a fix under the **same** tag (e.g., `v3.0.1`):

```powershell
# 1. Commit and push the fix
git add .
git commit -m "Fix build configuration"
git push origin master

# 2. Move the tag to the new commit and force-push it
git tag -f v3.0.1
git push origin -f v3.0.1
```

### Deleting a Tag Completely (Local + Remote)
```powershell
git tag -d v3.0.1
git push origin :refs/tags/v3.0.1
```

### Listing Existing Tags
```powershell
git tag -l
```

---

## 5. Managing Workflows & Releases with GitHub CLI (`gh`)

### One-Time Install & Sign-In (Windows)
```powershell
winget install GitHub.cli
gh auth login
# Choose: GitHub.com -> HTTPS -> Login with a web browser
```

### Useful `gh` Commands
```powershell
# List recent workflow runs
gh run list --limit 10

# Watch a running workflow live
gh run watch

# View failed logs for a specific run ID
gh run view <RUN_ID> --log-failed

# Manually trigger Windows or Linux builds without pushing a tag
gh workflow run release-windows.yml
gh workflow run release-linux.yml

# List published GitHub Releases
gh release list
```

---

## 6. Local Development & Packaging Scripts

```powershell
# Install dependencies
npm install

# Run in development mode (React + Electron)
npm run electron-dev

# Build React production bundle only
npm run build

# Build installers locally (saved to dist/, NOT published)
npm run build:win      # Windows NSIS (.exe) + .blockmap + latest.yml
npm run build:linux    # Linux AppImage + latest-linux.yml
npm run dist-all       # Both Windows NSIS and Linux AppImage

# Build & publish directly from local machine (requires GH_TOKEN env var)
npm run release:win
npm run release:linux
```

> **Windows Local Icon Embedding Note**: On local Windows PCs, `electron-builder` extracts `winCodeSign` to embed `assets/icon.ico` into `CableSoft.exe`. Enable **Windows Developer Mode** (*Settings → System → For developers → Developer Mode: On*) or run the terminal as **Administrator** if `7za.exe` reports a symlink privilege error locally. *(GitHub Actions `windows-latest` runners already have this enabled.)*

---

## 7. In-App Auto-Update Verification

1. Install an older version (e.g., `CableSoft Setup 3.0.0.exe`) and confirm the top-right badge shows `v3.0.0`.
2. Publish a newer version (e.g., `v3.0.1`) via GitHub Actions and verify the Release is **Published** (not Draft).
3. Launch the installed `v3.0.0` app — it checks automatically 5 seconds after startup, or click the **`v3.0.0`** badge to check immediately.
4. Click **Download Update** → wait for the progress bar → click **Restart & Install**.
5. The old version is cleanly replaced, CableSoft relaunches on `v3.0.1`, and your SQLite database (`<Documents>\CableSoftDB\masterdb.db`) remains untouched.
