"use client";

import { getGroup } from "@/lib/client-queries";
import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import Link from "next/link";

function SidebarOption({ id }: { id: string }) {
  const [data] = useWorkspaceQuery(`group:${id}`, () => getGroup(id));

  if (!data) return null;

  const basePath = `/org/${id}`;

  return (
    <div className="rounded-xl py-2 pl-2 hover:bg-accent">
      {/* <Accordion type="single" collapsible>
        <AccordionItem value="item-1" className="truncate">
          <AccordionTrigger>
            {data?.title}
          </AccordionTrigger>
          <AccordionContent>
            <Link href={basePath}>
              <p className="truncate hover:underline">Board</p>
            </Link>
          </AccordionContent>
        </AccordionItem>
      </Accordion> */}

      <Link href={basePath}>
        <p className="truncate text-foreground">{data?.title}</p>
      </Link>
    </div>
  );
}

export default SidebarOption;
