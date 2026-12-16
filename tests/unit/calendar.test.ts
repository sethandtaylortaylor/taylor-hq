import { describe, it, expect } from "vitest";
import { validDay,shiftDate } from "@/lib/calendar";
import { expandEvent } from "@/lib/recurrence";

describe("calendar navigation",()=>{
  it("rejects impossible dates",()=>{
    expect(validDay("2026-02-29")).toBe(false);
    expect(validDay("2028-02-29")).toBe(true);
    expect(validDay("2026-13-02")).toBe(false);
  });
  it("clamps month ends and moves across year boundaries",()=>{
    expect(shiftDate("2026-01-31","month",1)).toBe("2026-02-28");
    expect(shiftDate("2028-03-31","month",-1)).toBe("2028-02-29");
    expect(shiftDate("2026-12-31","week",1)).toBe("2027-01-07");
    expect(shiftDate("2026-03-08","day",1)).toBe("2026-03-09");
  });
  it("respects edits and cancellations on individual recurring all-day events",()=>{
    const override = {originalStart:"2026-12-02T00:00:00Z",isCancelled:false,title:"Updated",notes:null,location:null,startsAt:null,endsAt:null};
    const rows = expandEvent({id:"a",title:"School",allDay:true,category:"school",location:null,notes:null,
      startDate:"2026-12-01",endDate:"2026-12-02",startsAt:null,endsAt:null,memberIds:[],timeZone:"America/Chicago",
      exdates:[],rrule:"FREQ=DAILY;COUNT=3",overrides:[override,{...override,originalStart:"2026-12-03T00:00:00Z",isCancelled:true}]},
      new Date("2026-11-30"),new Date("2026-12-06"));
    expect(rows.map(e=>e.title)).toEqual(["School","Updated"]);
  });
});
