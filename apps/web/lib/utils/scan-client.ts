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
