import { Link } from "react-router-dom";

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" aria-label="YULA home" className="yula-brand">
      <span className="yula-logo" aria-hidden="true">
        YULA
      </span>
      {!compact && <span className="yula-tagline">YOU MATTER</span>}
    </Link>
  );
}
