import Image from "next/image";
import { cn } from "@/lib/utils";

interface WorkspaceLogoProps {
  width: number;
  height: number;
  className?: string;
}

export default function WorkspaceLogo({ width, height, className }: WorkspaceLogoProps) {
  return (
    <>
      <Image
        src="/logoWorkspace.svg"
        alt="Afora"
        width={width}
        height={height}
        className={cn("dark:hidden", className)}
      />
      <Image
        src="/logoWorkspaceDark.svg"
        alt="Afora"
        width={width}
        height={height}
        className={cn("hidden dark:block", className)}
      />
    </>
  );
}
