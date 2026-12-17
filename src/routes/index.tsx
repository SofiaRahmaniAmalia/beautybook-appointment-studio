import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import heroSalon from "@/assets/hero-salon.jpg";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { ServiceCard } from "@/components/service-card";
import { Button } from "@/components/ui/button";
import { DAY_NAMES, formatJam } from "@/lib/format";
import { hoursQuery, servicesQuery } from "@/lib/queries";

const DESCRIPTION =
  "Pesan layanan salon secara online: pilih layanan, tanggal, dan jam yang tersedia, lalu pantau pesanan Anda.";

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(servicesQuery),
      context.queryClient.ensureQueryData(hoursQuery),
    ]);
  },
  head: () => ({
    meta: [
      { title: "BeautyBook – Aplikasi Booking Salon" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "BeautyBook – Aplikasi Booking Salon" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const STEPS = [
  { title: "Pilih layanan", text: "Lihat daftar layanan lengkap dengan harga dan durasinya." },
  { title: "Tentukan waktu", text: "Pilih tanggal, lalu jam yang masih tersedia." },
  { title: "Datang ke salon", text: "Pantau status pesanan Anda di Riwayat Booking." },
];

function Index() {
  const { data: services } = useSuspenseQuery(servicesQuery);
  const { data: hours } = useSuspenseQuery(hoursQuery);

  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] md:py-20">
        <div>
          <p className="text-sm font-semibold tracking-widest text-muted-foreground uppercase">
            Aplikasi Booking Salon
          </p>
          <h1 className="mt-4 text-5xl leading-[1.05] font-medium text-balance md:text-7xl">
            Waktu untuk diri sendiri, <em className="text-primary">tanpa antre.</em>
          </h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-muted-foreground">
            Pesan potong rambut, perawatan wajah, hingga manicure dari ponsel Anda. Pilih jam yang
            kosong dan kami siapkan kursinya.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="rounded-full">
              <Link to="/booking">Booking sekarang</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="rounded-full">
              <Link to="/layanan">Lihat layanan</Link>
            </Button>
          </div>
        </div>
        <img
          src={heroSalon}
          alt="Ruang salon dengan cermin bundar dan kursi berwarna krem"
          width={1122}
          height={1402}
          fetchPriority="high"
          className="aspect-4/5 w-full rounded-t-full rounded-b-3xl object-cover shadow-soft"
        />
      </section>

      <section className="border-y bg-secondary/40">
        <ol className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title}>
              <p className="font-display text-4xl text-primary">0{i + 1}</p>
              <h2 className="mt-2 text-xl font-medium">{step.title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-4xl font-medium">Layanan pilihan</h2>
          <Link to="/layanan" className="text-sm font-semibold text-primary underline-offset-4 hover:underline">
            Semua layanan
          </Link>
        </div>
        {services.length === 0 ? (
          <p className="mt-8 text-muted-foreground">Belum ada layanan yang tersedia.</p>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {services.slice(0, 3).map((service) => (
              <ServiceCard key={service.id} service={service} />
            ))}
          </div>
        )}
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20">
        <div className="rounded-3xl bg-primary px-6 py-10 text-primary-foreground md:px-12">
          <h2 className="text-3xl font-medium">Jam buka</h2>
          <dl className="mt-6 grid gap-x-10 gap-y-2 sm:grid-cols-2 lg:grid-cols-4">
            {hours.map((h) => (
              <div
                key={h.day_of_week}
                className="flex justify-between gap-4 border-b border-primary-foreground/20 py-2 text-sm"
              >
                <dt>{DAY_NAMES[h.day_of_week]}</dt>
                <dd className="font-semibold">
                  {h.is_open ? `${formatJam(h.open_time)} – ${formatJam(h.close_time)}` : "Tutup"}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </>
  );
}
