import { LandingPage } from "@/components/home/landing-page";
import { ProductSchema } from "@/components/product-schema";
import { publicMetadata } from "@/lib/public-metadata";

export const metadata = publicMetadata(
  "/",
  "Free Dynamic QR Code Generator with Scan Tracking | teag.me",
  "Create editable QR codes for menus, posters and packaging. Change links without reprinting and track up to 500 scans a month for free.",
);

export default function HomePage() {
  return (
    <>
      <ProductSchema />
      <LandingPage />
    </>
  );
}
