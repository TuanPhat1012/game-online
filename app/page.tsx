import Link from "next/link";
import { GAMES } from "@/data/games";
import { Footer } from "@/components/Footer";
import { SideMenu } from "@/components/SideMenu";
import Image from "next/image";
export default function HomeHub() {
  return (
    <div className="min-h-screen flex flex-col bg-linear-to-b from-sky-200 via-sky-50 to-amber-50 text-slate-800">
      <SideMenu />
      <main className="flex-1 px-6 py-12">
        <div className="max-w-5xl mx-auto">
          <header className="text-center mb-10">
            <h1 className="text-4xl font-extrabold tracking-wide text-sky-800">
              Kho Game Mini
            </h1>
            <p className="mt-2 text-slate-600 text-sm md:text-base">
              Chọn một trò chơi bên dưới để bắt đầu
            </p>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {GAMES.map((game) =>
              game.available ? (
                <Link
                  key={game.id}
                  href={game.href}
                  className="group bg-white/90 border border-sky-200 rounded-2xl overflow-hidden shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-200 flex flex-col"
                >
                  <div
                    className={`relative h-32 bg-linear-to-r ${game.accent} flex items-end p-4 overflow-hidden`}
                  >
                    {game.image && (
                      <Image
                        src={game.image}
                        alt={game.title}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    )}

                    <div className="absolute inset-0 bg-linear-to-t from-slate-900/60 via-slate-900/15 to-transparent" />
                    <span className="relative z-10 text-[11px] font-bold uppercase tracking-wider bg-white/25 text-white px-2.5 py-1 rounded-full backdrop-blur-sm">
                      {game.badge}
                    </span>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <h2 className="text-lg font-bold text-slate-800 group-hover:text-sky-700 transition">
                        {game.title}
                      </h2>
                      <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                        {game.description}
                      </p>
                    </div>

                    <span className="text-sm font-semibold text-sky-700 group-hover:translate-x-1 transition-transform inline-block">
                      Chơi ngay →
                    </span>
                  </div>
                </Link>
              ) : (
                <div
                  key={game.id}
                  className="bg-white/60 border border-dashed border-slate-300 rounded-2xl overflow-hidden flex flex-col opacity-75"
                >
                  <div
                    className={`h-28 bg-linear-to-r ${game.accent} flex items-end p-4`}
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wider bg-white/25 text-white px-2.5 py-1 rounded-full">
                      {game.badge}
                    </span>
                  </div>

                  <div className="p-5 flex-1">
                    <h2 className="text-lg font-bold text-slate-500">
                      {game.title}
                    </h2>
                    <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">
                      {game.description}
                    </p>
                  </div>
                </div>
              ),
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
