import { languageColor } from "../../lib/languageColors";

export default function LanguageDot({ name, className = "size-3" }) {
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 rounded-full border border-black/10 ${className}`}
      style={{ background: languageColor(name) }}
    />
  );
}
