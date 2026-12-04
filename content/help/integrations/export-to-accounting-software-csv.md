---
title: Export to accounting software (CSV)
category: Integrations
slug: export-to-accounting-software-csv
last_updated: 2026-12-04
also: [accounting export, bookkeeping, accountant, CSV export, sync accounts, spreadsheet]
---

Billpond doesn't connect directly to accounting software. Instead, you export your invoices, payments and credit notes as CSV files, then import them into your accounting software. Most accounting tools and spreadsheet programs can read CSV files. CSV export is available on every plan.

## Export your figures

1. Click **Reports**, then **Export**.
2. Pick a date range, for example last month or last quarter.
3. Pick what to include: invoices, payments, credit notes, or all three.
4. Click **Export**.

Billpond downloads a ZIP file with one CSV file for each type you picked: invoices.csv, payments.csv and credit_notes.csv.

## What the files contain

Each invoice row includes:

- Invoice number, issue date and due date
- Client name and tax number
- Amount before tax, tax amount and total
- Currency of the invoice
- Total in your main currency, and the exchange rate used
- Status, such as Paid or Overdue

Payment rows include the invoice number, date, amount and payment method. Credit note rows include the credit note number, the invoice it relates to and the amount.

## Importing into your accounting software

Each accounting tool has its own import steps. In most, you look for an option such as **Import** or **Upload bank or sales data** and pick the CSV file. You may need to match Billpond's columns to your software's fields the first time. If you aren't sure, send the files to your accountant. They are often happy to import them for you.

## Tips

- Export at the same time each month, so nothing is missed or counted twice.
- Use the same date range for all three files.
- Dates in the files use the format YYYY-MM-DD, for example 2026-12-04.

## Who can export

Admins and Members can both export reports.
