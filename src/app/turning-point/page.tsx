import type { Metadata } from 'next';
import { Replay } from './Replay';

export const metadata: Metadata = {
  title: 'The Turning Point | SportWarren',
  description:
    'At 85:00 of the Euro 2024 final, freeze the match and ask the analyst. Inspect the shots behind its answer, then play the next minute.',
  openGraph: {
    title: 'The Turning Point | SportWarren',
    description:
      'At 85:00 of the Euro 2024 final, freeze the match and ask the analyst. Inspect the shots behind its answer, then play the next minute.',
    url: '/turning-point',
  },
};

export default function Page() {
  return <Replay />;
}
