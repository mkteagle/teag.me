import { measureApi } from "@/lib/api-performance";
import { NextResponse } from "next/server";
import { getProPriceId, getStripe } from "@/lib/stripe";

async function handleGET() {
  try {
    const price = await getStripe().prices.retrieve(getProPriceId());

    return NextResponse.json({
      active: price.active,
      currency: price.currency,
      unitAmount: price.unit_amount,
      interval: price.recurring?.interval ?? null,
      intervalCount: price.recurring?.interval_count ?? null,
    });
  } catch (error) {
    console.error("Stripe price lookup error:", error);
    return NextResponse.json(
      { error: "Failed to load Pro pricing" },
      { status: 500 }
    );
  }
}

export const GET = measureApi("GET", "/api/stripe/price", handleGET);
