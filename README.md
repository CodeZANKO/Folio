# Folio
[Open Folio](https://codezanko.github.io/Folio/)

Folio searches catalogs in parallel, tracks bookmarks, reads local PDF, text EPUB and TXT documents, and includes study and veterinary research tools. Catalog availability and publisher access vary. Public download links are checked where metadata is available. History records clicks, not completed transfers.

## Run
Serve this directory over HTTPS or localhost. The service worker caches the reader interface. Choose Save offline inside Reader to keep a document on the device. Clearing site data removes local files and settings. To use the optional PDF finder extension, load this folder unpacked in Chrome and open the extension on a book page.

## Backend
Supabase hosts authentication, shelf and reviews tables, private reading storage and the folio-catalog Edge Function. The configuration contains only public client credentials. Never add a service-role key. See the backend source files for policies and provider logic. Use a separate Supabase project when deploying a fork. Set the Auth site URL and redirect allowlist for your deployment. Email confirmation is handled by Supabase.

## Limits
Open Library has language and availability filters. Other sources use keyword search where field filters are unavailable. DOAB and OAPEN use OpenAlex indexing. PubMed is searched via Europe PMC. Google Books and Semantic Scholar sometimes return quota errors. Open an external catalog link if a service fails. EPUB reader shows chapter text. Scans without selectable text need manual text input to study. WebGPU AI is optional, needs a model download and may produce errors. Private uploads are limited to 25 MB. See About for data handling.

The static bundle uses Supabase JS, ZXing Browser, fflate and PDF.js. Third-party licenses are in NOTICES.txt.
