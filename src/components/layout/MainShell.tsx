"use client";

import Link from "next/link";
import { ReactNode, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LoginModal } from "@/components/auth/LoginModal";
import { MobileBottomNavigation } from "@/components/layout/MobileBottomNavigation";
import { useAuthStore } from "@/store/auth-store";

export function MainShell({
  children,
  mobileHeaderHidden = false,
  mobileFooterHidden = false,
}: {
  children: ReactNode;
  mobileHeaderHidden?: boolean;
  mobileFooterHidden?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const hydrated = useAuthStore((state) => state.hydrated);
  const accessToken = useAuthStore((state) => state.accessToken);
  const signOutRedirecting = useAuthStore((state) => state.signOutRedirecting);
  const openLoginModal = useAuthStore((state) => state.openLoginModal);
  const closeLoginModal = useAuthStore((state) => state.closeLoginModal);
  const signOut = useAuthStore((state) => state.signOut);
  const finishSignOutRedirect = useAuthStore((state) => state.finishSignOutRedirect);

  const navItems = [
    { href: "/", label: "ABOUT", exact: true },
    { href: "/course/create", label: "코스 만들기" },
    { href: "/course/result", label: "추천 코스", exact: true },
    { href: "/explore", label: "여행 정보", isPublic: true },
    { href: "/records", label: "나의 기록" },
  ];
  const protectedPaths = ["/course/create", "/course/result", "/records", "/my", "/mates"];
  const isProtectedRoute = protectedPaths.some((path) => pathname.startsWith(path));
  const hideFooter = pathname.startsWith("/course/result");
  const mobileNavigationActive = pathname.startsWith("/course/create")
    ? "create"
    : pathname.startsWith("/course/result")
      ? "course"
      : pathname.startsWith("/explore")
        ? "explore"
      : pathname.startsWith("/records") || pathname.startsWith("/course/saved") || pathname.startsWith("/my") || pathname.startsWith("/mates")
        ? "records"
        : null;

  useEffect(() => {
    if (signOutRedirecting) {
      closeLoginModal();

      if (pathname === "/") {
        finishSignOutRedirect();
      } else {
        router.replace("/");
      }
      return;
    }

    if (!hydrated || accessToken || !isProtectedRoute) {
      return;
    }

    openLoginModal("protected-route");
  }, [accessToken, closeLoginModal, finishSignOutRedirect, hydrated, isProtectedRoute, openLoginModal, pathname, router, signOutRedirecting]);

  const handleProtectedNavigation = (href: string) => {
    if (!hydrated) {
      return;
    }

    if (!accessToken) {
      openLoginModal("protected-route");
      return;
    }

    router.push(href);
  };

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className={`sticky top-0 z-20 border-b border-slate-100 bg-white/95 backdrop-blur ${mobileHeaderHidden ? "hidden md:block" : ""}`}>
        <div className="mx-auto flex h-20 max-w-[1240px] items-center justify-between px-4 min-[1280px]:px-0">
          <Link className="tap-target text-2xl font-extrabold tracking-tight text-[#f30031]" href="/">
            PLANLOG
          </Link>
          <nav className="hidden items-center gap-10 text-[17px] md:flex">
            {navItems.map((item) => {
              const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
              const protectedNav = item.href !== "/" && !item.isPublic;

              return (
                <button
                  key={item.label}
                  className={active ? "font-bold text-slate-900" : "text-slate-600"}
                  onClick={() => (protectedNav ? handleProtectedNavigation(item.href) : router.push(item.href))}
                  type="button"
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
          <nav className="hidden items-center gap-3 md:flex">
            <button
              className="inline-flex h-9 items-center justify-center rounded-full border border-[#f30031] px-5 text-[16px] text-slate-900"
              onClick={() => {
                if (!accessToken) {
                  openLoginModal("manual");
                  return;
                }

                signOut();
              }}
              type="button"
            >
              {accessToken ? "로그아웃" : "로그인"}
            </button>
          </nav>
          {!accessToken ? <button className="tap-target inline-flex h-8 items-center justify-center rounded-full border border-[#f30031] px-3 text-[13px] text-slate-900 md:hidden" onClick={() => router.push("/login")} type="button">로그인</button> : <button className="tap-target inline-flex h-8 items-center justify-center rounded-full border border-[#f30031] px-3 text-[13px] text-slate-900 md:hidden" onClick={signOut} type="button">로그아웃</button>}
        </div>
      </header>
      <main className="flex-1">{children}</main>
      {hideFooter ? null : (
        <footer className={`${mobileFooterHidden ? "hidden md:block" : ""} bg-white pb-[113px] pt-[25px] text-center md:pb-[25px] text-[15px] font-semibold leading-[1.4] text-slate-600`}>
          <p>Contact: Hoodiev@google.com</p>
          <p className="mt-2">Copyright © Hoodiev All right reserved.</p>
        </footer>
      )}
      <MobileBottomNavigation active={mobileNavigationActive} />
      <LoginModal />
    </div>
  );
}
