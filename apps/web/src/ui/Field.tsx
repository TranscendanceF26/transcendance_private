// Owned by plan (ui/ = the design system). A labelled input with its hint and its error wired for assistive tech.
// <Field label="Weight" error={err}>{(a) => <Input {...a} value=... />}</Field>: `a` carries id, aria-invalid, aria-describedby.
import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cx } from './cx';

export interface FieldA11y { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }

export function Field({ label, hint, error, children, className }: { label: string; hint?: string; error?: string; children: (a: FieldA11y) => ReactNode; className?: string }) {
  const id = useId(), note = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="label mb-1.5 block">{label}</label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': note })}
      {error ? <p id={note} role="alert" className="mt-1 text-sm text-[#ff8f7a]">{error}</p> : hint && <p id={note} className="mt-1 text-sm text-[#e0c3ae]">{hint}</p>}
    </div>
  );
}

export function Input({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={cx('min-h-11 w-full min-w-0 rounded-none border bg-[#1b1320] px-2.5 text-base text-[#fff1dc] placeholder:text-[#b08a7a] focus:border-[#ffd39a] disabled:opacity-40', p['aria-invalid'] ? 'border-[#ff8f7a]' : 'border-[#925f52]', className)} />;
}
