import { useState } from 'react';

export async function api(method, path, body) {
  const res = await fetch(`/api${path}`, { method, body: body && JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Something went wrong');
  return data;
}

export const linkTo = (path) => `${location.origin}${location.pathname}#${path}`;

export const savedLinks = () => JSON.parse(localStorage.getItem('santa.links') || '[]');

export function saveLink(path, label) {
  const others = savedLinks().filter((l) => l.path !== path);
  localStorage.setItem('santa.links', JSON.stringify([{ path, label }, ...others]));
}

export const money = (ex) => {
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: ex.currency, maximumFractionDigits: 0 }).format(ex.budget);
  } catch {
    return `${ex.currency} ${ex.budget}`;
  }
};

export const day = (date) =>
  new Date(`${date}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

export const formData = (event) => Object.fromEntries(new FormData(event.target));

export function CopyLink({ path }) {
  const [copied, setCopied] = useState(false);
  const url = linkTo(path);
  return (
    <div className="copy">
      <input readOnly value={url} onFocus={(e) => e.target.select()} />
      <button type="button" onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true); }}>
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

export function DetailFields({ values = {} }) {
  return (
    <>
      <label>City<input name="city" required maxLength={60} defaultValue={values.city} /></label>
      <label>Wishlist
        <textarea name="wishlist" rows={4} maxLength={1000} defaultValue={values.wishlist}
          placeholder="Books, a warm pair of socks, filter coffee..." />
      </label>
      <label>Delivery note
        <textarea name="shippingNote" rows={2} maxLength={500} defaultValue={values.shippingNote}
          placeholder="Address, or how your Santa can get the gift to you" />
      </label>
      <p className="hint">Only your Secret Santa will see your wishlist and delivery note. Not even the organizer.</p>
    </>
  );
}
