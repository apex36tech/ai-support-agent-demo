---
title: Custom email sending domain
category: Integrations
slug: custom-email-sending-domain
last_updated: 2026-12-04
also: [send from my domain, email sender, DNS records, branded email, from address]
---

By default, Billpond sends your invoices and reminders from a Billpond email address, with your company name as the sender name. On the Agency plan, you can send them from your own domain instead, for example billing@youragency.com. Clients are more likely to trust and open emails from an address they know.

You need to be an Admin, and you need access to your domain's DNS settings. These are usually managed by the company you bought your domain from, or by your email provider.

## Steps

1. Click Settings, then Email, then Sending domain.
2. Enter the address you want to send from, for example billing@youragency.com.
3. Click **Add domain**. Billpond shows 3 DNS records: one SPF record and two DKIM records.
4. In a new tab, sign in to wherever your domain's DNS is managed.
5. Add each record exactly as shown in Billpond. Copy and paste the values to avoid typing mistakes.
6. Back in Billpond, click **Verify**.

DNS changes can take up to 48 hours to take effect, though most work within an hour. If verification fails, wait a while and click **Verify** again.

Once verified, all new invoice emails and reminders are sent from your address. Replies go to that address too, so make sure someone reads it.

## If you already send email from this domain

Your domain may already have an SPF record. A domain should have only one SPF record. Instead of adding a second one, add Billpond's part to your existing record. The Sending domain page shows the exact text to add.

## If verification keeps failing

- Check that each record's name and value match exactly, with no extra spaces.
- Some DNS tools add your domain to the end of the name on their own. If so, enter only the first part of the name.
- Ask your email provider or domain company for help adding the records.

If you move from Agency to another plan, Billpond goes back to sending from its own address.
