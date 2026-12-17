import { createFileRoute, redirect } from "@tanstack/react-router";

import { BookingsPanel } from "@/components/admin/bookings-panel";
import { HoursPanel } from "@/components/admin/hours-panel";
import { ServicesPanel } from "@/components/admin/services-panel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";

// Page guard only: the database rules decide what an account may read or change.
export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.rpc("has_role", { _user_id: context.user.id, _role: "admin" });
    if (data !== true) throw redirect({ to: "/" });
  },
  head: () => ({
    meta: [
      { title: "Admin – BeautyBook" },
      { name: "description", content: "Kelola layanan, jadwal, dan pesanan salon." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Admin – BeautyBook" },
      { property: "og:description", content: "Kelola layanan, jadwal, dan pesanan salon." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-5xl font-medium">Admin</h1>
      <Tabs defaultValue="pesanan" className="mt-8">
        <TabsList>
          <TabsTrigger value="pesanan">Pesanan</TabsTrigger>
          <TabsTrigger value="layanan">Layanan</TabsTrigger>
          <TabsTrigger value="jadwal">Jadwal</TabsTrigger>
        </TabsList>
        <TabsContent value="pesanan" className="mt-6">
          <BookingsPanel />
        </TabsContent>
        <TabsContent value="layanan" className="mt-6">
          <ServicesPanel />
        </TabsContent>
        <TabsContent value="jadwal" className="mt-6">
          <HoursPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
