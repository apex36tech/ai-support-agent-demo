---
title: Import time entries from a CSV file
category: Integrations
slug: import-time-entries-from-a-csv-file
last_updated: 2026-12-04
also: [timesheet, hours, billable hours, time tracking, bill for time, import hours]
---

If you track your hours in a spreadsheet or a time tracking tool, you can bring them into an invoice as a CSV file. Billpond turns your time entries into invoice lines, so you don't have to type them in. This works on every plan.

## Prepare your file

Your file needs a header row with these columns:

- **date** (required), in the format YYYY-MM-DD
- **description** (required)
- **hours** (required), for example 1.5 for an hour and a half
- **rate** (optional), the hourly price
- **person** (optional), who did the work

A file can hold up to 500 time entries. Most time tracking tools can export a CSV file. You may need to rename the columns to match.

## Steps

1. Click **Invoices**, then **New invoice**, and pick the client.
2. Click **Import time**.
3. Choose your CSV file.
4. Check the preview and match your columns to Billpond's fields if needed.
5. Enter a default hourly rate for rows that don't have one.
6. Choose how to group entries:
   - **One line per entry** keeps every row as its own line.
   - **Group by description** adds up the hours for rows with the same description.
   - **Group by person** adds up the hours for each person.
7. Click **Add to invoice**.

The new lines appear on the invoice. You can edit them like any other line before you send.

## Rows that are skipped

Billpond skips rows with a missing date, description or hours, or with hours that aren't a number. The preview lists any skipped rows, so you can fix them and import again.

## Tips

- Filter your time tracking export to one client and one date range before you export it.
- Rates in the file use the invoice's currency. Check the currency next to the total before you import.

Imported lines are part of the invoice. Billpond doesn't keep a separate record of time entries.
