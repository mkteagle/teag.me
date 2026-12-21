import QRCode from "qrcode";
import { dailyRiddle } from "./riddles";

export async function DailyRiddle() {
  const [question, answer] = dailyRiddle();
  const code = await QRCode.toDataURL(answer, {
    width: 240,
    margin: 4,
    color: { dark: "#19282aff" },
  });
  return (
    <div className="riddle">
      <img
        src={code}
        alt="Scan to reveal the answer"
        width="132"
        height="132"
      />
      <div>
        <small>TODAY’S RIDDLE</small>
        <h2>{question}</h2>
        <details>
          <summary>Reveal answer</summary>{answer}
        </details>
      </div>
    </div>
  );
}
