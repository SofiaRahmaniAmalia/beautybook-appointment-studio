import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { useEffect, useMemo, useState } from "react";
import { id as localeId } from "react-day-picker/locale";
import { toast } from "sonner";

import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { formatDurasi, formatRupiah, formatTanggal } from "@/lib/format";
import { hoursQuery, servicesQuery } from "@/lib/queries";
import { availableSlots, salonNow } from "@/lib/slots";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/booking")({
  validateSearch: (s: Record<string, unknown>): { layanan?: string } => {
    const v = s["layanan"];
    return typeof v === "string" && v ? { layanan: v } : {};
  },
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(servicesQuery),
      context.queryClient.ensureQueryData(hoursQuery),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Booking – BeautyBook" },
      { name: "description", content: "Pilih layanan, tanggal, dan jam untuk booking salon Anda." },
      { property: "og:title", content: "Booking – BeautyBook" },
      { property: "og:description", content: "Pilih layanan, tanggal, dan jam untuk booking salon Anda." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BookingPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const PHONE_PATTERN = /^[0-9+\-\s]{8,20}$/;

function BookingPage() {
  const { layanan } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const { data: services } = useSuspenseQuery(servicesQuery);
  const { data: hours } = useSuspenseQuery(hoursQuery);

  const [date, setDate] = useState<Date | undefined>();
  const [time, setTime] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");

  const profile = useQuery({
    queryKey: ["profile", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, phone")
        .eq("id", user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const savedName = profile.data?.full_name;
  const savedPhone = profile.data?.phone;
  useEffect(() => {
    if (savedName) setName((v) => v || savedName);
    if (savedPhone) setPhone((v) => v || savedPhone);
  }, [savedName, savedPhone]);

  const service = services.find((s) => s.id === layanan);
  const dateStr = date ? format(date, "yyyy-MM-dd") : null;
  const dayHours = date ? hours.find((h) => h.day_of_week === date.getDay()) : undefined;

  const booked = useQuery({
    queryKey: ["booked", dateStr],
    enabled: dateStr !== null,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_booked_slots", { _date: dateStr ?? "" });
      if (error) throw error;
      return data;
    },
  });

  const slots = useMemo(() => {
    if (!service || !dayHours?.is_open || !booked.data || !dateStr) return [];
    const now = salonNow();
    return availableSlots({
      open: dayHours.open_time,
      close: dayHours.close_time,
      durationMinutes: service.duration_minutes,
      booked: booked.data,
      ...(dateStr === now.date ? { notBeforeMinutes: now.minutes } : {}),
    });
  }, [service, dayHours, booked.data, dateStr]);

  const selectedTime = time && slots.includes(time) ? time : null;
  const today = salonNow().date;

  const create = useMutation({
    mutationFn: async () => {
      if (!service || !dateStr || !selectedTime) throw new Error("Lengkapi pilihan Anda");
      const { error: profileError } = await supabase.from("profiles").upsert({
        id: user.id,
        full_name: name.trim(),
        phone: phone.trim(),
        updated_at: new Date().toISOString(),
      });
      if (profileError) throw new Error("Gagal menyimpan nama dan nomor HP");
      const { error } = await supabase.from("bookings").insert({
        service_id: service.id,
        booking_date: dateStr,
        start_time: selectedTime,
        notes: notes.trim(),
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["booked"] }),
        queryClient.invalidateQueries({ queryKey: ["profile"] }),
      ]);
      toast.success("Booking berhasil dibuat");
      await navigate({ to: "/riwayat" });
    },
    onError: async (error) => {
      toast.error(error.message);
      await queryClient.invalidateQueries({ queryKey: ["booked"] });
    },
  });

  const nameOk = name.trim().length >= 2 && name.trim().length <= 100;
  const phoneOk = PHONE_PATTERN.test(phone.trim());
  const canSubmit = Boolean(service && dateStr && selectedTime && nameOk && phoneOk);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-5xl font-medium">Booking</h1>
      <p className="mt-3 text-muted-foreground">Tiga langkah: layanan, tanggal, lalu jam.</p>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-12">
          <section aria-labelledby="langkah-layanan">
            <h2 id="langkah-layanan" className="text-2xl font-medium">
              1. Pilih layanan
            </h2>
            {services.length === 0 ? (
              <p className="mt-4 text-muted-foreground">Belum ada layanan yang tersedia.</p>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {services.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={s.id === service?.id}
                    onClick={() => {
                      setTime(null);
                      void navigate({ to: ".", search: { layanan: s.id }, replace: true });
                    }}
                    className={cn(
                      "cursor-pointer rounded-xl border bg-card p-4 text-left transition-colors hover:border-primary",
                      s.id === service?.id && "border-primary bg-secondary ring-1 ring-primary",
                    )}
                  >
                    <span className="block font-semibold">{s.name}</span>
                    <span className="mt-1 block text-sm text-muted-foreground">
                      {formatRupiah(s.price)} · {formatDurasi(s.duration_minutes)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="langkah-tanggal">
            <h2 id="langkah-tanggal" className="text-2xl font-medium">
              2. Pilih tanggal
            </h2>
            <div className="mt-4 inline-block rounded-xl border bg-card p-2">
              <Calendar
                mode="single"
                locale={localeId}
                selected={date}
                onSelect={(d) => {
                  setDate(d);
                  setTime(null);
                }}
                disabled={(d) =>
                  format(d, "yyyy-MM-dd") < today ||
                  !hours.find((h) => h.day_of_week === d.getDay())?.is_open
                }
              />
            </div>
          </section>

          <section aria-labelledby="langkah-jam">
            <h2 id="langkah-jam" className="text-2xl font-medium">
              3. Pilih jam
            </h2>
            <div className="mt-4">
              {!service || !dateStr ? (
                <p className="text-muted-foreground">Pilih layanan dan tanggal terlebih dahulu.</p>
              ) : booked.isPending ? (
                <p className="text-muted-foreground">Memuat jam tersedia…</p>
              ) : booked.isError ? (
                <p className="text-destructive">Gagal memuat jam tersedia. Coba pilih tanggal lagi.</p>
              ) : slots.length === 0 ? (
                <p className="text-muted-foreground">
                  Tidak ada jam kosong pada tanggal ini. Silakan pilih tanggal lain.
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {slots.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      aria-pressed={slot === selectedTime}
                      onClick={() => setTime(slot)}
                      className={cn(
                        "cursor-pointer rounded-full border bg-card py-2 text-sm font-medium transition-colors hover:border-primary",
                        slot === selectedTime && "border-primary bg-primary text-primary-foreground",
                      )}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>

        <form
          className="h-fit rounded-2xl border bg-card p-6 shadow-soft lg:sticky lg:top-28"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSubmit) create.mutate();
          }}
        >
          <h2 className="text-2xl font-medium">Ringkasan</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Layanan</dt>
              <dd className="text-right font-medium">{service?.name ?? "–"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Tanggal</dt>
              <dd className="text-right font-medium">{dateStr ? formatTanggal(dateStr) : "–"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Jam</dt>
              <dd className="text-right font-medium">{selectedTime ?? "–"}</dd>
            </div>
            <div className="flex justify-between gap-4 border-t pt-2 text-base">
              <dt className="text-muted-foreground">Harga</dt>
              <dd className="font-semibold">{service ? formatRupiah(service.price) : "–"}</dd>
            </div>
          </dl>

          <div className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="nama">Nama</Label>
              <Input
                id="nama"
                value={name}
                maxLength={100}
                autoComplete="name"
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="hp">Nomor HP</Label>
              <Input
                id="hp"
                type="tel"
                inputMode="tel"
                value={phone}
                maxLength={20}
                autoComplete="tel"
                placeholder="08xxxxxxxxxx"
                onChange={(e) => setPhone(e.target.value)}
                aria-invalid={phone !== "" && !phoneOk}
                required
              />
              {phone !== "" && !phoneOk ? (
                <p className="text-xs text-destructive">Isi nomor HP yang benar, 8–20 angka.</p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="catatan">Catatan (opsional)</Label>
              <Textarea
                id="catatan"
                value={notes}
                maxLength={300}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          <Button
            type="submit"
            size="lg"
            className="mt-6 w-full rounded-full"
            disabled={!canSubmit || create.isPending}
          >
            {create.isPending ? "Menyimpan…" : "Konfirmasi booking"}
          </Button>
        </form>
      </div>
    </div>
  );
}
