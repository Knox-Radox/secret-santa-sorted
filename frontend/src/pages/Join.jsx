import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, day, formData, money, saveLink, DetailFields } from '../lib.jsx';

export default function Join() {
  const { code } = useParams();
  const [ex, setEx] = useState(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    api('GET', `/exchanges/${code}`).then(setEx).catch((err) => setError(err.message));
  }, [code]);

  async function join(e) {
    e.preventDefault();
    try {
      const { token } = await api('POST', `/exchanges/${code}/join`, formData(e));
      saveLink(`/me/${token}`, ex.name);
      navigate(`/me/${token}`);
    } catch (err) {
      setError(err.message);
    }
  }

  if (!ex) return <p className={error ? 'error' : ''}>{error || 'Loading...'}</p>;
  if (ex.status === 'DRAWN') return <p className="card">Names for {ex.name} have already been drawn.</p>;

  return (
    <form className="card" onSubmit={join}>
      <h1>You're invited: {ex.name}</h1>
      <p>Budget {money(ex)} · Gifts on {day(ex.giftDate)} · {ex.count} joined so far</p>
      <label>Your name<input name="name" required maxLength={60} /></label>
      <DetailFields />
      <button>Join the exchange</button>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
