# TripQuote

TripQuote is a travel quotation workspace for **Prime Holidays**. It helps travel agents build clear, priced travel proposals, prepare customer-ready PDFs, and reuse trusted trip information.

## Quotation workflow

A quote brings together:

- Client and traveller details, including adults, children, ages, and infants.
- Destination, travel dates, city-by-city hotel stays, and a day-wise itinerary.
- Hotel options with one selected stay per city; only selected hotels appear in the customer proposal by default.
- Package inclusions, exclusions, travel information, terms, and traveller notes.
- A live internal price calculation with per-person and total prices, child and extra-bed charges, and optional fixed or percentage markup.
- A print preview designed to keep sections together and place the consultant contact block at the end of the PDF.

Internal costs and markup are for the agent’s pricing work. The customer PDF should show the agreed selling price and customer-relevant breakdown, not internal-only values.

## Real place photos

TripQuote’s photo workflow is intended to help agents find and choose real photos for destinations, hotels, and itinerary places:

1. Search using a city, attraction, or property name and check that the result matches the intended place.
2. Review real photo suggestions with their source and any required attribution.
3. Select a photo for the quote, or upload one manually.
4. Refine the search or load more results when the first set is not suitable.

Pixabay is the initial photo source being tried. Hotel search results should be treated as suggestions unless verified against the property. AI may help refine searches or rank results; generated imagery must not be presented as a real property photo.

## Reusable Data Bank

The Data Bank is intended to store reusable hotels, tours, sightseeing details, and country images in searchable country folders. Agents should be able to add saved details to a quote and save new quote details for future use.

Before saving, TripQuote should flag a likely duplicate so the agent can reuse or update the existing record instead of creating another copy. Quote-specific prices remain editable because supplier rates can change.

## Clients, versions, and sharing

- Maintain manually entered client details for reuse.
- Keep quote revisions so agents can review or reopen earlier versions.
- Share a finished quotation by email or WhatsApp using the agent’s own account. WhatsApp sharing is a handoff with the PDF attached by the agent; it does not require the WhatsApp Business API.

## Booking vouchers

Booking vouchers are a separate workflow from quotations. An agent can start a voucher independently or fetch relevant details from a quote. Each service gets its own customer-facing PDF design, such as a hotel voucher, tour voucher, or transfer voucher. The workflow is kept focused on the details needed to issue the voucher.

## Cloud status

- Pixabay searches use a server route, so the API key stays out of the browser.
- Pixabay results are preview-only; they are never stored automatically. Manually uploaded country photos use a private Neon Object Storage bucket.
- Quotes, clients, revisions, Data Bank records, vouchers, and agency settings save in this browser until an agent syncs them. The initial Neon schema and version-checked Save/Load routes are prepared; cloud data is saved with the existing manual Save/Load control after the TripQuote database is connected.
- Settings includes a local data backup export and merge restore for the move to cloud storage.
- See [`CLOUD_SETUP.md`](CLOUD_SETUP.md) for the current setup and remaining cloud steps.

## Project status

TripQuote remains a prototype until the new Neon project is connected and cloud saving is confirmed. The cloud preview relies on the project's Vercel access protection; do not use an unprotected custom domain for customer data until app-level sign-in is added.


