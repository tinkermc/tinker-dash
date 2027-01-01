import type { ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { openExternal } from "../lib/external";
import RoundCheck from "@/ui/icons/RoundCheck";

function SectionHeading({ children }: { children?: ReactNode }) {
  return (
    <div className="mt-5 flex items-start gap-2.5 first:mt-0">
      <RoundCheck className="mt-[3px] size-[15px] flex-none text-white" />
      <span className="font-['Inter'] text-[15px] font-[700] leading-[21px] text-white">
        {children}
      </span>
    </div>
  );
}

export function UpdateNotes({
  notes,
  className = "",
}: {
  notes: string;
  className?: string;
}) {
  return (
    <div
      className={
        "flex w-full flex-col overflow-y-auto pr-1 [scrollbar-color:#3a3f47_transparent] [scrollbar-width:thin] " +
        "[&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#3a3f47] [&::-webkit-scrollbar-track]:bg-transparent " +
        className
      }
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => <SectionHeading>{children}</SectionHeading>,
          h2: ({ children }) => <SectionHeading>{children}</SectionHeading>,
          h3: ({ children }) => <SectionHeading>{children}</SectionHeading>,
          h4: ({ children }) => <SectionHeading>{children}</SectionHeading>,
          ul: ({ children }) => (
            <ul className="mt-2.5 mb-0 flex list-none flex-col gap-2 pl-[22px]">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="mt-2.5 mb-0 flex list-none flex-col gap-2 pl-[22px]">
              {children}
            </ol>
          ),
          li: ({ children }) => (
            <li className="relative pl-5 font-['Inter'] text-[13px] font-[400] leading-[19px] text-[#c4c9d1]">
              <span className="absolute left-[5px] top-[7px] size-[5px] flex-none rounded-full bg-[#8b93a0]" />
              {children}
            </li>
          ),
          p: ({ children }) => (
            <p className="my-2 font-['Inter'] text-[13px] font-[400] leading-[19px] text-[#c4c9d1] first:mt-0 last:mb-0">
              {children}
            </p>
          ),
          strong: ({ children }) => (
            <strong className="font-[600] text-[#f3f4f6]">{children}</strong>
          ),
          a: ({ href, children, ...props }) => (
            <a
              {...props}
              href={href}
              target="_blank"
              rel="noreferrer"
              className="text-[#86efac] underline underline-offset-2"
              onClick={(event) => {
                if (!href) return;
                event.preventDefault();
                void openExternal(href);
              }}
            >
              {children}
            </a>
          ),
          code: ({ children }) => (
            <code className="rounded-[4px] bg-white/8 px-1 py-0.5 text-[12px] text-[#e5e7eb]">
              {children}
            </code>
          ),
          pre: ({ children }) => (
            <pre className="my-2 overflow-x-auto rounded-[8px] border border-solid border-stroke bg-black/30 p-2.5 text-[12px] text-[#e5e7eb]">
              {children}
            </pre>
          ),
          blockquote: ({ children }) => (
            <blockquote className="my-2 border-l-2 border-solid border-stroke-hover pl-3 text-[#9aa2ae]">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="my-3 border-0 border-t border-solid border-stroke" />,
        }}
      >
        {notes}
      </ReactMarkdown>
    </div>
  );
}
