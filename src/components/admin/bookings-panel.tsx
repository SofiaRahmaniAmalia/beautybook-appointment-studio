import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { StatusBadge } from "@/components/status-badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import {
  STATUS_LABELS,
  STATUS_ORDER,
  formatJam,
  formatRupiah,
  formatTanggal,
  type BookingStatus,
} from "@/lib/format";

type Filter = BookingStatus | "all";

const isStatus = (v: string): v is BookingStatus => STATUS_ORDER.some((s) => s === v);

export function BookingsPanel() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<Filter>("all");

  const bookings = useQuery({
    queryKey: ["bookings", "admin", filter],
    queryFn: async () => {
      let query = supabase
        .from("bookings")
        .select(
          "id, booking_date, start_time, end_time, price, status, notes, services(name), profiles(full_name, phone)",
        );
      if (filter !== "all") query = query.eq("status", filter);
      const { data, error } = await query
        .order("booking_date", { ascending: false })
        .order("start_time", { ascending: false })
        .order("id")
        .limit(200);
      if (error) throw error;
      return data;
    },
  });

  const setStatus = useMutation({
    mutationFn: async (input: { id: string; status: BookingStatus }) => {
      const { error } = await supabase
        .from("bookings")
        .update({ status: input.status })
        .eq("id", input.id);
      if (error) throw new Error("Gagal mengubah status pesanan");
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["booked"] }),
      ]);
      toast.success("Status pesanan diperbarui");
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-medium">Pesanan</h2>
        <Select value={filter} onValueChange={(v) => setFilter(isStatus(v) ? v : "all")}>
          <SelectTrigger className="w-56" aria-label="Saring status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua status</SelectItem>
            {STATUS_ORDER.map((s) => (
              <SelectItem key={s} value={s}>
                {STATUS_LABELS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {bookings.isPending ? (
        <p className="mt-6 text-muted-foreground">Memuat pesanan…</p>
      ) : bookings.isError ? (
        <p className="mt-6 text-destructive">Gagal memuat pesanan.</p>
      ) : bookings.data.length === 0 ? (
        <p className="mt-6 text-muted-foreground">Belum ada pesanan.</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {bookings.data.map((b) => (
            <li
              key={b.id}
              className="grid gap-4 rounded-2xl border bg-card p-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xl font-medium">{b.services?.name ?? "Layanan"}</h3>
                  <StatusBadge status={b.status} />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {formatTanggal(b.booking_date)} · {formatJam(b.start_time)}–{formatJam(b.end_time)} ·{" "}
                  {formatRupiah(b.price)}
                </p>
                <p className="mt-2 text-sm">
                  <span className="font-semibold">{b.profiles?.full_name || "Tanpa nama"}</span>
                  {b.profiles?.phone ? (
                    <>
                      {" · "}
                      <a href={`tel:${b.profiles.phone}`} className="text-primary underline-offset-4 hover:underline">
                        {b.profiles.phone}
                      </a>
                    </>
                  ) : null}
                </p>
                {b.notes ? <p className="mt-1 text-sm text-muted-foreground">Catatan: {b.notes}</p> : null}
              </div>
              <Select
                value={b.status}
                disabled={setStatus.isPending}
                onValueChange={(v) => {
                  if (isStatus(v) && v !== b.status) setStatus.mutate({ id: b.id, status: v });
                }}
              >
                <SelectTrigger className="w-full md:w-52" aria-label="Ubah status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_ORDER.map((s) => (
                    <SelectItem key={s} value={s}>
                      {STATUS_LABELS[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
