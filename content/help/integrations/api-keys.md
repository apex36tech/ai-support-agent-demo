---
title: API keys
category: Integrations
slug: api-keys
last_updated: 2026-12-04
also: [API, developer access, API token, integrate with Billpond, automation, secret key]
---

The Billpond API lets your own code read and create invoices, clients and payments. To use it, you need an API key. API keys are available on the Studio and Agency plans. You need to be an Admin to create or remove them.

## Create an API key

1. Click Settings, then Developers, then API keys.
2. Click **Create key**.
3. Give the key a name that says where it is used, for example "Website sign-up form".
4. Choose the access level:
   - **Read only** can view data but not change it.
   - **Read and write** can also create and update invoices, clients and payments.
5. Click **Create**.
6. Copy the key and store it somewhere safe, such as a password manager.

Billpond shows the full key only once. If you lose it, remove it and create a new one.

## Keep your keys safe

An API key gives access to your account's data. Treat it like a password.

- Don't put keys in website code that visitors can see.
- Don't share keys by email or chat.
- Use a separate key for each system, so you can remove one without breaking the others.

## Remove a key

Open Settings, then Developers, then API keys, and click **Revoke** next to the key. It stops working straight away. Do this at once if you think a key has been seen by someone it shouldn't have.

## Limits

- Up to 5 active keys per account.
- Up to 100 requests a minute per account. If you go over, the API replies with an error and asks you to wait before trying again.
- Invoices created through the API count toward your monthly invoice limit like any other invoice.

If you move to the Free plan, your API keys stop working until you upgrade again.

## Getting told about changes

Instead of asking the API for changes over and over, you can have Billpond tell you when something happens. See "Webhooks".
