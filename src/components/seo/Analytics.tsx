import Script from "next/script";
import { GoogleAnalytics } from "./GoogleAnalytics";

/**
 * GA4 (see GoogleAnalytics: live domain only, manual page views, skips admin) + Meta Pixel
 * (only when NEXT_PUBLIC_META_PIXEL_ID is set). Blog reads and outbound clicks are sent by
 * AnalyticsEvents, mounted inside GoogleAnalytics.
 */
export function Analytics() {
  const pixel = process.env.NEXT_PUBLIC_META_PIXEL_ID;
  return (
    <>
      <GoogleAnalytics />
      {pixel && (
        <Script id="meta-pixel" strategy="lazyOnload">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixel}');fbq('track','PageView');`}
        </Script>
      )}
    </>
  );
}
