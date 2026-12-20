import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, day, formData, money, saveLink, CopyLink, DetailFields } from '../lib.jsx';

export default function Me() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [open, setOpen] = useState(false);
  const [changed, setChanged] = useState(false);

  useEffect(() => {
    api('GET', `/me/${token}`)
      .then((d) => {
        setData(d);
        saveLink(`/me/${token}`, `${d.exchange.name} (${d.me.name})`);
        if (d.updated) setChanged(true);
      })
      .catch((err) => setError(err.message));
  }, [token]);

  async function save(e) {
    e.preventDefault();
    try {
      await api('PUT', `/me/${token}`, formData(e));
      setSaved(true);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  function reveal() {
    setOpen(true);
    if (data.updated) api('POST', `/me/${token}/seen`).catch(() => {});
  }

  if (!data) return <p className={error ? 'error' : ''}>{error || 'Loading...'}</p>;
  const { exchange: ex, me, participants, assignment } = data;
  if (me.status === 'DROPPED') return <p className="card">You're no longer part of {ex.name}.</p>;

  return (
    <>
      <h1>Hi {me.name}!</h1>
      <p>{ex.name} · Budget {money(ex)} · Gifts on {day(ex.giftDate)}</p>
      <div className="banner">
        <b>This is your private link.</b> Bookmark it, and don't share it.
        <CopyLink path={`/me/${token}`} />
      </div>
      {changed && <div className="banner alert">Someone dropped out, so your giftee has changed.</div>}

      <section className="card gift">
        <h2>Your giftee</h2>
        {!assignment && <p>Waiting for the organizer to draw names.</p>}
        {assignment && !open && <button className="wrapped" onClick={reveal}>🎁<span>Unwrap</span></button>}
        {assignment && open && (
          <>
            <p className="name">{assignment.name}</p>
            <p>📍 {assignment.city}</p>
            <h3>Wishlist</h3>
            <p className="pre">{assignment.wishlist || 'No wishlist yet. Surprise them!'}</p>
            <h3>Delivery note</h3>
            <p className="pre">{assignment.shippingNote || 'None yet.'}</p>
            <p className="hint">Keep it under {money(ex)}.</p>
          </>
        )}
      </section>

      <form className="card" onSubmit={save} onChange={() => setSaved(false)}>
        <h2>Your wishlist</h2>
        <DetailFields values={me} />
        <button>{saved ? 'Saved' : 'Save'}</button>
        {error && <p className="error">{error}</p>}
      </form>

      <section className="card">
        <h2>Who's in ({participants.length})</h2>
        <ul>{participants.map((p, i) => <li key={i}>{p.name} <span className="muted">· {p.city}</span></li>)}</ul>
      </section>
    </>
  );
}
