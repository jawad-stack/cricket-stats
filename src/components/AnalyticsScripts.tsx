"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import Script from "next/script";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    clarity?: (...args: unknown[]) => void;
  }
}

const RAW_GA_ID = (process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "").trim();
const GA_ID = /^G-[A-Z0-9]{4,20}$/i.test(RAW_GA_ID) ? RAW_GA_ID : "";

const RAW_CLARITY_ID = (process.env.NEXT_PUBLIC_CLARITY_ID ?? "").trim();
const CLARITY_ID = /^[a-z0-9]{6,20}$/i.test(RAW_CLARITY_ID)
  ? RAW_CLARITY_ID
  : "";

export function AnalyticsScripts() {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const [consented, setConsented] = useState(false);

  useEffect(() => {
    const syncConsent = () => {
      try {
        const isAll =
          window.localStorage.getItem("cricket-insights-consent") === "all";
        setConsented(isAll);
        if (typeof window.gtag === "function") {
          window.gtag("consent", "update", {
            analytics_storage: isAll ? "granted" : "denied",
            ad_storage: "denied",
            ad_user_data: "denied",
            ad_personalization: "denied",
          });
        }
      } catch {
        setConsented(false);
      }
    };

    syncConsent();
    window.addEventListener("cricket-consent-updated", syncConsent);
    window.addEventListener("storage", syncConsent);
    return () => {
      window.removeEventListener("cricket-consent-updated", syncConsent);
      window.removeEventListener("storage", syncConsent);
    };
  }, []);

  // Track App Router client-side navigations once consented
  useEffect(() => {
    if (!consented || !GA_ID) return;
    if (typeof window.gtag !== "function") return;
    const qs = searchParams.toString();
    const pagePath = qs ? `${pathname}?${qs}` : pathname;
    window.gtag("config", GA_ID, {
      page_path: pagePath,
    });
  }, [consented, pathname, searchParams]);

  if (!consented || (!GA_ID && !CLARITY_ID)) {
    return null;
  }

  return (
    <>
      {GA_ID && (
        <>
          <Script
            id="ga4-loader"
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`}
            strategy="afterInteractive"
          />
          <Script id="ga4-init" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              window.gtag = gtag;
              gtag('consent', 'default', {
                analytics_storage: 'granted',
                ad_storage: 'denied',
                ad_user_data: 'denied',
                ad_personalization: 'denied'
              });
              gtag('js', new Date());
              gtag('config', '${GA_ID}', {
                anonymize_ip: true,
                send_page_view: true
              });
            `}
          </Script>
        </>
      )}

      {CLARITY_ID && (
        <Script id="clarity-init" strategy="afterInteractive">
          {`
            (function(c,l,a,r,i,t,y){
              c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
              t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
              y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
            })(window, document, "clarity", "script", "${CLARITY_ID}");
          `}
        </Script>
      )}
    </>
  );
}
