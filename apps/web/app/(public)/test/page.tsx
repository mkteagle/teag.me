import { testerMetadata } from "./metadata";
import { redirect } from "next/navigation";
import { capacity, remainingSeats } from "@/lib/testers";
import { TesterSignupForm } from "./form";
import { DailyRiddle } from "./daily-riddle";
import "./test.css";

export const dynamic = "force-dynamic";
export const metadata = testerMetadata();

export default async function Test() {
  const seats = await remainingSeats().catch(() => null);
  if (seats === 0) redirect("/test/closed");
  return (
    <main className="tester">
      <header>
        <a href="/">teag.me</a> Scanner
      </header>
      <div className="test-grid">
        <section>
          <small>ANDROID CLOSED TEST</small>
          <h1>
            14 days.
            <br />
            14 QR riddles.
          </h1>
          <p>
            Help us test teag.me Scanner. Scan a new code each day and tell us
            what worked or where you got stuck.
          </p>
          <DailyRiddle />
        </section>
        <TesterSignupForm
          capacity={capacity}
          initialSeats={seats}
          groupUrl={process.env.PLAY_TESTER_GROUP_URL}
          playUrl={process.env.NEXT_PUBLIC_PLAY_TESTER_OPT_IN_URL}
        />
      </div>
    </main>
  );
}
