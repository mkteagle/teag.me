// PostHog project tokens are write-only public client keys. The environment
// override makes rotation possible without a code release.
export const posthogKey =
  process.env.NEXT_PUBLIC_POSTHOG_KEY ??
  "phc_zNZ3tkdhh2x5rihfRz3v9C5TaTipKddzqRYucKbe5wgg";

