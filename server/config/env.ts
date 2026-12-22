import { config } from 'dotenv';

config({ path: `.env.${process.env.NODE_ENV || 'development'}.local` });

export const {
   PORT,
   NODE_ENV,
   DATABASE_URL,
   DIRECT_URL,
   CLIENT_ORIGIN,
   JWT_ACCESS_SECRET,
   JWT_ACCESS_EXPIRES_IN,
   JWT_REFRESH_EXPIRES_IN,
} = process.env;
