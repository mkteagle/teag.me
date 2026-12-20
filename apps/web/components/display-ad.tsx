"use client";

import { useEffect, useRef } from "react";

const publisher = "ca-pub-6302416270975264";

export function DisplayAd() {
  const unit = useRef<HTMLModElement>(null);
  useEffect(() => {
    const element = unit.current;
    if (!element || location.hostname !== "teag.me") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || !element.isConnected || !element.offsetWidth) return;
      observer.disconnect();
      if (element.dataset.requested) return;
      element.dataset.requested = "true";
      if (!document.getElementById("teag-adsense")) {
        const script = document.createElement("script");
        script.id = "teag-adsense";
        script.async = true;
        script.crossOrigin = "anonymous";
        script.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + publisher;
        document.head.appendChild(script);
      }
      const host = window as Window & { adsbygoogle?: object[] };
      (host.adsbygoogle ??= []).push({});
    }, { rootMargin: "300px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <aside aria-label="Advertisement" className="min-w-0 has-[[data-ad-status=unfilled]]:hidden">
      <ins ref={unit} className="adsbygoogle" style={{ display: "block" }}
        data-ad-client={publisher} data-ad-slot="1259580382"
        data-ad-format="auto" data-full-width-responsive="true" />
    </aside>
  );
}
