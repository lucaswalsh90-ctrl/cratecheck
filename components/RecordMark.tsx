export default function RecordMark({
  size = 96,
  spinning = false,
  className = "",
}: {
  size?: number;
  spinning?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`vinyl ${spinning ? "record-spin" : ""} ${className}`}
      style={{ width: size, height: size }}
      aria-hidden
    />
  );
}
