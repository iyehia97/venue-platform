-- Optional: scheduled jobs. Enable the pg_cron extension first
-- (Dashboard → Database → Extensions → pg_cron), then run this in the SQL Editor.
select cron.schedule('expire-pending-reservations', '*/5 * * * *', $$select public.expire_pending_reservations()$$);
select cron.schedule('reservation-reminders', '*/10 * * * *', $$select public.send_reservation_reminders(3)$$);
select cron.schedule('refresh-popularity', '0 * * * *', $$select public.refresh_popularity_scores()$$);
