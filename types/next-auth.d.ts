import "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      image: string;
      gender?: string;
      demographic?: string;
      portfolioUrl?: string;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    gender?: string;
    demographic?: string;
    portfolioUrl?: string;
  }
}
