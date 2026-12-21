-- PostHog SQL, web production. Unique people progressing in order within a day.
-- This measures the sign-in journey. Already signed-in visitors can skip step 3.
SELECT
  countIf(step >= 1) AS homepage,
  countIf(step >= 2) AS create_cta,
  countIf(step >= 3) AS signed_in,
  countIf(step >= 4) AS created,
  countIf(step >= 5) AS shared_or_downloaded
FROM (
  SELECT person_id, windowFunnel(86400)(
    toDateTime(timestamp),
    event = '$pageview' AND properties.$pathname = '/',
    event = 'marketing_cta_clicked' AND properties.action IN ('create_hero', 'start_free'),
    event = 'account_sign_in_completed',
    event = 'qr_code_created',
    event IN ('created_qr_link_copied', 'qr_code_downloaded')
  ) AS step
  FROM events
  WHERE timestamp >= now() - INTERVAL 28 DAY
    AND properties.app = 'teag.me'
    AND properties.platform = 'web'
    AND properties.environment = 'production'
  GROUP BY person_id
)
