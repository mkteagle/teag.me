import { UAParser } from "ua-parser-js";

function known(value?: string | null) {
  return value && value.toLowerCase() !== "unknown" ? value : undefined;
}

export function scanClient(scan: {
  userAgent: string;
  device?: string | null;
  browser?: string | null;
}) {
  // Link previews and command-line clients have no physical device or browser to report.
  if (/^facebookexternalhit\b/i.test(scan.userAgent)) {
    return { device: "Bot", browser: "Facebook link preview", source: "Facebook" };
  }
  if (/^LinkedInBot\b/i.test(scan.userAgent)) {
    return { device: "Bot", browser: "LinkedIn link preview", source: "LinkedIn" };
  }
  if (/^curl\//i.test(scan.userAgent)) {
    return { device: "Command line", browser: "curl" };
  }

  const preview = /\b(Twitterbot|Slackbot|Discordbot|TelegramBot|Googlebot|bingbot|meta-externalagent|Applebot)\b/i.exec(scan.userAgent);
  if (preview) return { device: "Bot", browser: preview[1] };

  const device = known(scan.device);
  const browser = known(scan.browser);
  if (device && browser) return { device, browser };

  const parsed = new UAParser(scan.userAgent).getResult();
  // UAParser generally leaves the device type empty for desktop browsers.
  const desktop = /^(Windows|Mac OS|macOS|Linux|Ubuntu|Chrome OS)$/.test(parsed.os.name ?? "");
  return {
    device: device ?? parsed.device.type ?? (desktop ? "desktop" : parsed.device.vendor),
    browser: browser ?? parsed.browser.name,
  };
}

// Chromium clients can send structured hints even when their user agent is reduced.
export function requestClient(userAgent: string, headers: Headers) {
  const client = scanClient({ userAgent });
  const brands = headers.get("sec-ch-ua") ?? "";
  const brand = /"(Google Chrome|Microsoft Edge|Opera|Brave)"/.exec(brands)?.[1];
  const platform = headers.get("sec-ch-ua-platform");
  const desktop = /^"(Windows|macOS|Linux|Chrome OS)"$/.test(platform ?? "");
  const mobile = headers.get("sec-ch-ua-mobile") === "?1";
  return {
    device: client.device ?? (mobile ? "mobile" : desktop ? "desktop" : null),
    browser: client.browser ?? brand ?? (brands.includes('"Chromium"') ? "Chromium" : null),
  };
}
