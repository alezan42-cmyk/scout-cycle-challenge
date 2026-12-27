import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "@tanstack/react-router";
import {
  History,
  CircleUserRound,
  Trophy,
  ShieldCheck,
  LogOut,
  Bike,
  LogIn,
  HandHeart,
  MapPinned,
  X,
  ChevronRight,
  House,
  MoreHorizontal,
  CalendarClock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/useAuth";
import { cn } from "@/lib/utils";
import logoAlezanClair from "@/assets/logo-alezan-clair.png";
import logoAlezan from "@/assets/logo-alezan.png";
import { HeaderTrim } from "@/components/SeasonalDecor";
import { PwaInstallButton } from "@/components/PwaInstallButton";
import { AppTabBar } from "@/components/app/AppTabBar";
import { IS_TEST_SITE } from "@/lib/testSite";
import { APP_MAX_WIDTH, isAppMode } from "@/lib/standalone";

interface NavItem {
  to: string;
  label: string;
  /** Nom plus court pour le menu du haut sur ordinateur */
  shortLabel?: string;
  description: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  requiresAuth?: boolean;
  requiresAdmin?: boolean;
}

export function SiteHeader() {
  const { user, profile, isAdmin, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isInstalledApp, setIsInstalledApp] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // La page est pré-rendue sur « / » : on ne marque la page active qu'une fois
  // dans le navigateur, sinon « Classement » resterait surligné partout.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const currentPath = mounted ? location.pathname : null;

  // Mode « app » : installée ET écran de téléphone (sur ordinateur, on garde le site)
  useEffect(() => {
    const update = () => {
      const app = isAppMode();
      setIsInstalledApp(app);
      document.body.classList.toggle("app-standalone", app);
      document.documentElement.classList.toggle("app-standalone", app);
    };
    update();
    const mq = window.matchMedia(`(max-width: ${APP_MAX_WIDTH}px)`);
    mq.addEventListener("change", update);
    return () => {
      mq.removeEventListener("change", update);
      document.body.classList.remove("app-standalone");
    };
  }, []);

  // Close mobile menu whenever navigating
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [mobileMenuOpen]);

  const handleSignOut = async () => {
    setMobileMenuOpen(false);
    await signOut();
    navigate({ to: "/" });
  };

  const navItems: NavItem[] = [
    {
      to: "/",
      label: "Accueil",
      description: "Classement hebdomadaire des patrouilles et des scouts",
      icon: Trophy,
    },
    {
      to: "/timeline",
      label: "Timeline",
      description: "Historique et grands événements de l'ALEZAN 42",
      icon: History,
    },
    {
      to: "/carte",
      label: "Carte",
      description: "Carte interactive des zones roulées et courues (-200m protégés)",
      icon: MapPinned,
      requiresAuth: true,
    },
    {
      to: "/sorties-prevues",
      label: "Sorties prévues",
      shortLabel: "Sorties",
      description: "Proposer une sortie de groupe et s'inscrire",
      icon: CalendarClock,
      requiresAuth: true,
    },
    {
      to: "/solidarite",
      label: "Solidarité",
      description: "Actions solidaires et kilomètres partagés",
      icon: HandHeart,
    },
    {
      to: "/mes-km",
      label: "Mes km",
      description: "Enregistrer une sortie vélo ou course à pied",
      icon: Bike,
    },
    {
      to: "/profil",
      label: "Profil",
      description: "Mon profil scout, totem, qualificatif et patrouille",
      icon: CircleUserRound,
      requiresAuth: true,
    },
    {
      to: "/admin",
      label: "Admin",
      description: "Panneau de modération et gestion du staff",
      icon: ShieldCheck,
      requiresAdmin: true,
    },
  ];

  const visibleItems = navItems.filter((item) => {
    if (item.requiresAdmin && !isAdmin) return false;
    if (item.requiresAuth && !user) return false;
    return true;
  });

  const mobileItems = user
    ? visibleItems.filter((item) => ["/", "/mes-km", "/carte", "/profil"].includes(item.to))
    : visibleItems.filter((item) => ["/", "/timeline", "/solidarite"].includes(item.to));
  const mobileItemIcons: Record<string, React.ComponentType<{ className?: string }>> = {
    "/": House,
    "/mes-km": Bike,
    "/carte": MapPinned,
    "/profil": CircleUserRound,
    "/timeline": History,
    "/solidarite": HandHeart,
  };

  return (
    <>
      {IS_TEST_SITE && (
        <p className="bg-amber-300 px-4 py-2 text-center text-sm font-semibold text-amber-950">
          Version de test : tu peux tout essayer, rien n’est enregistré.
        </p>
      )}
      <header
        className={cn(
          "site-header sticky top-0 z-50 w-full bg-[color-mix(in_oklab,var(--header)_88%,transparent)] text-foreground backdrop-blur-xl backdrop-saturate-150",
          isInstalledApp && "app-shell-header-hidden",
        )}
      >
        <HeaderTrim />
        {/* Main Bar */}
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-2 sm:px-4 sm:py-3">
          {/* Brand Logo & by Aquila */}
          <Link
            to="/"
            onClick={() => {
              setMobileMenuOpen(false);
            }}
            className="flex items-center gap-2.5 group shrink-0"
          >
            <span className="grid h-9 w-12 sm:h-10 sm:w-14 place-items-center transition-transform group-hover:scale-105">
              <img
                src={logoAlezan}
                alt="Logo Alezan 42 Cycling Team"
                className="h-full w-full object-contain dark:hidden"
              />
              <img
                src={logoAlezanClair}
                alt="Logo Alezan 42 Cycling Team"
                className="hidden h-full w-full object-contain dark:block"
              />
            </span>
            <div>
              <span className="font-display text-base font-black leading-tight text-foreground sm:text-lg">
                ALEZAN-42
              </span>
              <p className="text-xs font-medium leading-none text-muted-foreground">by Aquila 🦅</p>
            </div>
          </Link>

          {/* ============================================================== */}
          {/* NAVIGATION ORDINATEUR : icône + nom sur grand écran, nom déplié au survol sur tablette */}
          {/* ============================================================== */}
          <nav className="ml-auto hidden md:flex items-center gap-2">
            <div className="flex items-center gap-0.5">
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const isActive = currentPath === item.to;

                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    title={item.label}
                    aria-label={item.label}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "group relative flex h-10 items-center rounded-full px-3 text-[15px] font-semibold transition-all duration-300 xl:px-2.5",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isActive
                        ? "bg-primary/12 text-foreground [&_svg]:text-primary"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <Icon
                      className="h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover:scale-110"
                      strokeWidth={1.75}
                    />
                    {/* Grand écran : nom toujours visible. Tablette : il se déplie au survol ou au focus */}
                    <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-300 ease-out group-hover:max-w-[120px] group-hover:pl-2 group-hover:opacity-100 group-focus-visible:max-w-[120px] group-focus-visible:pl-2 group-focus-visible:opacity-100 xl:max-w-[120px] xl:pl-1.5 xl:opacity-100 xl:group-hover:pl-1.5">
                      {item.shortLabel ?? item.label}
                    </span>
                  </Link>
                );
              })}
            </div>

            {/* Desktop Auth Button */}
            <div className="ml-1 pl-1 border-l border-border">
              {user ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleSignOut}
                  title="Déconnexion"
                  aria-label="Déconnexion"
                  className="group h-10 gap-0 rounded-full px-3 text-muted-foreground transition-all hover:bg-destructive/10 hover:text-destructive"
                >
                  <LogOut
                    className="h-[18px] w-[18px] shrink-0 transition-transform group-hover:scale-110"
                    strokeWidth={1.75}
                  />
                  <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-300 ease-out group-hover:max-w-[120px] group-hover:pl-2 group-hover:opacity-100">
                    Déconnexion
                  </span>
                </Button>
              ) : (
                <Button
                  size="sm"
                  asChild
                  className="h-10 rounded-full bg-primary px-5 text-[15px] font-bold text-primary-foreground hover:bg-primary/90"
                >
                  <Link to="/auth" className="flex items-center gap-1.5">
                    <LogIn className="h-4 w-4" />
                    <span>Connexion</span>
                  </Link>
                </Button>
              )}
            </div>
          </nav>

          <PwaInstallButton />

          {/* ============================================================== */}
          {/* MOBILE HAMBURGER BUTTON (< md) */}
          {/* ============================================================== */}
          <div className="md:hidden flex items-center">
            {user && profile?.totem && (
              <span className="max-w-20 truncate rounded-full bg-muted px-3 py-1.5 text-sm font-semibold text-foreground">
                {profile.totem}
              </span>
            )}
          </div>
        </div>
      </header>

      {isInstalledApp ? (
        <AppTabBar />
      ) : (
        <nav aria-label="Navigation principale" className="mobile-tabbar md:hidden">
          {mobileItems.map((item) => {
            const Icon = mobileItemIcons[item.to] || item.icon;
            const active =
              location.pathname === item.to ||
              (item.to !== "/" && location.pathname.startsWith(`${item.to}/`));
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                className={cn("mobile-tab", active && "mobile-tab-active")}
                onClick={() => setMobileMenuOpen(false)}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.3 : 1.8} />
                <span>{item.to === "/mes-km" ? "Mes km" : item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            className={cn("mobile-tab", mobileMenuOpen && "mobile-tab-active")}
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-more-menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <MoreHorizontal className="h-5 w-5" />}
            <span>Plus</span>
          </button>
        </nav>
      )}

      {!isInstalledApp && mobileMenuOpen && (
        <>
          <button
            className="mobile-menu-backdrop md:hidden"
            aria-label="Fermer le menu"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div
            id="mobile-more-menu"
            className="mobile-menu-sheet md:hidden"
            role="region"
            aria-label="Autres pages"
          >
            {user && (
              <div className="border-b border-border px-4 py-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/12 text-sm">
                      ⚜️
                    </span>
                    <div>
                      <p className="text-base font-bold text-foreground">
                        {profile?.totem || profile?.full_name || user.email}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {profile?.patrol_name || "Membre connecté"}
                      </p>
                    </div>
                  </div>
                  {isAdmin && (
                    <span className="rounded-full bg-primary/12 px-2.5 py-0.5 text-xs font-bold text-primary">
                      Admin
                    </span>
                  )}
                </div>
              </div>
            )}
            <div className="max-h-[55vh] overflow-y-auto p-3 space-y-1">
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center justify-between rounded-xl p-2.5 transition-all",
                      isActive
                        ? "bg-muted text-foreground font-bold"
                        : "text-foreground hover:bg-muted",
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          "grid h-9 w-9 shrink-0 place-items-center rounded-xl",
                          isActive
                            ? "bg-primary text-primary-foreground"
                            : "bg-primary/12 text-primary",
                        )}
                      >
                        <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                      </span>
                      <div>
                        <p className="text-base font-semibold leading-tight">{item.label}</p>
                        <p className="text-sm text-muted-foreground leading-snug mt-0.5">
                          {item.description}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </Link>
                );
              })}
              <div className="pt-2 mt-2 border-t border-border">
                {user ? (
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex w-full items-center justify-between rounded-xl p-2.5 text-destructive hover:bg-destructive/10 transition-colors"
                  >
                    <span className="flex items-center gap-3">
                      <LogOut className="h-4 w-4" />
                      <span className="text-sm font-bold">Se déconnecter</span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-destructive/60" />
                  </button>
                ) : (
                  <Link
                    to="/auth"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary p-3 font-bold text-primary-foreground shadow-md hover:bg-primary/90 transition-colors"
                  >
                    <LogIn className="h-4 w-4" />
                    <span>Se connecter à mon compte</span>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
