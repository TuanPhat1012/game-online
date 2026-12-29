export function Footer() {
  return (
    <footer className="w-full bg-white/80 backdrop-blur-sm border-t border-sky-200 text-slate-600 mt-auto">
      <div className="max-w-5xl mx-auto px-6 py-10">
        <div className="flex flex-col sm:flex-row sm:justify-between gap-8">
          {/* Giới thiệu (About) */}
          <div className="max-w-md">
            <h3 className="text-lg font-extrabold tracking-wide text-sky-800">
              Kho Game Mini
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Góc giải trí nhỏ do Dinh Tuan Phat tự tay xây dựng — nơi tổng hợp
              các trò chơi web nhẹ nhàng, chơi trực tiếp trên trình duyệt cùng
              Bot hoặc bạn bè.
            </p>
          </div>

          {/* Tác giả */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-sky-700 mb-3">
              Tác giả
            </h4>
            <ul className="space-y-2 text-sm">
              <li>Đinh Tuấn Phát</li>
              <li>
                <p>
                  {" "}
                  GitHub:{" "}
                  <a
                    href="https://github.com/TuanPhat1012"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sky-700 hover:underline transition"
                  >
                    @TuanPhat1012
                  </a>
                </p>
              </li>
              <li className="text-xs text-slate-500 pt-1">
                Xây dựng bằng Next.js, TypeScript, Tailwind CSS &amp; Supabase
              </li>
            </ul>
          </div>
        </div>

        {/* Dòng bản quyền dưới cùng */}
        <div className="mt-8 pt-5 border-t border-sky-200/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} Kho Game Mini by Tuấn Phát.</p>
          <p>Phiên bản 1.0</p>
        </div>
      </div>
    </footer>
  );
}
