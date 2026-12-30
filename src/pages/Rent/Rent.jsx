import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import LoginPromptModal from '../../components/LoginPromptModal';
import { useWishlist } from '../../hooks/useWishlist';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import './Rent.css';

const PAGE_SIZE = 20;

const Rent = () => {
  const navigate = useNavigate();
  const { token, user, isAuthenticated, loading: authLoading, logout } = useAuth();

  const [rents, setRents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const searchTerm = useDebouncedValue(search, 300);
  const [selectedItem, setSelectedItem] = useState(null);
  const [rentDays, setRentDays] = useState(1);
  const [startDate, setStartDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [requestNote, setRequestNote] = useState('');
  const [isRequesting, setIsRequesting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [rentSuccessData, setRentSuccessData] = useState(null);
  // Shared wishlist state synced with localStorage
  const { wishlist, toggleWishlist } = useWishlist();

  // Login prompt modal state
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [blockedAction, setBlockedAction] = useState(null);

  // Prompt for login on landing if user is not authenticated
  useEffect(() => {
    if (!authLoading && !token) {
      setShowLoginModal(true);
    }
  }, [authLoading, token]);

  const fetchRents = useCallback(async (signal) => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        status: 'available',
        page: String(page),
        limit: String(PAGE_SIZE),
      });
      if (category) params.set('category', category);
      if (searchTerm.trim()) params.set('search', searchTerm.trim());

      const res = await fetch(`/api/rents?${params.toString()}`, { signal });
      if (res.ok) {
        setHasMore(res.headers.get('X-Has-More') === 'true');
        const data = await res.json();
        setRents(data);
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('Error loading rents:', err);
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, [page, category, searchTerm]);

  useEffect(() => {
    setPage(1);
  }, [category, searchTerm]);

  useEffect(() => {
    const controller = new AbortController();
    fetchRents(controller.signal);
    return () => controller.abort();
  }, [fetchRents]);

  // Request to Rent (Generates Request ID & notifies owner with 3 options: Accept, Reject, Chat)
  const handleRentRequest = async () => {
    if (!selectedItem) return;
    if (!token) {
      setBlockedAction('send a rental request');
      setShowLoginModal(true);
      return;
    }

    if (user && (selectedItem.ownerId === user.id || selectedItem.ownerUsername === user.username)) {
      alert('You cannot request your own listed item!');
      return;
    }

    try {
      setIsRequesting(true);
      const res = await fetch(`/api/rents/${selectedItem.id}/rent-request`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          days: rentDays,
          startDate,
          contact: user?.email || '',
          message: requestNote || `Hi @${selectedItem.ownerUsername}, I would like to rent "${selectedItem.name}" for ${rentDays} day(s).`
        })
      });

      const data = await res.json();
      if (res.ok) {
        setRentSuccessData({
          requestId: data.requestId,
          chatId: data.chatId,
          itemName: selectedItem.name,
          ownerUsername: selectedItem.ownerUsername
        });
        setSelectedItem(null);
        setSuccessMsg(`🎉 Rental Request #${data.requestId} sent to @${selectedItem.ownerUsername}! They can Accept, Reject, or Chat.`);
        setTimeout(() => setSuccessMsg(''), 8000);
        fetchRents();
      } else {
        if (res.status === 401) {
          if (logout) logout();
          setSelectedItem(null);
          setBlockedAction('send this rental request (your session has expired)');
          setShowLoginModal(true);
          return;
        }
        alert(data.message || 'Failed to send rental request.');
      }
    } catch (err) {
      console.error(err);
      alert('Network error while processing rental request.');
    } finally {
      setIsRequesting(false);
    }
  };

  const filtered = rents;

  return (
    <div className="marketplace">
      <div className="marketplace-header">
        <div>
          <button
            type="button"
            className="back-home-link"
            onClick={() => navigate('/')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.85rem',
              fontWeight: '600',
              color: 'var(--primary, #4f46e5)',
              marginBottom: '8px',
              cursor: 'pointer'
            }}
          >
            ← Back to Home
          </button>
          <h1>🏠 Campus Rent Marketplace</h1>
          <p style={{ color: 'var(--text-secondary, #475569)', fontSize: '0.95rem', margin: '4px 0 0' }}>
            Rent calculators, lab equipment, cycles, and hostel utilities from peers
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            className="sell-btn"
            onClick={() => {
              if (!token) {
                setBlockedAction('list an item for rent');
                setShowLoginModal(true);
                return;
              }
              navigate('/rent-item');
            }}
          >
            + Rent Your Product
          </button>
          <button
            className="sell-btn"
            style={{ background: '#ffffff', color: 'var(--text-primary, #0f172a)', border: '1px solid var(--border-subtle, #e2e8f0)', boxShadow: 'var(--shadow-xs)' }}
            onClick={() => navigate('/profile')}
          >
            👤 Profile &amp; Activity
          </button>
        </div>
      </div>

      {successMsg && (
        <div style={{
          background: 'linear-gradient(135deg, #10b981, #059669)',
          color: '#fff',
          padding: '12px 20px',
          borderRadius: '16px',
          marginBottom: '20px',
          fontWeight: '600'
        }}>
          {successMsg}
        </div>
      )}

      <div className="marketplace-controls">
        <input
          type="text"
          placeholder="Search items for rent (e.g. calculator, drafter, cycle)..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All Categories</option>
          <option value="Lab">Lab &amp; Drawing Kits</option>
          <option value="Electronics">Electronics &amp; Gadgets</option>
          <option value="Bicycles">Bicycles &amp; Vehicles</option>
          <option value="Hostel">Hostel &amp; Utilities</option>
          <option value="Books">Books</option>
        </select>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: '#1a4a55', fontWeight: '600' }}>
          Loading available rental items...
        </div>
      ) : filtered.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '60px 20px',
          background: 'rgba(255,255,255,0.4)',
          borderRadius: '20px',
          border: '1px dashed rgba(26,74,85,0.2)'
        }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '10px' }}>📦</div>
          <h3 style={{ color: '#1a4a55', marginBottom: '8px' }}>No rental items available</h3>
          <p style={{ color: 'rgba(26,74,85,0.7)', marginBottom: '16px' }}>
            Earn money by listing your unused items for rent to other students!
          </p>
          <button className="sell-btn" onClick={() => navigate('/rent-item')}>
            + List Item for Rent
          </button>
        </div>
      ) : (
        <div className="products">
          {filtered.map((item) => {
            const isMine = user && (item.ownerId === user.id || item.ownerUsername === user.username);
            return (
              <div key={item.id} className="product-card">
                <div style={{ position: 'relative' }}>
                  <img
                    loading="lazy"
                    decoding="async"
                    src={item.thumbnail || item.photo || 'https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?q=80&w=400&auto=format&fit=crop'}
                    alt={item.name}
                    onError={(e) => {
                      e.target.onerror = null;
                      e.target.src = 'https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?q=80&w=400&auto=format&fit=crop';
                    }}
                  />
                  <button
                    type="button"
                    className={`wishlist-btn ${wishlist.includes(item.id) ? 'active' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleWishlist(item.id);
                    }}
                    aria-label={wishlist.includes(item.id) ? 'Remove from wishlist' : 'Add to wishlist'}
                    title={wishlist.includes(item.id) ? 'Remove from wishlist' : 'Add to wishlist'}
                  >
                    {wishlist.includes(item.id) ? '♥' : '♡'}
                  </button>
                </div>
                <h3>{item.name}</h3>
                <div className="meta">
                  <span>{item.category}</span>
                  <span>{item.condition || 'Good'}</span>
                </div>
                <p className="price">₹{item.rentPerDay} <span style={{ fontSize: '0.85rem', fontWeight: '500', color: 'rgba(26,74,85,0.6)' }}>/ day</span></p>
                <div style={{ fontSize: '0.8rem', color: 'rgba(26,74,85,0.65)', marginBottom: '12px' }}>
                  Deposit: ₹{item.deposit || 0}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: 'auto' }}>
                  <button
                    onClick={() => {
                      setSelectedItem(item);
                      setRentDays(1);
                    }}
                    style={{ background: 'rgba(99, 102, 241, 0.15)', color: '#4f46e5', border: '1px solid rgba(99, 102, 241, 0.3)' }}
                  >
                    View Details
                  </button>
                  {isMine ? (
                    <button onClick={() => navigate('/profile')} style={{ background: '#6366f1' }}>
                      👤 Your Listing (View)
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        setSelectedItem(item);
                        setRentDays(1);
                      }}
                      style={{ background: 'linear-gradient(135deg, #6366f1, #4f46e5)' }}
                    >
                      📩 Request to Rent
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!loading && (page > 1 || hasMore) && (
        <nav
          aria-label="Rent pagination"
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: '16px',
            margin: '28px 0 8px',
          }}
        >
          <button
            type="button"
            className="sell-btn"
            style={{ background: '#ffffff', color: 'var(--text-primary, #0f172a)', border: '1px solid var(--border-subtle, #e2e8f0)' }}
            disabled={page === 1}
            onClick={() => {
              setPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            Previous
          </button>
          <span style={{ fontWeight: 600 }}>Page {page}</span>
          <button
            type="button"
            className="sell-btn"
            style={{ background: '#ffffff', color: 'var(--text-primary, #0f172a)', border: '1px solid var(--border-subtle, #e2e8f0)' }}
            disabled={!hasMore}
            onClick={() => {
              setPage((p) => p + 1);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            Next
          </button>
        </nav>
      )}

      {/* Rent & Details Modal */}
      {selectedItem && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '16px'
          }}
          onClick={() => setSelectedItem(null)}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: '24px',
              maxWidth: '560px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '24px 20px',
              boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
              position: 'relative'
            }}
            onClick={(e) => e.stopPropagation()}
          >

            <button
              style={{
                position: 'absolute',
                top: '16px',
                right: '16px',
                border: 'none',
                background: '#f1f5f9',
                borderRadius: '50%',
                width: '32px',
                height: '32px',
                cursor: 'pointer',
                fontSize: '18px'
              }}
              onClick={() => setSelectedItem(null)}
            >
              ×
            </button>
            <img
              loading="lazy"
              decoding="async"
              src={selectedItem.thumbnail || selectedItem.photo || 'https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?q=80&w=400&auto=format&fit=crop'}
              alt={selectedItem.name}
              style={{ width: '100%', height: '200px', objectFit: 'cover', borderRadius: '16px', marginBottom: '16px' }}
            />
            <span style={{ background: '#ecfdf5', color: '#065f46', padding: '4px 10px', borderRadius: '12px', fontSize: '12px', fontWeight: '600' }}>
              {selectedItem.category}
            </span>
            <h2 style={{ fontSize: '1.4rem', color: '#1a4a55', margin: '10px 0 4px' }}>{selectedItem.name}</h2>
            <div style={{ fontSize: '1.3rem', fontWeight: '800', color: '#10b981', marginBottom: '12px' }}>
              ₹{selectedItem.rentPerDay} / day <span style={{ fontSize: '0.9rem', color: '#64748b' }}>(Deposit: ₹{selectedItem.deposit || 0})</span>
            </div>

            <p style={{ color: '#475569', fontSize: '0.92rem', lineHeight: '1.5', marginBottom: '16px' }}>
              {selectedItem.description || 'No description provided.'}
            </p>

            <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '12px', fontSize: '13px', color: '#475569', marginBottom: '16px' }}>
              <div>👤 Owner: @{selectedItem.ownerUsername || 'Student'}</div>
              <div>📞 Contact: {selectedItem.contact}</div>
              <div>📅 Available: {selectedItem.availableFrom} to {selectedItem.availableTill || 'Ongoing'}</div>
            </div>

            {/* Rent Duration and Message */}
            {(!user || (selectedItem.ownerId !== user.id && selectedItem.ownerUsername !== user.username)) && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '4px' }}>
                      📅 Start Date:
                    </label>
                    <input
                      type="date"
                      min={new Date().toISOString().split('T')[0]}
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '4px' }}>
                      ⏱️ Duration (Days):
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={rentDays}
                      onChange={(e) => setRentDays(Math.max(1, parseInt(e.target.value, 10) || 1))}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
                    />
                  </div>
                </div>

                {/* Price Breakdown */}
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 14px', marginBottom: '14px', fontSize: '13px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <span style={{ color: '#64748b' }}>Rent ({rentDays} day{rentDays > 1 ? 's' : ''} × ₹{selectedItem.rentPerDay}):</span>
                    <strong style={{ color: '#1e293b' }}>₹{selectedItem.rentPerDay * rentDays}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <span style={{ color: '#64748b' }}>Refundable Security Deposit:</span>
                    <strong style={{ color: '#1e293b' }}>₹{selectedItem.deposit || 0}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #cbd5e1', paddingTop: '6px', fontSize: '14px' }}>
                    <span style={{ fontWeight: '700', color: '#0f172a' }}>Total Payable:</span>
                    <strong style={{ color: '#10b981', fontSize: '16px' }}>
                      ₹{(selectedItem.rentPerDay * rentDays) + (selectedItem.deposit || 0)}
                    </strong>
                  </div>
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '4px' }}>
                    Note to Owner (Pickup date/time, hostel room, etc.):
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Need this for upcoming lab practical on Thursday"
                    value={requestNote}
                    onChange={(e) => setRequestNote(e.target.value)}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                  />
                </div>
              </>
            )}

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              {user && (selectedItem.ownerId === user.id || selectedItem.ownerUsername === user.username) ? (
                <button
                  style={{
                    flex: 1,
                    padding: '12px',
                    borderRadius: '12px',
                    border: 'none',
                    background: '#6366f1',
                    color: '#fff',
                    fontWeight: '700',
                    cursor: 'pointer'
                  }}
                  onClick={() => {
                    setSelectedItem(null);
                    navigate('/profile');
                  }}
                >
                  👤 Manage in Profile
                </button>
              ) : (
                <button
                  style={{
                    flex: 1,
                    padding: '12px',
                    borderRadius: '12px',
                    border: 'none',
                    background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
                    color: '#fff',
                    fontWeight: '700',
                    cursor: 'pointer'
                  }}
                  onClick={handleRentRequest}
                  disabled={isRequesting}
                >
                  {isRequesting ? 'Sending...' : `📩 Send Rent Request`}
                </button>
              )}
              <button
                type="button"
                style={{
                  padding: '12px 16px',
                  borderRadius: '12px',
                  border: '1px solid #cbd5e1',
                  background: wishlist.includes(selectedItem.id) ? '#fee2e2' : '#f8fafc',
                  color: wishlist.includes(selectedItem.id) ? '#ef4444' : '#334155',
                  fontWeight: '600',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
                onClick={() => toggleWishlist(selectedItem.id)}
              >
                {wishlist.includes(selectedItem.id) ? '♥ Saved to Wishlist' : '♡ Add to Wishlist'}
              </button>
              <a
                href={`tel:${selectedItem.contact}`}
                style={{
                  padding: '12px 16px',
                  borderRadius: '12px',
                  border: '1px solid #cbd5e1',
                  background: '#f8fafc',
                  color: '#334155',
                  fontWeight: '600',
                  textDecoration: 'none',
                  display: 'flex',
                  alignItems: 'center'
                }}
              >
                📞 Call Owner
              </a>
            </div>
          </div>
        </div>
      )}

      {/* RENT REQUEST SUCCESS MODAL */}
      {rentSuccessData && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '20px'
          }}
          onClick={() => setRentSuccessData(null)}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: '24px',
              maxWidth: '480px',
              width: '100%',
              padding: '28px',
              textAlign: 'center',
              boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
              position: 'relative'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              style={{
                position: 'absolute',
                top: '16px',
                right: '16px',
                border: 'none',
                background: '#f1f5f9',
                borderRadius: '50%',
                width: '32px',
                height: '32px',
                cursor: 'pointer',
                fontSize: '18px'
              }}
              onClick={() => setRentSuccessData(null)}
            >
              ×
            </button>
            <div style={{ fontSize: '3rem', marginBottom: '10px' }}>🔑</div>
            <h2 style={{ color: '#1a4a55', marginBottom: '8px' }}>Rental Request Sent!</h2>
            <div style={{
              display: 'inline-block',
              background: '#e0e7ff',
              color: '#3730a3',
              padding: '6px 16px',
              borderRadius: '20px',
              fontWeight: '800',
              fontSize: '1.05rem',
              marginBottom: '14px'
            }}>
              Request ID: #{rentSuccessData.requestId}
            </div>
            <p style={{ color: '#475569', fontSize: '0.95rem', lineHeight: '1.5', marginBottom: '20px' }}>
              Your rental request for <strong>"{rentSuccessData.itemName}"</strong> has been sent to owner <strong>@{rentSuccessData.ownerUsername}</strong>. They have been given options to <strong>Accept</strong>, <strong>Reject</strong>, or <strong>Chat</strong> with you.
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button
                style={{
                  padding: '12px 20px',
                  background: '#4f46e5',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '12px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
                onClick={() => {
                  setRentSuccessData(null);
                  navigate('/profile');
                }}
              >
                💬 Open Chat &amp; Profile
              </button>
              <button
                style={{
                  padding: '12px 20px',
                  background: '#f1f5f9',
                  color: '#475569',
                  border: 'none',
                  borderRadius: '12px',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
                onClick={() => setRentSuccessData(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Login prompt modal upon landing or blocked action */}
      {showLoginModal && (
        <LoginPromptModal
          serviceName="Rent Marketplace"
          serviceIcon="🏠"
          isActionBlocked={!!blockedAction}
          actionText={blockedAction || 'access this service'}
          onClose={() => {
            setShowLoginModal(false);
            setBlockedAction(null);
          }}
        />
      )}
    </div>
  );
};

export default Rent;
