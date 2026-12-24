import { WHATSAPP_NUMBER } from '@/config/site';
import { WhatsappIcon } from './Icons';

/** Floating WhatsApp live-chat button. Hidden until NEXT_PUBLIC_WHATSAPP is set. */
export default function WhatsAppButton() {
  if (!WHATSAPP_NUMBER) return null;
  const message = "Hi Ndiidii, I'd like to ask about…";
  return (
    <a
      href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`}
      target="_blank"
      rel="noopener noreferrer"
      className="wa-fab"
      aria-label="Chat with us on WhatsApp"
    >
      <WhatsappIcon width={26} height={26} />
    </a>
  );
}
