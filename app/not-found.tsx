import Link from "next/link";
import { House } from "lucide-react";
import { TabiSprite } from "@/features/mascot/TabiSprite";

export default function NotFound() {
  return (
    <section className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col items-center justify-center px-6 pb-16 pt-24 text-center">
      <TabiSprite pose="map" className="w-40" />
      <h1 className="mt-4 font-display text-2xl font-bold">道に迷っちゃったみたい</h1>
      <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
        このページは見つかりませんでした。リンクが古いか、なくなったのかもしれません。
      </p>
      <Link href="/" className="btn-3d mt-6">
        <House size={16} /> ホームへ
      </Link>
    </section>
  );
}
