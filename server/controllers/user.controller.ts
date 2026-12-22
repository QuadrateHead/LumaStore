import type { NextFunction, Request, Response } from "express";
import bcrypt from "bcrypt";
import { prisma } from "../lib/db.ts";
import { HttpError } from "../middleware/error.middleware.ts";
import { signInSchema, signUpSchema } from "../schemas/user.schema.ts";
import {
  setRefreshTokenCookie,
  clearRefreshTokenCookie,
  REFRESH_TOKEN_COOKIE,
} from "../utils/authCookie.ts";
import {
  generateAccessToken,
  generateRefreshToken,
  hashToken,
} from "../utils/generateToken.ts";

const BCRYPT_ROUNDS = 12;

export const registerUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { name, email, password } = signUpSchema.parse(req.body);

    const userExists = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (userExists) {
      throw new HttpError(409, "Email already registered.", "EMAIL_TAKEN");
    }

    const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const refreshToken = generateRefreshToken();

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash: hashedPassword,
        sessions: {
          create: {
            refreshTokenHash: hashToken(refreshToken.token),
            expiresAt: refreshToken.expiresAt,
          },
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatar: true,
        createdAt: true,
      },
    });

    const accessToken = generateAccessToken({ id: user.id, role: user.role });
    setRefreshTokenCookie(res, refreshToken.token, refreshToken.expiresAt);

    res.status(201).json({ user, accessToken });
  } catch (error) {
    next(error);
  }
};

export const loginUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { email, password } = signInSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatar: true,
        passwordHash: true,
      },
    });

    if (!user) {
      throw new HttpError(
        401,
        "Invalid Email or Password",
        "EMAIL_UNAUTHORIZED",
      );
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

    if (!isPasswordValid) {
      throw new HttpError(
        401,
        "Invalid Email or Password",
        "EMAIL_UNAUTHORIZED",
      );
    }

    const refreshToken = generateRefreshToken();
    await prisma.authSession.create({
      data: {
        userId: user.id,
        refreshTokenHash: hashToken(refreshToken.token),
        expiresAt: refreshToken.expiresAt,
      },
    });

    const accessToken = generateAccessToken({ id: user.id, role: user.role });
    setRefreshTokenCookie(res, refreshToken.token, refreshToken.expiresAt);

    const { passwordHash: _passwordHash, ...safeUser } = user;
    res.status(200).json({ user: safeUser, accessToken });
  } catch (error) {
    next(error);
  }
};

export const refreshUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const token = req.cookies?.[REFRESH_TOKEN_COOKIE] as string | undefined;

    if (!token) {
      clearRefreshTokenCookie(res);
      throw new HttpError(401, "REFRESH TOKEN IS MISSING");
    }

    const refreshTokenHash = hashToken(token);

    const authSession = await prisma.authSession.findUnique({
      where: {
        refreshTokenHash,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
    });

    if (!authSession) {
      clearRefreshTokenCookie(res);
      throw new HttpError(401, "Invalid or expired refresh token", "INVALID_REFRESH_TOKEN");
    }

    const newToken = generateRefreshToken();

    const user = await prisma.user.findUnique({
      where: { id: authSession.userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatar: true,
        createdAt: true,
      },
    });

    if (!user) {
      clearRefreshTokenCookie(res);
      throw new HttpError(401, "User not found");
    }

    const rotation = await prisma.authSession.updateMany({
      where: {
        id: authSession.id,
        refreshTokenHash,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: {
        refreshTokenHash: hashToken(newToken.token),
        expiresAt: newToken.expiresAt,
      },
    });

    if (rotation.count !== 1) {
      clearRefreshTokenCookie(res);
      throw new HttpError(401, "Invalid or expired refresh token", "INVALID_REFRESH_TOKEN");
    }

    setRefreshTokenCookie(res, newToken.token, newToken.expiresAt);
    const accessToken = generateAccessToken({ id: user.id, role: user.role });

    res.status(200).json({ user, accessToken });
  } catch (error) {
    next(error);
  }
};

export const logoutUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const token = req.cookies?.[REFRESH_TOKEN_COOKIE] as string | undefined;

    if (token) {
      await prisma.authSession.updateMany({
        where: {
          refreshTokenHash: hashToken(token),
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      });
    }

    clearRefreshTokenCookie(res);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
};
