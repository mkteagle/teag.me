import { requestClient } from "@/lib/utils/scan-client";

export function clickDetails(headers: Headers) {
  if (headers.get("dnt") === "1" || headers.get("sec-gpc") === "1") return {};

  let city: string | null = null;
  try {
    const decoded = decodeURIComponent(headers.get("x-vercel-ip-city") ?? "").trim();
    if (decoded && !/[\x00-\x1f\x7f]/.test(decoded)) city = decoded;
  } catch {
    // An invalid location header should never prevent the click from being recorded.
  }

  const userAgent = headers.get("user-agent");
  return {
    userAgent,
    ...requestClient(userAgent ?? "", headers),
    city,
    region: headers.get("x-vercel-ip-country-region"),
    country: headers.get("x-vercel-ip-country"),
  };
}
