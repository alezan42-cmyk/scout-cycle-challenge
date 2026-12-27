import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import { getAlezanQuote, type AlezanContext } from "@/lib/alezanQuotes";
import { useSeasonalTheme } from "@/context/SeasonalThemeContext";
import { useAuth } from "@/lib/useAuth";
import { supabase } from "@/integrations/supabase/client";

import alezanClassique from "@/assets/Perso/Alezan_Classique.png";
import alezanHalloween from "@/assets/Perso/Alezan_Halloween.png";
import alezanNoel from "@/assets/Perso/Alezan_Noel.png";
import alezanStValentin from "@/assets/Perso/Alezan_St_Valentin.png";
import alezanAnniversaire from "@/assets/Perso/Alezan_Anniversaire.png";
import alezanEte from "@/assets/Perso/Alezan_Ete.png";

interface Birthday {
  user_id: string;
  display_name: string;
  days_until: number;
}

const PAGE_CONTEXT: Record<string, AlezanContext> = {
  "/": "home",
  "/mes-km": "ride",
  "/timeline": "timeline",
  "/solidarite": "solidarity",
  "/profil": "profile",
  "/carte": "map",
  "/admin": "admin",
  "/auth": "welcome",
};

interface AlezanMascotProps {
  context?: AlezanContext;
  /** « hero » : grande Alezouille posée dans l'en-tête de l'accueil, au lieu de flotter */
  variant?: "floating" | "hero";
}

/** Alezouille accueille les scouts avec un message lié à la page. */
export function AlezanMascot({ context, variant = "floating" }: AlezanMascotProps) {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { theme: currentTheme } = useSeasonalTheme();
  const pageContext = context ?? PAGE_CONTEXT[pathname] ?? "general";
  // Téléphone : Alezouille est une pastille ; on touche pour lire son message
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent | KeyboardEvent) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === "Escape"
          : !rootRef.current?.contains(event.target as Node)
      )
        setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  const quote = useMemo(() => getAlezanQuote(pageContext), [pageContext]);
  const { data: birthdays = [] } = useQuery<Birthday[]>({
    queryKey: ["birthdays", user?.id],
    enabled: !!user?.id,
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("upcoming_birthdays", { _days: 7 });
      if (error) return [];
      return (data as Birthday[] | null) ?? [];
    },
  });
  const birthdayCelebrants = birthdays.filter((birthday) => birthday.days_until === 0);
  const birthdayMode = birthdayCelebrants.length > 0 || currentTheme === "anniversaire";
  const birthdayGreeting =
    birthdayCelebrants.length > 0
      ? birthdayCelebrants.some((birthday) => birthday.user_id === user?.id)
        ? "Joyeux anniversaire à toi et à la troupe ! 🎉"
        : `Aujourd’hui, on fête ${birthdayCelebrants.map((birthday) => birthday.display_name).join(", ")} ! 🎉`
      : birthdayMode
        ? "Joyeux anniversaire au staff de la troupe ! 🎉"
        : quote;

  const currentImage = birthdayMode
    ? alezanAnniversaire
    : currentTheme === "ete"
      ? alezanEte
      : currentTheme === "halloween"
        ? alezanHalloween
        : currentTheme === "noel"
          ? alezanNoel
          : currentTheme === "valentin"
            ? alezanStValentin
            : alezanClassique;

  // Sur l'accueil du site, Alezouille est dans l'en-tête : pas de deuxième exemplaire
  if (variant === "floating" && pathname === "/") return null;

  if (variant === "hero") {
    return (
      <aside
        aria-label="Le message d'Alezouille"
        className="flex items-end justify-end gap-3 lg:flex-col lg:items-center lg:gap-4"
      >
        <p
          role="status"
          className="relative mb-12 max-w-[17rem] rounded-3xl bg-card px-4 py-3 text-[15px] font-medium leading-snug text-card-foreground shadow-lg after:absolute after:-right-1.5 after:bottom-5 after:h-4 after:w-4 after:rotate-45 after:rounded-[3px] after:bg-card lg:mb-0 lg:px-5 lg:py-4 lg:text-base lg:after:-bottom-1.5 lg:after:left-1/2 lg:after:right-auto"
        >
          {birthdayGreeting}
        </p>
        <img
          src={currentImage}
          alt="Alezouille, le compagnon de route de la troupe"
          className={
            birthdayMode
              ? "h-28 w-40 shrink-0 object-contain lg:h-52 lg:w-80"
              : "h-36 w-32 shrink-0 object-contain object-bottom lg:h-64 lg:w-64"
          }
        />
      </aside>
    );
  }

  return (
    <aside
      ref={rootRef}
      aria-label="Le message d'Alezouille"
      className="mobile-mascot pointer-events-none fixed bottom-4 right-3 z-40 flex max-w-[calc(100vw-1.5rem)] items-end gap-2 sm:bottom-6 sm:right-6 sm:gap-3"
    >
      <div
        id="alezouille-message"
        data-open={open ? "true" : undefined}
        className={`mobile-mascot-bubble relative mb-6 ${birthdayMode ? "max-w-[min(8rem,calc(100vw-12rem))] sm:max-w-[min(13rem,calc(100vw-13rem))]" : "max-w-[min(13rem,calc(100vw-9rem))]"} rounded-2xl border border-border/80 bg-card/95 px-3 py-2.5 shadow-lg shadow-black/10 backdrop-blur-sm after:absolute after:-right-1.5 after:bottom-4 after:h-3 after:w-3 after:rotate-45 after:border-r after:border-t after:border-border/80 after:bg-card`}
      >
        <p className="mb-0.5 text-[9px] font-black uppercase tracking-[0.14em] text-primary">
          {birthdayMode ? "Mode anniversaire" : "Alezouille te glisse un message"}
        </p>
        <p
          role="status"
          className="text-[11px] font-medium leading-snug text-foreground sm:text-xs"
        >
          {birthdayGreeting}
        </p>
      </div>
      <button
        type="button"
        className="mobile-mascot-toggle relative shrink-0 cursor-default rounded-full border-0 bg-transparent p-0"
        aria-label={open ? "Fermer le message d'Alezouille" : "Lire le message d'Alezouille"}
        aria-expanded={open}
        aria-controls="alezouille-message"
        onClick={() => {
          setOpen((value) => !value);
          setSeen(true);
        }}
      >
        {!seen && <span className="mobile-mascot-dot" aria-hidden="true" />}
        <img
          src={currentImage}
          alt="Alezouille, le compagnon de route de la troupe"
          className={
            birthdayMode
              ? "h-20 w-36 shrink-0 object-contain drop-shadow-md sm:h-28 sm:w-52"
              : currentTheme === "ete"
                ? "h-28 w-28 shrink-0 object-cover object-center drop-shadow-md sm:h-36 sm:w-36"
                : "h-28 w-28 shrink-0 object-contain drop-shadow-md sm:h-36 sm:w-36"
          }
        />
      </button>
    </aside>
  );
}
