"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Blocks, BookOpen, ShieldCheck, Terminal, UploadCloud } from "lucide-react";

export function Navbar() {
  const pathname = usePathname();

  const navItems = [
    { href: "/", label: "Explorar", icon: Blocks },
    { href: "/dashboard", label: "Subir extensión", icon: UploadCloud },
    { href: "/review", label: "Revisión", icon: ShieldCheck },
    { href: "/docs", label: "CLI & API", icon: BookOpen },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-pulso-border bg-pulso-bg/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500/15 border border-indigo-500/40 text-indigo-400 group-hover:bg-indigo-500/25 transition">
            <Terminal className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-white flex items-center gap-2">
              Pulso Extensions
              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300 border border-emerald-500/30">
                Verificado
              </span>
            </div>
            <p className="text-[11px] text-slate-400 leading-none mt-0.5">
              Marketplace seguro para PulsoEditor
            </p>
          </div>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-indigo-500/20 text-indigo-200 border border-indigo-500/40"
                    : "text-slate-300 hover:bg-pulso-panel hover:text-white border border-transparent"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden sm:inline">{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
