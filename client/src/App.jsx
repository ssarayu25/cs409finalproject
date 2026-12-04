import { Route, Routes } from 'react-router-dom';
import PageLayout from './components/PageLayout';
import Home from './pages/Home';
import CourseSearch from './pages/CourseSearch';
import CourseDetails from './pages/CourseDetails';
import SelectionConfirmation from './pages/SelectionConfirmation';
import { SelectionProvider } from './components/SelectionContext';
import ScheduleGenerator from './pages/ScheduleGenerator';
import DegreeAudit from './pages/DegreeAudit';
import SavedSchedules from './pages/SavedSchedules';
import Assistant from './pages/Assistant';
import NotFound from './pages/NotFound';

import GPATest from './pages/GPATest';

export default function App() {
  return (
    <SelectionProvider><Routes>
      <Route element={<PageLayout />}>
        <Route index element={<Home />} />
        <Route path="courses" element={<CourseSearch />} />
        <Route path="courses/:subject/:number" element={<CourseDetails />} />
        <Route path="courses/:subject/:number/selected" element={<SelectionConfirmation />} />
        <Route path="schedule" element={<ScheduleGenerator />} />
        <Route path="degree-audit" element={<DegreeAudit />} />
        <Route path="saved-schedules" element={<SavedSchedules />} />
        <Route path="assistant" element={<Assistant />} />
        <Route path="*" element={<NotFound />} />

        <Route path="gpa-test" element={<GPATest />} />
        
      </Route>
    </Routes></SelectionProvider>
  );
}
