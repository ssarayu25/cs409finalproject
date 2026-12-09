import { useEffect, useState } from 'react';
import Card from '../components/Card';
import Button from '../components/Button';
import { getTerms, searchCourses } from '../services/api';
import {
  calculateAudit,
  loadDegreeRecords,
  saveDegreeRecords
} from '../services/degreeApi';
import '../styles/degreeAudit.css';

const EMPTY_ENTRY = {
  code: '',
  title: '',
  source: 'UIUC',
  term: 'Fall 2026',
  credits: 3,
  grade: 'A',
  status: 'Completed',
  fulfills: []
};





function ProgressBar({ percentage }) {
  return (
    <div
      className="da-progress"
      role="progressbar"
      aria-label="Completion progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percentage}
    >
      <div style={{
        width: `${Math.min(100, percentage)}%`
      }} />
    </div>
  );
}

export default function DegreeAudit() {
  const [screen, setScreen] = useState('audit');
  const [courses, setCourses] = useState([]);
  const [recordsLoaded, setRecordsLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [audit, setAudit] = useState(null);
  const [expanded, setExpanded] = useState(['core']);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [terms, setTerms] = useState([]);
  const [catalogTerm, setCatalogTerm] = useState('2027-spring');
  const [catalogResults, setCatalogResults] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState('');
  const [termError, setTermError] = useState('');
  const [searchAttempt, setSearchAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getTerms(controller.signal).then(available => {
      if (controller.signal.aborted) return;
      setTerms(available);
      setCatalogTerm(current => available.some(item => item.value === current)
        ? current : available[0]?.value || '');
      if (!available.length) setTermError('No catalog semesters available.');
    }).catch(err => {
      if (!controller.signal.aborted) setTermError(err.message);
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (screen !== 'add' || !terms.length || !catalogTerm || search.length < 2) {
      setCatalogLoading(false);
      setCatalogResults([]);
      setCatalogError('');
      return;
    }
    const controller = new AbortController();
    setCatalogLoading(true);
    setCatalogError('');
    setCatalogResults([]);
    searchCourses(catalogTerm, search, 'all', controller.signal)
      .then(result => {
        if (controller.signal.aborted) return;
        setCatalogResults(result.courses.map(course => {
          const hours = String(course.creditHours ?? '').trim();
          const fixed = hours.match(/^(\d+(?:\.\d+)?)\s*(?:credit\s*)?hours?\.?$/i);
          return {
            code: `${course.subject} ${course.number}`,
            title: course.title,
            credits: fixed ? Number(fixed[1]) : '',
            creditHours: hours
          };
        }));
      })
      .catch(err => {
        if (!controller.signal.aborted) setCatalogError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setCatalogLoading(false);
      });
    return () => controller.abort();
  }, [screen, terms, catalogTerm, search, searchAttempt]);
  const [entry, setEntry] = useState(EMPTY_ENTRY);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    loadDegreeRecords()
      .then(records => {
        if (active) {
          setCourses(records);
          setRecordsLoaded(true);
        }
      })
      .catch(err => {
        if (active) setError(err.message);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!recordsLoaded) return;
    let active = true;

    calculateAudit(courses)
      .then(result => {
        if (active) {
          setAudit(result);
          setError('');
        }
      })
      .catch(err => {
        if (active) setError(err.message);
      });

    return () => {
      active = false;
    };
  }, [courses, recordsLoaded]);

  function navigate(nextScreen) {
    setScreen(nextScreen);
    window.scrollTo(0, 0);
  }

  function toggleCategory(id) {
    setExpanded(current =>
      current.includes(id)
        ? current.filter(item => item !== id)
        : [...current, id]
    );
  }

  function updateEntry(field, value) {
    setEntry(current => ({
      ...current,
      [field]: value
    }));
  }

  function toggleRequirement(id) {
    setEntry(current => {
      const selected = current.fulfills || [];
      return {
        ...current,
        fulfills: selected.includes(id)
          ? selected.filter(item => item !== id)
          : [...selected, id]
      };
    });
  }

  function selectCourse(course) {
    const existing = courses.find(
      item => item.code === course.code
    );

    setEntry(existing || {
      ...EMPTY_ENTRY,
      code: course.code,
      title: course.title,
      credits: course.credits ?? ''
    });
  }

  async function saveCourse(event) {
    event.preventDefault();

    const code = entry.code
      .trim()
      .toUpperCase()
      .replace(/\s+/g, ' ')
      .replace(/^([A-Z]+)(\d)/, '$1 $2');

    const credits = Number(entry.credits);

    if (!code || String(entry.credits).trim() === '' || !Number.isFinite(credits) ||
        credits < 0 || credits > 20) {
      return;
    }

    const updated = {
      ...entry,
      code,
      credits
    };

    if (saving || !recordsLoaded) return;
    const nextCourses = [
      ...courses.filter(course => course.code !== code),
      updated
    ];
    setSaving(true);
    try {
      const saved = await saveDegreeRecords(nextCourses);
      setCourses(saved);
      setEntry(EMPTY_ENTRY);
      setError('');
      navigate('audit');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function removeCourse(code) {
    if (saving || !recordsLoaded) return;
    setSaving(true);
    try {
      const saved = await saveDegreeRecords(
        courses.filter(course => course.code !== code)
      );
      setCourses(saved);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (!audit) {
    return (
      <div className="degree-audit">
        <h1>My Degree Audit</h1>
        <p role="status">
          {error || 'Loading degree requirements...'}
        </p>
      </div>
    );
  }

  const categories = audit.categories;

  const remaining = categories.flatMap(category =>
    category.requirements
      .filter(requirement => !requirement.completed)
      .map(requirement => ({
        ...requirement,
        category: category.name
      }))
  );

  const catalogCourses = Array.from(
    new Map(
      categories.flatMap(category =>
        category.requirements.flatMap(requirement =>
          (requirement.courses || []).map(code => [
            code,
            {
              code,
              title: requirement.title,
              credits: requirement.credits
            }
          ])
        )
      )
    ).values()
  );

  const searchResults = search.length >= 2 && !termError
    ? catalogResults
    : catalogCourses.filter(course =>
        `${course.code} ${course.title}`.toLowerCase().includes(search.toLowerCase())
      );

  const recommendations = remaining
    .filter(requirement => requirement.courses?.length)
    .slice(0, 3);

  const completedCourses = courses.filter(course =>
    course.status === 'Completed' &&
    !['F', 'F+', 'F-', 'NC', 'W', 'I', 'U', 'NP'].includes(
      String(course.grade || '').trim().toUpperCase()
    )
  );

  function sourceCredits(source) {
    return completedCourses
      .filter(course => course.source === source)
      .reduce((sum, course) => sum + course.credits, 0);
  }

  function courseStatus(requirement) {
    if (requirement.completed) return 'Completed';

    const inProgress = courses.some(course =>
      (requirement.courses?.includes(course.code) ||
        (requirement.manual && course.fulfills?.includes(requirement.id))) &&
      course.status === 'In Progress'
    );

    return inProgress ? 'In Progress' : 'Remaining';
  }

  return (
    <div className="degree-audit">

      {error && (
        <p className="da-error" role="alert">{error}</p>
      )}

      {/* SCREEN 1: MY DEGREE AUDIT */}
      {screen === 'audit' && (
        <>
          <div className="da-heading">
            <div>
              <p className="eyebrow">
                Degree Planning / Unofficial Audit
              </p>
              <h1>My Degree Audit</h1>
              <p className="page-description">
                See where you stand and plan what comes next.
              </p>
            </div>

            <label className="da-major">
              Major
              <select value="Computer Science" onChange={() => {}}>
                <option>Computer Science</option>
              </select>
            </label>
          </div>

          <Card className="da-overall">
            <div className="da-between">
              <div>
                <h2>Overall credit completion</h2>
                <p className="da-muted">
                  {audit.completedCredits} of 128 credits completed.
                  In-progress credits count after completion.
                </p>
              </div>
              <strong className="da-percentage">
                {audit.percentage}%
              </strong>
            </div>

            <ProgressBar percentage={audit.percentage} />

            <div className="da-between da-small">
              <strong>COMPUTER SCIENCE, BS</strong>
              <span>Unofficial student record</span>
            </div>
          </Card>

          <div className="da-stats">
            <Card className="da-stat">
              <strong>{audit.completedCredits}</strong>
              <div>
                <b>Completed credits</b>
                <p>Includes AP & transfer</p>
              </div>
            </Card>

            <Card className="da-stat">
              <strong>{audit.remainingCredits}</strong>
              <div>
                <b>Remaining credits</b>
                <p>Toward 128 total credits</p>
              </div>
            </Card>

            <Card className="da-stat">
              <strong>{remaining.length}</strong>
              <div>
                <b>Outstanding checklist items</b>
                <p>Across requirement categories</p>
              </div>
            </Card>
          </div>

          <div className="da-columns">
            <section>
              <h2>Degree requirements</h2>
              <p className="da-muted">
                Expand a category to view its requirements.
              </p>

              {categories.map(category => {
                const total = category.requirements.length;
                const finished = category.requirements.filter(
                  requirement => requirement.completed
                ).length;

                const isOpen = expanded.includes(category.id);

                return (
                  <Card key={category.id} className="da-category">
                    <button
                      className="da-category-button"
                      onClick={() => toggleCategory(category.id)}
                      aria-expanded={isOpen}
                    >
                      <strong>{category.name}</strong>
                      <span>
                        {finished} / {total} items
                        {' '}{isOpen ? '⌃' : '⌄'}
                      </span>
                    </button>

                    <ProgressBar percentage={
                      category.percentage ?? (total ? finished / total * 100 : 0)
                    } />
                    {category.minimumCredits && (
                      <p className="da-muted">
                        {category.earnedCredits} / {category.minimumCredits} credits earned
                        {category.minimumCourses && (
                          <> · {category.completedCourses} / {category.minimumCourses} courses</>
                        )}
                      </p>
                    )}

                    {isOpen && (
                      <div className="da-requirements">
                        {category.minimumCredits && (
                          <p className="da-muted">
                            At least {category.minimumCredits} credits
                            required. Elective eligibility requires review.
                          </p>
                        )}

                        {category.requirements.map(
                          (requirement, index) => {
                            const status = courseStatus(requirement);

                            return (
                              <div className="da-requirement" key={index}>
                                <span>
                                  {requirement.courses?.join(' / ')}
                                  {requirement.courses && ' — '}
                                  {requirement.title}
                                  {requirement.manual && requirement.requiredCredits > 0 && (
                                    <small className="da-credit-detail">
                                      {requirement.earnedCredits} / {requirement.requiredCredits} credits earned
                                    </small>
                                  )}
                                  {requirement.manual && requirement.minimumCourses && (
                                    <small className="da-credit-detail">
                                      {requirement.matchedCourses?.length || 0} / {requirement.minimumCourses} courses completed
                                    </small>
                                  )}
                                </span>
                                <span className={
                                  `da-status da-${status
                                    .toLowerCase()
                                    .replaceAll(' ', '-')}`
                                }>
                                  {status}
                                </span>
                              </div>
                            );
                          }
                        )}
                      </div>
                    )}
                  </Card>
                );
              })}
            </section>

            <aside>
              <Card className="da-actions">
                <h2>Keep your plan moving</h2>
                <p>
                  Add coursework from UIUC, AP exams,
                  or another institution to personalize your audit.
                </p>

                <Button onClick={() => navigate('add')}>
                  Add Completed Courses
                </Button>

                <Button
                  variant="secondary"
                  onClick={() => navigate('remaining')}
                >
                  View Remaining Requirements
                </Button>
              </Card>

              <div className="da-note">
                <strong>A planning guide, not an official audit</strong>
                <p>
                  Confirm degree requirements, course eligibility,
                  and graduation progress with your advisor.
                </p>
              </div>
            </aside>
          </div>
        </>
      )}

      {/* SCREEN 2: ADD COMPLETED COURSES */}
      {screen === 'add' && (
        <>
          <div className="da-heading">
            <div>
              <p className="eyebrow">
                Degree Planning / Course Record
              </p>
              <h1>Add Completed Courses</h1>
              <p className="page-description">
                Record UIUC coursework, AP exams, and transfer credit.
              </p>
            </div>

            <Button
              variant="secondary"
              onClick={() => navigate('audit')}
            >
              Back to audit
            </Button>
          </div>

          <div className="da-columns da-entry-columns">
            <Card>
              <h2>Find a course</h2>
              <p className="da-muted">
                Search the UIUC Course Explorer by course code or title.
              </p>

              <label>
                Catalog semester
                <select value={catalogTerm} disabled={!terms.length}
                  onChange={event => setCatalogTerm(event.target.value)}>
                  {!terms.length && <option value={catalogTerm}>{termError ? 'Semesters unavailable' : 'Loading semesters...'}</option>}
                  {terms.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
              </label>
              <p className="da-muted">Choose a catalog semester to search. Your actual completion term is entered separately.</p>

              <form
                className="da-search"
                onSubmit={event => {
                  event.preventDefault();
                  setSearch(query.trim());
                  setSearchAttempt(value => value + 1);
                }}
              >
                <input
                  aria-label="Search courses"
                  placeholder="Search UIUC courses"
                  value={query}
                  onChange={event => setQuery(event.target.value)}
                />
                <Button type="submit" disabled={query.trim().length < 2 || (!terms.length && !termError)}>Search</Button>
              </form>

              <h4>{search.length >= 2 && !termError ? 'Course Explorer results' : 'Suggested UIUC courses'}</h4>
              {termError && <p role="alert">{termError} Showing local requirements instead.</p>}
              {catalogError && <p role="alert">{catalogError} Try again or enter the course manually.</p>}
              {catalogLoading && <p role="status">Searching Course Explorer...</p>}

              <div className="da-course-list">
                {(!catalogLoading ? searchResults : []).slice(0, 30).map(course => (
                  <button
                    key={course.code}
                    className={`da-course-row ${
                      entry.code === course.code
                        ? 'da-selected' : ''
                    }`}
                    onClick={() => selectCourse(course)}
                  >
                    <strong>{course.code}</strong>
                    <span>
                      {course.title}
                      <small>{course.creditHours || (course.credits === '' ? 'Enter credits manually' : `${course.credits} credits`)}</small>
                    </span>
                    <small>
                      {courses.some(item => item.code === course.code)
                        ? 'Recorded ✓' : 'Select'}
                    </small>
                  </button>
                ))}

                {!catalogLoading && !catalogError && !searchResults.length && (
                  <p>No matching courses. Enter a course manually.</p>
                )}
              </div>

              <p className="da-muted">
                Select a result to fill the form. For variable or unknown credit hours, enter the credits you actually earned. You can also enter any course manually.
              </p>
            </Card>

            <Card>
              <h2>Course entry</h2>
              <p className="da-muted">Credit source</p>

              <div className="da-tabs">
                {['UIUC', 'AP Credit', 'Transfer'].map(source => (
                  <button
                    key={source}
                    className={
                      entry.source === source ? 'da-active' : ''
                    }
                    onClick={() => updateEntry('source', source)}
                  >
                    {source}
                  </button>
                ))}
              </div>

              <form className="da-entry-form" onSubmit={saveCourse}>
                <label>
                  Course code or UIUC equivalent
                  <input
                    required
                    placeholder="CS 225"
                    value={entry.code}
                    onChange={event =>
                      updateEntry('code', event.target.value)}
                  />
                </label>

                <label>
                  Course title
                  <input
                    placeholder="Data Structures"
                    value={entry.title}
                    onChange={event =>
                      updateEntry('title', event.target.value)}
                  />
                </label>

                <div className="da-form-grid">
                  <label>
                    Term completed
                    <input
                      value={entry.term}
                      onChange={event =>
                        updateEntry('term', event.target.value)}
                    />
                  </label>

                  <label>
                    Credits
                    <input
                      type="number"
                      min="0"
                      max="20"
                      step="0.5"
                      required
                      value={entry.credits}
                      onChange={event =>
                        updateEntry('credits', event.target.value)}
                    />
                  </label>

                  <label>
                    Grade
                    <select
                      value={entry.grade}
                      onChange={event =>
                        updateEntry('grade', event.target.value)}
                    >
                      {[
                        'A+', 'A', 'A-', 'B+', 'B', 'B-',
                        'C+', 'C', 'C-', 'D', 'F', 'CR', 'N/A'
                      ].map(grade => (
                        <option key={grade}>{grade}</option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Status
                    <select
                      value={entry.status}
                      onChange={event =>
                        updateEntry('status', event.target.value)}
                    >
                      <option>Completed</option>
                      <option>In Progress</option>
                    </select>
                  </label>
                </div>

                <div className="da-manual-requirements">
                  <h3>Requirements Fulfilled</h3>
                  <p className="da-muted">
                    Core courses are matched automatically. Select additional applicable requirements.
                  </p>
                  {categories.filter(category => category.requirements.some(req => req.manual)).map(category => (
                    <details key={category.id} className="da-requirement-group">
                      <summary>
                        {category.name} ({category.requirements.filter(req =>
                          (entry.fulfills || []).includes(req.id)
                        ).length} selected)
                      </summary>
                      {category.requirements.filter(req => req.manual).map(req => (
                        <label key={req.id} className="da-checkbox-label">
                          <input type="checkbox"
                            checked={(entry.fulfills || []).includes(req.id)}
                            onChange={() => toggleRequirement(req.id)} />
                          <span>{req.title}</span>
                        </label>
                      ))}
                    </details>
                  ))}
                  <p className="da-muted">
                    {(entry.fulfills || []).length} requirements selected.
                    Manual assignments are subject to advisor verification.
                  </p>
                </div>

                <p className="da-muted">
                  Updating a recorded course replaces its previous entry.
                </p>

                <Button type="submit" disabled={saving}>
                  {saving ? 'Saving...' : 'Save & Return to Audit'}
                </Button>
              </form>
            </Card>
          </div>

          <div className="da-note">
            <strong>
              Your current record · {audit.completedCredits} completed credits
            </strong>
            <p>
              {sourceCredits('UIUC')} UIUC credits ·{' '}
              {sourceCredits('AP Credit')} AP credits ·{' '}
              {sourceCredits('Transfer')} transfer credits
            </p>
          </div>

          <Card className="da-record">
            <h2>Your recorded courses</h2>

            {!courses.length && (
              <p className="da-muted">No courses recorded yet.</p>
            )}

            {courses.map(course => (
              <div className="da-record-row" key={course.code}>
                <div>
                  <strong>{course.code}</strong>
                  <p className="da-muted">
                    {course.title} · {course.credits} credits ·{' '}
                    {course.status}
                  </p>
                </div>
                <div className="da-record-actions">
                  <Button
                    variant="secondary"
                    disabled={saving}
                    onClick={() => selectCourse(course)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={saving}
                    onClick={() => removeCourse(course.code)}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            ))}
          </Card>
        </>
      )}

      {/* SCREEN 3: REMAINING REQUIREMENTS */}
      {screen === 'remaining' && (
        <>
          <div className="da-heading">
            <div>
              <p className="eyebrow">
                Degree Planning / What's Next
              </p>
              <h1>Remaining Requirements</h1>
              <p className="page-description">
                Computer Science, BS · Turn your remaining
                requirements into a plan.
              </p>
            </div>

            <Button
              variant="secondary"
              onClick={() => navigate('audit')}
            >
              Back to audit
            </Button>
          </div>

          <Card className="da-between da-remaining-summary">
            <div>
              <h2>{audit.remainingCredits} credits to go</h2>
              <p className="da-muted">
                {remaining.length} outstanding checklist items
              </p>
            </div>

            <Button onClick={() => navigate('add')}>
              Add Completed Courses
            </Button>
          </Card>

          <div className="da-columns">
            <section>
              <h2>Requirements left to fulfill</h2>

              <div className="da-tabs da-filters">
                <button
                  className={filter === 'all' ? 'da-active' : ''}
                  onClick={() => setFilter('all')}
                >
                  All
                </button>

                {categories.map(category => (
                  <button
                    key={category.id}
                    className={
                      filter === category.id ? 'da-active' : ''
                    }
                    onClick={() => setFilter(category.id)}
                  >
                    {category.name}
                  </button>
                ))}
              </div>

              {categories
                .filter(category =>
                  filter === 'all' || filter === category.id
                )
                .map(category => {
                  const outstanding = category.requirements.filter(
                    requirement => !requirement.completed
                  );

                  return (
                    <Card key={category.id} className="da-category">
                      <h2>{category.name}</h2>

                      {category.minimumCredits && (
                        <p className="da-muted">
                          {category.minimumCredits} elective credits
                          required; verify eligible courses.
                        </p>
                      )}

                      {outstanding.length ? outstanding.map(
                        (requirement, index) => (
                          <div className="da-outstanding" key={index}>
                            <span>
                              {requirement.courses?.join(' / ')}
                              {requirement.courses && ' — '}
                              {requirement.title}
                            </span>
                            {requirement.requiredCredits > 0 && (
                              <small className="da-credit-detail">
                                {requirement.remainingCredits} credits remaining
                              </small>
                            )}
                            {requirement.minimumCourses && (
                              <small className="da-credit-detail">
                                {Math.max(0, requirement.minimumCourses - (requirement.matchedCourses?.length || 0))} courses remaining
                              </small>
                            )}
                            {requirement.manual && (
                              <small className="da-credit-detail">Manual verification required</small>
                            )}
                          </div>
                        )
                      ) : (
                        <p className="da-muted">
                          {category.completed === false
                            ? 'Additional category credit or course requirements remain.'
                            : 'All listed requirements completed.'}
                        </p>
                      )}
                    </Card>
                  );
                })}
            </section>

            <aside>
              <h2>Suggested next courses</h2>
              <p className="da-muted">
                Based on your outstanding required courses.
              </p>

              {recommendations.map((course, index) => {
                const [subject, number] =
                  course.courses[0].split(' ');

                return (
                  <Card key={index} className="da-suggestion">
                    <p className="course-code">
                      {course.courses[0]} · {course.credits} credits
                    </p>
                    <h2>{course.title}</h2>
                    <p className="da-muted">{course.category}</p>

                    <Button
                      variant="secondary"
                      to={`/courses/${subject}/${number}?term=${encodeURIComponent(catalogTerm || '2027-spring')}`}
                    >
                      View Course Details ↗
                    </Button>
                  </Card>
                );
              })}

              <div className="da-note">
                <strong>Check before you register</strong>
                <p>
                  Prerequisites, availability, and degree
                  applicability must be confirmed.
                </p>
              </div>
            </aside>
          </div>
        </>
      )}

      <p className="da-disclaimer">
        Unofficial degree planning tool. Credit totals are
        self-reported estimates and do not certify graduation eligibility.
      </p>
    </div>
  );
}
