import type { Request, Response, NextFunction } from "express";
import { Session, User, Workspace } from "../models/index.js";
import { sessionDigest } from "../services/database.js";
export interface AuthRequest extends Request {
  auth?: { workspace: any; user: any; role: string };
}
export async function authenticate(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  const token = req.cookies?.dv_session;
  if (!token)
    return res
      .status(401)
      .json({ message: "Start a demo session to continue." });
  const session = await Session.findOne({
    tokenHash: sessionDigest(token),
    expiresAt: { $gt: new Date() },
  });
  if (!session)
    return res
      .status(401)
      .json({ message: "Session expired. Start a new demo." });
  const [user, workspace] = await Promise.all([
    User.findById(session.user),
    Workspace.findOne({
      _id: session.workspace,
      expiresAt: { $gt: new Date() },
    }),
  ]);
  if (!user || !workspace)
    return res.status(401).json({ message: "Workspace expired" });
  req.auth = { workspace: workspace._id, user: user._id, role: user.role! };
  next();
}
export function permit(...roles: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!roles.includes(req.auth!.role))
      return res
        .status(403)
        .json({ message: "Your role cannot perform this operation." });
    next();
  };
}
