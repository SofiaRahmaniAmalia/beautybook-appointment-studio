import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable";
import { authQuery } from "@/lib/queries";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Masuk – BeautyBook" },
      { name: "description", content: "Masuk ke BeautyBook untuk memesan layanan salon." },
      { property: "og:title", content: "Masuk – BeautyBook" },
      { property: "og:description", content: "Masuk ke BeautyBook untuk memesan layanan salon." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

type Provider = "google" | "lovable";

function AuthPage() {
  const auth = useQuery(authQuery);
  const navigate = useNavigate();
  const [busy, setBusy] = useState<Provider | null>(null);
  const signedIn = Boolean(auth.data);

  // Leave the sign-in page as soon as a session exists (already signed in, or just signed in).
  useEffect(() => {
    if (signedIn) void navigate({ to: "/booking", replace: true });
  }, [signedIn, navigate]);

  async function signIn(provider: Provider) {
    setBusy(provider);
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      toast.error("Gagal masuk. Silakan coba lagi.");
      setBusy(null);
      return;
    }
    if (!result.redirected) setBusy(null);
  }

  return (
    <div className="mx-auto flex max-w-sm flex-col px-4 py-20">
      <h1 className="text-center text-4xl font-medium">Masuk</h1>
      <p className="mt-3 text-center text-sm text-muted-foreground">
        Masuk untuk memesan layanan dan melihat riwayat booking Anda.
      </p>
      <div className="mt-8 grid gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={busy !== null}
          onClick={() => signIn("google")}
          className="h-11 w-full gap-[10px] border-google-border bg-google-surface px-3 font-google text-sm leading-5 font-medium text-google-text hover:bg-google-surface hover:text-google-text [&_svg]:size-[18px]"
        >
          <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
            />
          </svg>
          Lanjutkan dengan Google
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy !== null}
          onClick={() => signIn("lovable")}
          className="h-11 w-full gap-[10px] px-3 [&_svg]:size-[18px]"
        >
          <LovableMark />
          Lanjutkan dengan Lovable
        </Button>
      </div>
    </div>
  );
}
