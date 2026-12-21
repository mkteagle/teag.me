import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import {
  deepLinkToSubscriptions,
  endConnection,
  fetchProducts,
  finishTransaction,
  getAvailablePurchases,
  initConnection,
  purchaseErrorListener,
  purchaseUpdatedListener,
  requestPurchase,
  type Purchase,
} from 'expo-iap';

import { fetchForAccount } from './auth-client';
import { capture } from './analytics';

const PRODUCT_ID = 'me.teag.scanner.pro.monthly';
const PACKAGE_NAME = 'me.teag.scanner';
const android = Platform.OS === 'android';
const storeName = android ? 'Google Play' : 'App Store';
const endpoint = android ? '/api/play-store/entitlement' : '/api/app-store/entitlement';
type BillingSource = 'play_store' | 'app_store' | 'stripe';

type EntitlementResponse = {
  appAccountToken?: string;
  accountToken?: string | null;
  plan: 'FREE' | 'PRO';
  billingSource: BillingSource | null;
};

type StoreProduct = { price: string; offerToken?: string };

function storeOptions() {
  return { skuAndroid: PRODUCT_ID, packageNameAndroid: PACKAGE_NAME };
}

export function useProSubscription(userId?: string) {
  const [account, setAccount] = useState<(EntitlementResponse & { userId: string }) | null>(null);
  const [product, setProduct] = useState<StoreProduct | null>(null);
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const inFlight = useRef(new Set<string>());
  const userIdRef = useRef(userId);
  userIdRef.current = userId;

  const current = account?.userId === userId ? account : null;
  const accountToken = current?.accountToken ?? current?.appAccountToken;
  const storeReady = connected && Boolean(accountToken);

  const processPurchase = useCallback(async (purchase: Purchase, owner: string, restoring = false) => {
    const token = purchase.purchaseToken;
    if (!token || purchase.productId !== PRODUCT_ID || purchase.store !== (android ? 'google' : 'apple')) return false;
    if (android && purchase.purchaseState !== 'purchased') {
      setBusy(false);
      setMessage('Your Google Play payment is pending.');
      return false;
    }

    const key = `${owner}:${token}`;
    if (inFlight.current.has(key)) return false;
    inFlight.current.add(key);
    try {
      const request = await fetchForAccount(owner);
      const response = await request(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(android ? { purchaseToken: token } : { signedTransaction: token }),
      });
      const body = await response.json() as { active?: boolean; error?: string };
      if (!response.ok || !body.active) throw new Error(body.error || `No active teag.me Pro subscription was found in ${storeName}.`);
      // Google Play acknowledgement is performed by the server after verification.
      if (!android && !restoring) await finishTransaction({ purchase, isConsumable: false });
      if (userIdRef.current !== owner) return false;

      setAccount((previous) => previous?.userId === owner
        ? { ...previous, plan: 'PRO', billingSource: previous.billingSource ?? (android ? 'play_store' : 'app_store') }
        : previous);
      setMessage(restoring ? 'Your teag.me Pro subscription was restored.' : 'Pro is active. Your cloud history is now unlimited.');
      capture(restoring ? 'pro_entitlement_restored' : 'pro_entitlement_activated', { product_id: PRODUCT_ID });
      return true;
    } catch (error) {
      if (userIdRef.current === owner) {
        setMessage(error instanceof Error ? error.message : 'Purchase verification failed.');
        capture('pro_entitlement_failed');
      }
      return false;
    } finally {
      inFlight.current.delete(key);
      if (!restoring && userIdRef.current === owner) setBusy(false);
    }
  }, []);

  useEffect(() => {
    setBusy(false);
    setMessage(null);
    if (!userId || (!android && Platform.OS !== 'ios')) {
      setAccount(null);
      return;
    }

    let active = true;
    const refresh = async () => {
      const request = await fetchForAccount(userId);
      let response = await request(endpoint);
      if (android && response.status === 404) response = await request('/api/plan');
      if (!response.ok) throw new Error('Could not load your subscription.');
      const entitlement = await response.json() as EntitlementResponse;
      if (active) setAccount({ ...entitlement, userId });
    };
    const load = () => {
      void refresh().catch(() => {
        if (active) setMessage('Could not load your subscription.');
      });
    };
    load();
    const foreground = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    return () => {
      active = false;
      foreground.remove();
    };
  }, [userId]);

  useEffect(() => {
    if (!accountToken) return;

    let active = true;
    setConnected(false);
    setProduct(null);
    const update = purchaseUpdatedListener((purchase) => {
      const owner = userIdRef.current;
      if (active && owner) void processPurchase(purchase, owner);
    });
    const failure = purchaseErrorListener((error) => {
      if (!active) return;
      setBusy(false);
      if (error.code !== 'user-cancelled') setMessage(error.message);
      capture(error.code === 'user-cancelled' ? 'pro_purchase_cancelled' : 'pro_purchase_failed');
    });

    const connection = initConnection();
    void (async () => {
      try {
        if (!await connection) throw new Error(`Could not connect to ${storeName}.`);
        if (!active) return;
        setConnected(true);
        const products = await fetchProducts({ skus: [PRODUCT_ID], type: 'subs' });
        if (!active) return;
        const match = products?.find((item) => item.id === PRODUCT_ID && item.type === 'subs');
        if (match?.platform === 'ios' && match.displayPrice) setProduct({ price: match.displayPrice });
        if (match?.platform === 'android' && 'subscriptionOffers' in match) {
          const offer = match.subscriptionOffers?.find((item) => item.basePlanIdAndroid === 'monthly' && item.offerTokenAndroid && item.pricingPhasesAndroid?.pricingPhaseList.length === 1);
          const phase = offer?.pricingPhasesAndroid?.pricingPhaseList.find((item) => item.billingPeriod === 'P1M');
          if (offer?.offerTokenAndroid && phase) setProduct({ price: phase.formattedPrice, offerToken: offer.offerTokenAndroid });
        }
      } catch (error) {
        if (active) setMessage(error instanceof Error ? error.message : `Could not connect to ${storeName}.`);
      }
    })();

    return () => {
      active = false;
      update.remove();
      failure.remove();
      void endConnection().catch(() => {});
    };
  }, [accountToken, processPurchase]);

  const purchase = async () => {
    if (!storeReady || !accountToken || !product || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      if (android && product.offerToken) {
        await requestPurchase({
          request: { google: {
            skus: [PRODUCT_ID],
            obfuscatedAccountId: accountToken,
            subscriptionOffers: [{ sku: PRODUCT_ID, offerToken: product.offerToken }],
          } },
          type: 'subs',
        });
      } else if (!android) {
        await requestPurchase({ request: { apple: { sku: PRODUCT_ID, appAccountToken: accountToken } }, type: 'subs' });
      }
    } catch (error) {
      if (userIdRef.current !== userId) return;
      setBusy(false);
      if (!(error && typeof error === 'object' && 'code' in error && error.code === 'user-cancelled')) {
        setMessage(error instanceof Error ? error.message : 'Unable to start purchase.');
      }
    }
  };

  const restore = async () => {
    if (!userId || !storeReady || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const purchases = await getAvailablePurchases({ onlyIncludeActiveItemsIOS: true });
      const matches = purchases.filter((item) => item.productId === PRODUCT_ID);
      if (matches.length === 0 && userIdRef.current === userId) {
        setMessage(`No active teag.me Pro subscription was found in ${storeName}.`);
      }
      for (const item of matches) {
        if (userIdRef.current !== userId || await processPurchase(item, userId, true)) break;
      }
    } catch (error) {
      if (userIdRef.current === userId) setMessage(error instanceof Error ? error.message : 'Unable to restore purchases.');
    } finally {
      if (userIdRef.current === userId) setBusy(false);
    }
  };

  const manage = async () => {
    try {
      if (current?.billingSource === 'stripe') {
        await Linking.openURL('https://teag.me/upgrade');
      } else if (current?.billingSource === 'play_store' && !android) {
        await Linking.openURL(`https://play.google.com/store/account/subscriptions?sku=${PRODUCT_ID}&package=${PACKAGE_NAME}`);
      } else if (current?.billingSource === 'app_store' && android) {
        await Linking.openURL('https://apps.apple.com/account/subscriptions');
      } else if (current?.billingSource) {
        await deepLinkToSubscriptions(android ? storeOptions() : undefined);
      }
    } catch {
      setMessage('Could not open subscription settings.');
    }
  };

  return {
    available: storeReady && Boolean(product),
    canRestore: storeReady,
    busy,
    isFree: current?.plan === 'FREE',
    isPro: current?.plan === 'PRO',
    billingSource: current?.billingSource,
    storeName,
    message: message ?? (android && current?.plan === 'FREE' && !product && !busy ?
      'Google Play subscriptions are currently unavailable.' : null),
    price: product?.price,
    purchase,
    restore,
    manage,
  };
}
