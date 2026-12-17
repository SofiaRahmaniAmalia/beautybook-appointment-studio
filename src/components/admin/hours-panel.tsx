import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { DAY_NAMES, formatJam } from "@/lib/format";

interface HourRow {
  day_of_week: number;
  is_open: boolean;
  open_time: string;
  close_time: string;
}

export function HoursPanel() {
  const hours = useQuery({
    queryKey: ["admin-hours"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("business_hours")
        .select("day_of_week, is_open, open_time, close_time")
        .order("day_of_week");
      if (error) throw error;
      return data;
    },
  });

  return (
    <div>
      <h2 className="text-2xl font-medium">Jadwal buka</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Klien hanya bisa booking pada hari dan jam yang dibuka di sini.
      </p>
      {hours.isPending ? (
        <p className="mt-6 text-muted-foreground">Memuat jadwal…</p>
      ) : hours.isError ? (
        <p className="mt-6 text-destructive">Gagal memuat jadwal.</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {hours.data.map((h) => (
            <HourEditor key={h.day_of_week} initial={h} />
          ))}
        </ul>
      )}
    </div>
  );
}

function HourEditor({ initial }: { initial: HourRow }) {
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(initial.is_open);
  const [open, setOpen] = useState(formatJam(initial.open_time));
  const [close, setClose] = useState(formatJam(initial.close_time));
  const day = DAY_NAMES[initial.day_of_week] ?? "";
  const valid = open !== "" && close !== "" && close > open;
  const changed =
    isOpen !== initial.is_open ||
    open !== formatJam(initial.open_time) ||
    close !== formatJam(initial.close_time);

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("business_hours")
        .update({ is_open: isOpen, open_time: open, close_time: close })
        .eq("day_of_week", initial.day_of_week);
      if (error) throw new Error("Gagal menyimpan jadwal");
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-hours"] }),
        queryClient.invalidateQueries({ queryKey: ["hours"] }),
      ]);
      toast.success(`Jadwal ${day} disimpan`);
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <li className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-[8rem_auto_minmax(0,1fr)_auto] sm:items-center">
      <p className="font-display text-xl">{day}</p>
      <label className="flex items-center gap-2 text-sm">
        <Switch checked={isOpen} onCheckedChange={setIsOpen} aria-label={`${day} buka`} />
        {isOpen ? "Buka" : "Tutup"}
      </label>
      <div className="flex items-center gap-2">
        <Input
          type="time"
          value={open}
          disabled={!isOpen}
          onChange={(e) => setOpen(e.target.value)}
          aria-label={`Jam buka ${day}`}
          className="w-32"
        />
        <span aria-hidden="true">–</span>
        <Input
          type="time"
          value={close}
          disabled={!isOpen}
          onChange={(e) => setClose(e.target.value)}
          aria-label={`Jam tutup ${day}`}
          className="w-32"
        />
        {!valid ? <p className="text-xs text-destructive">Jam tutup harus setelah jam buka.</p> : null}
      </div>
      <Button size="sm" disabled={!changed || !valid || save.isPending} onClick={() => save.mutate()}>
        Simpan
      </Button>
    </li>
  );
}
