import { RotateCcw } from "lucide-react";

export default function OfflinePage() {
  return (
    <section className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col items-center justify-center px-6 pb-16 pt-24 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/mascot/map.png" alt="" className="w-40" />
      <h1 className="mt-4 font-display text-2xl font-bold">いまは電波が届かないようです</h1>
      <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
        接続が戻ったら、保存した旅もまた見られるよ。タビと新しい目的地を探しましょう。
      </p>
      {/* An empty href reloads the page that couldn't be opened, even when
          this page's scripts aren't cached. */}
      <a href="" className="btn-3d mt-6">
        <RotateCcw size={16} /> もう一度試す
      </a>
    </section>
  );
}
