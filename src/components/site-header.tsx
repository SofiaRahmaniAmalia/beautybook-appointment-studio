import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { authQuery } from "@/lib/queries";

const linkClass =
  "rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[status=active]:bg-secondary data-[status=active]:text-secondary-foreground";

export function SiteHeader() {
  const auth = useQuery(authQuery);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur-md">
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 md:flex">
        <Link to="/" className="min-w-0 truncate font-display text-2xl font-semibold text-primary">
          BeautyBook
        </Link>
        <div className="flex shrink-0 items-center gap-2 md:order-last md:ml-auto">
          {auth.isPending ? null : auth.data ? (
            <>
              <span className="hidden max-w-48 truncate text-sm text-muted-foreground lg:inline">
                {auth.data.email}
              </span>
              <Button variant="outline" size="sm" onClick={handleSignOut}>
                Keluar
              </Button>
            </>
          ) : (
            <Button asChild size="sm">
              <Link to="/auth">Masuk</Link>
            </Button>
          )}
        </div>
        <nav
          aria-label="Menu utama"
          className="col-span-2 -mx-1 flex gap-1 overflow-x-auto md:ml-6 md:overflow-visible"
        >
          <Link to="/" className={linkClass} activeOptions={{ exact: true }}>
            Beranda
          </Link>
          <Link to="/layanan" className={linkClass}>
            Layanan
          </Link>
          <Link to="/booking" className={linkClass}>
            Booking
          </Link>
          <Link to="/riwayat" className={linkClass}>
            Riwayat
          </Link>
          {auth.data?.isAdmin ? (
            <Link to="/admin" className={linkClass}>
              Admin
            </Link>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
