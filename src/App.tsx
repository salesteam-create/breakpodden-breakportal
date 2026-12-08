import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useRoute, go } from './lib/router.ts';
import { ALL_BREAKS, TODAY, findBreak } from './lib/data.ts';
import { listDraws, openStreamWindow, resetDemo, useStoreVersion } from './lib/store.ts';
import { seedHistory } from './lib/history.ts';
import { breakInfo } from './lib/useBreak.ts';
import { useTheme } from './lib/theme.ts';
import { PRODUCT, WORKSPACE } from './lib/workspace.ts';
import { MEDIA } from './media.ts';
import Icon, { type IconName } from './components/Icon.tsx';
import Dashboard from './pages/Dashboard.tsx';
import RandomBreak from './pages/RandomBreak.tsx';
import PytBreak from './pages/PytBreak.tsx';
import WheelPage from './pages/WheelPage.tsx';
import DuckRacePage from './pages/DuckRacePage.tsx';
import ProofPage from './pages/ProofPage.tsx';
import ChecklistsPage from './pages/ChecklistsPage.tsx';
import StreamView from './pages/StreamView.tsx';
import TodayPage from './pages/TodayPage.tsx';
import HistoryPage from './pages/HistoryPage.tsx';
import Companion from './components/Companion.tsx';
import { setMuted, useMuted } from './lib/sfx.ts';

seedHistory();

/** True when the sidebar is docked (wider than the drawer breakpoint). */
function useWide() {
  const q = '(min-width: 1081px)';
  const [wide, setWide] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const m = matchMedia(q);
    const on = () => setWide(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return wide;
}

interface Target { href: string; label: string; meta: string; icon: IconName }

/** Everything the search box can jump to: every screen plus every saved draw. */
function searchTargets(): Target[] {
  const screens: Target[] = [
    { href: '#/', label: 'Dashboard', meta: 'Overview', icon: 'home' },
    { href: '#/today', label: "Today's breaks", meta: 'Schedule', icon: 'calendar' },
    { href: '#/history', label: 'Break history', meta: 'Past breaks', icon: 'history' },
    ...ALL_BREAKS.map((b) => ({
      href: `#/break/${b.id}`,
      label: `Break #${b.number} · ${b.title}`,
      meta: `${b.format === 'random' ? 'Random team' : 'Pick your team'} · ${b.day === 0 ? 'today' : 'past'}`,
      icon: (b.format === 'random' ? 'dice' : 'ticket') as IconName,
    })),
    { href: '#/wheel', label: 'Wheel of fortune', meta: 'Giveaway', icon: 'wheel' },
    { href: '#/duck', label: 'Duck race', meta: 'Giveaway', icon: 'duck' },
    { href: '#/checklists', label: 'Box checklists', meta: 'Library', icon: 'list' },
    { href: '#/proofs', label: 'Fairness proofs', meta: 'Public', icon: 'shield' },
  ];
  const draws: Target[] = listDraws().map((d) => ({ href: `#/proof/${d.id}`, label: d.title, meta: d.id, icon: 'seal' }));
  return [...screens, ...draws];
}

function Search() {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  // "/" focuses the search from anywhere outside a form field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const results = useMemo(() => {
    const all = searchTargets();
    const s = q.trim().toLowerCase();
    return (s ? all.filter((t) => `${t.label} ${t.meta}`.toLowerCase().includes(s)) : all).slice(0, 8);
    // Re-read the saved draws each time the box opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, open]);

  const pick = (href: string) => {
    go(href.slice(1));
    setQ('');
    setOpen(false);
    input.current?.blur();
  };

  return (
    <div className="search">
      <Icon name="search" size={17} />
      <input
        ref={input}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls="search-results"
        aria-label="Search breaks, giveaways and proofs"
        placeholder="Search breaks, giveaways or proofs…"
        value={q}
        onFocus={() => { setOpen(true); setActive(0); }}
        onBlur={() => window.setTimeout(() => setOpen(false), 120)}
        onChange={(e) => { setQ(e.target.value); setActive(0); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, results.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
          if (e.key === 'Enter' && results[active]) pick(results[active].href);
          if (e.key === 'Escape') input.current?.blur();
        }}
      />
      {open && (
        <div className="search-pop" id="search-results" role="listbox">
          {results.length === 0 && <div className="search-empty">Nothing matches “{q}”</div>}
          {results.map((r, i) => (
            <button
              key={r.href}
              role="option"
              aria-selected={i === active}
              className={i === active ? 'on' : ''}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => { e.preventDefault(); pick(r.href); }}
            >
              <Icon name={r.icon} size={17} />
              <span className="st">{r.label}</span>
              <span className="sm">{r.meta}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [section = '', id] = useRoute();
  const [drawer, setDrawer] = useState(false);
  const { theme, toggle } = useTheme();
  useStoreVersion();
  const wide = useWide();
  const muted = useMuted();
  useEffect(() => setDrawer(false), [section, id]);

  // The pop-out stream window renders on its own, without the portal shell.
  if (section === 'stream') return <StreamView />;

  const brk = section === 'break' ? findBreak(id) : undefined;
  let page: ReactNode;
  if (brk?.format === 'random') page = <RandomBreak brk={brk} />;
  else if (brk?.format === 'pyt') page = <PytBreak brk={brk} />;
  else if (section === 'today') page = <TodayPage />;
  else if (section === 'history') page = <HistoryPage />;
  else if (section === 'wheel') page = <WheelPage />;
  else if (section === 'duck') page = <DuckRacePage />;
  else if (section === 'proofs' || section === 'proof') page = <ProofPage id={id} />;
  else if (section === 'checklists') page = <ChecklistsPage />;
  else page = <Dashboard />;

  const draws = listDraws().length;
  const item = (href: string, label: string, icon: IconName, active: boolean, extra?: ReactNode) => (
    <a key={href} href={href} className={`nav-item${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined}>
      <Icon name={icon} size={18} weight={active ? 'fill' : 'regular'} />
      <span>{label}</span>
      {extra}
    </a>
  );

  return (
    <div className={`frame${drawer ? ' drawer-open' : ''}`}>
      <div className="ambient" aria-hidden="true"><i /><i /><i /></div>

      <aside className="sidebar" aria-label="Main navigation">
        <div className="sb-top">
          <a href="#/" className="brand" aria-label={`${PRODUCT} home`}>
            <span className="brand-mark"><img src={WORKSPACE.logoMark} alt="" /></span>
            <b>{PRODUCT}</b>
          </a>
          <button className="icon-btn ghost sb-close" aria-label="Close menu" onClick={() => setDrawer(false)}>
            <Icon name="close" size={18} />
          </button>
        </div>
        <nav className="sb-nav">
          <div className="sb-group">
            {item('#/', 'Dashboard', 'home', section === '')}
            {item('#/today', "Today's breaks", 'calendar', section === 'today')}
            {TODAY.map((b) =>
              item(`#/break/${b.id}`, `Break #${b.number}`, b.format === 'random' ? 'dice' : 'ticket', brk?.id === b.id,
                <em className="nav-meta">{breakInfo(b).state.status === 'done' ? 'Done' : breakInfo(b).state.locked ? 'Fillers' : b.time}</em>),
            )}
            {item('#/history', 'History', 'history', section === 'history' || (!!brk && brk.day < 0))}
          </div>
          <div className="sb-group">
            {item('#/wheel', 'Wheel of fortune', 'wheel', section === 'wheel')}
            {item('#/duck', 'Duck race', 'duck', section === 'duck')}
          </div>
          <div className="sb-group">
            {item('#/checklists', 'Box checklists', 'list', section === 'checklists')}
            {item('#/proofs', 'Fairness proofs', 'shield', section === 'proofs' || section === 'proof',
              draws > 0 ? <em className="nav-count">{draws}</em> : null)}
          </div>
          <div className="sb-group">
            <button className="nav-item" onClick={openStreamWindow}>
              <Icon name="live" size={18} />
              <span>Stream view</span>
            </button>
          </div>
        </nav>
        {section !== '' && wide && <Companion section={section} docked />}
        <button
          className="nav-item sb-reset"
          onClick={() => { if (confirm('Reset the demo? All draws and proofs on this device are cleared.')) resetDemo(); }}
        >
          <Icon name="reset" size={18} />
          <span>Reset demo</span>
        </button>
      </aside>
      {section !== '' && !wide && <Companion section={section} />}
      <div className="scrim" onClick={() => setDrawer(false)} aria-hidden="true" />

      <div className="main">
        <header className="topbar">
          <button className="icon-btn ghost menu-btn" aria-label="Open menu" onClick={() => setDrawer(true)}>
            <Icon name="menu" size={20} />
          </button>
          <Search />
          <div className="topbar-right">
            <button
              className="icon-btn"
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
              onClick={toggle}
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
            </button>
            <button
              className={`icon-btn sound-btn${muted ? '' : ' on'}`}
              aria-label={muted ? 'Turn game sounds on' : 'Mute game sounds'}
              aria-pressed={!muted}
              title={muted ? 'Sounds off' : 'Sounds on'}
              onClick={() => setMuted(!muted)}
            >
              <Icon name={muted ? 'mute' : 'sound'} size={18} />
            </button>
            <button className="icon-btn" aria-label="Open stream view" title="Stream view" onClick={openStreamWindow}>
              <Icon name="live" size={18} />
            </button>
            <span className="avatar" title={`${WORKSPACE.name} host · Shopify connected (simulated)`}>
              <img src={MEDIA.avatar} alt={`${WORKSPACE.name} host`} />
            </span>
          </div>
        </header>
        <main className="page" key={`${section}/${id ?? ''}`}>{page}</main>
        <footer className="app-footer">
          <span>{PRODUCT} · {WORKSPACE.domain} · Shopify connection simulated</span>
          <span>Prototype · sample buyers are invented</span>
          <span className="powered">Powered by <b>Kilowott</b></span>
        </footer>
      </div>
    </div>
  );
}
