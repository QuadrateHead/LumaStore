import { Router } from "express";
import {
  loginUser,
  logoutUser,
  refreshUser,
  registerUser,
} from "../controllers/user.controller.ts";

const authRouter = Router();

authRouter.post("/register", registerUser);
authRouter.post("/login", loginUser);
authRouter.post("/refresh", (req, res) => refreshUser);
authRouter.post("/logout", (req, res) => logoutUser);

authRouter.get("/me", (req, res) => res.send({ title: "Me" }));

authRouter.post("/forgot-password", (req, res) =>
  res.send({ title: "Forgot Password" }),
);
authRouter.post("/reset-password", (req, res) =>
  res.send({ title: "Reser Password" }),
);

export default authRouter;
