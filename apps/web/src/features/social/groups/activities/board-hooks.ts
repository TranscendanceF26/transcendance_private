import { useQuery } from '@tanstack/react-query';
import { getBoard } from '../groups-api';
import { usePollingInterval } from '../../realtime/realtime';

/** The Today board and the week ranking share one request per group. */
export function useBoard(groupId: string | undefined) {
  const poll = usePollingInterval(60_000); // paused while the live connection is up
  return useQuery({ queryKey: ['board', groupId], queryFn: () => getBoard(groupId!), enabled: !!groupId, refetchInterval: poll });
}
