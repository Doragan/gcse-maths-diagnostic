-- Remove Google ad click ids (gclid) from stored analytics events.
--
-- The site stopped recording them in the same change. This clears the ones
-- already stored, about 39,900 rows on 2027-01-01. The rows themselves stay, and
-- so do the utm_* campaign names, so past campaigns can still be compared.
--
-- Run AFTER deploying the code, or open pages will go on adding new ones. Safe to
-- run again. It cannot be undone.

update public.analytics_events
   set properties = properties - 'gclid'
 where properties ? 'gclid';

-- Verify. Expect 0:
--   select count(*) from public.analytics_events where properties ? 'gclid';
