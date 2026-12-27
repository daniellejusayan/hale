import mongoose from "mongoose";

// Only fields declared in a schema are used in queries ("strict" filters).
mongoose.set("strictQuery", true);

export async function connectDB(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  // Build the indexes declared in the models (unique email, per-user day lookups...).
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
