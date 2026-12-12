import { NextResponse, type NextRequest } from "next/server";

/**
 * Premier filtre (rapide, sans base) pour l'administration :
 * sans cookie de session → redirection vers la page de connexion.
 * La VRAIE vérification (session valide en base, compte actif) est faite
 * côté serveur dans chaque page et action (requireAdmin).
 * Les pages publiques de l'admin (connexion, récupération de mot de passe)
 * sont exclues : aucune boucle de redirection possible.
 */
const PUBLIC_ADMIN = ["/admin/connexion", "/admin/recuperation"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isPublic = PUBLIC_ADMIN.some((p) => pathname === p || pathname.startsWith(p + "/"));
  if (pathname.startsWith("/admin") && !isPublic) {
    if (!req.cookies.get("fbx_session")?.value) {
      const url = req.nextUrl.clone();
      url.pathname = "/admin/connexion";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }
  const res = NextResponse.next();
  if (pathname.startsWith("/admin")) res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}

export const config = { matcher: ["/admin/:path*"] };
