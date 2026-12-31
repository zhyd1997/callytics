"use client";

import { useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { bookingDetail } from "@/app/dashboard/booking-detail";
import { clock, dateLabel, localDate, type Meeting, type Overview } from "./model";
import s from "./overview.module.css";

type Detail = Awaited<ReturnType<typeof bookingDetail>>;

export function MeetingDialog({ item, data, demo }: { item: Meeting; data: Overview; demo: boolean }) {
  const [detail, setDetail] = useState<Detail | undefined>();
  const request = useRef(0);
  const load = (open: boolean) => {
    const current = ++request.current;
    setDetail(undefined);
    if (!open || demo) return;
    void bookingDetail(item.uid).catch(() => null).then((value) => {
      if (request.current === current) setDetail(value);
    });
  };
  const time = (value: number) => dateLabel(localDate(value, data.zone), "MMM D, YYYY") + " · " + clock(value, data);
  return (
    <Dialog onOpenChange={load}>
      <DialogTrigger className={s.detailButton} title={item.title}>{item.title}</DialogTrigger>
      <DialogContent className={s.searchDialog}>
        <DialogTitle className="pr-6 wrap-anywhere">{item.title}</DialogTitle>
        <DialogDescription>{item.typeName} · {data.zone}</DialogDescription>
        <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-sm">
          <dt>Start</dt><dd>{time(detail?.start ?? item.start)}</dd>
          <dt>End</dt><dd>{time(detail?.end ?? item.end)}</dd>
          {detail && <><dt>Status</dt><dd className="capitalize">{detail.status.replaceAll("_", " ")}</dd></>}
          {detail?.guests != null && <><dt>Guests</dt><dd>{detail.guests}</dd></>}
          {detail?.created != null && <><dt>Booked</dt><dd>{time(detail.created)}</dd></>}
        </dl>
        {!demo && !detail && (
          <p role="status" className="text-sm">
            {detail === null ? "Extra details unavailable. Showing the saved meeting time." : "Loading details…"}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
