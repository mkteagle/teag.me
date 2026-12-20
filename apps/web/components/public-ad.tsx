import { getUserPlan } from "@/lib/plan-enforcement";
import { HouseAd } from "./house-ad";
import { DisplayAd } from "./display-ad";

export async function PublicAd({ userId }: { userId?: string }) {
  if (userId) {
    const plan = await getUserPlan(userId).catch(() => null);
    if (plan?.plan !== "FREE") return null;
  }
  return process.env.ADSENSE_ENABLED === "true" ? <DisplayAd /> : <HouseAd />;
}
