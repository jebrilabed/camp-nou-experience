import { isCheckoutValid, type CheckoutForm, type Totals } from '../../booking/state';
import { Button } from '../Button';
import { eur } from '../format';

interface Props {
  form: CheckoutForm;
  ticketCount: number;
  totals: Totals;
  onChange: (patch: Partial<CheckoutForm>) => void;
  onPay: () => void;
  onBack: () => void;
}

export function CheckoutStep({ form, ticketCount, totals, onChange, onPay, onBack }: Props) {
  return (
    <div className="space-y-3">
      <h2 className="h text-2xl font-bold">Checkout</h2>
      <input placeholder="Full name" value={form.name} onChange={(e) => onChange({ name: e.target.value })} />
      <input placeholder="Email" value={form.email} onChange={(e) => onChange({ email: e.target.value })} />
      <input placeholder="Card number (demo — nothing is charged)" inputMode="numeric" value={form.card} onChange={(e) => onChange({ card: e.target.value })} />
      <div className="rounded-xl bg-white/5 p-3 text-sm space-y-1">
        <div className="flex justify-between"><span>Tickets ({ticketCount})</span><span>{eur(totals.subtotal)}</span></div>
        <div className="flex justify-between"><span>Service fee</span><span>{eur(totals.fee)}</span></div>
        <div className="flex justify-between border-t border-white/10 pt-1 font-semibold text-[#edbb00]"><span>Total</span><span>{eur(totals.total)}</span></div>
      </div>
      <Button onClick={onPay} disabled={!isCheckoutValid(form)}>Pay {eur(totals.total)} (demo)</Button>
      <Button alt onClick={onBack}>Back</Button>
    </div>
  );
}
