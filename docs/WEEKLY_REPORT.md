# Weekly report

[Русский](WEEKLY_REPORT.ru.md) · [Data and privacy](PRIVACY.md)

**Off by default.** In a packaged app, open **Settings → Data → Weekly report**.
Expand **Sample report (JSON)** to inspect the format before opting in. Check
**Create a report on this computer** and save. Reopen this section for the
exact current JSON. Clear the checkbox and save to erase the report and its
local matching data. Cancel leaves consent unchanged.

There is no recipient, delivery history, background upload, offline queue or
analytics endpoint. This works offline. Diagnostics and the updater are
independent. Development builds, web previews, CI, test and custom
`--user-data-dir` profiles are excluded.

## What counts

Each flag contributes at most once per consenting profile per week, even on a
retry or restart. The app never scans meeting history for this report.

| Field | Meaning |
| --- | --- |
| `weekOf` | Monday’s date in UTC. |
| `launched` | The app started with consent already saved. Enabling mid-session leaves it false. |
| `savedMeeting` | A recording finished successfully after consent. Preparation and failed starts are excluded. |
| `secondMeeting` | A different recording also finished successfully. |
| `reviewed` | For a meeting counted this week, the user saved an edit to results, selected a confirmed item or included notes in a task. Opening review automatically does nothing. |
| `taskExported` | A task based on selected items or notes from a counted meeting was copied in full or saved as Markdown. Title copies, opening a Codex draft, cancellations and full transcript exports are excluded. |

Only the consent preference goes into `settings.json`. The app stores the
current week in `%APPDATA%\CallMe\weekly-report.json`. To distinguish meetings
across restarts it keeps hashes of the week and random journal keys **only in
that local file**. The report excludes those hashes, user and device IDs,
accounts, paths, free text, recording content and precise call times. Protect
the local profile like the meetings themselves. The next launch, report view
or recorded action after Monday’s boundary replaces the previous week.

## Before considering network delivery

Local consent covers local reports only. There is no cross-profile count.
Opt-in creates selection bias. Offline users, interrupted sessions, storage
failures and reviews in later weeks can lead to undercounting. A profile is
not a person. Never infer individual retention or publish small cohorts.

- [ ] Review the receiver, proxies and logs, including IP addresses, request headers and bodies. Define access, deletion, retention and backup expiry.
- [ ] Enforce a strict schema and size limits. Test rejection of unknown fields, identifiers, unexpected types and invalid weeks.
- [ ] Test offline expiry, idempotent retries and withdrawal during delivery. Keep correlation local and exclude updater and diagnostic traffic.
- [ ] Review aggregation and suppression of small groups. Update both privacy guides, show the destination and delivery history, and obtain separate consent before sending anything.

## Interface references

[Firefox settings](https://support.mozilla.org/en-US/kb/technical-and-interaction-data)
(October 2026) make the opt-out discoverable alongside the data description.
The [Windows settings guide](https://learn.microsoft.com/en-us/windows/apps/design/app-settings/guidelines-for-app-settings)
(December 2026) supports one group with expandable details. This also applies
the older [progressive disclosure principle](https://www.nngroup.com/articles/progressive-disclosure/)
(2006) to JSON only. The scope and absence of delivery stay visible.
