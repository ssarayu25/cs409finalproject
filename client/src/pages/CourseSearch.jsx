import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import Button from '../components/Button';
import Card from '../components/Card';
import { useSelections } from '../components/SelectionContext';
import { getTerms, searchCourses } from '../services/api';
import '../styles/courses.css';

export default function CourseSearch() {
  const [params, setParams] = useSearchParams();
  const { pathname } = useLocation();
  const { desiredCourses, addDesiredCourse } = useSelections();
  const [query, setQuery] = useState(params.get('q') || '');
  const [debouncedQuery, setDebouncedQuery] = useState(params.get('q') || '');
  const [term, setTerm] = useState(params.get('term') || '2027-spring');
  const [level, setLevel] = useState(params.get('level') || 'all');
  const [terms, setTerms] = useState([]);
  const [termError, setTermError] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getTerms(controller.signal).then((available) => {
      setTerms(available);
      if (!available.some((item) => item.value === term)) setTerm(available[0]?.value || '');
      if (!available.length) setTermError('No public semesters are currently available.');
    }).catch((err) => { if (err.name !== 'AbortError') setTermError(err.message); });
    return () => controller.abort();
  }, [retry]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 600);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!terms.length || !term) return;
    setParams({ term, q: debouncedQuery, level }, { replace: true });
    if (debouncedQuery.length < 2) {
      setResult(null);
      setError('');
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setResult(null);
    searchCourses(term, debouncedQuery, level, controller.signal)
      .then(setResult)
      .catch((err) => { if (err.name !== 'AbortError') setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [debouncedQuery, term, level, terms, retry, setParams]);

  const detailParams = new URLSearchParams({ term, q: debouncedQuery, level });
  const pendingQuery = query.trim() !== debouncedQuery;

  return (
    <section aria-labelledby="course-search-title">
      <p className="eyebrow">Course planning</p>
      <h1 id="course-search-title">Find Your Courses</h1>
      <p className="page-description">Search the course catalog, compare sections, and build your weekly schedule.</p>
      <Card className="search-card">
        <form onSubmit={(event) => { event.preventDefault(); setDebouncedQuery(query.trim()); }}>
          <div className="search-fields">
            <label className="keyword-field">Course code or keyword
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="CS 225" maxLength={80} />
            </label>
            <Button type="submit" disabled={!terms.length || query.trim().length < 2}>Search</Button>
            <label>Semester
              <select value={term} disabled={!terms.length} onChange={(event) => setTerm(event.target.value)}>
                {!terms.length && <option value={term}>{termError ? 'Semesters unavailable' : 'Loading semesters...'}</option>}
                {terms.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <label>Level
              <select value={level} onChange={(event) => setLevel(event.target.value)}>
                <option value="all">All levels</option>
                <option value="undergraduate">Undergraduate</option>
                <option value="graduate">Graduate</option>
              </select>
            </label>
          </div>
          <p className="tip">Search by course code, subject, or title. Results update as you type.</p>
          <p className="tip">Level is based on course number: below 500 or 500 and above.</p>
        </form>
      </Card>

      <div className="results-section" aria-live="polite" aria-busy={loading || pendingQuery}>
        <h2>Search results</h2>
        {termError && <p className="error-message" role="alert">{termError} <button className="text-button" onClick={() => { setTermError(''); setRetry((value) => value + 1); }}>Try again</button></p>}
        {pendingQuery && <p role="status">Waiting to search...</p>}
        {!pendingQuery && !termError && !loading && !result && !error && <p>Enter at least two characters to search.</p>}
        {!pendingQuery && loading && <p role="status">Searching Course Explorer... Title searches may take longer on first use.</p>}
        {!pendingQuery && error && <p className="error-message" role="alert">{error} <button className="text-button" onClick={() => setRetry((value) => value + 1)}>Try again</button></p>}
        {!pendingQuery && result && (
          <>
            <p className="results-summary">{result.total} {result.total === 1 ? 'course' : 'courses'} matching “{debouncedQuery}”{result.total > result.limit && ` · showing the first ${result.limit}; refine your search for more`}</p>
            {result.total === 0 && <p>No courses found. Try another subject, title, semester, or level.</p>}
            <div className="course-results">
              {result.courses.map((course) => (
                <Card className="course-card" key={`${course.subject}-${course.number}`}>
                  <div>
                    <p className="course-code">{course.subject} {course.number}</p>
                    <h3>{course.title || 'Title not published'}</h3>
                    <p>{course.description || 'Description not published.'}</p>
                  </div>
                  <div className="course-actions">
                    <span className="credit-badge">{course.creditHours || 'Credit hours not published'}</span>
                    <Button
                      variant="secondary"
                      disabled={desiredCourses.some((item) => item.term === term && item.subject === course.subject && item.number === course.number)}
                      onClick={() => addDesiredCourse({ term, subject: course.subject, number: course.number, title: course.title })}
                    >
                      {desiredCourses.some((item) => item.term === term && item.subject === course.subject && item.number === course.number) ? 'Course Added' : 'Add Course'}
                    </Button>
                    <Button to={`/courses/${course.subject}/${course.number}?${detailParams}`}>View Sections</Button>
                  </div>
                </Card>
              ))}
            </div>
          </>
        )}
      </div>
      <p className="course-source">Course information from <a href="https://courses.illinois.edu/" target="_blank" rel="noreferrer">UIUC Course Explorer</a>. Availability may change.</p>
      {pathname !== '/' && <Link className="subtle-link" to="/">Back to home</Link>}
    </section>
  );
}
