import { createContext, useContext, useState } from 'react';

const SelectionContext = createContext(null);

export function SelectionProvider({ children }) {
  const [selections, setSelections] = useState([]);
  const [desiredCourses, setDesiredCourses] = useState([]);
  const [planner, setPlanner] = useState({ term: '', padding: 0, breaks: [], preferences: {}, result: null });

  function addDesiredCourse(course) {
    setDesiredCourses((current) => current.some((item) =>
      item.term === course.term && item.subject === course.subject && item.number === course.number)
      ? current : [...current, course]);
  }

  function removeDesiredCourse(term, subject, number) {
    setDesiredCourses((current) => current.filter((item) =>
      item.term !== term || item.subject !== subject || item.number !== number));
    setSelections((current) => current.filter((item) =>
      item.term !== term || item.subject !== subject || item.number !== number));
    setPlanner((current) => {
      const preferences = { ...current.preferences };
      delete preferences[`${term}|${subject}|${number}`];
      return { ...current, preferences, result: null };
    });
  }

  function addSelection(selection) {
    addDesiredCourse({ term: selection.term, subject: selection.subject, number: selection.number, title: selection.title });
    setSelections((current) => current.some((item) =>
      item.term === selection.term && item.section.crn === selection.section.crn)
      ? current : [...current, selection]);
  }

  function removeSelection(term, crn) {
    setSelections((current) => current.filter((item) => item.term !== term || item.section.crn !== crn));
  }

  return (
    <SelectionContext.Provider value={{ selections, addSelection, removeSelection, desiredCourses, addDesiredCourse, removeDesiredCourse, planner, setPlanner }}>
      {children}
    </SelectionContext.Provider>
  );
}

export function useSelections() {
  return useContext(SelectionContext);
}
