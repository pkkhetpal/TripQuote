# TripQuote cloud setup status

This branch is the cloud-preparation preview for the `pkkhetpal/TripQuote` repository and the `pts21/tripquote` Vercel project. Keep setup changes scoped to that project.

## Current connections

- **Pixabay search:** The API route reads `PIXABAY_API_KEY` on the server. The key is not stored in the page or browser storage.
- **Selected photo storage:** Chosen Pixabay photos and manual image uploads are saved to Vercel Blob using `BLOB_READ_WRITE_TOKEN`. Search can work without Blob, but cloud photo storage needs this token. If it is missing, a manual upload stays in the current browser only.
- **Cloud data:** Quotes, quote revisions, clients, Data Bank records, vouchers, and agency settings are still stored in browser local storage. A `DATABASE_URL` by itself does not migrate or sync that information. Neon persistence and access control still need implementation before client records are stored in the cloud.

## Where to add secrets

Add secrets only in the environment settings for the **TripQuote** Vercel project. Do not enter them in the browser Settings screen, commit them to GitHub, or reuse credentials from another project.

| Variable | Used for | Current state |
| --- | --- | --- |
| `PIXABAY_API_KEY` | Server-side photo searches | Required for search |
| `BLOB_READ_WRITE_TOKEN` | Saving selected photos | Required for photo imports |
| `DATABASE_URL` | Future Neon data storage | Not active until database persistence is implemented |

After changing a Vercel environment variable, redeploy the TripQuote branch or deployment so the new value is available to its server routes.

## Local backup before migration

Settings can download a backup of this browser's quotes, revisions, clients, Data Bank records, vouchers, and agency preferences. Restore merges records into the current browser and keeps existing entries. The backup includes client contact information; store it privately.
## Before real customer data moves to the cloud

1. Create the new Neon project named **TripQuote** and use only its connection string for this app.
2. Implement and review the Neon schema and server-side persistence routes.
3. Add access control to protect client, quote, voucher, and Data Bank records.
4. Migrate local browser data only after a clear export/import and recovery path exists.

Until those steps are complete, use sample information in the cloud preview. The Settings status cards report whether a server configuration value is present; they do not claim that a full database connection or end-to-end save has been verified.

