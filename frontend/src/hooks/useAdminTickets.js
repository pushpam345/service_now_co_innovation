import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchAdminTickets } from '../services/adminService';

export default function useAdminTickets() {
  const { token } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchAdminTickets(token)
      .then((items) => { if (active) setTickets(items); })
      .catch((loadError) => { if (active) setError(loadError.message || 'Could not load operations data.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);

  return { tickets, loading, error };
}
