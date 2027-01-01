"use client";

import { Calendar, Check, ChevronDown, SlidersHorizontal } from "lucide-react";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { presetLabel } from "@/lib/insights/range";
import type { InsightsFilterModel } from "@/lib/dto/insights";
import s from "./insights.module.css";

const breakpoint = "(max-width: 1023px)";
function subscribe(onChange: () => void) {
  const mq = window.matchMedia(breakpoint);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

const PRESETS = [
  ["7d", "Last 7 days"],
  ["30d", "Last 30 days"],
  ["90d", "Last 90 days"],
  ["this-month", "This month"],
  ["last-month", "Last month"],
] as const;

export function InsightsFilters({
  data,
  update,
}: {
  data: InsightsFilterModel;
  update: (patch: Record<string, string | null>) => void;
}) {
  const mobile = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(breakpoint).matches,
    () => false,
  );
  const [customFrom, setCustomFrom] = useState(data.range.from);
  const [customTo, setCustomTo] = useState(data.range.to);
  const rangeLabel = `${presetLabel(data.range.preset)} · ${data.rangeLabel}`;
  const eventLabel =
    data.eventTypeId === null
      ? "All event types"
      : (data.eventTypes.find((item) => item.id === data.eventTypeId)?.name ?? `Event type ${data.eventTypeId}`);

  const rangeChoices = (
    <>
      {PRESETS.map(([value, label]) => (
        <Choice
          key={value}
          mobile={mobile}
          plain
          selected={data.range.preset === value}
          onSelect={() => update({ range: value, from: null, to: null })}
        >
          {label}
        </Choice>
      ))}
      <div className={s.customRange}>
        <label>
          From
          <input
            type="date"
            name="from"
            autoComplete="off"
            value={customFrom}
            onChange={(event) => setCustomFrom(event.target.value)}
          />
        </label>
        <label>
          To
          <input
            type="date"
            name="to"
            autoComplete="off"
            value={customTo}
            onChange={(event) => setCustomTo(event.target.value)}
          />
        </label>
        <button
          className={s.reset}
          onClick={() => update({ range: "custom", from: customFrom, to: customTo })}
        >
          Apply custom range
        </button>
      </div>
    </>
  );

  const eventChoices = (
    <>
      <Choice mobile={mobile} selected={data.eventTypeId === null} onSelect={() => update({ eventTypeId: null })}>
        All event types
      </Choice>
      {data.eventTypes.map((item) => (
        <Choice
          key={item.id}
          mobile={mobile}
          selected={data.eventTypeId === item.id}
          onSelect={() => update({ eventTypeId: String(item.id) })}
        >
          {item.name}
        </Choice>
      ))}
    </>
  );

  return (
    <div className={s.filters}>
      <Picker mobile={mobile} desktopDialog label={rangeLabel} icon={<Calendar size={16} />} title="Date range">
        {rangeChoices}
      </Picker>
      <Picker mobile={mobile} label={eventLabel} icon={<SlidersHorizontal size={16} />} title="Event type">
        {eventChoices}
      </Picker>
    </div>
  );
}

function Picker({
  mobile,
  desktopDialog = false,
  label,
  icon,
  title,
  children,
}: {
  mobile: boolean;
  desktopDialog?: boolean;
  label: string;
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  const trigger = (
    <button className={s.select} aria-label={title}>
      {icon}
      <span>{label}</span>
      <ChevronDown size={16} />
    </button>
  );
  if (mobile) {
    return (
      <Drawer>
        <DrawerTrigger asChild>{trigger}</DrawerTrigger>
        <DrawerContent className="px-5 pb-8">
          <DrawerTitle className="my-3 text-lg">{title}</DrawerTitle>
          <DrawerDescription>Filters stay in the URL and apply to every Insights tab.</DrawerDescription>
          <div className="mt-2 max-h-[60dvh] overflow-auto">{children}</div>
        </DrawerContent>
      </Drawer>
    );
  }
  if (desktopDialog) {
    return (
      <Dialog>
        <DialogTrigger asChild>{trigger}</DialogTrigger>
        <DialogContent className="max-h-[85dvh] overflow-auto">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Filters stay in the URL and apply to every Insights tab.</DialogDescription>
          {children}
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-96 min-w-64 overflow-auto">
        <DropdownMenuLabel>{title}</DropdownMenuLabel>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Choice({
  mobile,
  plain = false,
  selected,
  onSelect,
  children,
}: {
  mobile: boolean;
  plain?: boolean;
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  if (mobile || plain) {
    return (
      mobile ? (
        <DrawerClose
          className="flex min-h-12 w-full items-center justify-between border-t text-left"
          onClick={onSelect}
        >
          {children}
          {selected && <Check size={18} />}
        </DrawerClose>
      ) : (
        <button
          className="flex min-h-11 w-full items-center justify-between border-t text-left"
          onClick={onSelect}
        >
          {children}
          {selected && <Check size={18} />}
        </button>
      )
    );
  }
  return (
    <DropdownMenuItem className="min-h-11" onSelect={onSelect}>
      {children}
      {selected && <Check className="ml-auto" />}
    </DropdownMenuItem>
  );
}
