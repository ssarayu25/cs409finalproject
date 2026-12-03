import { useEffect, useRef, useState } from 'react';
import Button from './Button';

export default function RestrictionDialog({ section, onCancel, onConfirm }) {
  const dialogRef = useRef(null);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="restriction-dialog"
      onCancel={(event) => { event.preventDefault(); onCancel(); }}
      onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); onCancel(); } }}
      aria-labelledby="restriction-title"
    >
      <p className="warning-label">Enrollment check</p>
      <h2 id="restriction-title">Review section eligibility</h2>
      <p>This section has published notes or restrictions. Review them before adding it. IlliniPlan cannot verify your eligibility.</p>
      <div className="restriction-box">
        <strong>Section {section.number} · CRN {section.crn}</strong>
        {showDetails ? <ul>{section.restrictions.map((restriction) => <li key={restriction}>{restriction}</li>)}</ul> : <p>Notes or restrictions are published for this section.</p>}
      </div>
      <div className="dialog-actions">
        {!showDetails
          ? <Button onClick={() => setShowDetails(true)}>View Restrictions</Button>
          : <Button onClick={onConfirm}>Add to Selection</Button>}
        <Button variant="secondary" onClick={onCancel}>Choose Another Section</Button>
      </div>
      <p className="small-note">Adding a section does not register you for a course.</p>
    </dialog>
  );
}
