import Link from "next/link";
import { ChevronRight } from "lucide-react";

export interface BreadcrumbItem {
  name: string;
  path?: string;
}

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav
      aria-label="Breadcrumb"
      className="mb-3 text-xs text-stone-600 dark:text-stone-400"
    >
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li
              key={`${item.name}-${idx}`}
              className="inline-flex max-w-full items-center gap-1.5"
            >
              {idx > 0 && (
                <ChevronRight
                  className="h-3.5 w-3.5 shrink-0 text-stone-400"
                  aria-hidden="true"
                />
              )}
              {item.path && !isLast ? (
                <Link
                  href={item.path}
                  className="inline-flex min-h-10 items-center font-medium text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
                >
                  {item.name}
                </Link>
              ) : (
                <span
                  aria-current={isLast ? "page" : undefined}
                  className="inline-flex min-h-10 max-w-[230px] items-center truncate font-semibold text-stone-900 sm:max-w-none dark:text-stone-100"
                  title={item.name}
                >
                  {item.name}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
