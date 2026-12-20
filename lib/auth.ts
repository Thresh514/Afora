import "server-only";
import { linkGoogleIdentity } from "@/lib/server/data/identities";
import { avatarUrl, findUser, findUserById, uuidPattern } from "@/lib/server/data/workspace";
import { getServerSession, type NextAuthOptions } from "next-auth";
import GoogleProvider, { type GoogleProfile } from "next-auth/providers/google";
import { users } from "@/database/postgres/drizzle-schema";

function applyProfile(
  token: {
    sub?: string;
    email?: string | null;
    name?: string | null;
    picture?: string | null;
    gender?: string;
    demographic?: string;
    portfolioUrl?: string;
  },
  profile: typeof users.$inferSelect
) {
  token.sub = profile.id;
  token.email = profile.email;
  token.name = profile.displayName;
  token.picture = avatarUrl(profile);
  token.gender = profile.gender || undefined;
  token.demographic = profile.demographic || undefined;
  token.portfolioUrl = profile.portfolioUrl || undefined;
}

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    }),
  ],
  session: { strategy: "jwt" },
  pages: { signIn: "/login", error: "/login" },
  callbacks: {
    async signIn({ account, profile }) {
      const google = profile as GoogleProfile | undefined;
      return (
        account?.provider === "google" &&
        google?.email_verified === true &&
        !!google.email &&
        !!google.sub
      );
    },
    async jwt({ token, account, user }) {
      if (account?.provider === "google" && user?.email) {
        const email = user.email.trim().toLowerCase();
        const profile = await linkGoogleIdentity(
          email,
          account.providerAccountId,
          user.name,
          user.image
        );
        applyProfile(token, profile);
      } else if (token.email) {
        const profile =
          token.sub && uuidPattern.test(token.sub)
            ? await findUserById(token.sub)
            : await findUser(token.email);
        if (profile) applyProfile(token, profile);
      }
      return token;
    },
    async session({ session, token }) {
      session.user = {
        id: token.sub ?? "",
        email: token.email ?? "",
        name: token.name ?? "",
        image: token.picture ?? "",
        gender: token.gender,
        demographic: token.demographic,
        portfolioUrl: token.portfolioUrl,
      };
      return session;
    },
  },
};

export function auth() {
  return getServerSession(authOptions);
}
export async function getCurrentUserIdentity() {
  return (await auth())?.user;
}
