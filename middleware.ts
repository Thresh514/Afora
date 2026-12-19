import { withAuth } from "next-auth/middleware";

export default withAuth({
  pages: { signIn: "/login" },
  callbacks: { authorized: ({ token }) => !!token?.email },
});

export const config = {
  matcher: [
    "/home/:path*",
    "/org/:path*",
    "/setting",
    "/notifications",
    "/fund",
    "/my-tasks",
    "/calendar",
  ],
};
