"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Menu, X, Phone } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { navItems } from "@/lib/navigation";
import { siteConfig } from "@/lib/seo";
import { cn } from "@/lib/utils";

const headerCtaClassName =
  "bg-[#165FC7] text-white hover:bg-[#124DA3] shadow-sm font-normal";

const menuEase = "[transition-timing-function:cubic-bezier(0.32,0.72,0,1)]";

export function Header() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 4);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMobileMenuOpen]);

  return (
    <>
      <header
        className={cn(
          "fixed top-0 left-0 right-0 z-50 bg-white transition-shadow duration-300",
          isScrolled && "shadow-[0_4px_16px_rgba(16,18,20,0.08)]"
        )}
        role="banner"
      >
        <div className="container-site">
          <div className="flex h-16 items-center justify-between gap-3 lg:h-[72px]">
            <Logo weight="medium" className="min-w-0 shrink" />

            <nav
              className="hidden items-center gap-8 lg:flex"
              aria-label="Ana menü"
            >
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="font-text text-[15px] font-normal text-foreground/80 hover:text-foreground transition-colors"
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="hidden items-center gap-4 lg:flex">
              <Button
                variant="default"
                size="default"
                className={headerCtaClassName}
                asChild
              >
                <a
                  href={`tel:${siteConfig.phone}`}
                  aria-label="Telefon ile ara"
                >
                  <Phone className="h-4 w-4" strokeWidth={2} />
                  Hemen Ara
                </a>
              </Button>
            </div>

            <button
              type="button"
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#FFF1EB] transition-colors hover:bg-[#FFE4D6] lg:hidden"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Menüyü aç"
              aria-expanded={isMobileMenuOpen}
            >
              <Menu className="h-5 w-5 text-[#101214]" strokeWidth={2} />
            </button>
          </div>
        </div>
      </header>

      <div
        className={cn(
          "fixed inset-0 z-[60] bg-black/40 backdrop-blur-[2px] transition-opacity lg:hidden",
          menuEase,
          isMobileMenuOpen
            ? "opacity-100 duration-400"
            : "pointer-events-none opacity-0 duration-300"
        )}
        onClick={() => setIsMobileMenuOpen(false)}
        aria-hidden="true"
      />

      <div
        className={cn(
          "fixed top-0 right-0 bottom-0 z-[70] w-full max-w-sm bg-white shadow-2xl transition-[translate,visibility] lg:hidden",
          menuEase,
          isMobileMenuOpen
            ? "visible translate-x-0 duration-500"
            : "invisible translate-x-full duration-400"
        )}
        role="dialog"
        aria-modal="true"
        aria-label="Mobil menü"
        aria-hidden={!isMobileMenuOpen}
        inert={!isMobileMenuOpen}
      >
        <div className="flex h-16 items-center justify-between border-b border-border px-6 lg:h-[72px]">
          <Logo weight="medium" layout="stacked" />
          <button
            type="button"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F0F4FA] transition-colors hover:bg-[#E3EBF7]"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-label="Menüyü kapat"
          >
            <X className="h-5 w-5 text-[#101214]" strokeWidth={2} />
          </button>
        </div>

        <nav className="flex flex-col p-6 gap-1" aria-label="Mobil menü">
          {navItems.map((item, index) => (
            <div
              key={item.href}
              className={cn(
                "transition-[opacity,translate]",
                menuEase,
                isMobileMenuOpen
                  ? "translate-y-0 opacity-100 duration-400"
                  : "translate-y-1.5 opacity-0 duration-200"
              )}
              style={{
                transitionDelay: isMobileMenuOpen
                  ? `${120 + index * 45}ms`
                  : "0ms",
              }}
            >
              <Link
                href={item.href}
                className="block py-3 px-4 font-display text-lg font-normal text-foreground hover:bg-secondary rounded-xl transition-colors"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                {item.label}
              </Link>
            </div>
          ))}
        </nav>

        <div
          className={cn(
            "absolute bottom-0 left-0 right-0 border-t border-border p-6 transition-[opacity,translate]",
            menuEase,
            isMobileMenuOpen
              ? "translate-y-0 opacity-100 delay-[280ms] duration-400"
              : "translate-y-3 opacity-0 duration-200"
          )}
        >
          <Button
            variant="default"
            size="lg"
            className={cn("w-full", headerCtaClassName)}
            asChild
          >
            <a
              href={`tel:${siteConfig.phone}`}
              onClick={() => setIsMobileMenuOpen(false)}
            >
              <Phone className="h-4 w-4" strokeWidth={2} />
              Hemen Ara
            </a>
          </Button>
        </div>
      </div>
    </>
  );
}
