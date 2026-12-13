import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchAdminTickets } from '../services/adminService';

export default function useAdminTickets() {
  const { token } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  const refresh = useCallback(() => {
    setLoading(true);
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;
    fetchAdminTickets(token)
      .then((items) => {
        if (active) {
          setTickets(items);
          setError('');
        }
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || 'Could not load operations data.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [token, reloadNonce]);

  return { tickets, loading, error, refresh };
}
