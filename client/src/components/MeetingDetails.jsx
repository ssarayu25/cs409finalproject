export default function MeetingDetails({ meetings }) {
  if (!meetings.length) return <p>Meeting information not published.</p>;
  return meetings.map((meeting, index) => (
    <div className="meeting-details" key={`${meeting.typeCode}-${index}`}>
      <strong>{meeting.type || 'Meeting'}</strong>
      <span>{[meeting.days, [meeting.start, meeting.end].filter(Boolean).join('–')].filter(Boolean).join(' · ') || 'Time not published'}</span>
      <span>{meeting.instructors.join(', ') || 'Instructor not published'}</span>
      <span>{[meeting.building, meeting.room].filter(Boolean).join(', ') || 'Location not published'}</span>
      {meeting.dateRange && <span>{meeting.dateRange}</span>}
    </div>
  ));
}
