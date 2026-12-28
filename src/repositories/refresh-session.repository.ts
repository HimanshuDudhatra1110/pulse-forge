import { Types } from "mongoose";
import {
  RefreshSessionModel,
  RefreshSessionType,
} from "../models/refreshSession.model.js";

interface CreateRefreshSessionData {
  id: string;
  user: string;
  hashedToken: string;
  expiresAt: Date;
  userAgent?: string;
  ipAddress?: string;
}

export const createRefreshSession = async (data: CreateRefreshSessionData) => {
  return RefreshSessionModel.create({
    _id: new Types.ObjectId(data.id),
    user: new Types.ObjectId(data.user),
    hashedToken: data.hashedToken,
    expiresAt: data.expiresAt,
    userAgent: data.userAgent ?? "",
    ipAddress: data.ipAddress ?? "",
  });
};

export const findRefreshSessionById = async (id: string) => {
  return RefreshSessionModel.findById(id);
};

export const deleteRefreshSessionById = async (id: string) => {
  return RefreshSessionModel.findByIdAndDelete(id);
};

export const deleteAllRefreshSessionByUser = async (userId: string) => {
  return RefreshSessionModel.deleteMany({ user: userId });
};

export const updateRefreshSession = (
  sessionId: string,
  data: {
    hashedToken: string;
    expiresAt: Date;
  },
) => {
  return RefreshSessionModel.findByIdAndUpdate(
    sessionId,
    {
      $set: {
        hashedToken: data.hashedToken,
        expiresAt: data.expiresAt,
      },
    },
    {
      new: true,
    },
  );
};
