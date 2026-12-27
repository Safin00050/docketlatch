# Docketlatch

Docketlatch is a verifiable corporate disclosure workbench built on U.S. SEC EDGAR and Primus zkTLS. It pulls live public company filings and XBRL financial metrics straight from the SEC, then seals each disclosure snapshot into a tamper evident receipt that anyone can check later.

Investors, analysts, and researchers can open a company dossier, compare two filers side by side, audit the exact reported numbers, and confirm that a sealed receipt has not been altered.

## What it does

* **Live SEC EDGAR dossiers.** Search by ticker or CIK and read the company profile, recent Form 10K, Form 10Q, and Form 8K filings, and multi year XBRL figures for revenue, net income, total assets, and cash.
* **Side by side comparison.** Place two filers next to each other and see which one leads on revenue and net margin, with the difference shown in plain numbers.
* **Primus zkTLS receipts.** Each sealed snapshot carries a Primus proxytls attestation from the official SEC EDGAR entity index, including the attestor address, the attestation signature, and the attested timestamp.
* **Independent verification.** A receipt page recomputes the SHA256 digest, checks the HMAC signature, and rechecks the Primus attestation signature. A tamper test shows how a changed payload is rejected.
* **Filing drift check.** A sealed receipt can be compared against fresh SEC EDGAR data to see whether newer filings appeared after it was issued.
* **Audit exports.** Download a board audit memorandum, a legal style citation, and the XBRL snapshot as JSON.

## How the proof works

The dossier itself is read from the SEC submissions feed and the XBRL company facts feed on data.sec.gov. Those responses are large, so the Primus proxytls attestation is made against the official SEC EDGAR full text search entity index on efts.sec.gov for the same CIK. The attested request carries that CIK, and the revealed entity name and ticker tie the signed response back to the filer shown in the dossier. The receipt also stores a SHA256 digest of the sealed disclosure snapshot.

When the Primus application credentials are not configured, Docketlatch runs in Preview Mode and seals receipts with the SHA256 digest and HMAC signature only.

## HTTP API

* `GET /api/status` reports whether live Primus zkTLS mode is active.
* `GET /api/health` reports the same service status.
* `GET /api/company` loads a live SEC EDGAR dossier for a ticker or CIK.
* `POST /api/attest` seals a filing receipt for one company.
* `POST /api/compare` seals a comparison receipt for two companies.
* `GET /api/receipts` followed by a receipt identifier loads a stored receipt with its verification result.
* `POST /api/verify` checks a receipt and reports whether it is authentic or tampered.
* `GET /api/ledger` lists recent sealed receipts.

## Configuration

Live Primus zkTLS attestation uses the Docketlatch Primus application ID and application secret, supplied as server environment variables named `DOCKETLATCH_PRIMUS_APP_ID` and `DOCKETLATCH_PRIMUS_APP_SECRET`. An optional Vercel Blob read and write token, `BLOB_READ_WRITE_TOKEN`, stores receipts in Vercel Blob in production. Without that token, receipts are kept in a local file for development and preview. Never commit credential values to the repository.

## Running locally

```bash
npm install
npm run build
npm run start
```
