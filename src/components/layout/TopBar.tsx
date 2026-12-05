import { SocialLinks } from "./SocialLinks";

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
      </div>
    </div>
  );
}
