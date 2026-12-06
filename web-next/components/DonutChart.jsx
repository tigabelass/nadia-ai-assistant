"use client";

const WARNA_KATEGORI = {
  Makan: "#122922",
  Transport: "#1f6f54",
  Belanja: "#e08e36",
  Tagihan: "#d1495b",
  Gaji: "#16a34a",
  Lainnya: "#64748b",
};

export default function DonutChart({ transaksiBulan, totalKeluar, labelBulan, formatRupiah }) {
  const perKategori = {};
  for (const item of transaksiBulan) {
    if (item.tipe === "keluar") {
      const k = item.kategori || "Lainnya";
      perKategori[k] = (perKategori[k] || 0) + (Number(item.jumlah) || 0);
    }
  }

  const entri = Object.entries(perKategori).sort((a, b) => b[1] - a[1]);

  // SVG Donut geometry
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
        <svg className="h-40 w-40 -rotate-90" viewBox="0 0 144 144">
          <circle
            cx="72"
            cy="72"
            r={radius}
            fill="none"
            stroke="#e8eeea"
            strokeWidth="18"
          />
          {totalKeluar > 0 &&
            entri.map(([nama, jumlah]) => {
              const frac = jumlah / totalKeluar;
              const dash = frac * circumference;
              const currentOffset = offset;
              offset += dash;
              return (
                <circle
                  key={nama}
                  cx="72"
                  cy="72"
                  r={radius}
                  fill="none"
                  stroke={WARNA_KATEGORI[nama] || "#4c6b5e"}
                  strokeWidth="18"
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={-currentOffset}
                  strokeLinecap="butt"
                  className="transition-all duration-500"
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
          <span className="text-[11px] font-medium text-slate-400">Keluar</span>
          <strong className="text-xs font-bold text-forest-950 tabular-nums">
            {formatRupiah(totalKeluar)}
          </strong>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2.5">
        <p className="text-xs font-medium text-slate-400">
          Distribusi pengeluaran — {labelBulan}
        </p>
        {entri.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center text-xs text-slate-400">
            Belum ada pengeluaran pada periode ini.
          </div>
        ) : (
          <ul className="space-y-2">
            {entri.map(([nama, jumlah]) => {
              const persen = Math.round((jumlah / totalKeluar) * 100);
              const warna = WARNA_KATEGORI[nama] || "#4c6b5e";
              return (
                <li key={nama} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium text-slate-700">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: warna }}
                      />
                      {nama}
                      <span className="text-slate-400">({persen}%)</span>
                    </span>
                    <span className="font-semibold text-forest-950 tabular-nums">
                      {formatRupiah(jumlah)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${persen}%`, backgroundColor: warna }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
