-- Retire the development-only Needs attention summary. Preserve the roster,
-- private check-ins, coach assignments, shared notes and queued plan changes.
-- Production never installed the summary, so this pair of migrations stays on dev.
drop function if exists public.coach_attention() restrict;
drop function if exists private.coach_saved_counts() restrict;
