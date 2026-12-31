# Windows code signing and release security

[Русский](WINDOWS_SIGNING.ru.md) · [Release process](RELEASING.md)

**Status: proposal only.** No signing provider has been selected, no account or certificate has been requested, and no existing release has been modified. The maintainer must approve the provider, legal identity, budget and protected release workflow before signing is enabled.

## Current release facts

- The Windows x64 app is packaged as NSIS installers. The current build configuration is per-user and sets `allowElevation: false`.
- The public stage contains the app and Whisper runtime; the release produces a full installer, a web bootstrapper and a compressed payload. The updater consumes the full installer.
- The current release workflow builds and uploads short-lived review artifacts with read-only repository permissions. It does not publish a GitHub Release.
- `src/updates.ts` documents SHA-512 verification by `electron-updater`. That checks the downloaded bytes against release metadata; it is not a publisher-identity check. The current Windows build configuration does not declare a publisher allowlist. Add and test publisher verification before treating code signing as a complete updater trust control.
- The published 0.7.0 installers are unsigned. Keep them immutable; do not rebuild, replace or re-sign them.

## Provider comparison

| Option | Eligibility and identity | Cost / operations | Assessment |
| --- | --- | --- | --- |
| [SignPath Foundation](https://signpath.org/terms) | Free OSS signing is subject to approval. The project must be actively maintained, already released, OSI-licensed, not commercially dual-licensed, and must not contain proprietary components. The Foundation is the certificate publisher; it verifies the repository and release-build origin. | Free for eligible OSS projects. Signing is integrated with the project's build process; the Foundation controls the certificate and technical constraints. | **First option to ask about.** It avoids buying and safeguarding a private certificate, but acceptance is not guaranteed and the visible publisher is SignPath Foundation, not LazyCall. Confirm treatment of bundled third-party Whisper binaries before applying. |
| [Microsoft Artifact Signing](https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart) | Public Trust is currently available to organizations in the US, Canada, EU, UK, Australia, New Zealand, Japan, South Korea, Singapore, Switzerland, Norway and Israel. Individual developers are limited to the US and Canada. India is not listed. Identity validation is required; a paid Azure subscription is required. | Basic: USD 9.99/month for up to 5,000 signatures. Premium: USD 99.99/month for up to 100,000. Managed HSM-backed keys and GitHub Actions/SignTool integrations; issued certificates are short-lived (three days), so timestamping is essential. | Good managed option **only if the responsible legal entity or individual is eligible**. Do not assume an India-based individual or Indian organization can obtain Public Trust. Private Trust is not a substitute for public Windows trust. |
| Publicly trusted OV certificate from a CA | Generally available worldwide, including countries not covered by Artifact Signing. The CA validates the legal publisher identity. | Microsoft currently gives a typical range of USD 150–300/year; actual quotes, hardware-token/HSM requirements and renewal terms vary by CA. Private-key custody and rotation become the project's responsibility or its signing provider's. | **Fallback if SignPath declines and the publisher can complete CA validation.** Obtain a current quote and confirm cloud/HSM signing support before purchase. |
| EV certificate | Higher identity-validation tier from a CA. | Usually more expensive than OV. | Do not buy EV solely to avoid SmartScreen: Microsoft removed the former instant-reputation advantage in 2024. |

Artifact Signing pricing is published by [Azure](https://azure.microsoft.com/en-us/pricing/details/artifact-signing/). Microsoft states that free, trial and sponsored Azure subscriptions cannot create Artifact Signing resources. Check the current eligibility and price pages again before any application or purchase; availability and pricing can change.

### Recommended decision order

1. Ask SignPath Foundation whether LazyCall and its release artifacts qualify, including the bundled Whisper runtime and the project's ownership of build scripts.
2. If declined, ask the maintainer to confirm the legal publisher's country and whether an organization (rather than an individual) can meet Microsoft's current Public Trust eligibility. Do not post identity documents or personal details in an issue.
3. If Artifact Signing is unavailable, compare current OV quotes from reputable CAs and a managed signing provider. Choose only after the maintainer approves the legal publisher name, recurring cost and custody model.
4. Do not buy EV solely for SmartScreen reputation. Do not use a self-signed certificate for public distribution.

## What must be signed

Classify every PE file in the release before enabling signing:

- Sign LazyCall's own application executable and any other first-party PE files.
- Sign the full NSIS installer and web bootstrapper after packaging. Verify whether the generated uninstaller is a separate PE and ensure it is signed too.
- Identify the provenance and licence of `whisper-server.exe` and bundled DLLs. Do not represent upstream binaries as LazyCall-authored. Sign them only where the provider's rules and upstream terms allow it; SignPath currently permits unsigned upstream OSS binaries inside a signed package, subject to its conditions.
- Authenticode does not apply to the `.7z` payload, `latest.yml`, block map or checksum text file. Hash these exact final bytes and include them in the release manifest/checksum list after all signing is complete.

Sign inner application binaries before creating the installers, then sign each final installer. Never modify a PE file after signing. Use SHA-256 file digests and an RFC 3161 timestamp. Timestamping is especially important for Artifact Signing's short-lived certificates and also preserves signature validity after a conventional certificate expires.

## Release-only pipeline proposal

Keep the existing review-build workflow read-only. Add signing only as a separate, maintainer-controlled release stage after a candidate has passed review:

1. Accept an exact, protected release tag and source commit SHA. Verify that the tag resolves to that SHA and that the package version matches, as the current review workflow already does.
2. Build and test from that exact source commit on a clean Windows runner. Produce an unsigned candidate and a file inventory before signing.
3. Require a protected GitHub Environment (for example, `windows-release-signing`) with maintainer approval. Only the trusted release workflow may access signing authority. Pull-request workflows, forks, preview builds and ordinary branch pushes must never receive signing credentials or token-exchange permission.
4. Prefer short-lived identity-based signing (OIDC where the selected provider supports it). Otherwise use the provider's documented secret/HSM integration. Pin third-party Actions to reviewed commit SHAs, grant minimum permissions, and keep approval separate from code changes.
5. Sign the classified PE files in the correct order. Verify every signature's status, expected publisher, digest algorithm and timestamp. Fail closed if any expected file is unsigned or has the wrong signer.
6. Verify the updater independently: keep SHA-512 metadata verification, add a strict expected-publisher check, and test that the updater rejects an unsigned file, a modified file and a file signed by a different trusted publisher. A valid signature from an arbitrary publisher is not sufficient.
7. Generate SHA-256 checksums and release manifests from the final signed artifacts. Upload them as review artifacts first; retain the existing manual maintainer review and manual GitHub Release publication. Never grant the signing job release-publication or merge permissions unless a later, separately reviewed decision requires them.
8. Keep signing logs, source SHA, tag, artifact hashes, signer identity, timestamp and verification results together as release evidence. Rotate before expiry and keep the publisher identity stable across releases where possible.

Suggested verification on the Windows release runner:

```powershell
Get-AuthenticodeSignature .\release\path\LazyCall.exe | Format-List Status,StatusMessage,SignerCertificate,TimeStamperCertificate
signtool verify /pa /all /v .\release\path\LazyCall.exe
```

Run the checks for every expected PE file, not just the top-level installer. Test install, update and uninstall on a clean Windows VM after signing.

## User guidance: three different Windows messages

- **SmartScreen reputation warning:** Windows does not yet have enough reputation for the downloaded app. A valid signature displays the publisher identity and helps reputation accumulate; it does not guarantee that the first download is warning-free. EV no longer bypasses this.
- **User Account Control (UAC):** Windows is asking permission for an operation that needs elevated privileges. This is not the same as SmartScreen and is not proof that an app is malware. LazyCall's current installer is configured for per-user installation with elevation disabled; an unexpected administrator prompt should be verified rather than approved automatically.
- **Microsoft Defender or another antivirus detection:** this is a malware/security verdict, not merely a reputation warning. Stop, do not add an exclusion or disable protection, and report the exact detection to the maintainer through the project's security-reporting route.

Until signed releases are available, download only from the official [GitHub Releases page](https://github.com/IgorMonkey/LazyCall/releases), compare the downloaded file with the published `SHA256SUMS.txt`, and understand that a checksum proves equality with the listed hash—not who produced the file. Do not tell users to click **Run anyway** as a general workaround.

## Maintainer decisions still required

- Confirm the legal publisher's country and whether the publisher is an individual or registered organization.
- Ask SignPath Foundation for eligibility, including bundled upstream binaries.
- Approve the publisher name, recurring budget and certificate/key custody model.
- Decide who can approve the protected signing environment and who can publish a release.
- Approve the updater publisher-verification change and clean-machine release test.

No application, enrollment, purchase, secret creation or production signing is performed by this proposal.

## References

- [Microsoft: Code-signing options for Windows app developers](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options)
- [Microsoft: SmartScreen reputation](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation)
- [Microsoft: Artifact Signing quickstart and eligibility](https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart)
- [Microsoft: Artifact Signing pricing](https://azure.microsoft.com/en-us/pricing/details/artifact-signing/)
- [Microsoft: Artifact Signing integrations](https://learn.microsoft.com/en-us/azure/artifact-signing/how-to-signing-integrations)
- [SignPath Foundation conditions](https://signpath.org/terms)
- [SignPath Foundation overview](https://signpath.org/)
- [Sectigo: Code Signing certificates](https://www.sectigo.com/ssl-certificates-tls/code-signing)
