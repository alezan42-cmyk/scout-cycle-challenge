/**
 * Version de test (aperçu Cloudflare Pages d'une branche autre que « main »).
 *
 * Les aperçus lisent la vraie base de données : sans protection, un essai
 * modifierait les kilomètres des scouts. Ici, on laisse passer la lecture et la
 * connexion, et on refuse tout le reste avant même d'appeler Supabase.
 */
export const IS_TEST_SITE = __APP_BRANCH__ !== "" && __APP_BRANCH__ !== "main";

/** Fonctions SQL appelées en POST mais qui ne font que lire. */
const READ_ONLY_RPC = new Set([
  "has_role",
  "leaderboard",
  "scout_challenge_leaderboard",
  "staff_birthday_dates",
  "upcoming_birthdays",
]);

const BLOCKED_MESSAGE = "Version de test : rien n'est enregistré, le vrai site n'est pas modifié.";

function isAllowed(method: string, path: string): boolean {
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    // Les fonctions serveur peuvent agir même en GET.
    return !path.startsWith("/functions/");
  }
  if (method !== "POST") return false;
  if (path === "/auth/v1/token") return true;
  if (path.startsWith("/rest/v1/rpc/")) return READ_ONLY_RPC.has(path.split("/").pop() ?? "");
  // Liens temporaires et listes de fichiers : lecture seule.
  return /^\/storage\/v1\/object\/(sign|list)\//.test(path);
}

/** Réponse à renvoyer à la place de Supabase, ou null si l'appel peut partir. */
export function testSiteResponse(input: RequestInfo | URL, init?: RequestInit): Response | null {
  if (!IS_TEST_SITE) return null;
  const request = typeof Request !== "undefined" && input instanceof Request ? input : null;
  const method = (init?.method ?? request?.method ?? "GET").toUpperCase();
  const path = new URL(request?.url ?? String(input)).pathname;
  if (isAllowed(method, path)) return null;
  // Se déconnecter du test ne doit pas déconnecter les autres appareils.
  if (path === "/auth/v1/logout") return new Response(null, { status: 204 });
  return new Response(
    JSON.stringify({ code: "test_site", message: BLOCKED_MESSAGE, msg: BLOCKED_MESSAGE }),
    { status: 403, headers: { "Content-Type": "application/json" } },
  );
}
