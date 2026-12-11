// Owned by crew. Two clicks for a destructive action, no browser confirm() popup. Goes back to normal after 4 seconds.
import { useEffect, useState } from 'react';
import { Button } from '../../../ui/Button';

export function ConfirmButton({ label, confirmLabel = 'Confirm', ariaLabel, onConfirm, disabled }: { label: string; confirmLabel?: string; ariaLabel?: string; onConfirm: () => void; disabled?: boolean }) {
  const [sure, setSure] = useState(false);
  useEffect(() => { if (!sure) return; const t = setTimeout(() => setSure(false), 4000); return () => clearTimeout(t); }, [sure]);
  return sure
    ? <Button className="border-red-400 text-red-400" disabled={disabled} onClick={() => { setSure(false); onConfirm(); }}>{confirmLabel}</Button>
    : <Button disabled={disabled} aria-label={ariaLabel} onClick={() => setSure(true)}>{label}</Button>;
}
