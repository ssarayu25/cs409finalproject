import { useEffect, useRef, useState } from 'react';
import Button from '../components/Button';
import Card from '../components/Card';
import WeeklyCalendar from '../components/WeeklyCalendar';
import { useSelections } from '../components/SelectionContext';
import { generateSchedules, getSections, getCourse } from '../services/api';
import { formatTerm } from '../utils/formatTerm';
import { saveSchedule } from '../utils/savedSchedules';
import '../styles/courses.css';
import '../styles/schedule.css';

const DAYS = [['M', 'Mon'], ['T', 'Tue'], ['W', 'Wed'], ['R', 'Thu'], ['F', 'Fri'], ['S', 'Sat'], ['U', 'Sun']];
const emptyBreak = { label: '', days: '', start: '12:00', end: '13:00' };
const keyFor = (course) => `${course.term}|${course.subject}|${course.number}`;

function summary(schedule) {
  const days = new Set();
  const byDay = {};
  for (const item of schedule) {
    for (const meeting of item.section.meetings) {
      for (const day of meeting.days) {
        days.add(day);
        (byDay[day] ||= []).push(meeting);
      }
    }
  }
  const minutes = (time) => {
    const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(time);
    if (!match) return 0;
    const period = match[3]?.toUpperCase();
    return (period ? Number(match[1]) % 12 + (period === 'PM' ? 12 : 0) : Number(match[1])) * 60 + Number(match[2]);
  };
  let gap = 0;
  for (const meetings of Object.values(byDay)) {
    const ordered = [...meetings].sort((a, b) => minutes(a.start) - minutes(b.start));
    for (let i = 1; i < ordered.length; i++) gap += Math.max(0, minutes(ordered[i].start) - minutes(ordered[i - 1].end));
  }
  return { days: DAYS.filter(([day]) => days.has(day)).map(([, label]) => label).join(', ') || 'None', gap };
}

export default function ScheduleGenerator() {
  const { desiredCourses, removeDesiredCourse, selections, planner, setPlanner } = useSelections();
  const [sectionData, setSectionData] = useState({});
  const [sectionsLoading, setSectionsLoading] = useState(false);
  const [sectionError, setSectionError] = useState('');
  const [sectionRetry, setSectionRetry] = useState(0);
  const [draft, setDraft] = useState(emptyBreak);
  const [editing, setEditing] = useState(null);
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [index, setIndex] = useState(0);
  const [comparison, setComparison] = useState([]);
  const [showComparison, setShowComparison] = useState(false);
  const request = useRef(null);
  const terms = [...new Set(desiredCourses.map((course) => course.term))];
  const term = terms.includes(planner.term) ? planner.term : terms[0] || '';
  const courses = desiredCourses.filter((course) => course.term === term);
  const courseSignature = courses.map(keyFor).join(',');

  useEffect(() => {
    const controller = new AbortController();
    if (!courseSignature) {
      setSectionData({});
      setSectionsLoading(false);
      setSectionError('');
      return () => controller.abort();
    }
    setSectionsLoading(true);
    setSectionError('');
    Promise.all(courses.map(async (course) => [keyFor(course), (await getSections(term, course.subject, course.number, controller.signal)).sections]))
      .then((items) => setSectionData(Object.fromEntries(items)))
      .catch((err) => { if (err.name !== 'AbortError') setSectionError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setSectionsLoading(false); });
    return () => controller.abort();
  }, [term, courseSignature, sectionRetry]);

  useEffect(() => () => request.current?.abort(), []);

  const preferences = {
    term,
    courses: courses.map((course) => ({
      subject: course.subject,
      number: course.number,
      lockedCrns: planner.preferences[keyFor(course)]?.lockedCrns || [],
      excludedCrns: planner.preferences[keyFor(course)]?.excludedCrns || [],
    })),
    breaks: planner.breaks,
    padding: planner.padding,
  };
  const fingerprint = JSON.stringify(preferences);
  const result = planner.result?.fingerprint === fingerprint ? planner.result : null;

  function updatePreference(course, crn, field, checked) {
    const key = keyFor(course);
    setPlanner((previous) => {
      const current = previous.preferences[key] || { lockedCrns: [], excludedCrns: [] };
      let lockedCrns = [...current.lockedCrns];
      let excludedCrns = [...current.excludedCrns];
      if (field === 'lockedCrns') {
        lockedCrns = checked ? [...lockedCrns, crn] : lockedCrns.filter((item) => item !== crn);
        if (checked) excludedCrns = excludedCrns.filter((item) => item !== crn);
      } else {
        excludedCrns = checked ? [...excludedCrns, crn] : excludedCrns.filter((item) => item !== crn);
        if (checked) lockedCrns = lockedCrns.filter((item) => item !== crn);
      }
      return { ...previous, preferences: { ...previous.preferences, [key]: { lockedCrns, excludedCrns } } };
    });
  }

  function lockFromCalendar(item) {
    const course = courses.find((entry) => entry.subject === item.subject && entry.number === item.number);
    if (!course) return;
    const key = keyFor(course);
    const type = item.section.meetings[0]?.typeCode;
    setPlanner((previous) => {
      const current = previous.preferences[key] || { lockedCrns: [], excludedCrns: [] };
      const sameType = new Set((sectionData[key] || []).filter((section) => section.meetings.some((meeting) => meeting.typeCode === type)).map((section) => section.crn));
      return { ...previous, preferences: { ...previous.preferences, [key]: {
        lockedCrns: [...current.lockedCrns.filter((crn) => !sameType.has(crn)), item.section.crn],
        excludedCrns: current.excludedCrns.filter((crn) => crn !== item.section.crn),
      } } };
    });
    setShowComparison(false);
    setError('Section locked. Generate schedules again to apply the change.');
  }

  function saveBreak(event) {
    event.preventDefault();
    if (!draft.days || !draft.start || !draft.end || draft.start >= draft.end) {
      setFormError('Choose at least one day and an end time after the start time.');
      return;
    }
    setPlanner((previous) => {
      const breaks = [...previous.breaks];
      if (editing === null) breaks.push(draft);
      else breaks[editing] = draft;
      return { ...previous, breaks };
    });
    setDraft(emptyBreak);
    setEditing(null);
    setFormError('');
  }

  async function runGeneration(more = false) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError('');
    if (!more) { setComparison([]); setShowComparison(false); setIndex(0); }
    try {
      const data = await generateSchedules({ ...preferences, offset: more ? result.schedules.length : 0, limit: 20 }, controller.signal);
      setPlanner((previous) => ({ ...previous, result: {
        ...data,
        fingerprint,
        schedules: more && previous.result?.fingerprint === fingerprint
          ? [...previous.result.schedules, ...data.schedules] : data.schedules,
      } }));
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  const selectedSchedules = comparison.map((item) => result?.schedules[item]).filter(Boolean);


  async function handleSaveSchedule() {
    const generatedSchedule = result?.schedules[index];

    if (!generatedSchedule) return;

    try {
      // Get unique courses from the generated schedule.
      const uniqueCourses = [
        ...new Map(
          generatedSchedule.map((item) => [
            `${item.subject}|${item.number}`,
            item,
          ])
        ).values(),
      ];

      // Retrieve course details, including credit hours.
      const courseDetails = await Promise.all(
        uniqueCourses.map(async (item) => {
          const details = await getCourse(
            term,
            item.subject,
            item.number
          );

          console.log(
            `Course details for ${item.subject} ${item.number}:`,
            details
          );

          return {
            subject: item.subject,
            number: item.number,
            title: item.title || details.title,
            creditHours: details.creditHours ?? null,
          };
        })
      );

      saveSchedule({
        name: `Schedule ${index + 1}`,
        term,
        courses: courseDetails,
        schedule: generatedSchedule,
      });

      alert("Schedule saved successfully!");
    } catch (err) {
      console.error("Error saving schedule:", err);
      setError("Could not save this schedule. Please try again.");
    }
  }



  return (
    <section>
      <p className="eyebrow">Course planning / My schedule</p>
      <h1>Schedule Generator</h1>
      <p className="page-description">Build and compare plans using your desired courses and preferences.</p>
      <div className="plan-notice"><strong>Plan only.</strong> IlliniPlan does not register you, check seats, or verify eligibility. Use <a href="https://apps.uillinois.edu/selfservice/" target="_blank" rel="noreferrer">Student Self-Service</a> for registration.</div>
      <p className="small-note">Courses and preferences are temporary and will be lost on refresh.</p>
      <div className="planner-grid">
        <div>
          <Card className="planner-card">
            <div className="planner-title"><h2>Desired Courses</h2><Button variant="secondary" to={term ? `/courses?term=${term}` : '/courses'}>Add Course</Button></div>
            {terms.length > 1 && <label className="planner-label">Semester<select value={term} onChange={(event) => setPlanner((previous) => ({ ...previous, term: event.target.value }))}>{terms.map((item) => <option key={item} value={item}>{formatTerm(item)}</option>)}</select></label>}
            {!courses.length && <p>No courses added yet. Search for a course and choose Add Course.</p>}
            {courses.length > 0 && <p className="small-note">{formatTerm(term)} · {courses.length} {courses.length === 1 ? 'course' : 'courses'}</p>}
            {sectionsLoading && <p role="status">Loading available sections...</p>}
            {sectionError && <p className="error-message" role="alert">{sectionError} <button className="text-button" onClick={() => setSectionRetry((value) => value + 1)}>Try again</button></p>}
            {courses.map((course) => {
              const key = keyFor(course);
              const choices = sectionData[key] || [];
              const pref = planner.preferences[key] || { lockedCrns: [], excludedCrns: [] };
              return (
                <div className="desired-course" key={key}>
                  <div className="desired-heading"><div><strong>{course.subject} {course.number}</strong><span>{course.title}</span></div><button className="text-button" onClick={() => removeDesiredCourse(course.term, course.subject, course.number)} aria-label={`Remove ${course.subject} ${course.number}`}>Remove</button></div>
                  <details>
                    <summary>View sections and preferences</summary>
                    {choices.length === 0 && <p className="small-note">{sectionsLoading ? 'Loading sections...' : 'No sections available.'}</p>}
                    {choices.map((section) => (
                      <div className="section-preference" key={section.crn}>
                        <div><strong>{section.number}</strong> · CRN {section.crn} · {section.meetings.map((meeting) => meeting.type).filter(Boolean).join(', ') || 'Type not published'}
                          {selections.some((item) => item.term === term && item.section.crn === section.crn) && <span> · previously selected</span>}
                        </div>
                        <div className="preference-controls">
                          <label><input type="checkbox" checked={pref.lockedCrns.includes(section.crn)} onChange={(event) => updatePreference(course, section.crn, 'lockedCrns', event.target.checked)} /> Lock</label>
                          <label><input type="checkbox" checked={pref.excludedCrns.includes(section.crn)} onChange={(event) => updatePreference(course, section.crn, 'excludedCrns', event.target.checked)} /> Exclude</label>
                        </div>
                      </div>
                    ))}
                  </details>
                </div>
              );
            })}
          </Card>
          <Card className="planner-card">
            <h2>Scheduling Preferences</h2>
            <label className="planner-label">Class padding
              <select value={planner.padding} onChange={(event) => setPlanner((previous) => ({ ...previous, padding: Number(event.target.value) }))}>
                {[0, 10, 15, 30].map((value) => <option key={value} value={value}>{value} minutes</option>)}
              </select>
            </label>
            <h3>Breaks</h3>
            {planner.breaks.map((item, breakIndex) => (
              <div className="break-item" key={`${breakIndex}-${item.label}`}>
                <span><strong>{item.label || 'Break'}</strong> · {item.days} · {item.start}–{item.end}</span>
                <div><button className="text-button" onClick={() => { setEditing(breakIndex); setDraft(item); }}>Edit</button>{' · '}<button className="text-button" onClick={() => { setPlanner((previous) => ({ ...previous, breaks: previous.breaks.filter((_, i) => i !== breakIndex) })); setEditing(null); setDraft(emptyBreak); }}>Remove</button></div>
              </div>
            ))}
            <form onSubmit={saveBreak}>
              <label className="planner-label">Break label (optional)<input maxLength={80} value={draft.label} onChange={(event) => setDraft({ ...draft, label: event.target.value })} /></label>
              <fieldset className="day-options"><legend>Break days</legend>{DAYS.map(([day, label]) => <label key={day}><input type="checkbox" checked={draft.days.includes(day)} onChange={(event) => setDraft({ ...draft, days: event.target.checked ? DAYS.map(([value]) => value).filter((value) => value === day || draft.days.includes(value)).join('') : draft.days.replace(day, '') })} />{label}</label>)}</fieldset>
              <div className="break-times">
                <label className="planner-label">Start<input type="time" required value={draft.start} onChange={(event) => setDraft({ ...draft, start: event.target.value })} /></label>
                <label className="planner-label">End<input type="time" required value={draft.end} onChange={(event) => setDraft({ ...draft, end: event.target.value })} /></label>
              </div>
              {formError && <p className="error-message" role="alert">{formError}</p>}
              <div className="planner-actions"><Button type="submit" variant="secondary">{editing === null ? 'Add Break' : 'Update Break'}</Button>{editing !== null && <Button variant="secondary" onClick={() => { setEditing(null); setDraft(emptyBreak); setFormError(''); }}>Cancel</Button>}</div>
            </form>
          </Card>
          <div className="planner-actions"><Button disabled={!courses.length || sectionsLoading || !!sectionError || loading} onClick={() => runGeneration()}>{loading ? 'Generating...' : 'Generate Schedules'}</Button></div>
          {error && <p className="error-message" role="alert">{error}</p>}
          {planner.result && !result && <p className="small-note" role="status">Preferences or courses changed. Generate again to update your schedules.</p>}
        </div>
        <div className="schedule-output">
          <h2>Generated Schedules</h2>
          {loading && <p role="status">Generating schedules using current Course Explorer data...</p>}
          {!result && !loading && <p>Add courses, adjust your preferences, and generate schedules.</p>}
          {result && (
            <>
              {result.warnings.map((warning) => <p className="schedule-warning" key={warning}>{warning}</p>)}
              {result.schedules.length === 0 && <p>No compatible schedules were found. Try removing a break, unlocking sections, changing exclusions, or removing a course. Sections with unknown times or dates cannot be checked.</p>}
              {result.schedules.length > 0 && (
                <>
                  <p className="schedule-warning">Planning results only: Course Explorer does not provide all component and pairing rules in a structured form. Verify every course and section combination with UIUC before registration.</p>
                  <div className="schedule-toolbar">
                    <Button variant="secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}>Previous</Button>
                    <strong>Schedule {index + 1} of {result.total === null ? `${result.schedules.length}${result.hasMore ? '+' : ' shown'}` : result.total}</strong>
                    <Button variant="secondary" disabled={index >= result.schedules.length - 1} onClick={() => setIndex(index + 1)}>Next</Button>
                  </div>
                  {result.hasMore && <Button variant="secondary" disabled={loading} onClick={() => runGeneration(true)}>Load More Schedules</Button>}
                  {result.limited && <p className="small-note">Results are limited; the full number of schedules is not known.</p>}
                  <p className="small-note">Dates may differ by section. Overlapping blocks can represent different parts of term. Click a block for details.</p>
                  <WeeklyCalendar key={index} schedule={result.schedules[index]} breaks={planner.breaks} onLock={lockFromCalendar} />
                  
                  <div className="planner-actions">
                    <Button onClick={handleSaveSchedule}>
                      Save Schedule
                    </Button>
                  </div>

                  <div className="compare-controls">
                    <h3>Compare schedules</h3>
                    <p>Select at least two of the loaded schedules.</p>
                    <div className="compare-options">{result.schedules.map((_, scheduleIndex) => <label key={scheduleIndex}><input type="checkbox" checked={comparison.includes(scheduleIndex)} onChange={(event) => setComparison(event.target.checked ? [...comparison, scheduleIndex] : comparison.filter((item) => item !== scheduleIndex))} /> {scheduleIndex + 1}</label>)}</div>
                    <Button variant="secondary" disabled={comparison.length < 2} onClick={() => setShowComparison(!showComparison)}>{showComparison ? 'Hide Comparison' : 'Compare Selected'}</Button>
                  </div>
                  {showComparison && selectedSchedules.length >= 2 && (
                    <div className="comparison-grid">
                      {comparison.map((scheduleIndex) => {
                        const schedule = result.schedules[scheduleIndex];
                        if (!schedule) return null;
                        const info = summary(schedule);
                        const allSummaries = selectedSchedules.map(summary);
                        return (
                          <Card key={scheduleIndex}>
                            <h3>Schedule {scheduleIndex + 1}</h3>
                            <p className={allSummaries.some((other) => other.days !== info.days) ? 'comparison-different' : ''}>Meeting days: {info.days}</p>
                            <p className={allSummaries.some((other) => other.gap !== info.gap) ? 'comparison-different' : ''}>Nominal weekly gaps: {info.gap} minutes</p>
                            {courses.map((course) => {
                              const entries = schedule.filter((item) => item.subject === course.subject && item.number === course.number);
                              const signature = (candidate) => candidate.filter((item) => item.subject === course.subject && item.number === course.number).map((item) => item.section.crn).sort().join(',');
                              const different = selectedSchedules.some((candidate) => signature(candidate) !== signature(schedule));
                              return <div className={different ? 'comparison-different' : 'comparison-same'} key={keyFor(course)}><strong>{course.subject} {course.number}{different ? ' · differs' : ''}</strong>{entries.map((item) => <p key={item.section.crn}>{item.section.number}: {item.section.meetings.map((meeting) => `${meeting.days} ${meeting.start}–${meeting.end}, ${meeting.instructors.join(', ') || 'instructor not published'}`).join('; ')}</p>)}</div>;
                            })}
                            <Button variant="secondary" onClick={() => { setIndex(scheduleIndex); setShowComparison(false); }}>Choose This Schedule</Button>
                          </Card>
                        );
                      })}
                      <p className="small-note">Meeting days and weekly gaps are illustrative and do not account for online locations or different date ranges.</p>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
