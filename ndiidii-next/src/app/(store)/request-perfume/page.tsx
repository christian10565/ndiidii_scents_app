import type { Metadata } from 'next';
import RequestPerfumeForm from '@/components/RequestPerfumeForm';

export const metadata: Metadata = {
  title: 'Request a Perfume — Ndiidii Scents',
  description: "Can't find a scent? Tell us what you're looking for and we'll try to stock it.",
};

export default function RequestPerfumePage() {
  return (
    <div className="container request">
      <div className="request__head">
        <p className="eyebrow">Request a Perfume</p>
        <h1 className="serif">Can&apos;t find a scent?</h1>
        <p className="request__lead">
          Tell us what you&apos;re looking for and we&apos;ll try to stock it. No promises — but we
          read every request.
        </p>
      </div>
      <RequestPerfumeForm />
    </div>
  );
}
