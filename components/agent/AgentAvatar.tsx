import Image from "next/image";

/**
 * The Brave AI assistant's portrait. Four sizes ship as WebP for the small
 * placements; the PNG is the fallback used by next/image here.
 */
export function AgentAvatar({
  size = 40,
  online = false,
  className = "",
}: {
  size?: number;
  online?: boolean;
  className?: string;
}) {
  return (
    <span className={`relative inline-flex shrink-0 ${className}`} style={{ width: size, height: size }}>
      <span
        className="relative block h-full w-full overflow-hidden rounded-full border border-white/15 bg-[#0B0D18] shadow-[0_0_20px_rgba(135,59,255,.35)]"
        style={{ width: size, height: size }}
      >
        <Image
          src="/brand/agent/brave-agent-avatar.png"
          alt=""
          width={size * 2}
          height={size * 2}
          className="h-full w-full object-cover"
        />
      </span>
      {online && (
        <span
          className="absolute rounded-full border-2 border-[#0B0D18] bg-emerald-400"
          style={{
            width: Math.max(8, Math.round(size * 0.25)),
            height: Math.max(8, Math.round(size * 0.25)),
            right: -1,
            bottom: -1,
          }}
        />
      )}
    </span>
  );
}
