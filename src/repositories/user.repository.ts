import { UserModel } from "../models/user.model.js";

interface CreateUserData {
  name: string;
  email: string;
  password: string;
}

export const createUser = async (data: CreateUserData) => {
  return UserModel.create(data);
};

export const findUserById = async (id: string) => {
  return UserModel.findById(id);
};

export const findUserByEmail = async (email: string) => {
  return UserModel.findOne({ email });
};

export const findUserByEmailWithPassword = async (email: string) => {
  return UserModel.findOne({ email }).select("+password");
};

export const userExistByEmail = async (email: string) => {
  const user = await UserModel.exists({ email });

  return user !== null;
};
