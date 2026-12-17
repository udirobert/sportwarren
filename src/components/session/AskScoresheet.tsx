'use client';
import { useState } from 'react';
import { PALETTE, TYPE, V3SectionLabel, V3MiniButton, V3SolidCard, V3Heading, V3CTAButton } from '@/components/v3';
import { askScoresheet, type Scoresheet, type SessionRead } from '@/lib/match/session-intelligence';
import { buildShareLinks } from '@/lib/share/links';

export function AskScoresheet({ record, save, example = false }: { record: Scoresheet | SessionRead; save?: () => Promise<boolean>; example?: boolean }) {
  const personal = 'personal' in record ? record : null;
  const [question, setQuestion] = useState('Who scored?');
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState('');
  const answer = askScoresheet(record, question);
  const options = ['Who scored?', 'How many different scorers?', 'When did it change?', ...(personal ? ['How did I do?'] : [])];
  const links = personal?.verified ? buildShareLinks({ text: personal.label + ' · ' + personal.detail }) : null;

  async function keep() {
    if (!save) return;
    setStatus('Saving…');
    try {
      setStatus(await save() ? 'Saved to my moments' : 'Could not verify this match. Refresh and try again.');
    } catch {
      setStatus('Could not save. Try again.');
    }
  }

  return (
    <section aria-label="Ask the scoresheet" style={{ marginBlock: 24, overflowWrap: 'anywhere' }}>
      <V3SolidCard accent="navy">
        <V3SectionLabel>{example ? 'Example · Tuesday six-a-side' : personal ? personal.label + ' · ' + personal.state : 'Ask the scoresheet'}</V3SectionLabel>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {options.map((q) => (
            <V3MiniButton key={q} active={q === question} onClick={() => setQuestion(q)}>{q}</V3MiniButton>
          ))}
        </div>
        <div aria-live="polite" style={{ marginBlock: 16 }}>
          <V3Heading size="medium" as="h3">{answer.title}</V3Heading>
          <p style={{ marginTop: 10, fontFamily: 'Georgia, serif' }}>{answer.body}</p>
        </div>
        {record.scorers.length > 0 && (
          <details open={record.scorers.length <= 4}>
            <summary style={{ cursor: 'pointer', fontFamily: TYPE.mono, fontSize: 12 }}>Scoresheet · {record.goals} credited</summary>
            {record.scorers.map(({ name, goals }, index) => (
              <div key={index} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 35% auto', gap: 12, alignItems: 'center', fontFamily: TYPE.mono, fontSize: 12, paddingBlock: 5, borderBottom: `1px dotted ${PALETTE.inkLight}` }}>
                <span>{name}</span>
                <span aria-hidden style={{ background: PALETTE.red, width: `${(100 * goals) / record.scorers[0].goals}%`, height: 7 }} />
                <strong>{goals}</strong>
              </div>
            ))}
          </details>
        )}
        <form
          onSubmit={(e) => { e.preventDefault(); if (draft.trim()) setQuestion(draft.trim()); }}
          style={{ display: 'flex', gap: 6, marginTop: 14 }}
        >
          <input
            aria-label="Ask the scoresheet"
            style={{ flex: 1, minWidth: 0, border: `1px solid ${PALETTE.ink}`, background: 'transparent', padding: 8, fontSize: 16 }}
            maxLength={160}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Ask about the goals"
          />
          <button type="submit" style={{ background: PALETTE.mustard, color: PALETTE.ink, padding: '8px 14px', fontFamily: TYPE.mono }}>Ask</button>
        </form>
        <p style={{ fontFamily: TYPE.mono, fontSize: 11, marginBlock: 12 }}>Local analysis · Recorded totals only. No goal times or positions.</p>
        {save && personal?.verified && (
          <V3CTAButton disabled={status === 'Saving…' || status === 'Saved to my moments'} onClick={keep}>Save to my moments</V3CTAButton>
        )}
        <div role="status">{status}</div>
        {links && (
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 10 }}>
            <span>Share my contribution:</span>
            <a href={links.whatsapp} target="_blank" rel="noreferrer">WhatsApp</a>
            <a href={links.telegram} target="_blank" rel="noreferrer">Telegram</a>
          </div>
        )}
      </V3SolidCard>
    </section>
  );
}
