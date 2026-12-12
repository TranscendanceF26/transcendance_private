// Owned by crew. Write a post to the group: text, a photo, "What I cooked" or "My workout" (from today's plan).
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../../ui/Button';
import { useCurrentUser } from '../../../app/session';
import { Avatar } from './../friends/Avatar';
import { createPost, getTodayPlan } from './groups-api';
import { buildPostForm, mealChoices, validatePost, validatePostPhoto, workoutAttachment, type Attachment } from './groups-logic';
import { Modal } from './Modal';

const chip = 'min-h-10';

export function Composer({ groupId }: { groupId: string }) {
  const qc = useQueryClient();
  const me = useCurrentUser().data;
  const fileRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [error, setError] = useState('');
  const [picking, setPicking] = useState(false);

  const plan = useQuery({ queryKey: ['today-plan'], queryFn: getTodayPlan, enabled: picking, retry: false });

  useEffect(() => {
    if (!photo) { setPreview(null); return; }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const post = useMutation({
    mutationFn: () => createPost(groupId, buildPostForm({ text, photo, attachment })),
    onSuccess: () => {
      setText(''); setPhoto(null); setAttachment(null); setError('');
      void qc.invalidateQueries({ queryKey: ['feed', groupId] });
    },
    onError: (e) => setError(e instanceof Error ? e.message : 'Something went wrong. Try again.'),
  });

  function submit() {
    const err = validatePost({ text, hasPhoto: !!photo, attachment });
    setError(err);
    if (!err) post.mutate();
  }
  function pickPhoto(f: File | undefined) {
    if (!f) return;
    const err = validatePostPhoto(f);
    if (err) return setError(err);
    setError('');
    setPhoto(f);
    if (fileRef.current) fileRef.current.value = '';
  }
  async function shareWorkout() {
    setError('');
    try {
      const w = workoutAttachment(await qc.fetchQuery({ queryKey: ['today-plan'], queryFn: getTodayPlan, staleTime: 60_000 }));
      if (!w) return setError('No workout today. Share a photo or what you cooked instead.');
      setAttachment({ kind: 'workout', workout: w });
    } catch { setError('Could not load today\'s workout. Try again.'); }
  }

  const label = attachment?.kind === 'cooked' ? `Cooked · ${attachment.recipeName}` : attachment?.kind === 'workout' ? `Workout · ${attachment.workout.name}` : '';

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate aria-busy={post.isPending} className="border border-line bg-ground/40 p-4">
      <div className="flex items-start gap-3">
        <Avatar name={me?.displayName ?? ''} url={me?.avatarUrl ?? null} />
        <textarea rows={2} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} aria-label="Write a post" placeholder="Share something with the group"
          className="w-full resize-y border border-line bg-ground px-3 py-2 text-ink placeholder:text-ink/40 focus:border-ink focus:outline-none" />
      </div>

      {(preview || attachment) && (
        <div className="mt-3 flex items-center gap-3 border border-line p-2">
          {preview && <img src={preview} alt="" className="h-14 w-14 object-cover" />}
          <span className="min-w-0 flex-1 truncate text-sm">{[photo ? photo.name : '', label].filter(Boolean).join(' · ')}</span>
          <Button className={chip} aria-label="Remove attachments" onClick={() => { setPhoto(null); setAttachment(null); }}>Remove</Button>
        </div>
      )}

      <div role="alert" className="mt-2 min-h-5 text-sm text-red-400">{error}</div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Choose a photo" onChange={(e) => pickPhoto(e.target.files?.[0])} />
          <Button className={chip} onClick={() => fileRef.current?.click()}>Photo</Button>
          <Button className={chip} onClick={() => setPicking(true)}>What I cooked</Button>
          <Button className={chip} onClick={() => void shareWorkout()}>My workout</Button>
        </div>
        <Button primary type="submit" disabled={post.isPending}>Post</Button>
      </div>

      <Modal open={picking} onClose={() => setPicking(false)} title="What did you cook?">
        {plan.isPending && <p className="text-ink/60">Loading…</p>}
        {plan.isError && <p role="alert" className="text-red-400">Could not load today&apos;s meals.</p>}
        {plan.data && mealChoices(plan.data).length === 0 && <p className="text-ink/60">No meals planned today.</p>}
        <ul className="space-y-2">
          {mealChoices(plan.data).map((m) => (
            <li key={m.recipeId}><Button className="w-full justify-start normal-case" onClick={() => { setAttachment({ kind: 'cooked', ...m }); setPicking(false); }}>{m.recipeName}</Button></li>
          ))}
        </ul>
      </Modal>
    </form>
  );
}
