import type { PressingCandidate } from "./types";

// Affiliate / marketplace links — the always-on revenue stream that monetizes the
// ~95% of users who never subscribe. eBay (Partner Network) and Amazon (Associates)
// pay real commission; Discogs has no cash affiliate program, so its link is for
// trust/UX (it's where collectors actually transact), not revenue.
//
// Set your tags in env (all optional — links still work without them, just untagged):
//   NEXT_PUBLIC_EBAY_CAMPID, NEXT_PUBLIC_AMAZON_TAG
const EBAY_CAMPID = process.env.NEXT_PUBLIC_EBAY_CAMPID ?? "";
const AMAZON_TAG = process.env.NEXT_PUBLIC_AMAZON_TAG ?? "";

function q(c: PressingCandidate): string {
  return encodeURIComponent(`${c.artist} ${c.title} vinyl`.trim());
}

/** "Buy a copy" — eBay active listings for this pressing, tagged for commission. */
export function ebayBuyUrl(c: PressingCandidate): string {
  const base = `https://www.ebay.com/sch/i.html?_nkw=${q(c)}&_sacat=176985`; // 176985 = Records
  return EBAY_CAMPID
    ? `https://www.ebay.com/sch/i.html?_nkw=${q(c)}&_sacat=176985&campid=${EBAY_CAMPID}&mkcid=1&mkrid=711-53200-19255-0&siteid=0&toolid=10001`
    : base;
}

/** "See sold listings" — eBay completed/sold, the credibility signal (real prices paid). */
export function ebaySoldUrl(c: PressingCandidate): string {
  return `https://www.ebay.com/sch/i.html?_nkw=${q(c)}&_sacat=176985&LH_Sold=1&LH_Complete=1${
    EBAY_CAMPID ? `&campid=${EBAY_CAMPID}&mkcid=1&mkrid=711-53200-19255-0&siteid=0&toolid=10001` : ""
  }`;
}

/** "See on Discogs" — trust link to the exact release (no cash affiliate). */
export function discogsUrl(c: PressingCandidate): string {
  return `https://www.discogs.com/release/${c.releaseId}`;
}

/** "Sell yours" — list this exact release on the Discogs marketplace. */
export function discogsSellUrl(c: PressingCandidate): string {
  return `https://www.discogs.com/sell/release/${c.releaseId}`;
}

/** Amazon search — useful when the pressing maps to an in-print reissue. */
export function amazonUrl(c: PressingCandidate): string {
  const base = `https://www.amazon.com/s?k=${q(c)}&i=music`;
  return AMAZON_TAG ? `${base}&tag=${AMAZON_TAG}` : base;
}
