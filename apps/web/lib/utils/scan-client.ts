import { UAParser } from "ua-parser-js";

function known(value?: string | null) {
  return value && value.toLowerCase() !== "unknown" ? value : undefined;
}

export function scanClient(scan: {
  userAgent: string;
  device?: string | null;
  browser?: string | null;
}) {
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
