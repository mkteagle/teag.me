import "../test.css";
export const metadata = {
  title: "Scanner test full",
  robots: { index: false },
};
export default function Closed() {
  return (
    <main className="tester">
      <header>
        <a href="/">teag.me</a> Scanner
      </header>
      <section className="test-panel">
        <h2>All 30 spots are taken.</h2>
        <p>
          Thanks for your interest! If you signed up, watch your Google Play
          inbox for your invite and Pro details.
        </p>
        <a href="/">Back to teag.me</a>
      </section>
    </main>
  );
}
