import { useEffect, useMemo, useState } from 'react';
import Button from '../components/Button';
import Card from '../components/Card';
import { fetchGPAData } from '../utils/gpaCalculator';
import {
  getSavedSchedules,
  deleteSavedSchedule,
  renameSavedSchedule,
} from '../utils/savedSchedules';
import { calculateScheduleMetrics } from '../utils/scheduleComparison';
import { formatTerm } from '../utils/formatTerm';
import '../styles/savedSchedules.css';

export default function SavedSchedules() {
  const [savedSchedules, setSavedSchedules] = useState([]);
  const [scheduleOne, setScheduleOne] = useState('');
  const [scheduleTwo, setScheduleTwo] = useState('');
  const [gpaRows, setGpaRows] = useState([]);
  const [loadingGPA, setLoadingGPA] = useState(true);
  const [gpaError, setGpaError] = useState('');
  const [expandedScheduleId, setExpandedScheduleId] = useState('');
  const [editingScheduleId, setEditingScheduleId] = useState('');
  const [editedName, setEditedName] = useState('');

  // Load locally saved schedules when the page opens.
  useEffect(() => {
    setSavedSchedules(getSavedSchedules());
  }, []);

  // Load the historical GPA dataset.
  useEffect(() => {
    let cancelled = false;

    async function loadGPAData() {
      try {
        const data = await fetchGPAData();

        if (!cancelled) {
          setGpaRows(data);
        }
      } catch (error) {
        console.error('Could not load historical GPA data:', error);

        if (!cancelled) {
          setGpaError('Historical GPA data could not be loaded.');
        }
      } finally {
        if (!cancelled) {
          setLoadingGPA(false);
        }
      }
    }

    loadGPAData();

    return () => {
      cancelled = true;
    };
  }, []);

  const firstSchedule = savedSchedules.find(
    (schedule) => schedule.id === scheduleOne
  );

  const secondSchedule = savedSchedules.find(
    (schedule) => schedule.id === scheduleTwo
  );

  const firstMetrics = useMemo(() => {
    if (!firstSchedule || loadingGPA) return null;

    return calculateScheduleMetrics(firstSchedule, gpaRows);
  }, [firstSchedule, gpaRows, loadingGPA]);

  const secondMetrics = useMemo(() => {
    if (!secondSchedule || loadingGPA) return null;

    return calculateScheduleMetrics(secondSchedule, gpaRows);
  }, [secondSchedule, gpaRows, loadingGPA]);

  function handleDelete(id) {
    const confirmed = window.confirm(
      'Are you sure you want to delete this saved schedule?'
    );

    if (!confirmed) return;

    const updatedSchedules = deleteSavedSchedule(id);

    setSavedSchedules(updatedSchedules);

    if (scheduleOne === id) setScheduleOne('');
    if (scheduleTwo === id) setScheduleTwo('');
  }

  function handleView(scheduleId) {
  setExpandedScheduleId((current) =>
    current === scheduleId ? '' : scheduleId
  );
}

  function handleStartRename(schedule) {
    setEditingScheduleId(schedule.id);
    setEditedName(schedule.name);
  }

  function handleSaveRename(id) {
    if (!editedName.trim()) {
      alert('Please enter a schedule name.');
      return;
    }

    const updatedSchedules = renameSavedSchedule(id, editedName);

    setSavedSchedules(updatedSchedules);
    setEditingScheduleId('');
    setEditedName('');
  }

  function handleCancelRename() {
    setEditingScheduleId('');
    setEditedName('');
  }

  function getScheduleName(schedule) {
    return `${schedule.name} (${formatTerm(schedule.term)})`;
  }

  const comparisonReady =
    firstSchedule &&
    secondSchedule &&
    firstSchedule.id !== secondSchedule.id;

  return (
    <section className="saved-schedules-page">
      <p className="eyebrow">Course planning / My schedules</p>
      <h1>Saved Schedules</h1>
      <p className="page-description">
        View your saved schedules and compare their credit hours,
        historical GPA, and class times.
      </p>

      <div className="plan-notice">
        <strong>Local storage:</strong> These schedules are saved only
        in this browser for now. They are not connected to user accounts
        or a database yet.
      </div>

      <Card className="saved-schedules-card">
        <div className="saved-schedules-heading">
          <h2>Your Schedules</h2>
          <span>{savedSchedules.length} saved</span>
        </div>

        {savedSchedules.length === 0 ? (
          <div className="empty-schedules">
            <h3>No saved schedules yet</h3>
            <p>
              Go to Schedule Generator, generate a schedule, and select
              Save Schedule to add it here.
            </p>
            <Button to="/schedule">Go to Schedule Generator</Button>
          </div>
        ) : (
          
        <div className="saved-schedule-list">
          {savedSchedules.map((schedule) => (
            <div className="saved-schedule-item" key={schedule.id}>
              <div className="saved-schedule-info">
                {editingScheduleId === schedule.id ? (
                  <div className="rename-schedule-form">
                    <input
                      type="text"
                      value={editedName}
                      onChange={(event) => setEditedName(event.target.value)}
                      placeholder="Enter schedule name"
                      maxLength={50}
                    />

                    <div className="schedule-item-actions">
                      <Button onClick={() => handleSaveRename(schedule.id)}>
                        Save
                      </Button>

                      <Button
                        variant="secondary"
                        onClick={handleCancelRename}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <strong>{schedule.name}</strong>
                    <p>{formatTerm(schedule.term)}</p>
                    <span className="small-note">
                      {schedule.courses?.length || 0} courses
                      {schedule.savedAt && (
                        <> · Saved {new Date(schedule.savedAt).toLocaleDateString()}</>
                      )}
                    </span>
                  </>
                )}
              </div>

              {editingScheduleId !== schedule.id && (
                <div className="schedule-item-actions">
                  <Button
                    variant="secondary"
                    onClick={() => handleView(schedule.id)}
                  >
                    {expandedScheduleId === schedule.id ? 'Hide' : 'View'}
                  </Button>

                  <Button
                    variant="secondary"
                    onClick={() => handleStartRename(schedule)}
                  >
                    Rename
                  </Button>

                  <Button
                    variant="secondary"
                    onClick={() => handleDelete(schedule.id)}
                  >
                    Delete
                  </Button>
                </div>
              )}

              {expandedScheduleId === schedule.id && (
                <div className="expanded-schedule">
                  <h3>Schedule Details</h3>

                  {schedule.schedule?.length > 0 ? (
                    <div className="expanded-course-list">
                      {schedule.schedule.map((item, index) => (
                        <div
                          className="expanded-course-item"
                          key={item.section?.crn || index}
                        >
                          <strong>
                            {item.subject} {item.number}
                          </strong>

                          {item.title && <p>{item.title}</p>}

                          <p>
                            CRN: {item.section?.crn || 'Unavailable'}
                          </p>

                          {item.section?.meetings?.length > 0 ? (
                            item.section.meetings.map((meeting, meetingIndex) => (
                              <div key={meetingIndex} className="meeting-details">
                                <span>
                                  {meeting.days || 'Days unavailable'}
                                </span>
                                <span>
                                  {meeting.start || '?'} – {meeting.end || '?'}
                                </span>
                                {meeting.instructors?.length > 0 && (
                                  <span>
                                    {meeting.instructors.join(', ')}
                                  </span>
                                )}
                              </div>
                            ))
                          ) : (
                            <p className="small-note">
                              Meeting information unavailable.
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="small-note">
                      No course details are available for this schedule.
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        )}
      </Card>

      {savedSchedules.length >= 2 && (
        <Card className="saved-schedules-card">
          <h2>Compare Schedules</h2>
          <p className="small-note">
            Choose two different schedules to compare their metrics.
          </p>

          <div className="schedule-selectors">
            <label>
              First schedule
              <select
                value={scheduleOne}
                onChange={(event) => setScheduleOne(event.target.value)}
              >
                <option value="">Select a schedule</option>
                {savedSchedules.map((schedule) => (
                  <option key={schedule.id} value={schedule.id}>
                    {getScheduleName(schedule)}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Second schedule
              <select
                value={scheduleTwo}
                onChange={(event) => setScheduleTwo(event.target.value)}
              >
                <option value="">Select a schedule</option>
                {savedSchedules.map((schedule) => (
                  <option key={schedule.id} value={schedule.id}>
                    {getScheduleName(schedule)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {scheduleOne && scheduleOne === scheduleTwo && (
            <p className="error-message" role="alert">
              Please select two different schedules.
            </p>
          )}

          {!comparisonReady && (
            <p className="comparison-placeholder">
              Select two different schedules to see their comparison.
            </p>
          )}

          {comparisonReady && (
            <>
              {loadingGPA && (
                <p role="status">Loading historical GPA data...</p>
              )}

              {gpaError && (
                <p className="error-message" role="alert">
                  {gpaError} Historical GPA is unavailable, but the other
                  schedule metrics are still shown.
                </p>
              )}

              {!loadingGPA && firstMetrics && secondMetrics && (
                <div className="comparison-table-wrapper">
                  <table className="saved-comparison-table">
                    <thead>
                      <tr>
                        <th>Metric</th>
                        <th>{firstSchedule.name}</th>
                        <th>{secondSchedule.name}</th>
                      </tr>
                    </thead>

                    <tbody>
                      <tr>
                        <th>Total credit hours</th>
                        <td>
                          {firstMetrics.totalCredits || 'Unavailable'}
                        </td>
                        <td>
                          {secondMetrics.totalCredits || 'Unavailable'}
                        </td>
                      </tr>

                      <tr>
                        <th>Historical average GPA</th>
                        <td>
                          {firstMetrics.historicalGPA === null
                            ? 'Unavailable'
                            : firstMetrics.historicalGPA.toFixed(2)}
                        </td>
                        <td>
                          {secondMetrics.historicalGPA === null
                            ? 'Unavailable'
                            : secondMetrics.historicalGPA.toFixed(2)}
                        </td>
                      </tr>

                      <tr>
                        <th>Earliest class start</th>
                        <td>{firstMetrics.earliestStart}</td>
                        <td>{secondMetrics.earliestStart}</td>
                      </tr>

                      <tr>
                        <th>Latest class end</th>
                        <td>{firstMetrics.latestEnd}</td>
                        <td>{secondMetrics.latestEnd}</td>
                      </tr>
                    </tbody>
                  </table>

                  <p className="small-note">
                    Historical GPA is calculated using available course
                    grade distributions from 2022 onward. If some courses
                    lack historical data, the GPA represents only the
                    courses with available data.
                  </p>
                </div>
              )}
            </>
          )}
        </Card>
      )}
    </section>
  );
}