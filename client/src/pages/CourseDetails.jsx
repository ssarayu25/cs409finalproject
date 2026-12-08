import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Button from '../components/Button';
import Card from '../components/Card';
import MeetingDetails from '../components/MeetingDetails';
import RestrictionDialog from '../components/RestrictionDialog';
import { useSelections } from '../components/SelectionContext';
import { getCourse, getSections } from '../services/api';
import { formatTerm } from '../utils/formatTerm';
import '../styles/courses.css';
import {
  fetchGPAData,
  calculateCourseGPA
} from '../utils/gpaCalculator';

const days = [['M', 'Monday'], ['T', 'Tuesday'], ['W', 'Wednesday'], ['R', 'Thursday'], ['F', 'Friday'], ['S', 'Saturday'], ['U', 'Sunday']];

export default function CourseDetails() {
  const { subject, number } = useParams();
  const [params] = useSearchParams();
  const term = params.get('term') || '2027-spring';
  const navigate = useNavigate();
  const { addSelection, removeSelection, selections, desiredCourses, addDesiredCourse } = useSelections();
  const [course, setCourse] = useState(null);
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [instructor, setInstructor] = useState('');
  const [type, setType] = useState('');
  const [day, setDay] = useState('');
  const [warning, setWarning] = useState(null);
  const replacing = selections.find((item) => item.term === term && item.section.crn === params.get('replace') &&
    item.subject === subject && item.number === number);
  const searchParams = new URLSearchParams(params);
  searchParams.delete('replace');
  searchParams.delete('crn');

  const [historicalGPA, setHistoricalGPA] = useState(null);
  const [gpaLoading, setGpaLoading] = useState(true);
  const [gpaError, setGpaError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    Promise.all([getCourse(term, subject, number, controller.signal), getSections(term, subject, number, controller.signal)])
      .then(([courseData, sectionData]) => { setCourse(courseData); setSections(sectionData.sections); })
      .catch((err) => { if (err.name !== 'AbortError') setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [term, subject, number, retry]);

  const instructors = [...new Set(sections.flatMap((section) => section.meetings.flatMap((meeting) => meeting.instructors)))].sort();
  const types = [...new Set(sections.flatMap((section) => section.meetings.map((meeting) => meeting.type)).filter(Boolean))].sort();
  const filtered = sections.filter((section) =>
    (!instructor || section.meetings.some((meeting) => meeting.instructors.includes(instructor))) &&
    (!type || section.meetings.some((meeting) => meeting.type === type)) &&
    (!day || section.meetings.some((meeting) => meeting.days.includes(day))));

  function confirm(section) {
    if (replacing) removeSelection(term, replacing.section.crn);
    addSelection({ term, subject: course.subject, number: course.number, title: course.title, section });
    setWarning(null);
    const next = new URLSearchParams(params);
    next.set('term', term);
    next.set('crn', section.crn);
    next.delete('replace');
    navigate(`/courses/${subject}/${number}/selected?${next}`);
  }

  useEffect(() => {
    let cancelled = false;

    async function loadCourseGPA() {
      setGpaLoading(true);
      setGpaError('');

      try {
        const rows = await fetchGPAData();

        const result = calculateCourseGPA(
          rows,
          subject,
          number
        );

        if (!cancelled) {
          setHistoricalGPA(result);
        }
      } catch (err) {
        console.error('Error loading historical GPA:', err);

        if (!cancelled) {
          setGpaError('Historical GPA unavailable.');
        }
      } finally {
        if (!cancelled) {
          setGpaLoading(false);
        }
      }
    }

    loadCourseGPA();

    return () => {
      cancelled = true;
    };
  }, [subject, number]);
  return (
    <section>
      <Link className="back-link" to={`/courses?${searchParams}`}>‹ Back to search results</Link>
      {loading && <p role="status">Loading course and sections...</p>}
      {error && <div role="alert" className="error-message"><p>{error}</p><Button variant="secondary" onClick={() => setRetry((value) => value + 1)}>Try again</Button></div>}
      {!loading && !error && course && (
        <>
          <h1>{course.subject} {course.number}: {course.title || 'Course details'}</h1>
          <p className="page-description">{formatTerm(term)}</p>
          <div className="confirmation-actions">
            <Button
              variant="secondary"
              disabled={desiredCourses.some((item) => item.term === term && item.subject === course.subject && item.number === course.number)}
              onClick={() => addDesiredCourse({ term, subject: course.subject, number: course.number, title: course.title })}
            >{desiredCourses.some((item) => item.term === term && item.subject === course.subject && item.number === course.number) ? 'Course Added' : 'Add Course'}</Button>
            <Button to="/schedule">View Desired Courses</Button>
          </div>
          <Card className="detail-card">
            <div>
              <h2 className="detail-label">Course description</h2>
              <p>{course.description || 'Description not published.'}</p>
              {course.courseInformation && <><h2 className="detail-label">Course and prerequisite information</h2><p>{course.courseInformation}</p></>}
              {course.scheduleInformation && <><h2 className="detail-label">Schedule information</h2><p>{course.scheduleInformation}</p></>}
              {course.restrictions.length > 0 && <><h2 className="detail-label">Published course restrictions</h2>{course.restrictions.map((item) => <p key={item}>{item}</p>)}</>}
            </div>
            <div>
              <h2 className="detail-label">Credit hours</h2>
              <p>{course.creditHours || 'Not published'}</p>

              <h2 className="detail-label">Historical Average GPA</h2>
              {gpaLoading ? (
                <p>Loading GPA...</p>
              ) : gpaError ? (
                <p>{gpaError}</p>
              ) : historicalGPA ? (
                <><p>{historicalGPA.historicalGPA.toFixed(2)}</p></>
              ) : (
                <p>No historical GPA data available.</p>
              )}
            </div>
          </Card>
          <div className="section-heading">
            <h2>Available sections</h2>
            <p>Compare sections and review published restrictions before adding them to your selection.</p>
            {replacing && <p role="status">Choosing a new section will replace section {replacing.section.number} after you confirm it.</p>}
          </div>
          <div className="section-filters">
            <label>Instructor<select value={instructor} onChange={(event) => setInstructor(event.target.value)}><option value="">All instructors</option>{instructors.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label>Section type<select value={type} onChange={(event) => setType(event.target.value)}><option value="">All types</option>{types.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label>Meeting day<select value={day} onChange={(event) => setDay(event.target.value)}><option value="">All days</option>{days.filter(([code]) => sections.some((section) => section.meetings.some((meeting) => meeting.days.includes(code)))).map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></label>
          </div>
          <p className="small-note" aria-live="polite">Showing {filtered.length} of {sections.length} sections · Days use UIUC abbreviations (R = Thursday, U = Sunday).</p>
          {filtered.length === 0 ? <p>No sections match these filters.</p> : (
            <div className="sections-list">
              <div className="section-table-head" aria-hidden="true"><span>Section</span><span>Meeting details</span><span>Enrollment restrictions</span><span>Action</span></div>
              {filtered.map((section) => {
                const selected = selections.some((item) => item.term === term && item.section.crn === section.crn);
                return (
                  <Card className="section-card" key={section.crn}>
                    <div><strong>{section.number || 'Section'}</strong><span className="section-crn">CRN {section.crn}</span>{section.title && <span className="section-crn">{section.title}</span>}{section.creditHours && <span className="section-crn">{section.creditHours}</span>}</div>
                    <MeetingDetails meetings={section.meetings} />
                    <div>
                      {section.restrictions.length
                        ? <><span className="restriction-indicator">Section notes or restrictions published</span><br /><button className="text-button" onClick={() => setWarning(section)} aria-label={`View restrictions for section ${section.number}, CRN ${section.crn}`}>View restrictions and notes</button></>
                        : <span>Restrictions not listed</span>}
                    </div>
                    <Button disabled={selected} onClick={() => section.restrictions.length ? setWarning(section) : confirm(section)}>{selected ? 'Added' : 'Add to Schedule'}</Button>
                  </Card>
                );
              })}
            </div>
          )}
          <p className="small-note">Selections are not university registration. Check Course Explorer for current information.</p>
        </>
      )}
      {warning && <RestrictionDialog section={warning} onCancel={() => setWarning(null)} onConfirm={() => confirm(warning)} />}
    </section>
  );
}
