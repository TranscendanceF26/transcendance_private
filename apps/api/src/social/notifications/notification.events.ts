// Owned by crew. Small internal events that the other crew services emit; the notifications listener turns them into notifications.
// (Services take an optional EventEmitter2, so they work, and are tested, without it.)
export const CREW_EVENTS = {
  POST_CREATED: 'crew.post.created',
  COMMENT_CREATED: 'crew.comment.created',
  LIKE_CREATED: 'crew.like.created',
  CHEER_CREATED: 'crew.cheer.created',
  ACTIVITY_STORED: 'crew.activity.stored',
} as const;

export interface PostCreated { postId: string; groupId: string; authorId: string; hasPhoto: boolean }
export interface CommentCreated { postId: string; commentId: string; authorId: string }
export interface LikeCreated { postId: string; userId: string }
export interface CheerCreated { itemId: string; userId: string; ownerId: string; isMiss: boolean }
export interface ActivityStored { itemId: string; userId: string; kind: string; label: string; isMiss: boolean }

export const DONE_ACTIVITY_KINDS = new Set(['workout_done', 'meals_on_target', 'steps_target_hit']);
