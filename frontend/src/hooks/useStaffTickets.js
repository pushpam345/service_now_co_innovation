import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchStaffTickets } from '../services/staffService';

export default function useStaffTickets() {
  const { user, token } = useAuth();
  const [data, setData] = useState({ tickets: [], assigned: [], queue: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  const refresh = useCallback(() => {
    setLoading(true);
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;
    fetchStaffTickets(user, token)
      .then((result) => {
        if (active) {
          setData(result);
          setError('');
        }
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || 'Could not load the staff queue.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [user, token, reloadNonce]);

  return { ...data, loading, error, refresh };
}
