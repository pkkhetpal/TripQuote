# TripQuote cloud setup status

This branch is the cloud-preparation preview for the `pkkhetpal/TripQuote` repository and the `pts21/tripquote` Vercel project. Keep setup changes scoped to that project.

## Current connections

- **Pixabay search:** The API route reads `PIXABAY_API_KEY` on the server. The key is not stored in the page or browser storage.
- **Photo storage:** Chosen Pixabay photos and manual uploads use Vercel Blob with `BLOB_READ_WRITE_TOKEN`. Without the token, manual uploads stay in the current browser.
- **Cloud data:** Version-checked Save/Load routes and a Settings panel are ready. Quotes, revisions, clients, Data Bank records, vouchers, and settings remain in browser storage until the new Neon project is connected and its schema is applied.

## Where to add secrets

Add secrets only in the environment settings for the **TripQuote** Vercel project. Do not enter them in the browser Settings screen, commit them to GitHub, or reuse credentials from another project.

| Variable | Used for | Current state |
| --- | --- | --- |
| `PIXABAY_API_KEY` | Server-side photo searches | Required for search |
| `BLOB_READ_WRITE_TOKEN` | Saving selected and manually uploaded photos | Required for cloud photo storage |
| `DATABASE_URL` | TripQuote Neon database connection | Required for cloud Save/Load after applying the schema |

After changing a Vercel environment variable, redeploy the TripQuote branch or deployment so the new value is available to its server routes.

## Local backup before migration

Settings can download a backup of this browser's quotes, revisions, clients, Data Bank records, vouchers, and agency preferences. Restore merges records into the current browser and keeps existing entries. The backup includes client contact information; store it privately.

## Before real customer data moves to the cloud

1. Create the new Neon project named **TripQuote** and use only its connection string for this app.
2. Apply `db/schema.sql` to that new project.
3. Add `DATABASE_URL` only to the TripQuote Vercel project and redeploy.
4. Keep Vercel SSO protection enabled. Current project protection does not cover custom domains, so add app-level sign-in before attaching one.
5. Download a local backup, then use **Save this browser to cloud** on the first browser. Use **Load cloud copy here** on other browsers. If the cloud copy has a newer version, the app blocks the save until you load that version.

Until the new project and schema are connected, use sample information in the cloud preview. Settings reports whether the connection string is present; the Save/Load buttons are the actual persistence path.
