import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { remainingSeats } from "@/lib/testers";
import { TesterSignupForm } from "./form";
import "./test.css";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Test teag.me Scanner on Android",
  description: "Join the 14-day QR challenge and get six months of Pro free.",
  robots: { index: false, follow: false },
};

export default async function Test() {
  const seats = await remainingSeats().catch(() => null);
  if (seats === 0) redirect("/test/closed");
  const code = await QRCode.toDataURL("A piano! 🎹", {
    width: 240,
    margin: 4,
    color: { dark: "#19282aff" },
  });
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
          <div className="riddle">
            <img
              src={code}
              alt="Scan to reveal the answer"
              width="132"
              height="132"
            />
            <div>
              <small>TRY ONE</small>
              <h3>What has 88 keys but can’t open a single door?</h3>
              <details>
                <summary>Reveal answer</summary>A piano! 🎹
              </details>
            </div>
          </div>
        </section>
        <TesterSignupForm
          seats={seats}
          groupUrl={process.env.PLAY_TESTER_GROUP_URL}
          playUrl={process.env.NEXT_PUBLIC_PLAY_TESTER_OPT_IN_URL}
        />
      </div>
    </main>
  );
}
