import clsx from "clsx";
export default function Skeleton({ className }) {
  return <div aria-hidden className={clsx("shimmer rounded-md", className)} />;
}
