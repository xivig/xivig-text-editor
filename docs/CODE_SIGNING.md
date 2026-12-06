# Code Signing Guide

Code-signing certificates and private keys (`.pfx`, `.p12`, `.key`, `.pem`) are excluded by `.gitignore` and must never be committed to the repository or bundled inside the packaged application.

---

## 1. Windows: Azure Trusted Signing (Recommended — Prevents Edge SmartScreen Warnings)

Microsoft **Azure Trusted Signing** (also shown as **Artifact Signing** in the Azure Portal) signs both the application executable inside `win-unpacked/` and the final NSIS/Portable `.exe` installers using short-lived Microsoft-backed certificates, providing immediate SmartScreen reputation without a physical hardware token.

[`.github/workflows/release.yml`](../.github/workflows/release.yml) already wires native `electron-builder` `azureSignOptions` signing, pre-installs the `TrustedSigning` PowerShell module, and validates Authenticode signatures on every `.exe` in `release/` whenever the secrets below are present.

### Step 1: Create Azure Trusted Signing Resources
1. Sign in to the [Azure Portal](https://portal.azure.com/) and create an **Artifact Signing / Trusted Signing Account** in a supported region (for example **East US** → `https://eus.codesigning.azure.net/` or **North Europe** → `https://neu.codesigning.azure.net/`).
2. Under **Identity validation**, complete an **Individual** or **Organization** identity validation request and wait for its status to become **Completed**.
3. Under **Certificate profiles**, create a **Public Trust** certificate profile bound to your validated identity (note the **Certificate Profile Name** and the exact **Subject / Publisher Name**).

### Step 2: Create a Microsoft Entra ID App Registration & Assign Role
1. In **Microsoft Entra ID → App registrations**, click **New registration** (e.g., `xivig-release-signer`).
2. Copy the **Application (client) ID** (`AZURE_CLIENT_ID`) and **Directory (tenant) ID** (`AZURE_TENANT_ID`).
3. Choose one authentication method:
   - **Option A — Passwordless OIDC (Recommended)**: Under **Certificates & secrets → Federated credentials**, add a GitHub Actions credential for `xivig/xivig-text-editor` (tag / branch / environment) and copy your **Azure Subscription ID** (`AZURE_SUBSCRIPTION_ID`).
   - **Option B — Client Secret**: Under **Certificates & secrets → Client secrets**, create a secret and copy its value (`AZURE_CLIENT_SECRET`).
4. Open your **Trusted Signing Account → Access control (IAM)** (or the Certificate Profile's IAM), click **Add role assignment**, and grant the app registration the **Trusted Signing Certificate Profile Signer** (or **Artifact Signing Certificate Profile Signer**) role.

### Step 3: Add GitHub Secrets & Variables
In GitHub **Settings → Secrets and variables → Actions**, configure:

| Name | Where | Example / Value |
| --- | --- | --- |
| `AZURE_TENANT_ID` | Secret | Entra Directory (tenant) ID |
| `AZURE_CLIENT_ID` | Secret | Entra Application (client) ID |
| `AZURE_SUBSCRIPTION_ID` | Secret (OIDC) | Azure Subscription ID (if using Option A OIDC) |
| `AZURE_CLIENT_SECRET` | Secret (Secret auth) | Client Secret value (if using Option B instead of OIDC) |
| `AZURE_CODESIGN_ENDPOINT` | Variable or Secret | Region endpoint URL (e.g. `https://eus.codesigning.azure.net/`) |
| `AZURE_CODESIGN_ACCOUNT` | Variable or Secret | Your Trusted Signing account name |
| `AZURE_CODESIGN_PROFILE` | Variable or Secret | Your Public Trust certificate profile name |
| `AZURE_CODESIGN_PUBLISHER` | Variable or Secret | Exact verified publisher name / `CN` (e.g. `Bandhu`) |

Once these are set, pushing any `v*` tag triggers `.github/workflows/release.yml` to produce Authenticode-signed `.exe` installers and verify them with `Get-AuthenticodeSignature`.

---

## 2. Windows Fallback: `.pfx` / `.p12` Certificate (`signtool`)

If you already hold a traditional Windows code-signing certificate (DigiCert, Sectigo, Certum, SSL.com, etc.) and Azure Trusted Signing is not configured, `electron-builder` falls back to `signtoolOptions` configured in `package.json` (`SHA-256` with RFC 3161 timestamping via `http://timestamp.digicert.com`):

- `WIN_CSC_LINK` (or `CSC_LINK`): Local path to a `.pfx`/`.p12` file, HTTPS URL, or base64-encoded certificate contents.
- `WIN_CSC_KEY_PASSWORD` (or `CSC_KEY_PASSWORD`): Password for the `.pfx`/`.p12` private key.

PowerShell example for local packaging:

```powershell
$env:WIN_CSC_LINK = "C:\path\to\codesign.pfx"
$env:WIN_CSC_KEY_PASSWORD = "your-certificate-password"
npm run package:win
```

When neither Azure Trusted Signing nor `WIN_CSC_LINK` / `CSC_LINK` is set, `electron-builder` skips signing so local development builds continue to work.

---

## 3. macOS (Developer ID `.p12` + Notarization & Universal Ad-Hoc Fallback)
`build/entitlements.mac.plist` is wired into `package.json` (`build.mac`) for Universal (`arm64` + `x86_64`) builds (`minimumSystemVersion: 11.0.0`, `x64ArchFiles: "**/node-pty/**"`):

- **With Developer ID (`CSC_LINK` set)**:
  - `CSC_LINK`: Base64-encoded Developer ID Application `.p12` certificate (or path/URL).
  - `CSC_KEY_PASSWORD`: Password for the `.p12` file.
  - `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`: Required for Apple notarization in CI.
  - Uses `hardenedRuntime: true` with `build/entitlements.mac.plist`.
- **Without `CSC_LINK` (CI Ad-Hoc Fallback for Apple Silicon, macOS Tahoe & Golden Gate)**:
  - `.github/workflows/release.yml` automatically applies deep ad-hoc signing (`identity: "-"`, `hardenedRuntime: false`, `timestamp: "none"`) and verifies `lipo -archs` (`x86_64` + `arm64`) plus `codesign --verify --deep --strict`.
  - Users downloading an ad-hoc build from a browser can clear the quarantine attribute with `xattr -cr "/Applications/XivCode.app"` or allow it in **System Settings → Privacy & Security**.

---

## 4. Complete GitHub Actions Secrets Reference

| Secret / Variable | Platform | Purpose |
| --- | --- | --- |
| `AZURE_TENANT_ID`, `AZURE_CLIENT_ID` | Windows | Entra ID app credentials for Azure Trusted Signing |
| `AZURE_SUBSCRIPTION_ID` / `AZURE_CLIENT_SECRET` | Windows | OIDC subscription ID or Client Secret for Azure auth |
| `AZURE_CODESIGN_ENDPOINT`, `AZURE_CODESIGN_ACCOUNT`, `AZURE_CODESIGN_PROFILE`, `AZURE_CODESIGN_PUBLISHER` | Windows | Azure Trusted Signing endpoint, account, profile, and publisher `CN` |
| `WIN_CSC_LINK` | Windows (Fallback) | Base64-encoded `.pfx`/`.p12` certificate (used when Azure signing is unset) |
| `WIN_CSC_KEY_PASSWORD` | Windows (Fallback) | Password for `WIN_CSC_LINK` |
| `CSC_LINK` | macOS / Fallback | Base64-encoded `.p12` Developer ID certificate |
| `CSC_KEY_PASSWORD` | macOS / Fallback | Password for `CSC_LINK` |
| `APPLE_ID` | macOS | Apple ID for notarization |
| `APPLE_APP_SPECIFIC_PASSWORD` | macOS | App-specific password for notarization |
| `APPLE_TEAM_ID` | macOS | Apple Developer Team ID |
