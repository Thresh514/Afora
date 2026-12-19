"use client";

import { Button } from "@/components/ui/button";

interface BountyBoardButtonProps {
  overdueTasks: number;
  showBountyBoard: boolean;
  onClick: () => void;
}

const BountyBoardButton = ({ overdueTasks, showBountyBoard, onClick }: BountyBoardButtonProps) => {
  if (overdueTasks === 0) {
    return (
      <Button
        size="sm"
        variant="ghost"
        className="text-foreground transition-colors"
        onClick={onClick}
      >
        Bounty Board
      </Button>
    );
  }

  return (
    <Button
      size="sm"
      variant="outline"
      className={showBountyBoard ? "bg-muted" : "bg-card"}
      onClick={onClick}
    >
      Bounty Board
      <span className="rounded-full bg-destructive/10 px-2 py-1 text-xs font-semibold text-destructive dark:text-red-300">
        {overdueTasks}
      </span>
    </Button>
  );
};

export default BountyBoardButton;
