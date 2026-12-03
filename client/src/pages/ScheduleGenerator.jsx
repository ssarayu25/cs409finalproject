import Button from '../components/Button';
import Card from '../components/Card';
import MeetingDetails from '../components/MeetingDetails';
import { useSelections } from '../components/SelectionContext';
import { formatTerm } from '../utils/formatTerm';
import '../styles/courses.css';

export default function ScheduleGenerator() {
  const { selections, removeSelection } = useSelections();
  return (
    <section>
      <p className="eyebrow">IlliniPlan</p>
      <h1>Schedule Generator</h1>
      <p className="page-description">Schedule generation is coming soon. Your temporary course selections are shown below.</p>
      <h2>Selected sections</h2>
      <p className="small-note">Selections are lost on refresh and do not register you with the university.</p>
      {!selections.length && <p>No sections selected yet.</p>}
      <div className="course-results">
        {selections.map((item) => (
          <Card className="confirmation-card" key={`${item.term}-${item.section.crn}`}>
            <div><h2>{item.subject} {item.number}: {item.title}</h2><p>{formatTerm(item.term)} · Section {item.section.number} · CRN {item.section.crn}</p></div>
            <MeetingDetails meetings={item.section.meetings} />
            <Button variant="secondary" onClick={() => removeSelection(item.term, item.section.crn)}>Remove Selection</Button>
          </Card>
        ))}
      </div>
      <div className="confirmation-actions"><Button to="/courses">Find Courses</Button></div>
    </section>
  );
}
