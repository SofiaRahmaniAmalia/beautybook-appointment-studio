import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { RouteError, RouteNotFound } from "@/components/route-states";
import { ServiceCard } from "@/components/service-card";
import { servicesQuery } from "@/lib/queries";

const DESCRIPTION = "Daftar layanan salon BeautyBook lengkap dengan harga dan durasi tiap perawatan.";

export const Route = createFileRoute("/layanan")({
  loader: ({ context }) => context.queryClient.ensureQueryData(servicesQuery),
  head: () => ({
    meta: [
      { title: "Daftar Layanan – BeautyBook" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Daftar Layanan – BeautyBook" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LayananPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function LayananPage() {
  const { data: services } = useSuspenseQuery(servicesQuery);
  const categories = [...new Set(services.map((s) => s.category))];

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-5xl font-medium">Daftar Layanan</h1>
      <p className="mt-3 max-w-xl text-muted-foreground">
        Pilih perawatan yang Anda inginkan, lalu tekan Booking untuk memilih tanggal dan jam.
      </p>
      {services.length === 0 ? (
        <p className="mt-10 text-muted-foreground">Belum ada layanan yang tersedia.</p>
      ) : (
        categories.map((category) => (
          <section key={category} className="mt-12">
            <h2 className="text-3xl font-medium text-primary">{category}</h2>
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {services
                .filter((s) => s.category === category)
                .map((service) => (
                  <ServiceCard key={service.id} service={service} />
                ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
