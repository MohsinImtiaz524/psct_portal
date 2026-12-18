# Daily push reminders

Reminders are opt-in and attached to a browser/device push subscription, so they can be delivered while the visitor is signed out. On Vercel Hobby, the daily cron runs at 09:00 UTC and sends one reminder per subscribed device per day. Browser permission is requested only after the visitor chooses **Turn on reminders**. Notification artwork uses `/pwa-icon-192.png`.

## Deployment setup

1. Generate a VAPID pair with `npx web-push generate-vapid-keys`.
2. Configure `WEB_PUSH_PUBLIC_KEY`, `WEB_PUSH_PRIVATE_KEY`, `NEXT_PUBLIC_WEB_PUSH_PUBLIC_KEY` (same public key), and `WEB_PUSH_SUBJECT` in the deployment environment. Keep the private key secret.
3. Configure a high-entropy `CRON_SECRET`; Vercel uses it to authorize the scheduled route.
4. Deploy the `20261218000100_device_push_reminders` migration before enabling subscriptions. The hourly cron is configured in `vercel.json`.

The sender atomically claims up to 1,000 due devices per batch, sends with a concurrency cap of 100, and bulk-updates delivery results. Each run handles up to 20 batches; expired push endpoints are removed. No account identity is required or stored with the device subscription.
