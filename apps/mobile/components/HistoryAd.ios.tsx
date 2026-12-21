import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { HouseAd, type AdProps } from './HouseAd';

type Ads = typeof import('react-native-google-mobile-ads');
let initialization: Promise<unknown> | undefined;

export function HistoryAd(props: AdProps) {
  if (process.env.EXPO_PUBLIC_IOS_ADMOB_ENABLED !== 'true' || Constants.executionEnvironment === 'storeClient') {
    return <HouseAd {...props} />;
  }
  return <GoogleBanner {...props} />;
}

function GoogleBanner(props: AdProps) {
  const [ads, setAds] = useState<Ads>();
  const [privacy, setPrivacy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    async function start() {
      const sdk: Ads = require('react-native-google-mobile-ads');
      const info = await sdk.AdsConsent.gatherConsent();
      if (!active) return;
      setPrivacy(info.privacyOptionsRequirementStatus === sdk.AdsConsentPrivacyOptionsRequirementStatus.REQUIRED);
      if (!info.canRequestAds) return;
      initialization ??= sdk.default().initialize();
      await initialization;
      if (active) setAds(sdk);
    }
    void start().catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);

  async function options() {
    const sdk: Ads = require('react-native-google-mobile-ads');
    const info = await sdk.AdsConsent.showPrivacyOptionsForm();
    if (!info.canRequestAds) {
      setAds(undefined);
      return;
    }
    initialization ??= sdk.default().initialize();
    await initialization;
    setFailed(false);
    setAds(sdk);
  }

  if ((!ads || failed) && !privacy) return <HouseAd {...props} />;
  return (
    <View style={{ alignItems: 'center', paddingVertical: 12, gap: 6 }}>
      {!ads || failed ? <HouseAd {...props} /> : (
        <ads.BannerAd
          unitId={__DEV__ ? ads.TestIds.BANNER : 'ca-app-pub-6302416270975264/3352904021'}
          size={ads.BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
          requestOptions={{ requestNonPersonalizedAdsOnly: true }}
          onAdFailedToLoad={() => setFailed(true)}
        />
      )}
      {privacy && (
        <Pressable accessibilityRole="button" onPress={() => void options().catch(() => setFailed(true))}>
          <Text style={{ padding: 10 }}>Ad privacy options</Text>
        </Pressable>
      )}
    </View>
  );
}
