import { createContext, useContext, useState } from 'react';

const SelectionContext = createContext(null);

export function SelectionProvider({ children }) {
  const [selections, setSelections] = useState([]);

  function addSelection(selection) {
    setSelections((current) => current.some((item) =>
      item.term === selection.term && item.section.crn === selection.section.crn)
      ? current : [...current, selection]);
  }

  function removeSelection(term, crn) {
    setSelections((current) => current.filter((item) => item.term !== term || item.section.crn !== crn));
  }

  return (
    <SelectionContext.Provider value={{ selections, addSelection, removeSelection }}>
      {children}
    </SelectionContext.Provider>
  );
}

export function useSelections() {
  return useContext(SelectionContext);
}
