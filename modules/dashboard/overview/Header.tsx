"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  Calendar,
  ChartNoAxesColumnIncreasing,
  ChartLine,
  Check,
  ChevronDown,
  LogOut,
  Moon,
  Search,
  Sun,
} from "lucide-react";
import { toast } from "sonner";

import { BrandMark } from "@/components/BrandMark";
import { ModeToggle } from "@/components/mode-toggle";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SITE_CONFIG } from "@/constants/site";
import { signOut } from "@/lib/auth/sign-out";
import { writeHistoryUrl } from "@/modules/dashboard/history";
import { clock, dateLabel, duration, weekLabel, type Overview } from "./model";
import s from "./overview.module.css";

type Props = {
  name?: string;
  avatar?: string | null;
  data?: Overview;
  demo?: boolean;
  insights?: boolean;
  accountSlot?: ReactNode;
  searchReady?: boolean;
};

export function Account({ name = "Account", avatar, demo }: Props) {
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={s.account} aria-label="Account menu">
        <Avatar className={s.avatar}>
          {avatar && <AvatarImage src={avatar} alt="" referrerPolicy="no-referrer" />}
          <AvatarFallback className="bg-transparent">{initials}</AvatarFallback>
        </Avatar>
        <ChevronDown size={19} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 [&_[role=menuitem]]:min-h-11">
        <DropdownMenuLabel className="truncate">{demo ? "Demo account" : name}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-muted-foreground">Theme</DropdownMenuLabel>
        {["light", "dark", "system"].map((item) => (
          <DropdownMenuItem key={item} className="capitalize" onSelect={() => setTheme(item)}>
            {item[0].toUpperCase() + item.slice(1)} {theme === item && <Check className="ml-auto" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <a href={SITE_CONFIG.githubUrl} target="_blank" rel="noopener noreferrer">
            GitHub <ArrowUpRight />
          </a>
        </DropdownMenuItem>
        {demo ? (
          <DropdownMenuItem asChild>
            <Link href="/dashboard" prefetch={false}>
              My dashboard
            </Link>
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem
            onSelect={async () => {
              try {
                await signOut(() => router.replace("/"));
              } catch {
                toast.error("Couldn’t sign out. Please try again.");
              }
            }}
          >
            <LogOut /> Sign out
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MeetingSearch({
  data,
  opener,
  close,
}: {
  data: Overview;
  opener: HTMLButtonElement;
  close: () => void;
}) {
  const [query, setQuery] = useState("");
  const matches = data.meetings.filter((item) =>
    item.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        className={`${s.searchDialog} max-h-[85dvh] overflow-auto font-sans`}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          opener.focus();
        }}
      >
        <DialogTitle className="font-serif text-3xl">Meetings</DialogTitle>
        <DialogDescription>
          {weekLabel(data.week)} · {data.zone}
        </DialogDescription>
        <input
          className={s.searchField}
          type="search"
          aria-label="Search meetings"
          placeholder="Search this week"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <ul className={`${s.searchList} divide-y overflow-auto`}>
          {matches.map((item) => (
            <li key={item.uid} className="py-3">
              <strong className="block wrap-anywhere">{item.title}</strong>
              {dateLabel(item.date, "ddd, MMM D")} · {clock(item.start, data)} · {duration(item.minutes)}
            </li>
          ))}
          {!matches.length && <li>No matching meetings this week.</li>}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

function DashboardNavLink({
  href,
  demo,
  current,
  children,
}: {
  href: string;
  demo?: boolean;
  current?: boolean;
  children: ReactNode;
}) {
  if (!demo) {
    return (
      <Link href={href} prefetch={false} aria-current={current ? "page" : undefined}>
        {children}
      </Link>
    );
  }
  return (
    <a
      href={href}
      aria-current={current ? "page" : undefined}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        event.preventDefault();
        writeHistoryUrl(href, "push");
      }}
    >
      {children}
    </a>
  );
}

export function DashboardHeader({
  data,
  demo,
  insights,
  accountSlot,
  searchReady,
  ...account
}: Props) {
  const [searchOpener, setSearchOpener] = useState<HTMLButtonElement | null>(null);
  const path = demo ? "/demo" : "/dashboard";
  const canSearch = searchReady ?? !!data;
  return (
    <header className={s.header}>
      <div className={s.headerInner}>
        <Link href="/" className={s.brand}>
          <BrandMark />
          {SITE_CONFIG.name}
        </Link>
        <nav aria-label="Dashboard" className={s.nav}>
          <DashboardNavLink href={path} demo={demo} current={!insights}>
            <ChartNoAxesColumnIncreasing />
            Overview
          </DashboardNavLink>
          {insights ? (
            <DashboardNavLink href={path} demo={demo}>
              <Calendar />
              Meetings
            </DashboardNavLink>
          ) : (
            <button
              disabled={!canSearch}
              onClick={(event) => {
                if (canSearch) setSearchOpener(event.currentTarget);
              }}
            >
              <Calendar />
              Meetings
            </button>
          )}
          <DashboardNavLink href={path + "?view=insights"} demo={demo} current={insights}>
            <ChartLine />
            Insights
          </DashboardNavLink>
        </nav>
        {canSearch && data && (
          <button
            aria-label="Search meetings"
            className={s.search}
            onClick={(event) => setSearchOpener(event.currentTarget)}
          >
            <Search />
          </button>
        )}
        <ModeToggle>
          <button className={s.theme} aria-label="Toggle theme">
            <Moon className={s.themeMoon} aria-hidden />
            <Sun className={s.themeSun} aria-hidden />
          </button>
        </ModeToggle>
        {accountSlot ?? <Account demo={demo} {...account} />}
      </div>
      {searchOpener && canSearch && data && (
        <MeetingSearch data={data} opener={searchOpener} close={() => setSearchOpener(null)} />
      )}
    </header>
  );
}
