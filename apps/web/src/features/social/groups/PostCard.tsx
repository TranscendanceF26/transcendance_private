// Owned by crew. One post: author, text, photo, "cooked" / "workout" attachment, like, comments.
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../../ui/Button';
import { Avatar } from './../friends/Avatar';
import { ConfirmButton } from './ConfirmButton';
import { addComment, deleteComment, deletePost, likePost, listComments, unlikePost, type FeedPost } from './groups-api';
import { timeAgo } from './groups-logic';

const small = 'min-h-10 px-3 text-xs';

export function PostCard({ post, meId, canModerate, onFilterAuthor }: { post: FeedPost; meId: string; canModerate: boolean; onFilterAuthor: (id: string) => void }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const mine = post.author.id === meId;
  const refreshFeed = () => void qc.invalidateQueries({ queryKey: ['feed', post.groupId] });
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');

  const like = useMutation({ mutationFn: () => (post.likedByMe ? unlikePost(post.id) : likePost(post.id)), onSettled: refreshFeed, onError: fail });
  const del = useMutation({ mutationFn: () => deletePost(post.id), onSuccess: refreshFeed, onError: fail });
  const comments = useQuery({ queryKey: ['comments', post.id], queryFn: () => listComments(post.id), enabled: open });
  const send = useMutation({
    mutationFn: () => addComment(post.id, text.trim()),
    onSuccess: () => { setText(''); setError(''); void qc.invalidateQueries({ queryKey: ['comments', post.id] }); refreshFeed(); },
    onError: fail,
  });
  const delComment = useMutation({
    mutationFn: (id: string) => deleteComment(id),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['comments', post.id] }); refreshFeed(); },
    onError: fail,
  });

  const tag = post.recipe ? `Cooked · ${post.recipe.name}` : post.workout ? `Workout · ${post.workout.name}` : '';
  const who = mine ? 'You' : post.author.displayName;

  function submitComment() {
    const t = text.trim();
    if (!t) return setError('Write a comment.');
    if (t.length > 300) return setError('A comment is 300 characters at most.');
    send.mutate();
  }

  return (
    <li id={`post-${post.id}`} className="border-b border-line py-4 last:border-b-0">
      <div className="flex items-center gap-3">
        <Avatar name={post.author.displayName} url={post.author.avatarUrl} size={36} />
        <div className="min-w-0 flex-1">
          <button type="button" className="font-bold hover:underline" onClick={() => onFilterAuthor(post.author.id)} aria-label={`Show only posts by ${who}`}>{who}</button>
          {tag && <span className="ml-2 border border-line px-2 py-0.5 text-xs">{tag}</span>}
          <div className="text-xs text-ink/60">{timeAgo(post.at)}</div>
        </div>
        {(mine || canModerate) && <ConfirmButton label="Delete" confirmLabel="Confirm delete" ariaLabel={`Delete the post by ${who}`} disabled={del.isPending} onConfirm={() => del.mutate()} />}
      </div>

      {post.text && <p className="mt-3 whitespace-pre-wrap break-words">{post.text}</p>}
      {post.photoUrl && <img src={post.photoUrl} alt={`Photo shared by ${post.author.displayName}`} loading="lazy" className="mt-3 max-h-[420px] w-full border border-line object-cover" />}
      {post.workout && (
        <div className="mt-3 border border-line p-3">
          <b>{post.workout.name}</b>
          {post.workout.stats.length > 0 && <p className="mt-1 text-sm text-ink/60">{post.workout.stats.join(' · ')}</p>}
          {post.workout.best && <p className="mt-1 text-sm"><b>Best set</b> {post.workout.best}</p>}
        </div>
      )}

      <div className="mt-3 flex gap-2">
        <Button className={small} aria-pressed={post.likedByMe} primary={post.likedByMe} disabled={like.isPending} onClick={() => like.mutate()}>{post.likedByMe ? 'Liked' : 'Like'} · {post.likes}</Button>
        <Button className={small} aria-expanded={open} onClick={() => setOpen((o) => !o)}>Comments · {post.commentCount}</Button>
      </div>

      {open && (
        <div className="mt-3 border-t border-line pt-3">
          {comments.isPending && <p className="text-sm text-ink/60">Loading…</p>}
          {comments.isError && <p role="alert" className="text-sm text-red-400">Could not load the comments.</p>}
          <ul className="space-y-2">
            {comments.data?.map((c) => (
              <li key={c.id} className="flex items-start gap-2 text-sm">
                <p className="min-w-0 flex-1 break-words"><b>{c.author.id === meId ? 'You' : c.author.displayName}</b> {c.text}</p>
                {(c.author.id === meId || canModerate) && <ConfirmButton label="×" confirmLabel="Delete?" ariaLabel={`Delete the comment by ${c.author.displayName}`} disabled={delComment.isPending} onConfirm={() => delComment.mutate(c.id)} />}
              </li>
            ))}
          </ul>
          <form className="mt-3 flex gap-2" noValidate onSubmit={(e) => { e.preventDefault(); submitComment(); }}>
            <input value={text} maxLength={300} onChange={(e) => setText(e.target.value)} aria-label="Comment" placeholder="Write a comment"
              className="w-full border border-line bg-ground px-3 py-2 text-ink placeholder:text-ink/40 focus:border-ink focus:outline-none" />
            <Button primary type="submit" disabled={send.isPending}>Send</Button>
          </form>
        </div>
      )}
      <div role="alert" className="min-h-4 text-xs text-red-400">{error}</div>
    </li>
  );
}
