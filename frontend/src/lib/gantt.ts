import {
    differenceInCalendarDays,
    eachMonthOfInterval,
    endOfMonth,
    startOfMonth,
  } from "date-fns";
  
  export const PIXELS_PER_DAY = 8;
  
  export function dateToX(
    date: Date,
    timelineStart: Date,
    pixelsPerDay = PIXELS_PER_DAY
  ) {
    return (
      differenceInCalendarDays(
        date,
        timelineStart
      ) * pixelsPerDay
    );
  }
  
  export function getBarGeometry(
    startDate: Date,
    finishDate: Date,
    timelineStart: Date,
    pixelsPerDay = PIXELS_PER_DAY
  ) {
    const left = dateToX(
      startDate,
      timelineStart,
      pixelsPerDay
    );
  
    const right = dateToX(
      finishDate,
      timelineStart,
      pixelsPerDay
    );
  
    return {
      left,
      width: Math.max(
        right - left,
        4
      ),
    };
  }
  
  export function getTimelineMonths(
    timelineStart: Date,
    timelineEnd: Date
  ) {
    return eachMonthOfInterval({
      start: startOfMonth(timelineStart),
      end: startOfMonth(timelineEnd),
    });
  }
  
  export function getMonthWidth(
    month: Date,
    pixelsPerDay = PIXELS_PER_DAY
  ) {
    const start = startOfMonth(month);
    const end = endOfMonth(month);
  
    return (
      differenceInCalendarDays(
        end,
        start
      ) + 1
    ) * pixelsPerDay;
  }