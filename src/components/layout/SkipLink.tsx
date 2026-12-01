import { T } from "@/i18n/T";

export function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only z-[100] rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
    >
      <T k="common.skip" fallback="Skip to content" />
    </a>
  );
}
