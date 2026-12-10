export function Avatar({ name, url, size = 40 }: { name: string; url: string | null; size?: number }) {
  const style = { width: size, height: size };
  return url
    ? <img src={url} alt="" style={style} className="shrink-0 border border-line object-cover" />
    : <span aria-hidden style={style} className="display grid shrink-0 place-items-center border border-line text-sm">{(name || '?').slice(0, 1).toUpperCase()}</span>;
}
