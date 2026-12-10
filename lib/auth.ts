import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "@/auth.config";
import { isValidEmail, normalizeEmail } from "@/lib/auth/email";
import { isAuthConfigured } from "@/lib/auth-ready";
import { createGuestUser } from "@/lib/guests";
import { verifyUser } from "@/lib/users";

export { isAuthConfigured };

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: isAuthConfigured()
    ? [
        Credentials({
          credentials: {
            email: { label: "Email", type: "email" },
            password: { label: "Password", type: "password" },
          },
          authorize: async (credentials) => {
            const email = normalizeEmail(credentials?.email);
            const password = String(credentials?.password ?? "");
            if (!isValidEmail(email) || !password) return null;
            const user = await verifyUser(email, password);
            if (!user) return null;
            return {
              id: user.id,
              email: user.email,
              name: user.displayName,
              isGuest: false,
            };
          },
        }),
        // "Try it": one click, no email or password.
        Credentials({
          id: "guest",
          name: "Guest",
          credentials: {},
          authorize: async () => {
            try {
              const guest = await createGuestUser();
              return {
                id: guest.id,
                email: guest.email,
                name: guest.displayName,
                isGuest: true,
              };
            } catch (error) {
              console.error("[guests] sign-in failed", error);
              return null;
            }
          },
        }),
      ]
    : [],
  callbacks: {
    ...authConfig.callbacks,
    jwt: async ({ token, user }) => {
      if (user?.id) {
        token.userId = user.id;
        token.email = user.email;
        token.name = user.name;
        token.isGuest = user.isGuest === true;
      }
      return token;
    },
    session: async ({ session, token }) => {
      const userId = typeof token.userId === "string" ? token.userId : "";
      const email = typeof token.email === "string" ? token.email : "";
      session.user.id = userId;
      session.user.email = email;
      if (typeof token.name === "string") session.user.name = token.name;
      session.user.isGuest = token.isGuest === true;
      return session;
    },
  },
});
