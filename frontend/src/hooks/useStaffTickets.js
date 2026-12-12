import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchStaffTickets } from '../services/staffService';

export default function useStaffTickets() {
  const { user, token } = useAuth();
  const [data, setData] = useState({ tickets: [], assigned: [], queue: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchStaffTickets(user, token)
      .then((result) => { if (active) setData(result); })
      .catch((loadError) => { if (active) setError(loadError.message || 'Could not load the staff queue.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user, token]);

  return { ...data, loading, error };
}
