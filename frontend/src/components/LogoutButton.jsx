import api from '../services/api';
import { useAuthStore } from '../../zustand/store';
import { useNavigate } from 'react-router-dom';
import './LogoutButton.css';

const LogoutButton = () => {
  const navigate = useNavigate();
  const clearToken = useAuthStore((state) => state.clearToken);

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
      clearToken();
      navigate('/login', { replace: true });
    } catch {
      window.alert('Could not confirm sign-out. Please try again.');
    }
  };

  return (
    <button onClick={handleLogout} className="logout-btn" aria-label="Log out">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="logout-icon"
      >
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
        <polyline points="16 17 21 12 16 7"></polyline>
        <line x1="21" y1="12" x2="9" y2="12"></line>
      </svg>
      <span>Logout</span>
    </button>
  );
};

export default LogoutButton;
