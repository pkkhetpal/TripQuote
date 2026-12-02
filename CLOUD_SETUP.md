# TripQuote cloud setup

This is the cloud-preparation preview for `pkkhetpal/TripQuote` and the `pts21/tripquote` Vercel project. Keep all setup and deployment changes scoped to the `codex/cloud-foundation` Preview branch. Production and other projects must remain unchanged.

## Photo behavior

- Pixabay search cards use thumbnails for browsing. Selecting a result uses the larger available image temporarily in the open draft and carries its contributor/source into the PDF. It is never uploaded or saved as a persistent quote/Data Bank image.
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

The app automatically hydrates from the version-checked Neon workspace, debounces browser changes to Neon, and checks for changes from other devices every five seconds while the app is visible. First sync merges pre-existing browser records into the cloud workspace; record tombstones carry deletions across devices, while conflicting quote edits are retained in quote revisions. A failed sync keeps local records and retries when the connection returns. Reusable itinerary plans, photo objects and references sync with the rest of the workspace. Pixabay search results remain temporary previews.

The current workspace table is a single versioned JSON document. The compare-and-swap version check prevents one browser from silently replacing a newer cloud snapshot. Keep the local backup export available as a recovery option. Do not run schema changes or destructive data operations as part of Preview work without a reviewed migration plan and explicit approval.

## Before production

1. Confirm automatic cross-device sync and manually uploaded country photos on the protected Preview deployment.
2. Add application sign-in and user/agency isolation before using real customer data or attaching a public domain.
3. Review the Neon schema, backups, and access controls before any future migration.
4. Configure Production environment variables separately only after explicit production approval. Do not promote or change Production as part of Preview work.

