import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { formatDurasi, formatRupiah } from "@/lib/format";

interface ServiceForm {
  id: string | null;
  name: string;
  category: string;
  description: string;
  duration: string;
  price: string;
}

const EMPTY: ServiceForm = {
  id: null,
  name: "",
  category: "",
  description: "",
  duration: "60",
  price: "",
};

function validate(form: ServiceForm): string | null {
  const duration = Number(form.duration);
  const price = Number(form.price);
  if (form.name.trim().length < 2) return "Isi nama layanan.";
  if (form.category.trim().length < 2) return "Isi kategori.";
  if (!Number.isInteger(duration) || duration < 5 || duration > 480)
    return "Durasi harus 5 sampai 480 menit.";
  if (form.price.trim() === "" || !Number.isInteger(price) || price < 0)
    return "Harga harus angka bulat, minimal 0.";
  return null;
}

export function ServicesPanel() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<ServiceForm | null>(null);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-services"] }),
      queryClient.invalidateQueries({ queryKey: ["services"] }),
    ]);

  const services = useQuery({
    queryKey: ["admin-services"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("services")
        .select("id, name, description, category, duration_minutes, price, is_active")
        .order("category")
        .order("name")
        .order("id");
      if (error) throw error;
      return data;
    },
  });

  const save = useMutation({
    mutationFn: async (f: ServiceForm) => {
      const values = {
        name: f.name.trim(),
        category: f.category.trim(),
        description: f.description.trim(),
        duration_minutes: Number(f.duration),
        price: Number(f.price),
      };
      const { error } = f.id
        ? await supabase.from("services").update(values).eq("id", f.id)
        : await supabase.from("services").insert(values);
      if (error) throw new Error("Gagal menyimpan layanan");
    },
    onSuccess: async () => {
      await refresh();
      setForm(null);
      toast.success("Layanan disimpan");
    },
    onError: (error) => toast.error(error.message),
  });

  const toggle = useMutation({
    mutationFn: async (input: { id: string; is_active: boolean }) => {
      const { error } = await supabase
        .from("services")
        .update({ is_active: input.is_active })
        .eq("id", input.id);
      if (error) throw new Error("Gagal mengubah layanan");
    },
    onSuccess: refresh,
    onError: (error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("services").delete().eq("id", id);
      if (error) {
        throw new Error(
          error.code === "23503"
            ? "Layanan ini sudah punya pesanan. Nonaktifkan saja agar tidak tampil."
            : "Gagal menghapus layanan",
        );
      }
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Layanan dihapus");
    },
    onError: (error) => toast.error(error.message),
  });

  const formError = form ? validate(form) : null;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-medium">Layanan</h2>
        <Button onClick={() => setForm(EMPTY)}>Tambah layanan</Button>
      </div>

      {services.isPending ? (
        <p className="mt-6 text-muted-foreground">Memuat layanan…</p>
      ) : services.isError ? (
        <p className="mt-6 text-destructive">Gagal memuat layanan.</p>
      ) : services.data.length === 0 ? (
        <p className="mt-6 text-muted-foreground">Belum ada layanan. Tambahkan yang pertama.</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {services.data.map((s) => (
            <li
              key={s.id}
              className="grid gap-4 rounded-2xl border bg-card p-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
                  {s.category}
                </p>
                <h3 className="mt-1 text-xl font-medium">{s.name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {formatRupiah(s.price)} · {formatDurasi(s.duration_minutes)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-sm">
                  <Switch
                    checked={s.is_active}
                    onCheckedChange={(checked) => toggle.mutate({ id: s.id, is_active: checked })}
                    aria-label={`Tampilkan ${s.name}`}
                  />
                  {s.is_active ? "Aktif" : "Nonaktif"}
                </label>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setForm({
                      id: s.id,
                      name: s.name,
                      category: s.category,
                      description: s.description,
                      duration: String(s.duration_minutes),
                      price: String(s.price),
                    })
                  }
                >
                  Ubah
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  disabled={remove.isPending}
                  onClick={() => {
                    if (window.confirm(`Hapus layanan "${s.name}"?`)) remove.mutate(s.id);
                  }}
                >
                  Hapus
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={form !== null} onOpenChange={(open) => !open && setForm(null)}>
        <DialogContent>
          {form ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!formError) save.mutate(form);
              }}
            >
              <DialogHeader>
                <DialogTitle>{form.id ? "Ubah layanan" : "Tambah layanan"}</DialogTitle>
                <DialogDescription>Harga dalam rupiah, durasi dalam menit.</DialogDescription>
              </DialogHeader>
              <div className="mt-4 grid gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="svc-name">Nama layanan</Label>
                  <Input
                    id="svc-name"
                    value={form.name}
                    maxLength={80}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="svc-category">Kategori</Label>
                  <Input
                    id="svc-category"
                    value={form.category}
                    maxLength={40}
                    placeholder="Rambut, Wajah, Kuku…"
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="svc-description">Deskripsi</Label>
                  <Textarea
                    id="svc-description"
                    value={form.description}
                    maxLength={300}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="svc-duration">Durasi (menit)</Label>
                    <Input
                      id="svc-duration"
                      type="number"
                      min={5}
                      max={480}
                      step={5}
                      value={form.duration}
                      onChange={(e) => setForm({ ...form, duration: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="svc-price">Harga (Rp)</Label>
                    <Input
                      id="svc-price"
                      type="number"
                      min={0}
                      step={1000}
                      value={form.price}
                      onChange={(e) => setForm({ ...form, price: e.target.value })}
                    />
                  </div>
                </div>
                {formError ? <p className="text-sm text-destructive">{formError}</p> : null}
              </div>
              <DialogFooter className="mt-6">
                <Button type="button" variant="outline" onClick={() => setForm(null)}>
                  Batal
                </Button>
                <Button type="submit" disabled={formError !== null || save.isPending}>
                  {save.isPending ? "Menyimpan…" : "Simpan"}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
