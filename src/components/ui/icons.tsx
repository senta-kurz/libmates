import Image from "next/image";

const ROTATION = {
  right: "",
  left: "rotate-180",
  up: "-rotate-90",
  down: "rotate-90",
} as const;

/** The app's arrow (from the design's Arrow 1.svg), in the current text colour. Decorative. */
export function ArrowIcon({
  direction = "right",
  className = "",
}: {
  direction?: keyof typeof ROTATION;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 46 37"
      fill="currentColor"
      aria-hidden
      className={`inline-block h-[0.8em] w-[1em] shrink-0 align-[-0.05em] ${ROTATION[direction]} ${className}`}
    >
      <path d="M2.5 15.9097C1.11929 15.9097 0 17.029 0 18.4097C0 19.7904 1.11929 20.9097 2.5 20.9097L2.5 18.4097L2.5 15.9097ZM2.5 18.4097L2.5 20.9097L43.5 20.9097V18.4097V15.9097L2.5 15.9097L2.5 18.4097ZM45.2678 20.1774C46.2441 19.2011 46.2441 17.6182 45.2678 16.6419L29.3579 0.731998C28.3816 -0.244312 26.7986 -0.244312 25.8223 0.731998C24.846 1.70831 24.846 3.29122 25.8223 4.26753L39.9645 18.4097L25.8223 32.5518C24.846 33.5281 24.846 35.111 25.8223 36.0873C26.7986 37.0636 28.3816 37.0636 29.3579 36.0873L45.2678 20.1774Z" />
    </svg>
  );
}

/** The settings gear (public/icons/settings-<md5 prefix>.png), sized to the surrounding text. Decorative. */
export function SettingsIcon({ className = "" }: { className?: string }) {
  return (
    <Image
      src="/icons/settings-f1821de8.png"
      alt=""
      aria-hidden
      width={64}
      height={64}
      draggable={false}
      className={`inline-block size-[1.25em] shrink-0 ${className}`}
    />
  );
}
