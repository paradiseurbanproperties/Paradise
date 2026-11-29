alter table public.transactions
  drop constraint transactions_status_check,
  add constraint transactions_status_check check (
    status in (
      'pending_payment',
      'cancelled',
      'externally_closed',
      'paid',
      'awaiting_delivery',
      'delivered',
      'completed',
      'refunded'
    )
  );
