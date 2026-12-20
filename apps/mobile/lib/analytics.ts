import { Platform } from 'react-native';
import PostHog from 'posthog-react-native';

type AnalyticsValue = string | number | boolean | null;

// PostHog project tokens are write-only public client keys. The environment
// override makes rotation possible without a binary release.
const key = process.env.EXPO_PUBLIC_POSTHOG_KEY
  ?? 'phc_zNZ3tkdhh2x5rihfRz3v9C5TaTipKddzqRYucKbe5wgg';
const client = key
  ? new PostHog(key, {
      host: process.env.EXPO_PUBLIC_POSTHOG_HOST ?? 'https://us.i.posthog.com',
      enableSessionReplay: false,
      disableGeoip: true,
      personProfiles: 'identified_only',
    })
  : null;

const appProperties = {
  app: 'teag.me',
  platform: 'mobile',
  os: Platform.OS,
  environment: __DEV__ ? 'development' : 'production',
};

void client?.ready().then(() => client.register(appProperties)).catch(() => {});

export function capture(event: string, properties?: Record<string, AnalyticsValue>) {
  client?.capture(event, { ...properties, ...appProperties });
}

export function identify(userId: string) {
  client?.identify(userId);
}

export function resetAnalytics() {
  if (!client) return;
  void client.ready().then(() => {
    if (client.getDistinctId() === client.getAnonymousId()) return;
    client.reset();
    client.register(appProperties);
  }).catch(() => {});
}
