export async function getRequirements() {
  const response = await fetch('/api/degree/requirements');

  if (!response.ok) {
    throw new Error('Failed to load degree requirements.');
  }

  return response.json();
}

export async function calculateAudit(courses) {
  const response = await fetch('/api/degree/audit', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ courses })
  });

  if (!response.ok) {
    throw new Error('Failed to calculate degree audit.');
  }

  return response.json();
}