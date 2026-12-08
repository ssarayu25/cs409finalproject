const STORAGE_KEY = "illiniPlanSavedSchedules";

export function getSavedSchedules() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

export function saveSchedule(schedule) {
  const savedSchedules = getSavedSchedules();

  const newSchedule = {
    ...schedule,
    id: crypto.randomUUID(),
    savedAt: new Date().toISOString(),
  };

  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify([...savedSchedules, newSchedule])
  );

  return newSchedule;
}

export function deleteSavedSchedule(id) {
  const updatedSchedules = getSavedSchedules().filter(
    (schedule) => schedule.id !== id
  );

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedSchedules));

  return updatedSchedules;
}

export function renameSavedSchedule(id, newName) {
  const updatedSchedules = getSavedSchedules().map((schedule) =>
    schedule.id === id
      ? { ...schedule, name: newName.trim() }
      : schedule
  );

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedSchedules));

  return updatedSchedules;
}
