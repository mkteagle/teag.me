import Link from "next/link";

export const metadata = {
  title: "Page not found | teag.me",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-5 p-6">
      <p className="font-mono text-sm">404</p>
      <h1 className="text-4xl font-bold">Page not found</h1>
      <p>This link may have expired or moved. Check the address or ask the person who shared it for an updated link.</p>
      <Link href="/" className="font-semibold underline underline-offset-4">Back to teag.me</Link>
    </main>
  );
}
