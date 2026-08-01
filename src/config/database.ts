import mongoose from "mongoose";

export const connectDatabase = async () => {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error("MONGODB_URI is not defined in environment variables.");
  }

  try {
    const connection = await mongoose.connect(mongoUri);

    console.log(
      `✅ MongoDB Connected: ${connection.connection.host}/${connection.connection.name}`,
    );
  } catch (error) {
    console.error("❌ Failed to connect to MongoDB.");

    if (error instanceof Error) {
      console.error(error.message);
    }

    throw error;
  }
};
