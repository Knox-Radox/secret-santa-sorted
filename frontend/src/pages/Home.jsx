import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, formData, saveLink, savedLinks } from '../lib.jsx';

export default function Home() {
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const links = savedLinks();

  async function create(e) {
    e.preventDefault();
    const data = formData(e);
    try {
      const { adminToken } = await api('POST', '/exchanges', data);
      saveLink(`/admin/${adminToken}`, `${data.name} (organizer)`);
      navigate(`/admin/${adminToken}`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <section className="hero">
        <h1>Secret Santa for friends in different cities</h1>
        <p>Set a budget, share one link, and let everyone keep their wishlist private. No sign-ups.</p>
        <ol className="steps">
          <li><b>Create</b> an exchange</li>
          <li><b>Share</b> the invite link</li>
          <li><b>Draw</b> names</li>
        </ol>
      </section>
      <form className="card" onSubmit={create}>
        <h2>Start an exchange</h2>
        <label>Name<input name="name" required maxLength={80} placeholder="College Gang Secret Santa" /></label>
        <div className="row">
          <label>Budget<input name="budget" type="number" min="1" required placeholder="1500" /></label>
          <label>Currency
            <select name="currency"><option>INR</option><option>USD</option><option>EUR</option><option>GBP</option></select>
          </label>
        </div>
        <label>Gift date<input name="giftDate" type="date" required defaultValue={`${new Date().getFullYear()}-12-25`} /></label>
        <button>Create exchange</button>
        {error && <p className="error">{error}</p>}
      </form>
      {links.length > 0 && (
        <section className="card">
          <h2>Your exchanges on this device</h2>
          <ul>{links.map((l) => <li key={l.path}><Link to={l.path}>{l.label}</Link></li>)}</ul>
        </section>
      )}
    </>
  );
}
