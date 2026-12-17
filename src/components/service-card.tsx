import { Link } from "@tanstack/react-router";
import { Clock } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatDurasi, formatRupiah } from "@/lib/format";
import type { Service } from "@/lib/queries";

export function ServiceCard({ service }: { service: Service }) {
  return (
    <article className="flex flex-col rounded-2xl border bg-card p-6 shadow-soft">
      <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
        {service.category}
      </p>
      <h3 className="mt-2 text-2xl font-medium">{service.name}</h3>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
        {service.description}
      </p>
      <div className="mt-5 flex items-end justify-between gap-3">
        <div>
          <p className="text-lg font-semibold">{formatRupiah(service.price)}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Clock className="size-3.5" aria-hidden="true" />
            {formatDurasi(service.duration_minutes)}
          </p>
        </div>
        <Button asChild size="sm" className="rounded-full">
          <Link to="/booking" search={{ layanan: service.id }}>
            Booking
          </Link>
        </Button>
      </div>
    </article>
  );
}
