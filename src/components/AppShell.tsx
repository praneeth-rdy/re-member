import { NavLink, Link, Outlet, useLocation } from "react-router";
import { motion, useReducedMotion } from "motion/react";
import { House, Settings as Cog, Upload } from "lucide-react";
import { Wordmark } from "./Logo";
import { BrandIcon } from "./BrandIcon";
import { useStreak } from "../lib/hooks";
import { useStore } from "../lib/store";

const NAV = [
  { to: "/", label: "Home", icon: House, end: true },
  { to: "/import", label: "Import", icon: Upload, end: false },
  { to: "/settings", label: "Settings", icon: Cog, end: false },
];

export function AppShell() {
  const { pathname } = useLocation();
  const reduce = useReducedMotion();
  const streak = useStreak();
  const newcomer = useStore((st) => Object.keys(st.stacks).length === 0);
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-4 px-4 sm:px-6">
          <Link
            to="/"
            className="tap -ml-1 rounded-lg p-1"
            aria-label="remember home"
          >
            <Wordmark className="h-7" />
          </Link>
          <nav
            className="ml-4 hidden items-center gap-1 sm:flex"
            aria-label="Main"
          >
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  `tap rounded-full px-4 py-2 text-sm font-bold ${isActive ? "bg-fg text-bg" : "text-muted hover:bg-fg/6 hover:text-fg"}`
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {/* a streak means nothing to someone who hasn't made a stack yet */}
            {newcomer ? (
              <Link
                to="/privacy"
                className="hidden rounded-full px-3 py-2 text-sm font-bold text-muted hover:text-fg sm:inline-flex"
              >
                Privacy
              </Link>
            ) : (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full py-1.5 pr-3 pl-2 font-mono text-xs font-medium ${streak.reviewedToday ? "bg-nailed text-ink" : "bg-surface text-muted"}`}
                title={
                  streak.reviewedToday
                    ? "Streak ticked for today"
                    : streak.current
                      ? "Review one card to keep your streak"
                      : "Review a card to start a streak"
                }
              >
                <BrandIcon name="streak" className="size-[18px]" />
                <span>
                  {streak.current} {streak.current === 1 ? "day" : "days"}
                </span>
              </span>
            )}
          </div>
        </div>
      </header>

      <motion.main
        key={pathname}
        id="main"
        className="mx-auto max-w-5xl px-4 pt-6 pb-32 sm:px-6 sm:pt-10"
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      >
        <Outlet />
      </motion.main>

      {/* thumb-reach tab bar on phones */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md sm:hidden"
      >
        <div className="grid grid-cols-3">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `tap flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-bold ${isActive ? "text-fg" : "text-muted"}`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`grid h-7 w-12 place-items-center rounded-full transition-colors ${isActive ? "bg-nailed text-ink" : ""}`}
                  >
                    <n.icon className="size-[18px]" strokeWidth={2.2} />
                  </span>
                  {n.label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
