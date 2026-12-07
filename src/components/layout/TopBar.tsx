import { SocialLinks } from "./SocialLinks";
import { SavedHeaderLink } from "@/components/saved/SavedHeaderLink";

/**
 * Slim dark utility bar with the social icons. Sticky at the very top on every page; the navbar
 * sticks directly under it (top-9 = 36px), so both stay visible together. Header height is
 * 36px + 72px = 108px: sticky offsets and scroll margins below the header use that.
 */
export function TopBar() {
  return (
    <div className="sticky top-0 z-[60] h-9 bg-dark" data-topbar>
      <div className="container-site flex h-9 items-center justify-end">
        <SocialLinks variant="bar" />
        {/* Wide screens: "♡ My Saved" lives here (the navbar row is full); smaller screens: in the navbar */}
        <SavedHeaderLink variant="bar" className="ms-3 hidden border-s border-cream/20 ps-3 xl:inline-flex" />
      </div>
    </div>
  );
}
