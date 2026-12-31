import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  ensureGoogleSignedIn,
  getStandaloneBrowserUrl,
  handleFirestoreError,
  isEmbeddedIframe,
  OperationType,
} from '../firebase';
import { INITIAL_COOKBOOK_ENTRIES } from '../story/StorylineData';
import { SIGNATURE_CRAFTS } from '../systems/ExperimentalCrafting';
import type { CookbookEntry } from '../types/game';

interface Props {
  showrunnerScanning: boolean;
  discoveredRecipeIds?: string[];
  onClose: () => void;
}

export function CookbookModal({ showrunnerScanning, discoveredRecipeIds = [], onClose }: Props) {
  const discoveredSchematics = SIGNATURE_CRAFTS.filter(
    (r) => r.cookbookWorthy && discoveredRecipeIds.includes(r.id),
  );
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [sharedNotes, setSharedNotes] = useState<(CookbookEntry & { createdMs?: number })[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [authBanner, setAuthBanner] = useState<string | null>(null);

  useEffect(() => {
    let unsubNotes: (() => void) | null = null;
    const unsubAuth = onAuthStateChanged(auth, (nextUser) => {
      unsubNotes?.();
      unsubNotes = null;
      setUser(nextUser);
      if (!nextUser) {
        setSharedNotes([]);
        return;
      }

      const notesQuery = query(
        collection(db, 'cookbook_notes'),
        where('isPublic', '==', true),
        limit(25)
      );

      unsubNotes = onSnapshot(
        notesQuery,
        (snapshot) => {
          const docs = snapshot.docs.map((d) => {
            const data = d.data();
            const ts = data.createdAt?.toMillis ? data.createdAt.toMillis() : 0;
            return {
              id: d.id,
              ownerId: String(data.ownerId ?? ''),
              authorCrawler: String(data.authorCrawler ?? 'Crawler'),
              edition: String(data.edition ?? '25th Edition'),
              title: String(data.title ?? ''),
              body: String(data.body ?? ''),
              isPublic: Boolean(data.isPublic),
              isPlayerNote: true,
              upvotedBy: Array.isArray(data.upvotedBy) ? data.upvotedBy.map(String) : [],
              createdMs: ts,
            };
          });
          docs.sort((a, b) => (b.createdMs ?? 0) - (a.createdMs ?? 0));
          setSharedNotes(docs);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'cookbook_notes')
      );
    });

    return () => {
      unsubNotes?.();
      unsubAuth();
    };
  }, []);

  const handleSignInOnly = async () => {
    setAuthBanner(null);
    try {
      await ensureGoogleSignedIn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setAuthBanner(
        msg.includes('popup') || msg.includes('unauthorized-domain')
          ? 'Sign-in popup could not complete inside this preview frame. Open in a standalone browser tab to sign in.'
          : msg
      );
    }
  };

  const handleSaveNote = async () => {
    const cleanTitle = title.trim().slice(0, 120);
    const cleanBody = body.trim().slice(0, 1200);
    if (!cleanTitle || !cleanBody) return;

    setSubmitting(true);
    setAuthBanner(null);
    try {
      const activeUser = await ensureGoogleSignedIn();
      if (!activeUser) return;

      const handleName = (activeUser.displayName || 'Crawler Survivor').slice(0, 60);
      try {
        await addDoc(collection(db, 'cookbook_notes'), {
          ownerId: activeUser.uid,
          authorCrawler: `Crawler ${handleName} (25th Edition)`,
          edition: 'Shared Resistance Entry',
          title: cleanTitle,
          body: cleanBody,
          isPublic: true,
          upvotedBy: [],
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'cookbook_notes');
      }

      setTitle('');
      setBody('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setAuthBanner(
        msg.includes('popup') || msg.includes('unauthorized-domain')
          ? 'Google Sign-In requires a full browser tab rather than an embedded preview frame.'
          : msg
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleUpvote = async (entry: CookbookEntry) => {
    try {
      const activeUser = await ensureGoogleSignedIn();
      if (!activeUser) return;
      const already = (entry.upvotedBy ?? []).includes(activeUser.uid);
      await updateDoc(doc(db, 'cookbook_notes', entry.id), {
        upvotedBy: already ? arrayRemove(activeUser.uid) : arrayUnion(activeUser.uid),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `cookbook_notes/${entry.id}`);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    try {
      await deleteDoc(doc(db, 'cookbook_notes', noteId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `cookbook_notes/${noteId}`);
    }
  };

  const allEntries = [...sharedNotes, ...INITIAL_COOKBOOK_ENTRIES];

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-window">
        {showrunnerScanning && (
          <div
            role="alert"
            style={{
              background: 'var(--accent-crimson-soft)',
              border: '1px solid var(--accent-crimson)',
              color: 'var(--accent-crimson)',
              padding: '10px 12px',
              borderRadius: 8,
              fontFamily: 'var(--font-mono)',
              fontSize: '0.78rem',
              fontWeight: 700,
              marginBottom: 12,
            }}
          >
            ⚠ BORANT SHOWRUNNER HUD AUDIT DETECTED — CLOSE THIS TOME BEFORE STREAM PRODUCERS NOTICE!
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, gap: 8, flexWrap: 'wrap' }}>
          <div>
            <span className="eyebrow-mono">25TH EDITION // INVISIBLE TO BROADCAST CAMERAS</span>
            <h2 style={{ margin: '4px 0 0', fontSize: '1.25rem' }}>The Dungeon Anarchist’s Cookbook</h2>
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {user ? (
              <button className="btn-ghost" onClick={() => signOut(auth)}>
                Signed in ({user.displayName || 'Crawler'}) • Sign Out
              </button>
            ) : (
              <button id="btn-cookbook-signin" className="btn-ghost" onClick={handleSignInOnly}>
                Sign in with Google to Sync Live Notes
              </button>
            )}
            <button id="btn-close-cookbook" className="btn-ghost" onClick={onClose}>
              Hide Tome [C]
            </button>
          </div>
        </div>

        {(isEmbeddedIframe() || authBanner) && !user && (
          <div
            role="alert"
            style={{
              background: 'var(--bg-inset)',
              border: '1px solid var(--accent-cyan)',
              borderRadius: 8,
              padding: '9px 12px',
              marginBottom: 12,
              fontSize: '0.78rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <span style={{ color: 'var(--text-secondary)' }}>
              {authBanner || 'Embedded preview frames block popups—open in a browser tab to sign in and share resistance notes.'}
            </span>
            <a
              href={getStandaloneBrowserUrl()}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--accent-amber)', fontWeight: 700, textDecoration: 'underline' }}
            >
              Open in Browser to Sign In
            </a>
          </div>
        )}

        <div className="panel-box" style={{ marginBottom: 14, background: 'var(--bg-inset)' }}>
          <div className="panel-title" style={{ marginBottom: 8 }}>
            Inscribe Shared 25th-Edition Resistance Page
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <input
              id="input-cookbook-title"
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Recipe or Boss Exploit Title..."
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--line-subtle)',
                borderRadius: 6,
                padding: '7px 10px',
                color: 'var(--text-primary)',
                fontSize: '0.82rem',
              }}
            />
            <textarea
              id="input-cookbook-body"
              value={body}
              maxLength={1200}
              onChange={(e) => setBody(e.target.value)}
              rows={2}
              placeholder="Write tactical warning or bomb fuse timing for fellow crawlers..."
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--line-subtle)',
                borderRadius: 6,
                padding: '7px 10px',
                color: 'var(--text-primary)',
                fontSize: '0.82rem',
                fontFamily: 'inherit',
              }}
            />
            <button
              id="btn-save-cookbook-note"
              className="btn-primary"
              disabled={submitting || !title.trim() || !body.trim()}
              style={{ alignSelf: 'flex-start', padding: '7px 14px' }}
              onClick={handleSaveNote}
            >
              {user ? 'Inscribe Hidden Page' : 'Sign in with Google & Inscribe Page'}
            </button>
          </div>
        </div>

        {discoveredSchematics.length > 0 && (
          <div className="panel-box" style={{ marginBottom: 14, background: 'rgba(16, 185, 129, 0.08)', borderColor: 'var(--accent-emerald)' }}>
            <div className="panel-title" style={{ marginBottom: 8, color: 'var(--accent-emerald)' }}>
              Discovered 25th-Edition Field Schematics ({discoveredSchematics.length})
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8 }}>
              {discoveredSchematics.map((r) => (
                <div key={r.id} style={{ padding: '8px 10px', borderRadius: 6, background: 'var(--bg-inset)', border: '1px solid var(--line-subtle)' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.8rem', color: 'var(--accent-amber)' }}>
                    {r.name} <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.66rem', color: 'var(--accent-emerald)' }}>[F{r.floor}]</span>
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.67rem', color: 'var(--accent-cyan)', margin: '2px 0' }}>
                    {r.casing} + {r.payload} + {r.trigger}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{r.description}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {allEntries.map((entry) => (
            <article key={entry.id} className="panel-box" style={{ background: 'var(--bg-inset)' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '0.72rem',
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--accent-amber)',
                }}
              >
                <span>{entry.authorCrawler}</span>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span>{entry.edition}</span>
                  {entry.isPlayerNote && (
                    <button
                      className="btn-ghost"
                      style={{
                        padding: '2px 7px',
                        fontSize: '0.68rem',
                        borderColor: user && (entry.upvotedBy ?? []).includes(user.uid) ? 'var(--accent-emerald)' : undefined,
                        color: user && (entry.upvotedBy ?? []).includes(user.uid) ? 'var(--accent-emerald)' : undefined,
                      }}
                      onClick={() => handleToggleUpvote(entry)}
                    >
                      ▲ Verified ({(entry.upvotedBy ?? []).length})
                    </button>
                  )}
                  {user && entry.ownerId === user.uid && (
                    <button
                      className="btn-ghost"
                      style={{ padding: '2px 7px', fontSize: '0.68rem' }}
                      onClick={() => handleDeleteNote(entry.id)}
                    >
                      Burn Page
                    </button>
                  )}
                </div>
              </div>
              <h3 style={{ margin: '4px 0', fontSize: '0.95rem' }}>{entry.title}</h3>
              <p style={{ margin: 0, fontSize: '0.81rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                {entry.body}
              </p>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
