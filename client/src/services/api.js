async function request(path, signal, options = {}) {
  const response = await fetch(path, { signal, ...options });
  if (!response.ok) {
    let message = `Request failed (${response.status}).`;
    if (response.headers.get('content-type')?.includes('application/json')) {
      const body = await response.json();
      message = body.error || message;
    }
    throw new Error(message);
  }
  return response.json();
}

export function getHealth(signal) {
  return request('/api/health', signal);
}

export function getTerms(signal) {
  return request('/api/courses/terms', signal);
}

export function searchCourses(term, query, level, signal) {
  const params = new URLSearchParams({ term, q: query, level });
  return request(`/api/courses?${params}`, signal);
}

export function getCourse(term, subject, number, signal) {
  const params = new URLSearchParams({ term });
  return request(`/api/courses/${encodeURIComponent(subject)}/${encodeURIComponent(number)}?${params}`, signal);
}

export function getSections(term, subject, number, signal) {
  const params = new URLSearchParams({ term });
  return request(`/api/courses/${encodeURIComponent(subject)}/${encodeURIComponent(number)}/sections?${params}`, signal);
}

export function generateSchedules(preferences, signal) {
  return request('/api/schedules/generate', signal, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(preferences),
  });
}
