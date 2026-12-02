# TripQuote cloud setup

This is the cloud-preparation preview for `pkkhetpal/TripQuote` and the `pts21/tripquote` Vercel project. Keep all setup and deployment changes scoped to the `codex/cloud-foundation` Preview branch. Production and other projects must remain unchanged.

## Photo behavior

- Pixabay search returns temporary preview thumbnails and source links only. It does not upload a result, save it in a quote, or place it in the Data Bank.
- To keep a photo, use **Upload country photo** in Data Bank. The image is stored in the private Neon Object Storage bucket under `countries/<country>/...`; the Data Bank record keeps a reference to that object.
- Preview images load through a short-lived signed link. Do not put storage credentials in browser code or local storage.
- Uploads are resized in the browser and limited to 3 MB (JPEG, PNG, or WebP).

## Preview environment variables

Set these only in the TripQuote Vercel project, with target **Preview** and Git branch `codex/cloud-foundation`:

| Variable | Purpose |
| --- | --- |
| `PIXABAY_API_KEY` | Server-side Pixabay preview search |
| `DATABASE_URL` | TripQuote Neon database for cloud workspace data |
| `AWS_ACCESS_KEY_ID` | Scoped Neon Object Storage access key |
| `AWS_SECRET_ACCESS_KEY` | Scoped Neon Object Storage secret |
| `AWS_ENDPOINT_URL_S3` | Neon Object Storage S3 endpoint for this branch |
| `AWS_REGION` | Neon storage region (`us-east-2` for this project) |
| `TRIPQUOTE_IMAGE_BUCKET` | Private bucket (`tripquote-images`) |

The S3 credentials are server-only and must remain encrypted in Vercel. Never paste them into app Settings or commit them. Redeploy the Preview branch after changing these values.

## Data behavior

The app's cloud workspace currently uses version-checked Save/Load from Settings. Quotes, revisions, clients, vouchers, Data Bank text records, and settings are in browser storage until explicitly saved to Neon. This is not yet automatic cross-device sync. Photo objects are stored separately in Neon Object Storage; only manual uploads are retained. Keep a private local backup before moving important data.

## Before production

1. Confirm cloud Save/Load and manually uploaded country photos on the protected Preview deployment.
2. Add application sign-in and user/agency isolation before using real customer data or attaching a public domain.
3. Apply the Neon database schema and review migrations, backups, and access controls.
4. Configure Production environment variables separately only after explicit production approval. Do not promote or change Production as part of Preview work.

