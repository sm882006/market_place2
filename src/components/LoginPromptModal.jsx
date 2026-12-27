import { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import './LoginPromptModal.css';

const LoginPromptModal = ({
  serviceName = 'Campus Marketplace',
  serviceIcon = '✨',
  onClose,
  isActionBlocked = false,
  actionText = 'access this feature'
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [closing, setClosing] = useState(false);
  const previousFocusRef = useRef(null);
  const primaryBtnRef = useRef(null);

  const handleDismiss = () => {
    setClosing(true);
    setTimeout(() => {
      if (onClose) onClose();
    }, 200);
  };

  useEffect(() => {
    previousFocusRef.current = document.activeElement;
    primaryBtnRef.current?.focus();

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isActionBlocked) {
        handleDismiss();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
        previousFocusRef.current.focus();
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActionBlocked]);

  const handleLogin = () => {
    navigate('/login', { state: { from: location.pathname } });
  };

  const handleSignup = () => {
    navigate('/sign', { state: { from: location.pathname } });
  };

  return (
    <div
      className={`login-modal-overlay ${closing ? 'closing' : ''}`}
      onClick={!isActionBlocked ? handleDismiss : undefined}
    >
      <div
        className="login-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        {!isActionBlocked && (
          <button type="button" className="login-modal-close" onClick={handleDismiss} aria-label="Close modal">
            ✕
          </button>
        )}

        <div className="login-modal-icon-wrap" aria-hidden="true">
          <span className="service-icon">{serviceIcon}</span>
          <span className="lock-badge">🔐</span>
        </div>

        <h3 id="login-modal-title" className="login-modal-title">
          {isActionBlocked ? 'Sign In Required' : `Welcome to ${serviceName}`}
        </h3>

        <p className="login-modal-desc">
          {isActionBlocked
            ? `Please sign in to your PICT campus account to ${actionText}.`
            : `You're exploring ${serviceName}. Log in to view full contact info, request items, or publish campus listings.`}
        </p>

        <div className="login-modal-actions">
          <button ref={primaryBtnRef} type="button" className="login-modal-btn primary" onClick={handleLogin}>
            Log In to Continue
          </button>

          <button type="button" className="login-modal-btn secondary" onClick={handleSignup}>
            Create Free Account
          </button>

          {!isActionBlocked && (
            <button type="button" className="login-modal-btn text-link" onClick={handleDismiss}>
              Preview items first as guest →
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default LoginPromptModal;
