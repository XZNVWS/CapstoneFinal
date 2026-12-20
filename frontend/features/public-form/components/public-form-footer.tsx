import Image from "next/image";

export function PublicFormFooter({ note = "Form pemesanan Pre-Order" }: { note?: string }) {
  return (
    <footer className="border-t border-[#EAD7DF] bg-white/70">
      <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-6 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white ring-1 ring-[#EAD7DF]">
            <Image
              src="/chiessewby-logo.jpg"
              alt="chiessewby"
              width={40}
              height={40}
              className="h-full w-full object-contain p-1"
            />
          </span>
          <div>
            <p className="text-xs font-bold tracking-tight text-[#7A3E63]">chiessewby</p>
            <p className="mt-0.5 text-[10px] leading-relaxed text-zinc-500">
              Pre-order custom, dibuat dengan teliti.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-1.5 text-[10px] leading-relaxed text-zinc-500 md:items-end md:text-right">
          <p className="inline-flex max-w-full items-center gap-1.5">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#D6B978]" aria-hidden="true" />
            <span className="truncate">{note}</span>
          </p>
          <p>© 2026 chiessewby. Semua hak dilindungi.</p>
        </div>
      </div>
    </footer>
  );
}
