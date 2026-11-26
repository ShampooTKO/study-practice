import type { Content, Mark, Run } from "@/lib/types";

export const storedImageUrl = (src: string) => `/api/images/${src}`;

const WRAP: Record<Mark, "strong" | "u" | "sup" | "sub"> = {
  b: "strong",
  u: "u",
  sup: "sup",
  sub: "sub",
};

function RunView({ run }: { run: Run }) {
  return (run.m ?? []).reduce<React.ReactNode>((node, mark) => {
    const Tag = WRAP[mark];
    return <Tag>{node}</Tag>;
  }, run.t);
}

export function ContentView({
  content,
  imageUrl = storedImageUrl,
}: {
  content: Content;
  imageUrl?: (src: string) => string | undefined;
}) {
  // ボタン内にも置けるよう、要素はspanで組み立てる
  return (
    <span className="flex min-w-0 flex-col gap-2">
      {content.map((segment, i) => {
        if (segment.type === "text") {
          return (
            <span key={i} className="block whitespace-pre-wrap break-words">
              {segment.runs.map((run, j) => (
                <RunView key={j} run={run} />
              ))}
            </span>
          );
        }
        if (segment.type === "table") {
          return (
            <span key={i} className="block overflow-x-auto">
              <table className="border-collapse bg-white text-sm text-zinc-900">
                <tbody>
                  {segment.rows.map((row, r) => (
                    <tr key={r}>
                      {row.map((cell, c) => (
                        <td key={c} className="whitespace-pre-wrap border border-zinc-300 px-2 py-1">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </span>
          );
        }
        return (
          // 保存先が認証付きAPIとブラウザ内のBlobのため、next/imageは使わない
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={i}
            src={imageUrl(segment.src)}
            alt="問題の図"
            className="h-auto max-w-full self-start bg-white"
          />
        );
      })}
    </span>
  );
}
