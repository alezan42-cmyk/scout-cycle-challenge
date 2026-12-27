import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  Trophy,
  Flame,
  Tent,
  Bike,
  Crown,
  Medal,
  Users,
  ChevronRight,
  TrendingUp,
  Sparkles,
  Award,
  Filter,
  LogIn,
  BarChart3,
  Compass,
  Search,
  Footprints,
  Clock,
  PersonStanding,
  ExternalLink,
} from "lucide-react";
import hero from "@/assets/hero.jpg";
import { CountdownBanner } from "@/components/CountdownBanner";
import { PatrolDailyContributionChart } from "@/components/PatrolDailyContributionChart";
import { RecentActivityFeed } from "@/components/RecentActivityFeed";
import { CollectiveRouteMap } from "@/components/CollectiveRouteMap";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { weekRange, monthRange, useAuth } from "@/lib/useAuth";
import { isAppMode } from "@/lib/standalone";
import {
  db,
  type Patrol,
  getActivitySport,
  type ActivitySport,
  getPatrolEmblem,
  SPORT_INFO,
} from "@/lib/database";
import { SportIcon, SPORT_COLORS } from "@/components/SportIcon";
import { cn } from "@/lib/utils";
import {
  isStaffPatrol,
  matchesCategory,
  TROOP_STAFF_PATROL_NAME,
  isTroopStaffPatrol,
} from "@/lib/categories";
import { computeJerseys, yellowJerseyIneligibleIds } from "@/lib/jerseys";
import { JerseysPanel } from "@/components/JerseysPanel";
import { ScoutSportifCard } from "@/components/ScoutSportifCard";
import { PelotonPanel } from "@/components/PelotonPanel";
import { CumulativeDistanceBadges, NearestDistanceTrophy } from "@/components/DistanceTrophies";
import { ChallengesBanner, ChallengesPanel } from "@/components/ChallengesPanel";
import { ExpeditionGoal } from "@/components/ExpeditionGoal";
import { AlezanMascot } from "@/components/AlezanMascot";
import { BirthdayBanner } from "@/components/BirthdayBanner";
import { useSeasonalTheme } from "@/context/SeasonalThemeContext";
import { computePeloton, type PelotonUserScore } from "@/lib/peloton";
import type { DistanceActivity } from "@/lib/distanceTrophies";
import { WeeklyStreakCard } from "@/components/WeeklyStreakCard";
import { RankingStoryExport } from "@/components/RankingStoryExport";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface LeaderboardItem {
  user_id: string;
  display_name: string;
  totem?: string | null;
  quali?: string | null;
  full_name?: string | null;
  patrol_id: string;
  patrol_name: string;
  category: string;
  km: number;
  dplus: number;
  distanceTotals: Record<ActivitySport, number>;
  scout_year?: number | null;
  is_chef?: boolean;
  peloton?: PelotonUserScore | undefined;
}

interface RankedActivity {
  user_id: string;
  km: number;
  elevation_m?: number | null;
  ride_date: string;
  note?: string | null;
  group_ride_id?: string | null;
}

interface SelectedLeaderboardEntry {
  title: string;
  userIds: string[];
}

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "ALEZAN 42 — Le défi vélo des patrouilles" },
      {
        name: "description",
        content:
          "Classement hebdomadaire des kilomètres à vélo entre patrouilles scoutes de l'ALEZAN 42.",
      },
      { property: "og:title", content: "ALEZAN 42 — Le défi vélo des patrouilles" },
      { property: "og:description", content: "Quelle patrouille roulera le plus cette semaine ?" },
    ],
    // Adresse officielle (le site répond aussi sur alezan42-cycling.pages.dev)
    links: [{ rel: "canonical", href: "https://alezan42-cycling.lesscoutsdemoustier.be/" }],
  }),
  component: Index,
});

type Period = "week" | "last" | "month" | "lastMonth" | "all";

const PERIOD_LABELS: Record<Period, string> = {
  week: "Cette semaine",
  last: "Semaine passée",
  month: "Ce mois",
  lastMonth: "Mois passé",
  all: "Depuis le début",
};
/** « Depuis le début » est le choix par défaut : il vient en premier. */
const PERIOD_ORDER: Period[] = ["all", "week", "last", "month", "lastMonth"];
type GenderCat = "all" | "homme" | "femme";
type ScoutYearFilter = "all" | "scouts" | "1" | "2" | "3" | "4" | "chef";
type SportMode = "velo" | "course" | "marche" | "all";

/** Icône du mode de classement (Tous = vélo). */
function ModeIcon({
  mode,
  className,
  colored,
}: {
  mode: SportMode;
  className?: string;
  colored?: boolean;
}) {
  const sport = mode === "all" ? "velo" : mode;
  return <SportIcon sport={sport} className={cn(className, colored && SPORT_COLORS[sport].text)} />;
}

function FilterPill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "min-h-11 shrink-0 whitespace-nowrap rounded-full border px-4 text-[15px] font-semibold transition-colors",
        active
          ? "border-foreground bg-foreground text-background"
          : "border-border bg-card text-foreground hover:border-primary",
      )}
    >
      {children}
    </button>
  );
}

function SectionTitle({
  id,
  title,
  hint,
  children,
}: {
  id: string;
  title: string;
  hint?: string | undefined;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 id={id} className="site-section-title font-display font-extrabold">
          {title}
        </h2>
        {hint && <p className="mt-1 text-[15px] text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function StatItem({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string | undefined;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words font-display text-xl font-extrabold leading-tight tabular-nums tracking-[-0.01em] sm:text-2xl">
        {value}
      </dd>
      {detail && <dd className="mt-0.5 text-sm text-muted-foreground">{detail}</dd>}
    </div>
  );
}

/** Nombre de scouts affichés avant « Voir tout le classement ». */
const SCOUTS_PREVIEW = 10;

const formatKm = (km: number) =>
  km.toLocaleString("fr-BE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function Index() {
  const { user, profile, isAdmin } = useAuth();
  const navigate = useNavigate();
  const { background: themeBackground } = useSeasonalTheme();
  // Application installée sur téléphone : l'accueil est l'écran /app (le site n'est pas concerné)
  useEffect(() => {
    if (isAppMode()) void navigate({ to: "/app", replace: true });
  }, [navigate]);
  const [sportMode, setSportMode] = useState<SportMode>("all");
  const [period, setPeriod] = useState<Period>("all");
  const [cat, setCat] = useState<GenderCat>("all");
  const [scoutYear, setScoutYear] = useState<ScoutYearFilter>("all");
  const [view, setView] = useState<
    "patrols" | "scouts" | "peloton" | "map" | "chart" | "challenges"
  >("patrols");
  const [scoutSearch, setScoutSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [showAllScouts, setShowAllScouts] = useState(false);
  const [pendingKm, setPendingKm] = useState(0);
  const [selectedEntry, setSelectedEntry] = useState<SelectedLeaderboardEntry | null>(null);

  const { data: myApprovedActivities = [] } = useQuery<
    Array<DistanceActivity & { ride_date: string }>
  >({
    queryKey: ["my-approved-activities-for-trophies", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("activities_public")
        .select("km,note,status,ride_date")
        .eq("user_id", user!.id)
        .eq("status", "approved");
      if (error) throw error;
      return (data || []) as unknown as Array<DistanceActivity & { ride_date: string }>;
    },
  });

  const { data: globalActivityCount = 0 } = useQuery<number>({
    queryKey: ["global-approved-activity-count"],
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("activities_public")
        .select("id", { count: "exact", head: true })
        .eq("status", "approved");
      if (error) throw error;
      return count ?? 0;
    },
  });

  const currentWeek = weekRange(0);
  const { data: myWeekKm = 0 } = useQuery<number>({
    queryKey: ["my-approved-week-km", user?.id, currentWeek.from, currentWeek.to],
    enabled: !!user?.id,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("activities_public")
        .select("km")
        .eq("user_id", user!.id)
        .eq("status", "approved")
        .gte("ride_date", currentWeek.from)
        .lte("ride_date", currentWeek.to);
      if (error) throw error;
      return (data ?? []).reduce((sum, activity) => sum + Number(activity.km || 0), 0);
    },
  });

  const { data: troopTotalKm = 0 } = useQuery<number>({
    queryKey: ["troop-approved-km-all-time"],
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("activities_public")
        .select("km")
        .eq("status", "approved");
      if (error) throw error;
      return (data ?? []).reduce((sum, activity) => sum + Number(activity.km || 0), 0);
    },
  });

  const range =
    period === "week"
      ? weekRange(0)
      : period === "last"
        ? weekRange(-1)
        : period === "month"
          ? monthRange(0)
          : period === "lastMonth"
            ? monthRange(-1)
            : null;

  const {
    data: leaderboardData,
    isLoading: isLeaderboardLoading,
    isError: isLeaderboardError,
  } = useQuery<LeaderboardItem[]>({
    queryKey: ["leaderboard", period, sportMode],
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      // Direct aggregation from real Supabase profiles and activities with sport filtering
      try {
        const { data: realProfiles, error: profilesError } = await supabase
          .from("profiles_public")
          .select(
            "id, full_name, totem, quali, patrol_id, is_admin, scout_year, patrols(id, name, category)",
          );

        const { data: realActs, error: activitiesError } = await supabase
          .from("activities_public")
          .select("user_id, km, elevation_m, ride_date, status, note, group_ride_id");

        if (profilesError) throw profilesError;
        if (activitiesError) throw activitiesError;

        type ProfileWithPatrol = {
          id: string;
          full_name?: string | null;
          totem?: string | null;
          quali?: string | null;
          patrol_id?: string | null;
          is_admin?: boolean | null;
          scout_year?: number | null;
          patrols?: { id: string; name: string; category: string } | null;
        };
        type ActItem = {
          user_id: string;
          km: number;
          elevation_m?: number | null;
          ride_date: string;
          status: string;
          note?: string | null;
          group_ride_id?: string | null;
        };

        const acts = (realActs as unknown as ActItem[]) || [];
        const profs = (realProfiles as unknown as ProfileWithPatrol[]) || [];

        // Calcul des km en attente pour la période et le sport sélectionnés
        const pendingForSport = acts.filter((a) => {
          if (a.status !== "pending") return false;
          if (range?.from && a.ride_date < range.from) return false;
          if (range?.to && a.ride_date > range.to) return false;
          const sport = getActivitySport(a);
          if (sportMode !== "all" && sport !== sportMode) return false;
          return true;
        });
        const sumPending = pendingForSport.reduce((acc, curr) => acc + Number(curr.km || 0), 0);
        setPendingKm(Number(sumPending.toFixed(1)));

        // Classement Peloton : sorties à plusieurs de la période et du sport choisis
        const peloton = computePeloton(
          acts.filter((a) => {
            if (range?.from && a.ride_date < range.from) return false;
            if (range?.to && a.ride_date > range.to) return false;
            const sport = getActivitySport(a);
            if (sportMode !== "all" && sport !== sportMode) return false;
            return true;
          }),
        );

        const items: LeaderboardItem[] = profs
          .map((p) => {
            const pt = p.patrols;
            // Staff = membre d'une patrouille staff. Être admin ou ne pas avoir
            // d'année scout ne suffit pas (un admin sans patrouille compte comme staff).
            const isStaffOrChef = isStaffPatrol(pt) || (!pt && !!p.is_admin);

            const userActs = acts.filter((a) => {
              if (a.user_id !== p.id) return false;
              if (range?.from && a.ride_date < range.from) return false;
              if (range?.to && a.ride_date > range.to) return false;
              if (a.status !== "approved") return false;

              // Filtre selon le Mode Sport sélectionné (Vélo vs Course à pied vs Tous)
              const sport = getActivitySport(a);
              if (sportMode !== "all" && sport !== sportMode) return false;

              return true;
            });

            const totalKm = userActs.reduce((acc, curr) => acc + Number(curr.km || 0), 0);
            const totalDplus = userActs.reduce(
              (acc, curr) => acc + Number(curr.elevation_m || 0),
              0,
            );
            const distanceTotals: Record<ActivitySport, number> = {
              velo: 0,
              course: 0,
              marche: 0,
            };
            acts
              .filter((activity) => activity.user_id === p.id && activity.status === "approved")
              .forEach((activity) => {
                distanceTotals[getActivitySport(activity)] += Number(activity.km || 0);
              });
            const displayName = p.totem
              ? `${p.totem}${p.quali ? ` ${p.quali}` : ""}`
              : p.full_name || "Scout";

            return {
              user_id: p.id,
              display_name: displayName,
              totem: p.totem,
              quali: p.quali,
              full_name: p.full_name,
              patrol_id: p.patrol_id || "",
              patrol_name:
                pt?.name || (isStaffOrChef ? TROOP_STAFF_PATROL_NAME : "Sans patrouille"),
              category: isStaffOrChef ? "staff" : (pt?.category as "homme" | "femme") || "homme",
              km: Number(totalKm.toFixed(1)),
              dplus: Math.round(totalDplus),
              distanceTotals,
              scout_year: p.scout_year ?? undefined,
              is_chef: isStaffOrChef,
              peloton: peloton.get(p.id),
            };
          })
          .sort((a, b) => b.km - a.km);

        return items;
      } catch (error) {
        console.error("Erreur de synchronisation du classement :", error);
        throw error;
      }
    },
  });

  const selectedUserIds = selectedEntry?.userIds ?? [];
  const { data: entryActivities = [], isLoading: isEntryActivitiesLoading } = useQuery({
    queryKey: ["leaderboard-entry-activities", selectedUserIds, period, sportMode],
    enabled: !!selectedEntry && selectedUserIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("activities_public")
        .select("user_id, km, elevation_m, ride_date, note, group_ride_id")
        .in("user_id", selectedUserIds)
        .eq("status", "approved")
        .order("ride_date", { ascending: false });
      if (error) throw error;
      return ((data as unknown as RankedActivity[]) || []).filter((activity) => {
        if (range?.from && activity.ride_date < range.from) return false;
        if (range?.to && activity.ride_date > range.to) return false;
        return sportMode === "all" || getActivitySport(activity) === sportMode;
      });
    },
  });

  const { data: patrols = [] } = useQuery<Patrol[]>({
    queryKey: ["patrols"],
    queryFn: async () => {
      const res = (await supabase.from("patrols").select("*").order("name")) as {
        data: Patrol[] | null;
      };
      return res?.data ?? [];
    },
  });

  // Filter scouts by gender category AND scout year
  // Rule: Patrol "Staff" / scouts who are staff are considered both "homme et femme" (fille et garçon)
  const filteredScouts = useMemo(() => {
    if (!Array.isArray(leaderboardData)) return [];
    return leaderboardData.filter((r) => {
      if (!r) return false;
      const isStaffOrChef = !!r.is_chef || r.category === "staff";

      // 1. Catégorie : le staff apparaît chez les Garçons ET chez les Filles
      if (!matchesCategory(r.category, isStaffOrChef, cat)) return false;

      // 2. Scout year filter:
      if (scoutYear !== "all") {
        if (scoutYear === "chef") {
          if (!isStaffOrChef) return false;
        } else if (scoutYear === "scouts") {
          // Scouts de 1re à 4e année ensemble, sans le staff
          if (isStaffOrChef) return false;
        } else {
          const targetYear = Number(scoutYear);
          if (isStaffOrChef || r.scout_year !== targetYear) {
            return false;
          }
        }
      }

      return true;
    });
  }, [leaderboardData, cat, scoutYear]);

  // Aggregate patrol rows
  const patrolRows = useMemo(() => {
    if (!Array.isArray(patrols)) return [];

    // Ensure Staff patrol is always in the list of patrols
    const hasStaff = patrols.some((p) => isStaffPatrol(p));
    const combinedPatrols = hasStaff
      ? patrols
      : [
          {
            id: "staff",
            name: TROOP_STAFF_PATROL_NAME,
            category: "homme" as const,
            created_at: new Date().toISOString(),
          },
          ...patrols,
        ];

    return combinedPatrols
      .filter((p) => {
        if (!p) return false;
        const staff = isStaffPatrol(p);
        // Filtre « Staff » : uniquement les patrouilles staff ;
        // filtre par année : pas de patrouilles staff (elles n'ont pas d'année)
        if (scoutYear === "chef" && !staff) return false;
        if (scoutYear !== "all" && scoutYear !== "chef" && staff) return false;
        // Les patrouilles staff apparaissent chez les Garçons ET chez les Filles
        return matchesCategory(p.category, staff, cat);
      })
      .map((p) => {
        const staffPatrol = isStaffPatrol(p);

        // Membres de la patrouille. Les animateurs sans patrouille sont rattachés
        // à la patrouille « Staff troupe » (et pas à chacune des patrouilles staff).
        const isMainStaffPatrol = staffPatrol && (isTroopStaffPatrol(p) || p.id === "staff");
        const members = Array.isArray(filteredScouts)
          ? filteredScouts.filter((r) => {
              if (!r) return false;
              if (r.patrol_id === p.id) return true;
              return isMainStaffPatrol && r.is_chef && !r.patrol_id;
            })
          : [];
        const km = members.reduce((s, r) => s + Number(r?.km || 0), 0);
        const pelotonPoints = members.reduce((s, r) => s + (r?.peloton?.points || 0), 0);
        return {
          id: p.id,
          name: p.name,
          category: staffPatrol ? "staff" : p.category,
          isChef: staffPatrol,
          members: members.length,
          km,
          pelotonPoints: Math.round(pelotonPoints * 10) / 10,
        };
      })
      .sort((a, b) => b.km - a.km);
  }, [patrols, filteredScouts, cat, scoutYear]);

  const scoutRows = useMemo(() => {
    let list = [...filteredScouts].sort((a, b) => Number(b.km) - Number(a.km));
    if (scoutSearch.trim()) {
      const q = scoutSearch.toLowerCase().trim();
      list = list.filter(
        (s) =>
          s.display_name.toLowerCase().includes(q) ||
          s.patrol_name.toLowerCase().includes(q) ||
          (s.full_name && s.full_name.toLowerCase().includes(q)),
      );
    }
    return list;
  }, [filteredScouts, scoutSearch]);

  const totalKm = useMemo(() => {
    return filteredScouts.reduce((s, r) => s + Number(r.km || 0), 0);
  }, [filteredScouts]);

  const topPatrol = useMemo(() => {
    return patrolRows.find((p) => Number(p.km) > 0) || null;
  }, [patrolRows]);

  const topScout = useMemo(() => {
    return scoutRows.find((s) => Number(s.km) > 0) || null;
  }, [scoutRows]);

  const activeScoutsCount = useMemo(() => {
    return filteredScouts.filter((s) => Number(s.km || 0) > 0).length;
  }, [filteredScouts]);

  const currentMonthStart = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}-01`;
  const earliestRelevantMonth = (() => {
    const now = new Date();
    return `${new Date(now.getFullYear(), now.getMonth() - 3, 1).getFullYear()}-${String(new Date(now.getFullYear(), now.getMonth() - 3, 1).getMonth() + 1).padStart(2, "0")}-01`;
  })();
  const { data: recentSportifAwards = [] } = useQuery<{ user_id: string; week_start: string }[]>({
    queryKey: ["yellow-jersey-sportif-ineligibility", currentMonthStart],
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase.from("weekly_badges") as any)
        .select("user_id, week_start")
        .not("week_start", "is", null)
        .gte("week_start", earliestRelevantMonth);
      if (error) throw error;
      return (data as { user_id: string; week_start: string }[] | null) ?? [];
    },
  });

  const rankedPatrols = useMemo(() => {
    let r = 1;
    return patrolRows.map((p) => {
      const isRanked = Number(p.km) > 0;
      return {
        ...p,
        rank: isRanked ? r++ : 0,
      };
    });
  }, [patrolRows]);

  // Maillots : calculés sur tous les participants (indépendamment des filtres genre/année)
  const jerseys = useMemo(
    () =>
      computeJerseys(
        Array.isArray(leaderboardData) ? leaderboardData : [],
        yellowJerseyIneligibleIds(recentSportifAwards),
      ),
    [leaderboardData, recentSportifAwards],
  );
  const jerseyHolderIds = useMemo(() => {
    const yellow = new Set<string>();
    const climber = new Set<string>();
    const white = new Set<string>();
    for (const h of Object.values(jerseys)) {
      if (h.yellow) yellow.add(h.yellow.user_id);
      if (h.climber) climber.add(h.climber.user_id);
      if (h.white) white.add(h.white.user_id);
    }
    return { yellow, climber, white };
  }, [jerseys]);

  const rankedScouts = useMemo(() => {
    let r = 1;
    return scoutRows.map((s) => {
      const isRanked = Number(s.km) > 0;
      return {
        ...s,
        rank: isRanked ? r++ : 0,
      };
    });
  }, [scoutRows]);

  const openScoutProfile = (scout: LeaderboardItem) => {
    void navigate({ to: "/scout/$scoutId", params: { scoutId: scout.user_id } });
  };

  const openPatrolActivities = (patrol: (typeof rankedPatrols)[number]) => {
    const isMainStaffPatrol =
      isStaffPatrol(patrol) && (isTroopStaffPatrol(patrol) || patrol.id === "staff");
    const userIds = filteredScouts
      .filter(
        (scout) =>
          scout.patrol_id === patrol.id || (isMainStaffPatrol && scout.is_chef && !scout.patrol_id),
      )
      .map((scout) => scout.user_id);
    setSelectedEntry({ title: patrol.name, userIds });
  };

  const rankingView = view === "patrols" || view === "scouts" || view === "peloton";
  const activeFilterCount = (cat === "all" ? 0 : 1) + (scoutYear === "all" ? 0 : 1);
  const firstName =
    profile?.totem || profile?.full_name?.split(" ")[0] || user?.email?.split("@")[0];
  // Le classement individuel commence par les 10 premiers, plus lisible sur téléphone
  const visibleScouts =
    showAllScouts || scoutSearch.trim() ? rankedScouts : rankedScouts.slice(0, SCOUTS_PREVIEW);

  return (
    <div className="mobile-home-page min-h-screen bg-background">
      {/* En-tête : photo de la troupe, une seule question, une seule action, Alezouille sur la colline */}
      <section className="mobile-home-hero relative overflow-hidden bg-bark text-white">
        <img
          src={themeBackground ?? hero}
          alt={
            themeBackground
              ? "Photo de la troupe"
              : "Le drapeau de la troupe au bord du circuit des 24h vélo"
          }
          className={cn(
            "absolute inset-0 h-full w-full object-cover",
            themeBackground ? "object-center" : "object-[75%_68%] md:object-[50%_60%]",
          )}
        />
        {/* Voile sombre du côté du texte : lisible sur n'importe quelle photo de fête */}
        <div className="absolute inset-0 bg-black/60 lg:bg-transparent lg:bg-gradient-to-r lg:from-black/80 lg:via-black/55 lg:to-black/10" />
        <div className="relative mx-auto grid max-w-6xl px-[0.8rem] pt-10 md:px-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-12 lg:pt-14">
          <div className="lg:pb-28">
            <p className="text-lg font-semibold text-white">
              {user ? `Salut ${firstName} !` : "Bienvenue dans la troupe !"}
            </p>
            <h1 className="mt-2 max-w-[15ch] text-balance font-display text-[2.5rem] font-black leading-[1.05] tracking-[-0.03em] text-white md:text-6xl">
              {sportMode === "course"
                ? "Qui courra le plus loin cette semaine ?"
                : sportMode === "marche"
                  ? "Qui marchera le plus loin cette semaine ?"
                  : "Qui pédalera le plus loin cette semaine ?"}
            </h1>
            <p className="mt-4 max-w-[46ch] text-pretty text-base leading-relaxed text-white/90 md:text-lg">
              {sportMode === "course"
                ? "Chaque foulée compte pour ta patrouille. Ajoute ta course avec Strava ou une photo de ton chrono."
                : sportMode === "marche"
                  ? "Chaque pas compte pour ta patrouille. Ajoute ta marche avec Strava ou une capture de ton appli."
                  : "Chaque kilomètre compte pour ta patrouille. Ajoute ta sortie avec Strava ou une photo de ton compteur. Toujours prêts !"}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button
                asChild
                size="lg"
                className="h-13 rounded-full px-7 text-base font-bold max-sm:w-full"
              >
                <Link to="/mes-km">
                  <ModeIcon mode={sportMode} className="mr-1 h-5 w-5" />
                  {sportMode === "course"
                    ? "Enregistrer ma course"
                    : sportMode === "marche"
                      ? "Enregistrer ma marche"
                      : "Enregistrer mes kilomètres"}
                </Link>
              </Button>
              {!user && (
                <Button
                  asChild
                  size="lg"
                  className="h-13 rounded-full bg-white px-7 text-base font-bold text-stone-900 hover:bg-white/90 max-sm:w-full"
                >
                  <Link to="/auth">
                    <LogIn className="mr-1 h-5 w-5" />
                    Connexion ou inscription
                  </Link>
                </Button>
              )}
            </div>
          </div>
          <div className="mt-6 pb-4 lg:mt-0 lg:pb-6">
            <AlezanMascot variant="hero" />
          </div>
        </div>
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 100"
          preserveAspectRatio="none"
          className="absolute inset-x-0 -bottom-px h-9 w-full text-background lg:h-20"
        >
          <path d="M0 100V78Q720 -58 1440 78V100Z" fill="currentColor" />
        </svg>
      </section>

      <main className="mx-auto max-w-6xl space-y-10 px-4 py-8 md:space-y-14">
        {/* Ma semaine : tout ce qui concerne le scout connecté, au même endroit */}
        <section aria-labelledby="titre-semaine">
          <SectionTitle
            id="titre-semaine"
            title={user ? "Ta semaine" : "L’aventure de la troupe"}
            hint={user ? "Tes sorties validées, et l’objectif commun." : undefined}
          />
          <div className={cn("grid gap-3 sm:gap-4", user && "md:grid-cols-2")}>
            {user && (
              <div className="flex flex-col justify-between gap-4 rounded-2xl bg-primary p-5 text-primary-foreground">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-display text-5xl font-black tabular-nums leading-none tracking-[-0.03em]">
                    {myWeekKm.toLocaleString("fr-BE", { maximumFractionDigits: 1 })}
                    <span className="ml-1.5 text-xl font-bold tracking-normal">km</span>
                  </p>
                  <span aria-hidden="true" className="text-4xl leading-none">
                    {getPatrolEmblem(profile?.patrol_name ?? "")}
                  </span>
                </div>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-base font-bold">
                      {profile?.totem
                        ? `${profile.totem}${profile.quali ? ` ${profile.quali}` : ""}`
                        : firstName}
                    </p>
                    <p className="text-sm">
                      {profile?.patrol_name || "Patrouille à choisir"}
                      {profile?.is_chef
                        ? ", staff"
                        : profile?.scout_year
                          ? `, ${profile.scout_year}${profile.scout_year === 1 ? "re" : "e"} année`
                          : ""}
                      {isAdmin ? ", admin" : ""}
                    </p>
                  </div>
                  <Link
                    to="/profil"
                    className="inline-flex min-h-11 items-center gap-1 rounded-full bg-card px-4 text-sm font-bold text-card-foreground transition-transform active:scale-[0.97]"
                  >
                    Mon profil
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            )}
            <ExpeditionGoal
              totalKm={troopTotalKm}
              onOpen={() => {
                setView("map");
                window.setTimeout(
                  () =>
                    document
                      .getElementById("classement")
                      ?.scrollIntoView({ behavior: "smooth", block: "start" }),
                  80,
                );
              }}
            />
            {user && (
              <>
                <NearestDistanceTrophy activities={myApprovedActivities} compact />
                <WeeklyStreakCard
                  rideDates={myApprovedActivities.map((activity) => activity.ride_date)}
                />
              </>
            )}
          </div>
        </section>

        {/* Défis et anniversaires : ne s'affichent que s'il y en a */}
        <div id="defis" className="scroll-mt-20 empty:hidden">
          <ChallengesBanner />
        </div>
        <BirthdayBanner userId={user?.id} />

        <div id="compte-a-rebours" className="scroll-mt-20">
          <CountdownBanner isAdmin={isAdmin} />
        </div>

        <RecentActivityFeed
          limit={4}
          title="Ça roule dans la troupe"
          description="Les dernières sorties de tout le monde"
        />

        <section id="classement" aria-labelledby="titre-classement" className="scroll-mt-20">
          <SectionTitle
            id="titre-classement"
            title="Le classement"
            hint="Mis à jour toutes les 30 secondes."
          >
            {profile?.is_chef && <RankingStoryExport />}
          </SectionTitle>

          <div
            role="group"
            aria-label="Vue"
            className="no-scrollbar -mx-[0.8rem] flex gap-6 overflow-x-auto border-b px-[0.8rem] sm:mx-0 sm:px-0"
          >
            {(
              [
                ["patrols", "Patrouilles"],
                ["scouts", "Scouts"],
                ["peloton", "Peloton"],
                ["challenges", "Défis"],
                ["chart", "7 derniers jours"],
                ["map", "Expédition"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={view === id}
                onClick={() => setView(id)}
                className={cn(
                  "-mb-px min-h-12 shrink-0 whitespace-nowrap border-b-[3px] text-base font-bold transition-colors",
                  view === id
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {rankingView && (
            <div className="mt-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* Sport : un seul choix à la fois */}
                <div
                  role="group"
                  aria-label="Sport"
                  className="grid w-full grid-cols-4 rounded-full bg-muted p-1 sm:w-auto"
                >
                  {(
                    [
                      ["all", "Tous", Trophy],
                      ["velo", "Vélo", Bike],
                      ["course", "Course", Footprints],
                      ["marche", "Marche", PersonStanding],
                    ] as const
                  ).map(([id, label, Icon]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={sportMode === id}
                      onClick={() => setSportMode(id)}
                      className={cn(
                        "flex min-h-11 items-center justify-center gap-1.5 rounded-full px-2 text-[15px] font-semibold transition-colors sm:px-5",
                        sportMode === id
                          ? "bg-card text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-[18px] w-[18px] max-[400px]:hidden",
                          sportMode === id && "text-primary",
                        )}
                      />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div
                role="group"
                aria-label="Période et filtres"
                className="no-scrollbar -mx-[0.8rem] flex gap-2 overflow-x-auto px-[0.8rem] sm:mx-0 sm:flex-wrap sm:px-0"
              >
                <button
                  type="button"
                  aria-expanded={filtersOpen}
                  aria-controls="filtres-classement"
                  onClick={() => setFiltersOpen((open) => !open)}
                  className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border bg-card px-4 text-[15px] font-semibold transition-colors hover:border-primary"
                >
                  <Filter className="h-4 w-4" />
                  Filtrer
                  {activeFilterCount > 0 && (
                    <span className="grid h-6 min-w-6 place-items-center rounded-full bg-primary px-1 text-sm font-bold text-primary-foreground">
                      {activeFilterCount}
                    </span>
                  )}
                </button>
                {PERIOD_ORDER.map((p) => (
                  <FilterPill key={p} active={period === p} onClick={() => setPeriod(p)}>
                    {PERIOD_LABELS[p]}
                  </FilterPill>
                ))}
              </div>

              {filtersOpen && (
                <div id="filtres-classement" className="space-y-4 rounded-2xl bg-muted p-4">
                  <div role="group" aria-label="Catégorie">
                    <p className="mb-2 text-sm font-semibold">Catégorie</p>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          ["all", "Tout le monde"],
                          ["homme", "Garçons"],
                          ["femme", "Filles"],
                        ] as const
                      ).map(([id, label]) => (
                        <FilterPill key={id} active={cat === id} onClick={() => setCat(id)}>
                          {label}
                        </FilterPill>
                      ))}
                    </div>
                  </div>
                  <div role="group" aria-label="Année scoute">
                    <p className="mb-2 text-sm font-semibold">Année scoute</p>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          ["all", "Toutes"],
                          ["scouts", "Scouts (1re à 4e)"],
                          ["1", "1re année"],
                          ["2", "2e année"],
                          ["3", "3e année"],
                          ["4", "4e année"],
                          ["chef", "Staff"],
                        ] as const
                      ).map(([id, label]) => (
                        <FilterPill
                          key={id}
                          active={scoutYear === id}
                          onClick={() => setScoutYear(id)}
                        >
                          {label}
                        </FilterPill>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Les chiffres de la sélection, dans un seul bloc */}
              <dl className="grid grid-cols-2 gap-x-6 gap-y-5 py-2 lg:grid-cols-[1.2fr_1fr_1.4fr_1.4fr]">
                <StatItem
                  label="Total de la troupe"
                  value={`${formatKm(totalKm)} km`}
                  detail={pendingKm > 0 ? `+ ${formatKm(pendingKm)} km en attente` : undefined}
                />
                <StatItem
                  label="Scouts classés"
                  value={activeScoutsCount.toLocaleString("fr-BE")}
                  detail={`${globalActivityCount.toLocaleString("fr-BE")} sorties validées en tout`}
                />
                <StatItem
                  label="Patrouille en tête"
                  value={topPatrol?.name ?? "À prendre !"}
                  detail={topPatrol ? `${formatKm(topPatrol.km)} km` : undefined}
                />
                <StatItem
                  label="Scout en tête"
                  value={topScout?.display_name ?? "À prendre !"}
                  detail={
                    topScout ? `${formatKm(topScout.km)} km, ${topScout.patrol_name}` : undefined
                  }
                />
              </dl>
            </div>
          )}

          <div className="mt-5">
            {/* View Content */}
            {view === "challenges" ? (
              <ChallengesPanel />
            ) : view === "map" ? (
              <CollectiveRouteMap />
            ) : view === "chart" ? (
              <PatrolDailyContributionChart />
            ) : isLeaderboardLoading ? (
              <div className="rounded-2xl border bg-card p-12 text-center">
                <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                <p className="mt-3 text-sm text-muted-foreground">
                  Calcul des kilomètres en cours…
                </p>
              </div>
            ) : isLeaderboardError && !leaderboardData ? (
              <div className="rounded-2xl border border-destructive/30 bg-card p-10 text-center text-sm text-muted-foreground">
                Impossible de synchroniser le classement. Réessaie dans quelques instants.
              </div>
            ) : view === "peloton" ? (
              <PelotonPanel scouts={filteredScouts} patrols={patrolRows} sportMode={sportMode} />
            ) : view === "patrols" ? (
              <div className="divide-y overflow-hidden rounded-2xl border bg-card">
                {rankedPatrols.length === 0 ? (
                  <div className="p-10 text-center text-muted-foreground">
                    Aucune patrouille ne correspond aux filtres sélectionnés.
                  </div>
                ) : (
                  rankedPatrols.map((p) => (
                    <PatrolLeaderboardRow
                      key={p.id}
                      rank={p.rank}
                      name={p.name}
                      category={p.category}
                      isChef={p.isChef}
                      members={p.members}
                      km={p.km}
                      maxKm={rankedPatrols[0]?.km || 1}
                      sportMode={sportMode}
                      onClick={() => openPatrolActivities(p)}
                    />
                  ))
                )}
              </div>
            ) : (
              <div className="space-y-6">
                {/* Search bar & count */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card p-3 rounded-2xl border border-border/80 shadow-sm">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <input
                      type="text"
                      value={scoutSearch}
                      onChange={(e) => setScoutSearch(e.target.value)}
                      placeholder="Rechercher par totem, qualificatif ou patrouille..."
                      className="w-full bg-background rounded-xl pl-9 pr-4 py-2 text-sm border border-input focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div className="text-xs text-muted-foreground shrink-0 font-medium px-2">
                    {activeScoutsCount > 0
                      ? `${activeScoutsCount} classé${activeScoutsCount > 1 ? "s" : ""} • ${scoutRows.length} scout${scoutRows.length > 1 ? "s" : ""} au total`
                      : `${scoutRows.length} scout${scoutRows.length > 1 ? "s" : ""} répertorié${scoutRows.length > 1 ? "s" : ""}`}
                  </div>
                </div>

                {/* Top 3 Podium (Shown when not searching and when top scout has km) */}
                {!scoutSearch && scoutRows.length >= 2 && (scoutRows[0]?.km || 0) > 0 && (
                  <div className="hidden gap-3 pt-2 md:grid md:grid-cols-3">
                    {/* 2nd place */}
                    {scoutRows[1] && (
                      <button
                        type="button"
                        onClick={() => openScoutProfile(scoutRows[1])}
                        className="rounded-2xl border border-slate-300/40 bg-card p-4 shadow-sm flex flex-col justify-between order-2 md:order-1 text-left hover:border-primary/50 hover:shadow-md transition-all"
                      >
                        <div className="flex items-center justify-between">
                          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-200 text-slate-800 font-black text-sm">
                            2
                          </span>
                          <Medal className="h-5 w-5 text-slate-400" />
                        </div>
                        <div className="mt-3">
                          <h4 className="font-display font-bold text-base text-foreground truncate">
                            {scoutRows[1].display_name}
                          </h4>
                          <p className="text-xs text-muted-foreground truncate">
                            {scoutRows[1].patrol_name}
                          </p>
                        </div>
                        <CumulativeDistanceBadges totals={scoutRows[1].distanceTotals} />
                        <div className="mt-3 pt-2 border-t font-display font-black text-lg text-foreground flex items-center gap-1">
                          <ModeIcon mode={sportMode} className="h-4 w-4" colored />
                          <span>{formatKm(scoutRows[1].km)}</span>
                          <span className="text-xs font-semibold text-muted-foreground">km</span>
                        </div>
                      </button>
                    )}

                    {/* 1st place */}
                    {scoutRows[0] && (
                      <button
                        type="button"
                        onClick={() => openScoutProfile(scoutRows[0])}
                        className="rounded-2xl border border-amber-400/50 bg-gradient-to-b from-amber-500/10 via-card to-card p-5 shadow-md flex flex-col justify-between order-1 md:order-2 md:-translate-y-2 text-left hover:border-primary/50 hover:shadow-md transition-all"
                      >
                        <div className="flex items-center justify-between">
                          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-white font-black text-base shadow">
                            1
                          </span>
                          <Crown className="h-6 w-6 text-amber-500" />
                        </div>
                        <div className="mt-4">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                            {sportMode === "course"
                              ? "Meilleur coureur"
                              : sportMode === "marche"
                                ? "Meilleur marcheur"
                                : "Maillot jaune"}
                          </span>
                          <h4 className="font-display font-black text-lg text-foreground truncate">
                            {scoutRows[0].display_name}
                          </h4>
                          <p className="text-xs text-muted-foreground truncate">
                            {scoutRows[0].patrol_name}
                          </p>
                        </div>
                        <CumulativeDistanceBadges totals={scoutRows[0].distanceTotals} />
                        <div className="mt-4 pt-2 border-t font-display font-black text-2xl text-amber-600 dark:text-amber-400 flex items-center gap-1">
                          <ModeIcon mode={sportMode} className="h-5 w-5" colored />
                          <span>{formatKm(scoutRows[0].km)}</span>
                          <span className="text-xs font-semibold text-muted-foreground">km</span>
                        </div>
                      </button>
                    )}

                    {/* 3rd place */}
                    {scoutRows[2] && (
                      <button
                        type="button"
                        onClick={() => openScoutProfile(scoutRows[2])}
                        className="rounded-2xl border border-amber-700/30 bg-card p-4 shadow-sm flex flex-col justify-between order-3 text-left hover:border-primary/50 hover:shadow-md transition-all"
                      >
                        <div className="flex items-center justify-between">
                          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-800 text-amber-100 font-black text-sm">
                            3
                          </span>
                          <Award className="h-5 w-5 text-amber-700" />
                        </div>
                        <div className="mt-3">
                          <h4 className="font-display font-bold text-base text-foreground truncate">
                            {scoutRows[2].display_name}
                          </h4>
                          <p className="text-xs text-muted-foreground truncate">
                            {scoutRows[2].patrol_name}
                          </p>
                        </div>
                        <CumulativeDistanceBadges totals={scoutRows[2].distanceTotals} />
                        <div className="mt-3 pt-2 border-t font-display font-black text-lg text-foreground flex items-center gap-1">
                          <ModeIcon mode={sportMode} className="h-4 w-4" colored />
                          <span>{formatKm(scoutRows[2].km)}</span>
                          <span className="text-xs font-semibold text-muted-foreground">km</span>
                        </div>
                      </button>
                    )}
                  </div>
                )}

                {/* Scout Rows List */}
                <div className="divide-y overflow-hidden rounded-2xl border bg-card">
                  {rankedScouts.length === 0 ? (
                    <div className="p-10 text-center text-muted-foreground">
                      Aucun scout ne correspond aux filtres sélectionnés.
                    </div>
                  ) : (
                    visibleScouts.map((s) => (
                      <ScoutLeaderboardRow
                        key={s.user_id}
                        rank={s.rank}
                        displayName={s.display_name}
                        patrolName={s.patrol_name}
                        scoutYear={s.scout_year ?? null}
                        isChef={s.is_chef}
                        km={s.km}
                        dplus={s.dplus}
                        distanceTotals={s.distanceTotals}
                        yellowJersey={jerseyHolderIds.yellow.has(s.user_id)}
                        climberJersey={jerseyHolderIds.climber.has(s.user_id)}
                        whiteJersey={jerseyHolderIds.white.has(s.user_id)}
                        maxKm={rankedScouts[0]?.km || 1}
                        sportMode={sportMode}
                        isMe={s.user_id === user?.id}
                        onClick={() => openScoutProfile(s)}
                      />
                    ))
                  )}
                </div>
                {visibleScouts.length < rankedScouts.length && (
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={() => setShowAllScouts(true)}
                    className="h-12 w-full rounded-full text-base font-bold"
                  >
                    Voir les {rankedScouts.length} scouts
                  </Button>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Maillots : jaune (km), à pois (D+) et blanc par catégorie, selon la période et le sport */}
        <div id="maillots" className="scroll-mt-20">
          <JerseysPanel jerseys={jerseys} periodLabel={PERIOD_LABELS[period]} />
        </div>

        {/* Scout sportif du mois (affiché dès qu'un premier lauréat est désigné) */}
        <ScoutSportifCard />

        <nav aria-label="À découvrir aussi" className="grid gap-3 sm:grid-cols-2 sm:gap-4">
          <a
            href="https://www.strava.com/clubs/Troupe-Alezan42"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-4 rounded-2xl border bg-card p-4 transition-colors hover:border-primary"
          >
            <span
              aria-hidden="true"
              className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#fc4c02] text-xl font-black text-white"
            >
              S
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-bold">Le club Strava</span>
              <span className="block text-sm text-muted-foreground">
                Rejoins la Troupe de l’Alezan
              </span>
            </span>
            <ExternalLink className="h-5 w-5 shrink-0 text-muted-foreground" />
          </a>
          <Link
            to="/timeline"
            className="flex items-center gap-4 rounded-2xl border bg-card p-4 transition-colors hover:border-primary"
          >
            <span
              aria-hidden="true"
              className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary/12 text-primary"
            >
              <Tent className="h-6 w-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-bold">Nos souvenirs</span>
              <span className="block text-sm text-muted-foreground">
                La timeline et les archives de la troupe
              </span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
          </Link>
        </nav>
      </main>
      <Dialog open={!!selectedEntry} onOpenChange={(open) => !open && setSelectedEntry(null)}>
        <DialogContent className="max-h-[85vh] overflow-hidden sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Sorties de {selectedEntry?.title}</DialogTitle>
            <DialogDescription>
              Sorties approuvées correspondant aux filtres du classement : {PERIOD_LABELS[period]} ·{" "}
              {sportMode === "all" ? "Tout" : SPORT_INFO[sportMode].short}.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[60vh] space-y-2 overflow-y-auto pr-1">
            {isEntryActivitiesLoading ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Chargement des sorties…
              </p>
            ) : entryActivities.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Aucune sortie approuvée ne correspond à ces filtres.
              </p>
            ) : (
              entryActivities.map((activity, index) => {
                const member = leaderboardData.find((scout) => scout.user_id === activity.user_id);
                const sport = getActivitySport(activity);
                return (
                  <div
                    key={`${activity.user_id}-${activity.ride_date}-${index}`}
                    className="flex items-center justify-between gap-3 rounded-xl border bg-card p-3"
                  >
                    <div className="min-w-0">
                      {selectedEntry.userIds.length > 1 && (
                        <p className="truncate text-xs font-semibold text-foreground">
                          {member?.display_name ?? "Membre"}
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground">
                        {new Date(`${activity.ride_date}T12:00:00`).toLocaleDateString("fr-BE")} ·{" "}
                        {SPORT_INFO[sport].label}
                      </p>
                      {activity.note && !activity.note.startsWith("[") && (
                        <p className="truncate text-xs text-muted-foreground">{activity.note}</p>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-display font-bold">{Number(activity.km).toFixed(1)} km</p>
                      {activity.elevation_m ? (
                        <p className="text-[11px] text-muted-foreground">
                          {activity.elevation_m} m D+
                        </p>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </div>
          {entryActivities.length > 0 && (
            <p className="border-t pt-3 text-right text-sm font-bold">
              Total affiché :{" "}
              {entryActivities
                .reduce((sum, activity) => sum + Number(activity.km || 0), 0)
                .toFixed(1)}{" "}
              km
            </p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PatrolLeaderboardRow({
  rank,
  name,
  category,
  isChef,
  members,
  km,
  maxKm,
  sportMode = "velo",
  onClick,
}: {
  rank: number;
  name: string;
  category: string;
  isChef?: boolean;
  members: number;
  km: number;
  maxKm: number;
  sportMode?: SportMode;
  onClick: () => void;
}) {
  const isRanked = km > 0 && rank > 0;
  const percentage = isRanked && maxKm > 0 ? Math.max(3, (km / maxKm) * 100) : 0;

  const getRankBadge = () => {
    if (!isRanked) {
      return (
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-muted/60 font-display text-sm font-semibold text-muted-foreground/60">
          —
        </span>
      );
    }
    if (rank === 1) {
      return (
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-600 text-white shadow-md">
          <Crown className="h-6 w-6" />
        </span>
      );
    }
    if (rank === 2) {
      return (
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-300 to-slate-500 text-white shadow-md">
          <Medal className="h-6 w-6" />
        </span>
      );
    }
    if (rank === 3) {
      return (
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-600 to-amber-800 text-white shadow-md">
          <Award className="h-6 w-6" />
        </span>
      );
    }
    return (
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-muted font-display text-base font-bold text-muted-foreground">
        #{rank}
      </span>
    );
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group relative flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-muted/60 sm:gap-4 sm:px-5",
        rank === 1 && isRanked && "bg-amber-400/10",
      )}
    >
      {getRankBadge()}

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="truncate font-display text-lg font-bold text-foreground flex items-center gap-1.5">
              <span className="text-xl shrink-0">{getPatrolEmblem(name)}</span>
              <span>{name}</span>
            </span>
            {isChef ? (
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600 uppercase tracking-wider">
                👑 Staff
              </span>
            ) : (
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-secondary-foreground">
                {category === "homme" ? "Garçons" : "Filles"}
              </span>
            )}
          </div>
          <div className="font-display text-xl font-black text-foreground flex items-center gap-1">
            <ModeIcon mode={sportMode} className="h-4 w-4" colored />
            <span className="tabular-nums">{formatKm(km)}</span>{" "}
            <span className="text-xs font-semibold text-muted-foreground">km</span>
          </div>
        </div>

        {/* Progress Bar & Subtitle */}
        <div className="mt-2 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-700",
                rank === 1 && isRanked
                  ? "bg-gradient-to-r from-amber-500 to-primary"
                  : sportMode === "course"
                    ? "bg-purple-600"
                    : sportMode === "marche"
                      ? "bg-sky-600"
                      : "bg-primary",
              )}
              style={{ width: `${percentage}%` }}
            />
          </div>
          <span className="shrink-0 text-xs font-medium text-muted-foreground">
            {members} scout{members > 1 ? "s" : ""} actif{members > 1 ? "s" : ""}
          </span>
        </div>
      </div>
    </button>
  );
}

function ScoutLeaderboardRow({
  rank,
  displayName,
  patrolName,
  scoutYear,
  isChef,
  km,
  dplus = 0,
  distanceTotals,
  yellowJersey = false,
  climberJersey = false,
  whiteJersey = false,
  maxKm,
  sportMode = "velo",
  isMe = false,
  onClick,
}: {
  rank: number;
  displayName: string;
  patrolName: string;
  scoutYear: number | null;
  isChef?: boolean;
  km: number;
  dplus?: number;
  distanceTotals: Record<ActivitySport, number>;
  yellowJersey?: boolean;
  climberJersey?: boolean;
  whiteJersey?: boolean;
  maxKm: number;
  sportMode?: SportMode;
  isMe?: boolean;
  onClick: () => void;
}) {
  const isRanked = km > 0 && rank > 0;
  const percentage = isRanked && maxKm > 0 ? Math.max(3, (km / maxKm) * 100) : 0;

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group relative flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-muted/60 sm:gap-4 sm:px-5",
        isMe ? "bg-primary/10" : rank === 1 && isRanked && "bg-amber-400/10",
      )}
    >
      <span
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl font-display text-sm font-bold",
          !isRanked
            ? "bg-muted/60 text-muted-foreground/60 font-normal"
            : rank === 1
              ? "bg-amber-400 text-amber-950 font-black shadow-sm"
              : rank === 2
                ? "bg-slate-300 text-slate-900"
                : rank === 3
                  ? "bg-amber-700 text-amber-100"
                  : "bg-muted text-muted-foreground",
        )}
      >
        {isRanked ? rank : "—"}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate font-display text-base font-bold text-foreground">
              {displayName}
            </span>
            {isMe && (
              <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">
                Toi
              </span>
            )}
            <span className="rounded-md border bg-muted/60 px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
              {patrolName}
            </span>
            {isChef ? (
              <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-600">
                Staff
              </span>
            ) : scoutYear ? (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                {scoutYear}
                {scoutYear === 1 ? "re" : "e"} année
              </span>
            ) : null}
            {yellowJersey && (
              <span className="rounded-full bg-yellow-400 px-2 py-0.5 text-[10px] font-bold text-yellow-950">
                Maillot jaune
              </span>
            )}
            {climberJersey && (
              <span className="rounded-full border border-red-500 bg-white px-2 py-0.5 text-[10px] font-bold text-red-600">
                Maillot à pois
              </span>
            )}
            {whiteJersey && (
              <span className="rounded-full border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700">
                Maillot blanc
              </span>
            )}
          </div>
          <div className="font-display text-lg font-black text-foreground flex items-center gap-1">
            <ModeIcon mode={sportMode} className="h-4 w-4" colored />
            <span className="tabular-nums">{formatKm(km)}</span>{" "}
            <span className="text-xs font-semibold text-muted-foreground">km</span>
          </div>
        </div>

        <div className="mt-2">
          <CumulativeDistanceBadges totals={distanceTotals} />
        </div>

        <div className="mt-2 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-700",
                rank === 1 && isRanked
                  ? "bg-gradient-to-r from-amber-500 to-primary"
                  : sportMode === "course"
                    ? "bg-purple-600"
                    : sportMode === "marche"
                      ? "bg-sky-600"
                      : "bg-primary",
              )}
              style={{ width: `${percentage}%` }}
            />
          </div>
          <span className="shrink-0 text-xs font-medium text-muted-foreground">
            {dplus > 0
              ? `${Math.round(dplus).toLocaleString("fr-BE")} m D+`
              : `${km.toFixed(1)} km`}
          </span>
        </div>
      </div>
    </button>
  );
}
