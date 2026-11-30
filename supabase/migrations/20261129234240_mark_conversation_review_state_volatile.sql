-- This RPC reads current authorization and eligibility state through helpers
-- that are intentionally VOLATILE, so its declared volatility must match.
alter function public.get_conversation_review_state(uuid) volatile;
