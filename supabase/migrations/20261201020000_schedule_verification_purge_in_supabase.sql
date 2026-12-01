create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'paradise-purge-verifications',
  '0 * * * *',
  $job$
    select net.http_get(
      url := 'https://paradise-paradise-0f94.vercel.app/api/internal/purge-verifications',
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || (
          select decrypted_secret
          from vault.decrypted_secrets
          where name = 'paradise_verification_cron_secret'
        )
      ),
      timeout_milliseconds := 30000
    );
  $job$
);
