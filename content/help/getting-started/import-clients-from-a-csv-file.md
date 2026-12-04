---
title: Import clients from a CSV file
category: Getting started
slug: import-clients-from-a-csv-file
last_updated: 2026-12-04
also: [bulk add clients, upload clients, spreadsheet import, move clients, client list import]
---

If you keep your clients in a spreadsheet or another tool, you can bring them all into Billpond at once with a CSV file.

## Prepare your file

Your file needs a header row. Billpond reads these columns:

- **name** (required)
- **email** (required)
- **address**
- **tax_number**
- **notes**

Column order doesn't matter. Extra columns are ignored. Most spreadsheet programs can save a sheet as CSV using **Save as** or **Download**. Save the file with UTF-8 encoding, so names with accents come through correctly.

A file can hold up to 1,000 clients. If you have more, split them into several files.

## Steps

1. Click **Clients**, then **Import**.
2. Click **Download template** if you want a blank file with the right columns.
3. Click **Choose file** and pick your CSV file.
4. Check the preview. Billpond shows the first 10 rows and matches your columns to its fields. Change any match that looks wrong.
5. Click **Import**.

When the import finishes, Billpond shows how many clients were added and lists any rows it skipped, with the reason.

## Why rows get skipped

- The name or email is missing.
- The email address isn't valid.
- A client with the same email address already exists. Billpond never overwrites existing clients.
- You have reached your plan's client limit.

## Client limits

Imported clients count toward your limit: 10 on Free, 200 on Studio and no limit on Agency. If your file has more clients than you have room for, Billpond imports rows in order until you reach the limit and skips the rest. Upgrade first if you need room for everyone. See "Plan limits".
