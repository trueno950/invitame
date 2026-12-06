-- Stop selling the WhatsApp reminders (feature-assurance S4): no WhatsApp sender is configured, so every attempt would
-- be recorded as `skipped: not_configured` and a Deluxe buyer would pay for a reminder no guest receives. Only the
-- package links are removed; the `WHATSAPP_REMINDERS` feature row, the stored switches, the attempt records, and the
-- reminder code stay, so selling it again later is one insert of the link.
--
-- Rollback / recovery: re-insert the Deluxe link by key, as 20261207120000_add_whatsapp_reminders does. No invitation,
-- content, or other feature setting is touched.

DELETE FROM "PackageFeature"
USING "Feature"
WHERE "PackageFeature"."featureId" = "Feature"."id" AND "Feature"."key" = 'WHATSAPP_REMINDERS';
