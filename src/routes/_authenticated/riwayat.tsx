import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";

import { StatusBadge } from "@/components/status-badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { formatJam, formatRupiah, formatTanggal } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/riwayat")({
  head: () => ({
    meta: [
      { title: "Riwayat Booking – BeautyBook" },
      { name: "description", content: "Lihat dan kelola semua booking salon Anda." },
      { property: "og:title", content: "Riwayat Booking – BeautyBook" },
      { property: "og:description", content: "Lihat dan kelola semua booking salon Anda." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RiwayatPage,
});

function RiwayatPage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();

  const bookings = useQuery({
    queryKey: ["bookings", "mine", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bookings")
        .select("id, booking_date, start_time, end_time, price, status, notes, services(name)")
        .eq("user_id", user.id)
        .order("booking_date", { ascending: false })
        .order("start_time", { ascending: false })
        .order("id")
        .limit(100);
      if (error) throw error;
      return data;
    },
  });

  const cancel = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("cancel_booking", { _id: id });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["booked"] }),
      ]);
      toast.success("Booking dibatalkan");
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-5xl font-medium">Riwayat Booking</h1>

      {bookings.isPending ? (
        <p className="mt-8 text-muted-foreground">Memuat riwayat…</p>
      ) : bookings.isError ? (
        <div className="mt-8">
          <p className="text-destructive">Gagal memuat riwayat booking.</p>
          <Button variant="outline" className="mt-3" onClick={() => bookings.refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : bookings.data.length === 0 ? (
        <div className="mt-8 rounded-2xl border bg-card p-8 text-center">
          <p className="text-muted-foreground">Anda belum punya booking.</p>
          <Button asChild className="mt-4 rounded-full">
            <Link to="/booking">Buat booking pertama</Link>
          </Button>
        </div>
      ) : (
        <ul className="mt-8 space-y-4">
          {bookings.data.map((b) => (
            <li key={b.id} className="rounded-2xl border bg-card p-5">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-xl font-medium">{b.services?.name ?? "Layanan"}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {formatTanggal(b.booking_date)} · {formatJam(b.start_time)}–{formatJam(b.end_time)}
                  </p>
                  <p className="mt-1 text-sm font-semibold">{formatRupiah(b.price)}</p>
                  {b.notes ? (
                    <p className="mt-2 text-sm text-muted-foreground">Catatan: {b.notes}</p>
                  ) : null}
                </div>
                <StatusBadge status={b.status} />
              </div>
              {b.status === "pending" || b.status === "confirmed" ? (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" size="sm" className="mt-4">
                      Batalkan
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Batalkan booking ini?</AlertDialogTitle>
                      <AlertDialogDescription>
                        {b.services?.name ?? "Layanan"}, {formatTanggal(b.booking_date)} pukul{" "}
                        {formatJam(b.start_time)}. Jam ini akan dibuka lagi untuk klien lain.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Tidak jadi</AlertDialogCancel>
                      <AlertDialogAction onClick={() => cancel.mutate(b.id)}>
                        Ya, batalkan
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
