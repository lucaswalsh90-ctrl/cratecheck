"use client";

import { ShoppingCart, Tag, ExternalLink, Receipt } from "lucide-react";
import type { PressingCandidate } from "@/lib/types";
import {
  ebayBuyUrl,
  ebaySoldUrl,
  discogsSellUrl,
  discogsUrl,
} from "@/lib/affiliate";

export default function AffiliateLinks({ candidate }: { candidate: PressingCandidate }) {
  const links = [
    { label: "Buy a copy", href: ebayBuyUrl(candidate), Icon: ShoppingCart, primary: true },
    { label: "Sold prices", href: ebaySoldUrl(candidate), Icon: Receipt },
    { label: "Sell yours", href: discogsSellUrl(candidate), Icon: Tag },
    { label: "On Discogs", href: discogsUrl(candidate), Icon: ExternalLink },
  ];
  return (
    <div className="grid grid-cols-2 gap-2 mt-4">
      {links.map(({ label, href, Icon, primary }) => (
        <a
          key={label}
          href={href}
          target="_blank"
          rel="noopener noreferrer nofollow sponsored"
          className={`press flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-medium border ${
            primary
              ? "bg-accent text-white border-accent"
              : "bg-surface text-foreground border-border"
          }`}
        >
          <Icon className="w-4 h-4" />
          {label}
        </a>
      ))}
    </div>
  );
}
