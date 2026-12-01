import Image from "next/image";
import Link from "next/link";

export function Brand({ stacked = false }: { stacked?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="EduPulse home"
      className={`inline-flex shrink-0 items-center rounded-lg text-brand focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand ${stacked ? "flex-col gap-2" : "gap-2.5"}`}
    >
      <Image
        src="/icon.svg"
        alt=""
        width={stacked ? 56 : 36}
        height={stacked ? 56 : 36}
        unoptimized
      />
      <span className="text-2xl font-bold">EduPulse</span>
    </Link>
  );
}