import { parseHttpDestination } from "./http-destination";

export type QrLinkSearchParams = Record<string, string | string[] | undefined>;

export function getQrLinkDestination(redirectUrl: string, searchParams: QrLinkSearchParams): string {
  const destination = parseHttpDestination(redirectUrl);
  if (!destination) return redirectUrl;

  const forwarded = new URLSearchParams();
  for (const [name, value] of Object.entries(searchParams)) {
    if (name === "open" || name === "scan" || value === undefined || destination.searchParams.has(name)) {
      continue;
    }

    for (const item of Array.isArray(value) ? value : [value]) {
      forwarded.append(name, item);
    }
  }

  if (forwarded.size === 0) return redirectUrl;

  // Keep the stored query's encoding intact when appending new parameters.
  destination.search = destination.search ? `${destination.search}&${forwarded}` : forwarded.toString();
  return destination.href;
}
