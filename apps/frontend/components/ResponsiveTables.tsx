'use client';
import { useEffect } from 'react';

/**
 * Phones: every table row turns into a card (see "tables on phones" in globals.css).
 * The CSS needs each cell to know its column name, so this copies the header text into data-label,
 * also for rows that appear later (MutationObserver), without touching any page's markup.
 */
export default function ResponsiveTables() {
  useEffect(() => {
    const label = () => document.querySelectorAll('main table').forEach((t) => {
      const heads = [...t.querySelectorAll('thead th')].map((th) => th.textContent?.trim() || '');
      t.querySelectorAll('tbody tr').forEach((tr) => [...tr.children].forEach((td, i) => {
        if (!td.hasAttribute('colspan') && td.getAttribute('data-label') !== heads[i]) td.setAttribute('data-label', heads[i] || '');
      }));
    });
    label();
    const mo = new MutationObserver(label);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);
  return null;
}
