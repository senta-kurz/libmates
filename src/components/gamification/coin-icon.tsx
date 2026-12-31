import Image from "next/image";

/** The coin (public/icons/coin-<md5 prefix>.svg), sized to the surrounding text. Decorative: say "coins" in text. */
export function CoinIcon({ className = "" }: { className?: string }) {
  return (
    <Image
      src="/icons/coin-627b44bb.svg"
      alt=""
      aria-hidden
      width={62}
      height={62}
      draggable={false}
      className={`inline-block size-[1.25em] shrink-0 align-[-0.25em] ${className}`}
    />
  );
}
