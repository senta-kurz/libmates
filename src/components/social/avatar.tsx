type AvatarProps = {
  name: string;
  src?: string | null;
  size?: "sm" | "md" | "lg";
  dimmed?: boolean;
};

const SIZES = { sm: "size-10 text-base", md: "size-12 text-lg", lg: "size-20 text-3xl" };
const PIXELS = { sm: 40, md: 48, lg: 80 };

/** Round avatar. Falls back to the first letter until avatar images exist. */
export function Avatar({ name, src, size = "md", dimmed = false }: AvatarProps) {
  const base = `${SIZES[size]} shrink-0 rounded-full ${dimmed ? "grayscale opacity-50" : ""}`;
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- small user avatars, no optimisation needed yet
    return <img src={src} alt="" width={PIXELS[size]} height={PIXELS[size]} className={`${base} object-cover`} />;
  }
  return (
    <span aria-hidden className={`${base} flex items-center justify-center bg-panel-active`}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
