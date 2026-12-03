import { Link, useParams, useSearchParams } from 'react-router-dom';
import Button from '../components/Button';
import Card from '../components/Card';
import MeetingDetails from '../components/MeetingDetails';
import { useSelections } from '../components/SelectionContext';
import { formatTerm } from '../utils/formatTerm';
import '../styles/courses.css';

export default function SelectionConfirmation() {
  const { subject, number } = useParams();
  const [params] = useSearchParams();
  const { selections, removeSelection } = useSelections();
  const term = params.get('term');
  const selected = selections.find((item) => item.term === term && item.section.crn === params.get('crn'));
  const backParams = new URLSearchParams(params);
  backParams.delete('crn');
  const changeParams = new URLSearchParams(backParams);
  if (selected) changeParams.set('replace', selected.section.crn);

  return (
    <section>
      <p className="eyebrow">My schedule / {formatTerm(term || '')}</p>
      <h1>{selected ? 'Added to Schedule' : 'Section selection'}</h1>
      <p className="page-description" role="status">{selected ? `Success — ${selected.subject} ${selected.number}, section ${selected.section.number} has been added to your selection.` : 'This section is not currently in your selection.'}</p>
      {selected && (
        <Card className="confirmation-card">
          <div><h2>{selected.subject} {selected.number}: {selected.title}</h2><p>Section {selected.section.number} · CRN {selected.section.crn}</p></div>
          <MeetingDetails meetings={selected.section.meetings} />
          <Button variant="secondary" onClick={() => removeSelection(term, selected.section.crn)}>Remove Selection</Button>
        </Card>
      )}
      <p className="small-note">Selections are temporary and will be lost on refresh. Adding a section does not register you with the university.</p>
      <div className="confirmation-actions">
        <Button variant="secondary" to={`/courses/${subject}/${number}?${changeParams}`}>{selected ? 'Change Selection' : 'Choose Another Section'}</Button>
        <Button variant="secondary" to={`/courses?${backParams}`}>Add Another Course</Button>
        <Button to="/schedule">Continue to My Schedule</Button>
      </div>
      <p className="small-note">Schedule generation is not available yet. You can review your temporary selections on My Schedule.</p>
      <Link className="subtle-link" to="/courses">Return to course search</Link>
    </section>
  );
}
