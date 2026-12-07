// Owned by platform. The torn 0, bold cut (for sizes under 64 px). Ink only, never coloured.
import svg from './logo-small.svg?raw';

export function Logo({ className = 'h-[30px]' }: { className?: string }) {
  return <span className={`inline-block [&>svg]:h-full [&>svg]:w-auto ${className}`} dangerouslySetInnerHTML={{ __html: svg }} />;
}
