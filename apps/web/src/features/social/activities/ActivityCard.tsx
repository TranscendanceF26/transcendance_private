// Owned by crew. One automatic activity of a member ("finished Upper 2", "followed 0 of 3 meals"), with a cheer or a nudge.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../../ui/Button';
import { Avatar } from '../Avatar';
import { cheerActivity, uncheerActivity, type FeedEvent } from '../groups/groups-api';
import { reactionCount, timeAgo } from '../groups/groups-logic';

export function ActivityCard({ item, meId }: { item: FeedEvent; meId: string }) {
  const qc = useQueryClient();
  const mine = item.author.id === meId;
  const miss = item.ev === 'miss';
  const toggle = useMutation({
    mutationFn: () => (item.cheeredByMe ? uncheerActivity(item.id) : cheerActivity(item.id)),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['feed', item.groupId] }),
  });
  const who = mine ? 'You' : item.author.displayName;

  return (
    <li id={`activity-${item.id}`} className={`flex items-center gap-3 border-b border-line py-3 last:border-b-0 ${miss ? 'border-l-2 border-l-red-400 pl-3' : ''}`}>
      <Avatar name={item.author.displayName} url={item.author.avatarUrl} size={32} />
      <div className="min-w-0 flex-1">
        <p className="break-words"><b>{who}</b> {item.text}</p>
        <p className="text-xs text-ink/60">{timeAgo(item.at)}</p>
      </div>
      {item.canCheer ? (
        <Button className="min-h-10 px-3 text-xs" primary={item.cheeredByMe} aria-pressed={item.cheeredByMe} disabled={toggle.isPending}
          aria-label={miss ? `Nudge ${item.author.displayName}` : `Cheer ${item.author.displayName}`} onClick={() => toggle.mutate()}>
          {miss ? (item.cheeredByMe ? 'Nudge sent' : 'Nudge') : `💪 ${item.cheers}`}
        </Button>
      ) : item.cheers > 0 ? (
        <span className="text-xs text-ink/60">{reactionCount(item.cheers, miss)}</span>
      ) : null}
    </li>
  );
}
