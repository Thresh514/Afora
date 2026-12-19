"use client";

import { getGroup } from "@/lib/client-queries";
import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import { usePathname } from "next/navigation";

// pop document from next navigation
function People() {
  const pathname = usePathname();
  const roomId = pathname.split("/");
  // // console.log(pathname)
  // // console.log(roomId[2]);

  // const { user } = useUser();

  //// console.log("user Signed in:", user)
  // const [docSnapshot, loading, error] = useDocument(
  //   doc(db, 'documents', roomId[2])
  // );

  const [data] = useWorkspaceQuery(roomId[2] ? `group:${roomId[2]}` : null, () =>
    getGroup(roomId[2])
  );

  // console.log("data :", data);
  // console.log("members:", data?.members);

  return (
    <div>
      <div>
        <h1 className="font-bold">Admin</h1>
        {data?.admins && data?.admins.map((admin: string) => <div key={admin}>{admin}</div>)}
      </div>

      <div>
        <h1 className="font-bold">Members</h1>
        {data?.members.map((people: string) => (
          <div key={people}>{people}</div>
        ))}
      </div>
    </div>
  );
}
export default People;
