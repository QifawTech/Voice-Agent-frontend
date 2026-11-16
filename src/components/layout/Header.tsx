import { useLocation } from "react-router-dom";
import { Menu, AudioLines, ShieldCheck } from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import { titleFor } from "./nav";

interface Props {
  onMenuClick: () => void;
}

export default function Header({ onMenuClick }: Props) {
  const user = useAuthStore((s) => s.user);
  const { pathname } = useLocation();
  const isSuperAdmin = user?.role === "super_admin";

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border bg-bg/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-2">
        <button
          onClick={onMenuClick}
          aria-label="Open navigation"
          className="-ml-2 flex h-11 w-11 items-center justify-center rounded-ctl text-text-muted transition-colors hover:bg-bg-hover hover:text-text lg:hidden"
        >
          <Menu size={20} />
        </button>

        {/* Brand stands in for the hidden rail on small screens */}
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-on-accent lg:hidden">
          <AudioLines size={15} strokeWidth={2.25} />
        </div>

        <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-2 text-sm lg:flex">
          <span className="text-text-dim">Console</span>
          <span aria-hidden className="text-border-strong">/</span>
          <span aria-current="page" className="truncate font-medium text-text">
            {titleFor(pathname)}
          </span>
        </nav>
      </div>

      <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-bg-card px-2.5 py-1 text-xs font-medium text-text-muted">
        <ShieldCheck size={13} className={isSuperAdmin ? "text-accent" : "text-success"} />
        {isSuperAdmin ? "Super admin" : "Account admin"}
      </span>
    </header>
  );
}
