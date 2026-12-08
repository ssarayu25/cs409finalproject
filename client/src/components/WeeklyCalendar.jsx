import { useState } from 'react';
import Button from './Button';

const DAYS = [['M', 'Monday'], ['T', 'Tuesday'], ['W', 'Wednesday'], ['R', 'Thursday'], ['F', 'Friday'], ['S', 'Saturday'], ['U', 'Sunday']];
const COLORS = ['#dbe8f9', '#ffe4d2', '#e3eddd', '#efe4f6', '#f7e9bc', '#d6eeee', '#f4dce4'];
const HOUR_HEIGHT = 64;

function minutes(value) {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(value);
  if (!match) return 0;
  const period = match[3]?.toUpperCase();
  const hour = period ? Number(match[1]) % 12 + (period === 'PM' ? 12 : 0) : Number(match[1]);
  return hour * 60 + Number(match[2]);
}

function placeEvents(events) {
  const sorted = [...events].sort((a, b) => a.start - b.start || a.end - b.end);
  const clusters = [];
  let cluster = [];
  let end = -1;
  for (const event of sorted) {
    if (cluster.length && event.start >= end) {
      clusters.push(cluster);
      cluster = [];
      end = -1;
    }
    cluster.push(event);
    end = Math.max(end, event.end);
  }
  if (cluster.length) clusters.push(cluster);
  return clusters.flatMap((items) => {
    const laneEnds = [];
    const placed = items.map((event) => {
      let lane = laneEnds.findIndex((laneEnd) => laneEnd <= event.start);
      if (lane === -1) lane = laneEnds.length;
      laneEnds[lane] = event.end;
      return { ...event, lane };
    });
    return placed.map((event) => ({ ...event, lanes: laneEnds.length }));
  });
}

export default function WeeklyCalendar({ schedule, breaks = [], onLock }) {
  const [detail, setDetail] = useState(null);
  const courseKeys = [...new Set(schedule.map((item) => `${item.subject} ${item.number}`))];
  const events = schedule.flatMap((item) => item.section.meetings.flatMap((meeting, index) =>
    [...meeting.days].map((day) => ({
      key: `${item.subject}-${item.number}-${item.section.crn}-${index}-${day}`,
      day, start: minutes(meeting.start), end: minutes(meeting.end), item, meeting,
      color: COLORS[courseKeys.indexOf(`${item.subject} ${item.number}`) % COLORS.length],
    }))));
  const breakEvents = breaks.flatMap((item, index) => [...item.days].map((day) => ({
    key: `break-${index}-${day}`, day, start: minutes(item.start), end: minutes(item.end), break: item,
  })));
  const allEvents = [...events, ...breakEvents];
  const visibleDays = DAYS.filter(([day], index) => index < 5 || allEvents.some((event) => event.day === day));
  const startHour = Math.min(7, Math.floor(Math.min(...allEvents.map((event) => event.start)) / 60));
  const endHour = Math.max(19, Math.ceil(Math.max(...allEvents.map((event) => event.end)) / 60));
  const height = (endHour - startHour) * HOUR_HEIGHT;
  const hours = Array.from({ length: endHour - startHour }, (_, index) => startHour + index);
  const select = (event) => setDetail(event.item ? event : null);

  function eventContent(event) {
    return event.item ? `${event.item.subject} ${event.item.number} · ${event.item.section.number}` : (event.break.label || 'Break');
  }

  return (
    <div className="calendar-wrapper">
      <div className="weekly-calendar">
        <div className="calendar-header" style={{ gridTemplateColumns: `54px repeat(${visibleDays.length}, minmax(0, 1fr))` }}>
          <span>CT</span>{visibleDays.map(([day, label]) => <strong key={day}>{label}</strong>)}
        </div>
        <div className="calendar-body" style={{ gridTemplateColumns: `54px repeat(${visibleDays.length}, minmax(0, 1fr))` }}>
          <div className="calendar-hours" style={{ height }}>
            {hours.map((hour) => <span key={hour} style={{ top: (hour - startHour) * HOUR_HEIGHT }}>{hour % 12 || 12} {hour < 12 ? 'AM' : 'PM'}</span>)}
          </div>
          {visibleDays.map(([day]) => (
            <div className="calendar-day" key={day} style={{ height }}>
              {placeEvents(allEvents.filter((event) => event.day === day)).map((event) => {
                const style = {
                  top: (event.start - startHour * 60) * HOUR_HEIGHT / 60,
                  height: (event.end - event.start) * HOUR_HEIGHT / 60,
                  left: `${event.lane * 100 / event.lanes}%`, width: `${100 / event.lanes}%`,
                  backgroundColor: event.color,
                };
                return event.item
                  ? <button className="calendar-event" key={event.key} style={style} onClick={() => select(event)} title={`${eventContent(event)} ${event.meeting.start}–${event.meeting.end}`}><strong>{eventContent(event)}</strong><span>{event.meeting.start}–{event.meeting.end}</span></button>
                  : <div className="calendar-event calendar-break" key={event.key} style={style}><strong>{eventContent(event)}</strong><span>{event.break.start}–{event.break.end}</span></div>;
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="calendar-mobile">
        {visibleDays.map(([day, label]) => (
          <div className="mobile-day" key={day}>
            <h4>{label}</h4>
            {allEvents.filter((event) => event.day === day).sort((a, b) => a.start - b.start).map((event) =>
              event.item
                ? <button key={event.key} className="mobile-event" style={{ backgroundColor: event.color }} onClick={() => select(event)}><strong>{eventContent(event)}</strong><span>{event.meeting.start}–{event.meeting.end}</span></button>
                : <div key={event.key} className="mobile-event mobile-break"><strong>{eventContent(event)}</strong><span>{event.break.start}–{event.break.end}</span></div>)}
            {!allEvents.some((event) => event.day === day) && <p>No classes or breaks.</p>}
          </div>
        ))}
      </div>
      {detail && (
        <div className="calendar-detail" role="status">
          <h3>{detail.item.subject} {detail.item.number}: {detail.item.title}</h3>
          <p>Section {detail.item.section.number} · CRN {detail.item.section.crn} · {detail.meeting.type}</p>
          <p>{detail.meeting.days} · {detail.meeting.start}–{detail.meeting.end} · {detail.meeting.instructors.join(', ') || 'Instructor not published'}</p>
          <p>{[detail.meeting.building, detail.meeting.room].filter(Boolean).join(', ') || 'Location not published'}</p>
          {detail.item.section.coRequest && <p>Co-registration information: {detail.item.section.coRequest}</p>}
          {detail.item.section.restrictions.map((note) => <p key={note}>{note}</p>)}
          {onLock && <Button variant="secondary" onClick={() => onLock(detail.item)}>Lock this section for regeneration</Button>}
          <button className="text-button calendar-close" onClick={() => setDetail(null)}>Close details</button>
        </div>
      )}
    </div>
  );
}
