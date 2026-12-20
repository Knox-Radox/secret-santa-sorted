import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, day, formData, money, saveLink, CopyLink } from '../lib.jsx';

export default function Admin() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(
    () => api('GET', `/admin/${token}`).then((d) => {
      setData(d);
      saveLink(`/admin/${token}`, `${d.exchange.name} (organizer)`);
    }),
    [token],
  );

  useEffect(() => {
    load().catch((err) => setError(err.message));
    const refresh = () => load().catch(() => {});
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [load]);

  async function act(method, path, body) {
    setError('');
    setNotice('');
    try {
      const result = await api(method, `/admin/${token}${path}`, body);
      await load();
      return result;
    } catch (err) {
      setError(err.message);
      return null;
    }
  }

  if (!data) return <p className={error ? 'error' : ''}>{error || 'Loading...'}</p>;
  const { exchange: ex, code, participants, exclusions } = data;
  const active = participants.filter((p) => p.status === 'ACTIVE');
  const drawn = ex.status === 'DRAWN';
  const name = (pid) => participants.find((p) => p.pid === pid)?.name;

  async function addExclusion(e) {
    e.preventDefault();
    const form = e.target;
    if (await act('POST', '/exclusions', formData(e))) form.reset();
  }

  async function remove(person) {
    if (!confirm(`Remove ${person.name} from the exchange?`)) return;
    const result = await act('POST', `/remove/${person.pid}`);
    if (!result) return;
    const n = result.changedCount;
    setNotice(drawn
      ? `Draw repaired: ${n} ${n === 1 ? 'Santa' : 'Santas'} got a new giftee. Everyone else is unchanged.`
      : `${person.name} was removed.`);
  }

  const options = active.map((p) => <option key={p.pid} value={p.pid}>{p.name}</option>);

  return (
    <>
      <h1>{ex.name}</h1>
      <p>Budget {money(ex)} · Gifts on {day(ex.giftDate)}</p>
      <div className="banner">
        <b>Organizer page.</b> Keep this link to yourself.
        <CopyLink path={`/admin/${token}`} />
      </div>

      {!drawn && (
        <section className="card">
          <h2>Invite friends</h2>
          <CopyLink path={`/join/${code}`} />
          <p><Link to={`/join/${code}`}>Join as a participant too</Link></p>
        </section>
      )}

      <section className="card">
        <h2>Participants ({active.length})</h2>
        {active.length === 0 && <p className="muted">No one has joined yet. Share the invite link.</p>}
        <ul className="people">
          {active.map((p) => (
            <li key={p.pid}>
              <span>{p.name} <span className="muted">· {p.city} · {p.hasWishlist ? 'wishlist added' : 'no wishlist yet'}</span></span>
              <button className="small" onClick={() => remove(p)}>Remove</button>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>Who shouldn't draw each other?</h2>
        <p className="hint">Couples, housemates, last year's pairs.</p>
        {!drawn && (
          <form className="row" onSubmit={addExclusion}>
            <select name="a" required defaultValue=""><option value="" disabled>Person</option>{options}</select>
            <select name="b" required defaultValue=""><option value="" disabled>and</option>{options}</select>
            <button>Add</button>
          </form>
        )}
        <ul className="people">
          {exclusions.map(([a, b]) => (
            <li key={a + b}>
              <span>{name(a)} ⇄ {name(b)}</span>
              <button className="small" onClick={() => act('DELETE', `/exclusions/${a}/${b}`)}>Delete</button>
            </li>
          ))}
        </ul>
      </section>

      {drawn
        ? <div className="banner">✅ Names drawn. Nobody, including you, can see who has whom.</div>
        : <button className="big" disabled={active.length < 3} onClick={() => act('POST', '/draw')}>Draw names</button>}
      {!drawn && active.length < 3 && <p className="hint">At least 3 people need to join before the draw.</p>}
      {error && <div className="banner alert">{error}</div>}
      {notice && <div className="toast" role="status">{notice}</div>}
    </>
  );
}
