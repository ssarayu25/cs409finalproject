import { GoogleLogin } from '@react-oauth/google';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import axios from 'axios';
import '../styles/login.css';

export default function Login() {
  const navigate = useNavigate();
  const [error, setError] = useState('');

  return (
    <div className="login-page">
      <div className="login-container">

        <section className="login-brand">
          <div className="login-wordmark">
            Illini<span>Plan</span>
          </div>
          <p className="login-eyebrow">BUILT FOR ILLINI</p>

          <h1>
            Your semester.<br />
            Your future.<br />
            Your plan.
          </h1>

          <p className="login-description">
            Everything you need to navigate your academic
            journey, all in one place.
          </p>

          <div className="login-features">
            <div>
              <span>✓</span> Discover your next courses
            </div>
            <div>
              <span>✓</span> Build your ideal schedule
            </div>
            <div>
              <span>✓</span> Track your degree progress
            </div>
            <div>
              <span>✓</span> Save and compare schedules
            </div>
          </div>
        </section>

        <section className="login-panel">
          <div className="login-logo">I</div>

          <h2>Welcome to IlliniPlan</h2>

          <p className="login-subtitle">
            A smarter way to plan your time at Illinois.
          </p>

          <div className="login-google">
            <GoogleLogin
              theme="outline"
              size="large"
              text="signin_with"
              shape="rectangular"
              onSuccess={async (credentialsResponse) => {
                try {
                  setError('');

                  const response = await axios.post(
                    '/api/auth/google',
                    { credentialsResponse }
                  );
                  
                  localStorage.setItem(
                    'illiniPlanUser',
                    JSON.stringify(response.data.user)
                  );
                  sessionStorage.setItem(
                    'illiniPlanToken',
                    credentialsResponse.credential
                  );
                  navigate('/courses');
                } catch (error) {
                  console.error('Login failed:', error.message);
                  setError('Unable to sign in. Please try again.');
                }
              }}
              onError={() => {
                setError('Google sign-in failed.');
              }}
            />
          </div>

          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}

          <p className="login-hint">
            Sign in to personalize your academic
            planning experience.
          </p>

          <div className="login-footer">
            Made by Illini, for Illini. 🧡
          </div>
        </section>

      </div>
    </div>
  );
}