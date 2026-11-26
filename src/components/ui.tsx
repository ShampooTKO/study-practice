import Link from "next/link";

export const card = "rounded-xl border border-zinc-200 bg-white shadow-sm";
export const cardButton = `${card} block w-full px-5 py-4 text-left transition active:scale-[0.99] active:bg-zinc-50 disabled:opacity-40`;
export const primaryButton =
  "rounded-xl bg-zinc-900 px-5 py-4 text-center font-semibold text-white shadow-sm disabled:opacity-30";
export const smallButton =
  "rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold disabled:opacity-40";
export const input = "w-full rounded-md border border-zinc-300 bg-white p-2 text-sm text-zinc-900";

export function Page({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8">{children}</main>;
}

export function Header({
  title,
  description,
  back,
}: {
  title: string;
  description?: string;
  back?: { href: string; label: string };
}) {
  return (
    <header>
      {back && (
        <Link href={back.href} className="text-sm text-zinc-500">
          ← {back.label}
        </Link>
      )}
      <h1 className="mt-2 break-words text-xl font-bold">{title}</h1>
      {description && <p className="mt-1 text-sm text-zinc-500">{description}</p>}
    </header>
  );
}

export function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
      {children}
    </p>
  );
}
