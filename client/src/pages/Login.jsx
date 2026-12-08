import { Route, Routes } from 'react-router-dom';
import PageLayout from '../components/PageLayout';
import Home from './Home';
import CourseSearch from './CourseSearch';
import CourseDetails from './CourseDetails';
import SelectionConfirmation from './SelectionConfirmation';
import { SelectionProvider } from '../components/SelectionContext';
import ScheduleGenerator from './ScheduleGenerator';
import DegreeAudit from './DegreeAudit';
import SavedSchedules from './SavedSchedules';
import Assistant from './Assistant';
import NotFound from './NotFound';
import { GoogleLogin, googleLogout } from '@react-oauth/google';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';



export default function Login() {
  const navigate = useNavigate();
  return (
    <>
      <GoogleLogin onSuccess={
        async (credentialsResponse) => {
          console.log("Successfully logged in!");
          try {
            const tokens = await axios.post('http://localhost:3001/auth/google', {
              credentialsResponse,
            });
            console.log(tokens);
            const userInfo = await axios
            .get('https://www.googleapis.com/oauth2/v3/userinfo', {
              headers: { Authorization: `Bearer ${credentialsResponse.access_token}` },
            })
            .then(res => res.data);
          } catch (error) {
            console.log(error);
          } finally {
            console.log("Going to courses!");
            navigate("/courses");
          }
          
        }
      } onError={
        (e) => {
          console.log("Login failed");
        }
      }></GoogleLogin>
    </>
  );
}
