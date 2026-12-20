import { NextResponse } from "next/server";

export function GET() {
  const fingerprints = (process.env.ANDROID_APP_LINK_SHA256 ?? "")
    .split(",")
    .map((value) => value.trim().toUpperCase())
    .filter((value) => /^(?:[A-F0-9]{2}:){31}[A-F0-9]{2}$/.test(value));

  return NextResponse.json(fingerprints.length ? [{
    relation: ["delegate_permission/common.handle_all_urls"],
    target: {
      namespace: "android_app",
      package_name: "me.teag.scanner",
      sha256_cert_fingerprints: [...new Set(fingerprints)],
    },
    relation_extensions: {
      "delegate_permission/common.handle_all_urls": {
        dynamic_app_link_components: [
          { "/": "/r/*", "?": { open: "web" }, exclude: true },
          { "/": "/??????", "?": { open: "web" }, exclude: true },
          { "/": "/assets", exclude: true },
          { "/": "/r/*" },
          { "/": "/??????" },
        ],
      },
    },
  }] : [], { headers: { "Cache-Control": "public, max-age=3600" } });
}
