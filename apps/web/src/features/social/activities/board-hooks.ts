import { useQuery } from '@tanstack/react-query';
import { getBoard } from '../groups/groups-api';

/** The Today board and the week ranking share one request per group. */
export const useBoard = (groupId: string | undefined) =>
  useQuery({ queryKey: ['board', groupId], queryFn: () => getBoard(groupId!), enabled: !!groupId, refetchInterval: 60_000 });
