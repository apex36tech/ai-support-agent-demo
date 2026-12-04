---
title: Webhooks
category: Integrations
slug: webhooks
last_updated: 2026-12-04
also: [webhook, event notifications, callback URL, real-time updates, developer events]
---

Webhooks let Billpond tell your own systems when something happens, such as an invoice being paid. When an event happens, Billpond sends a message to a web address you choose. Webhooks are available on the Studio and Agency plans. You need to be an Admin to set them up.

## Events you can choose

- **invoice.sent**: an invoice was sent
- **invoice.viewed**: a client opened an invoice
- **invoice.paid**: an invoice was paid in full
- **invoice.overdue**: an invoice passed its due date unpaid
- **payment.recorded**: a payment was added to an invoice
- **client.created**: a new client was added

## Add a webhook

1. Click Settings, then Developers, then Webhooks.
2. Click **Add webhook**.
3. Enter the web address that should receive the messages. It must start with https.
4. Tick the events you want.
5. Click **Save**.

Billpond shows a signing secret for the webhook. Copy it and store it safely.

## Check that a message came from Billpond

Each message includes a header called **Billpond-Signature**. Use your signing secret to check it, as described on the Webhooks page. Ignore any message where the signature doesn't match.

## Retries

Your system should reply with a success code within 10 seconds. If it doesn't, Billpond tries again up to 5 times over 24 hours. After that, the message is marked as failed. You can see recent messages and resend failed ones from the webhook's page.

If a webhook fails every time for 3 days in a row, Billpond switches it off and emails your Admins.

## Test a webhook

Open the webhook and click **Send test event**. Billpond sends a sample message so you can check your system handles it.

## Limits

You can add up to 10 webhooks per account. If you move to the Free plan, your webhooks stop sending until you upgrade again.

For reading and changing data in Billpond from your own code, see "API keys".
