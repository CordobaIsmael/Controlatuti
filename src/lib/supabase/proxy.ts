import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Fast local JWT verification via cached JWKS (~1-2ms instead of network getUser on every navigation)
  const { data } = await supabase.auth.getClaims();
  const hasSession = Boolean(data?.claims);

  const pathname = request.nextUrl.pathname;
  const isPublicLanding = pathname === "/landing";
  const isAuthPage = pathname.startsWith("/login") || pathname.startsWith("/auth");
  const isApiRoute = pathname.startsWith("/api/");

  if (!hasSession && !isPublicLanding && !isAuthPage && !isApiRoute) {
    const url = request.nextUrl.clone();
    url.pathname = pathname === "/" ? "/landing" : "/login";
    return NextResponse.redirect(url);
  }

  if (hasSession && pathname.startsWith("/login")) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
