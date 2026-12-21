import { testerMetadata } from "../metadata";
import { DailyRiddle } from "../daily-riddle";
import { capacity } from "@/lib/testers";
import "../test.css";
export const dynamic = "force-dynamic";
export const metadata = testerMetadata(true);
export default function Closed() {
  return (
    <main className="tester">
      <header>
        <a href="/">teag.me</a> Scanner
      </header>
      <section className="test-panel">
        <h1>All {capacity} spots are taken.</h1>
        <p>
          Thanks for your interest! If you signed up, watch your Google Play
          inbox for your invite and Pro details.
        </p>
        <DailyRiddle />
        <a href="/">Back to teag.me</a>
      </section>
    </main>
  );
}
