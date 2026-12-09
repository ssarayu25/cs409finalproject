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

function authHeaders() {
  const token = sessionStorage.getItem('illiniPlanToken');

  if (!token) {
    throw new Error('Please sign out and sign in again.');
  }

  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  };
}

export async function loadDegreeRecords() {
  const response = await fetch('/api/degree/records', {
    headers: authHeaders()
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Failed to load courses.');
  }

  return data.courses;
}

export async function saveDegreeRecords(courses) {
  const response = await fetch('/api/degree/records', {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify({ courses })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Failed to save courses.');
  }

  return data.courses;
}