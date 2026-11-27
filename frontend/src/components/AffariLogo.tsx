import { AFFARI_LOGO_URL } from "../../../shared/affariDomain";

export interface AffariLogoProps {
  size?: "sm" | "md" | "lg" | "hero";
  className?: string;
  priority?: boolean;
}

const DIMENSIONS = {
  sm: "w-[132px] h-[38px]",
  md: "w-[140px] sm:w-[164px] h-[38px] sm:h-[46px]",
  lg: "w-[216px] h-[60px]",
  hero: "w-[260px] sm:w-[360px] h-[74px] sm:h-[100px]",
} as const;

/**
 * Renders the official Affari Bridge Realtors wordmark logo cleanly cropped
 * from the square uploaded artwork so the wordmark reads sharply at every size.
 */
export default function AffariLogo({
  size = "md",
  className = "",
  priority = false,
}: AffariLogoProps) {
  return (
    <span
      className={`inline-flex items-center justify-center overflow-hidden rounded-lg bg-white shrink-0 ${DIMENSIONS[size]} ${className}`}
    >
      <img
        src={AFFARI_LOGO_URL}
        alt="Affari Bridge Realtors"
        loading={priority ? "eager" : "lazy"}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover object-center scale-[1.12] select-none pointer-events-none"
      />
    </span>
  );
}
