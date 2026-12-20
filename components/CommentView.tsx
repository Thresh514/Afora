"use client";

import { Comment } from "@/types/types";
import { CircleUser } from "lucide-react";
import React from "react";
import ReactMarkdown from "react-markdown";
import gfm from "remark-gfm";
import TurndownService from "turndown";
import Image from "next/image";
const turndownService = new TurndownService();

const CommentView = ({ comment }: { comment: Comment }) => {
  const mdComment = turndownService.turndown(comment.message);
  const pfp = comment.authorImage;

  return (
    <div className="w-full flex space-x-2">
      {pfp ? (
        <Image
          src={pfp}
          unoptimized={Boolean(pfp.startsWith("/api/"))}
          referrerPolicy="no-referrer"
          alt="User profile image"
          width={40}
          height={40}
          className="w-8 h-8 sm:w-10 sm:h-10 rounded-full"
        />
      ) : (
        <CircleUser className="w-8 h-8 sm:w-10 sm:h-10 text-muted-foreground" />
      )}
      <div className="flex flex-col">
        <div className="flex items-center space-x-2 w-full">
          <span className="">{comment.uid}</span>
          <span className="text-muted-foreground text-sm">
            {new Date(comment.time).toLocaleString([], {
              hour: "2-digit",
              minute: "2-digit",
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
            })}
          </span>
        </div>
        <ReactMarkdown
          className="prose"
          remarkPlugins={[gfm]}
          components={{
            a: ({ ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
          }}
        >
          {mdComment}
        </ReactMarkdown>
      </div>
    </div>
  );
};

export default CommentView;
